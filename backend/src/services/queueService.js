const pool = require('../config/db');
const HttpError = require('../utils/httpError');
const { todayStr, prettyDate } = require('../utils/datetime');
const { getSettings } = require('./slotService');
const { notifyPatient } = require('../utils/notify');

/**
 * Re-numbers the "position" column for one doctor's queue on one date.
 * Order: patient currently in consultation first, then waiting patients by
 * appointment time (and token number as tie-breaker).
 */
async function recalcQueue(db, doctorId, date) {
  const [active] = await db.query(
    `SELECT q.queue_id
       FROM queue q JOIN appointments a ON a.appointment_id = q.appointment_id
      WHERE a.doctor_id = ? AND a.appointment_date = ? AND q.queue_status IN ('waiting','in_consultation')
      ORDER BY (q.queue_status = 'in_consultation') DESC, a.appointment_time, q.token_number`,
    [doctorId, date]
  );
  for (let i = 0; i < active.length; i += 1) {
    await db.query('UPDATE queue SET position = ? WHERE queue_id = ?', [i + 1, active[i].queue_id]);
  }
  await db.query(
    `UPDATE queue q JOIN appointments a ON a.appointment_id = q.appointment_id
        SET q.position = NULL
      WHERE a.doctor_id = ? AND a.appointment_date = ? AND q.queue_status NOT IN ('waiting','in_consultation')`,
    [doctorId, date]
  );
}

/** Full queue of a doctor for a date (used by doctor / receptionist / admin screens). */
async function getDoctorQueue(db, doctorId, date) {
  const [entries] = await db.query(
    `SELECT q.queue_id, q.token_number, q.queue_status, q.position, q.called_at, q.completed_at,
            a.appointment_id, a.appointment_date, a.appointment_time, a.reason, a.status AS appointment_status,
            p.patient_id, u.name AS patient_name, u.phone AS patient_phone
       FROM queue q
       JOIN appointments a ON a.appointment_id = q.appointment_id
       JOIN patients p ON p.patient_id = a.patient_id
       JOIN users u ON u.user_id = p.user_id
      WHERE a.doctor_id = ? AND a.appointment_date = ?
      ORDER BY FIELD(q.queue_status,'in_consultation','waiting','skipped','completed','cancelled'),
               q.position, a.appointment_time, q.token_number`,
    [doctorId, date]
  );
  const count = (s) => entries.filter((e) => e.queue_status === s).length;
  return {
    doctor_id: Number(doctorId),
    date,
    entries,
    summary: {
      total: entries.filter((e) => e.queue_status !== 'cancelled').length,
      waiting: count('waiting'),
      in_consultation: count('in_consultation'),
      completed: count('completed'),
      skipped: count('skipped'),
      cancelled: count('cancelled'),
      current: entries.find((e) => e.queue_status === 'in_consultation') || null,
      next: entries.find((e) => e.queue_status === 'waiting') || null,
    },
  };
}

/** Average consultation length: today's real data when there are >=3 samples, else the admin setting. */
async function avgConsultMinutes(db, doctorId, date) {
  const settings = await getSettings(db);
  const [[row]] = await db.query(
    `SELECT COUNT(*) AS n, AVG(TIMESTAMPDIFF(SECOND, q.called_at, q.completed_at)) AS avg_sec
       FROM queue q JOIN appointments a ON a.appointment_id = q.appointment_id
      WHERE a.doctor_id = ? AND a.appointment_date = ? AND q.queue_status = 'completed'
        AND q.called_at IS NOT NULL AND q.completed_at IS NOT NULL`,
    [doctorId, date]
  );
  if (row.n >= 3 && row.avg_sec > 0) return Math.max(1, Math.round(row.avg_sec / 60));
  return settings.avg_consultation_minutes;
}

const maskName = (full) => {
  const parts = String(full).trim().split(/\s+/);
  return parts.length === 1 ? parts[0] : `${parts[0]} ${parts[1][0]}.`;
};

/** What a patient sees on the "Queue Status" screen. */
async function getPatientQueueStatus(db, appointmentId) {
  const [[ap]] = await db.query(
    `SELECT a.appointment_id, a.doctor_id, a.appointment_date, a.appointment_time, a.status,
            du.name AS doctor_name, d.specialization, pu.name AS patient_name
       FROM appointments a
       JOIN doctors d ON d.doctor_id = a.doctor_id JOIN users du ON du.user_id = d.user_id
       JOIN patients p ON p.patient_id = a.patient_id JOIN users pu ON pu.user_id = p.user_id
      WHERE a.appointment_id = ?`,
    [appointmentId]
  );
  if (!ap) throw new HttpError(404, 'Appointment not found');

  const base = {
    appointment_id: ap.appointment_id,
    doctor_name: ap.doctor_name,
    specialization: ap.specialization,
    appointment_date: ap.appointment_date,
    appointment_time: ap.appointment_time,
  };
  if (ap.appointment_date > todayStr()) {
    return { ...base, state: 'upcoming', message: `Your queue opens on ${prettyDate(ap.appointment_date)}.` };
  }

  const q = await getDoctorQueue(db, ap.doctor_id, ap.appointment_date);
  const mine = q.entries.find((e) => e.appointment_id === ap.appointment_id);
  if (!mine) return { ...base, state: 'none', message: 'No queue entry found for this appointment.' };

  const active = q.entries.filter((e) => ['waiting', 'in_consultation'].includes(e.queue_status));
  const ahead = mine.queue_status === 'waiting' ? mine.position - 1 : 0;
  const avg = await avgConsultMinutes(db, ap.doctor_id, ap.appointment_date);
  const est = ahead * avg;

  return {
    ...base,
    state: mine.queue_status,
    token_number: mine.token_number,
    position: mine.position,
    now_serving_token: q.summary.current ? q.summary.current.token_number : null,
    people_ahead: ahead,
    avg_consultation_minutes: avg,
    eta_min: mine.queue_status === 'waiting' ? Math.max(0, est - avg) : 0,
    eta_max: mine.queue_status === 'waiting' ? est : 0,
    completed_today: q.summary.completed,
    live_queue: active.map((e) => ({
      token_number: e.token_number,
      status: e.queue_status,
      is_me: e.appointment_id === ap.appointment_id,
      patient_name: e.appointment_id === ap.appointment_id ? `You (${mine.patient_name.split(' ')[0]})` : maskName(e.patient_name),
    })),
    updated_at: new Date().toISOString(),
  };
}

/** Loads a queue row with the data needed for permission checks and notifications. */
async function loadEntry(db, queueId, lock = false) {
  const [[row]] = await db.query(
    `SELECT q.queue_id, q.token_number, q.queue_status, a.appointment_id, a.appointment_date,
            a.status AS appointment_status, a.doctor_id, a.patient_id, du.name AS doctor_name
       FROM queue q JOIN appointments a ON a.appointment_id = q.appointment_id
       JOIN doctors d ON d.doctor_id = a.doctor_id JOIN users du ON du.user_id = d.user_id
      WHERE q.queue_id = ? ${lock ? 'FOR UPDATE' : ''}`,
    [queueId]
  );
  if (!row) throw new HttpError(404, 'Queue entry not found');
  return row;
}

function assertAccess(user, entry) {
  if (user.role === 'doctor' && user.doctorId !== entry.doctor_id) {
    throw new HttpError(403, 'This patient is in another doctor\'s queue');
  }
}

/** Tells the patient who is now at position 2 (first waiting) that they are next. */
async function notifyNextInLine(db, doctorId, date) {
  const [[nxt]] = await db.query(
    `SELECT q.token_number, a.patient_id, du.name AS doctor_name
       FROM queue q JOIN appointments a ON a.appointment_id = q.appointment_id
       JOIN doctors d ON d.doctor_id = a.doctor_id JOIN users du ON du.user_id = d.user_id
      WHERE a.doctor_id = ? AND a.appointment_date = ? AND q.queue_status = 'waiting'
      ORDER BY q.position LIMIT 1`,
    [doctorId, date]
  );
  if (nxt) {
    const message = `Token ${nxt.token_number}: you are next in line for ${nxt.doctor_name}. Please be ready outside the consultation room.`;
    // do not send the same "you are next" message twice
    const [[dup]] = await db.query('SELECT notification_id FROM notifications WHERE patient_id = ? AND message = ? LIMIT 1', [nxt.patient_id, message]);
    if (!dup) await notifyPatient(db, nxt.patient_id, message, 'queue');
  }
}

/** waiting -> in_consultation */
async function startConsultation(queueId, user) {
  const conn = await pool.getConnection();
  let entry;
  try {
    await conn.beginTransaction();
    entry = await loadEntry(conn, queueId, true);
    assertAccess(user, entry);
    if (entry.appointment_date !== todayStr()) throw new HttpError(409, "Only today's appointments can be called");
    if (entry.queue_status !== 'waiting') throw new HttpError(409, 'This patient is not waiting in the queue');
    const [[busy]] = await conn.query(
      `SELECT q.token_number FROM queue q JOIN appointments a ON a.appointment_id = q.appointment_id
        WHERE a.doctor_id = ? AND a.appointment_date = ? AND q.queue_status = 'in_consultation' FOR UPDATE`,
      [entry.doctor_id, entry.appointment_date]
    );
    if (busy) throw new HttpError(409, `Token ${busy.token_number} is still in consultation. Complete it first.`);
    await conn.query("UPDATE queue SET queue_status = 'in_consultation', called_at = NOW() WHERE queue_id = ?", [queueId]);
    await conn.commit();
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
  await recalcQueue(pool, entry.doctor_id, entry.appointment_date);
  await notifyPatient(pool, entry.patient_id, `Token ${entry.token_number} is being called. Please proceed to ${entry.doctor_name}'s consultation room.`, 'queue', { email: true });
  await notifyNextInLine(pool, entry.doctor_id, entry.appointment_date);
  return entry;
}

/** Shared by "complete" and by saving a medical record. `conn` may be a transaction connection. */
async function markCompleted(conn, entry) {
  await conn.query("UPDATE queue SET queue_status = 'completed', completed_at = NOW(), position = NULL WHERE queue_id = ?", [entry.queue_id]);
  await conn.query("UPDATE appointments SET status = 'completed' WHERE appointment_id = ?", [entry.appointment_id]);
}

async function completeConsultation(queueId, user) {
  const entry = await loadEntry(pool, queueId);
  assertAccess(user, entry);
  if (entry.queue_status !== 'in_consultation') throw new HttpError(409, 'This patient is not in consultation');
  await markCompleted(pool, entry);
  await recalcQueue(pool, entry.doctor_id, entry.appointment_date);
  await notifyNextInLine(pool, entry.doctor_id, entry.appointment_date);
  return entry;
}

/** waiting -> skipped (patient did not turn up) */
async function skipEntry(queueId, user) {
  const entry = await loadEntry(pool, queueId);
  assertAccess(user, entry);
  if (entry.queue_status !== 'waiting') throw new HttpError(409, 'Only waiting patients can be skipped');
  await pool.query("UPDATE queue SET queue_status = 'skipped', position = NULL WHERE queue_id = ?", [queueId]);
  await pool.query("UPDATE appointments SET status = 'no_show' WHERE appointment_id = ?", [entry.appointment_id]);
  await recalcQueue(pool, entry.doctor_id, entry.appointment_date);
  await notifyPatient(pool, entry.patient_id, `Token ${entry.token_number} was skipped because you were not present when called. Please contact the reception.`, 'queue');
  await notifyNextInLine(pool, entry.doctor_id, entry.appointment_date);
  return entry;
}

/** skipped -> waiting (patient arrived late) */
async function requeueEntry(queueId, user) {
  const entry = await loadEntry(pool, queueId);
  assertAccess(user, entry);
  if (entry.queue_status !== 'skipped') throw new HttpError(409, 'Only skipped patients can be re-added');
  await pool.query("UPDATE queue SET queue_status = 'waiting' WHERE queue_id = ?", [queueId]);
  await pool.query("UPDATE appointments SET status = 'confirmed' WHERE appointment_id = ?", [entry.appointment_id]);
  await recalcQueue(pool, entry.doctor_id, entry.appointment_date);
  await notifyPatient(pool, entry.patient_id, `Token ${entry.token_number} has been added back to ${entry.doctor_name}'s queue.`, 'queue');
  return entry;
}

module.exports = {
  recalcQueue, getDoctorQueue, getPatientQueueStatus, loadEntry, assertAccess, markCompleted,
  startConsultation, completeConsultation, skipEntry, requeueEntry, notifyNextInLine,
};
