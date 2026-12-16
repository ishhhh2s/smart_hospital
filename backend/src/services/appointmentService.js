const pool = require('../config/db');
const HttpError = require('../utils/httpError');
const { todayStr, addDays, isValidDate, normTime, prettyDate, prettyTime } = require('../utils/datetime');
const { getSettings, generateSlots } = require('./slotService');
const { recalcQueue, notifyNextInLine } = require('./queueService');
const { notifyPatient } = require('../utils/notify');

// One SELECT used by every appointment screen (list, details, confirmation, reports)
const APPT_SELECT = `
  SELECT a.appointment_id, a.appointment_date, a.appointment_time, a.status, a.reason, a.created_at,
         p.patient_id, pu.name AS patient_name, pu.phone AS patient_phone, pu.email AS patient_email,
         d.doctor_id, du.name AS doctor_name, d.specialization,
         dep.department_id, dep.department_name,
         q.queue_id, q.token_number, q.queue_status, q.position
    FROM appointments a
    JOIN patients p     ON p.patient_id = a.patient_id
    JOIN users pu       ON pu.user_id = p.user_id
    JOIN doctors d      ON d.doctor_id = a.doctor_id
    JOIN users du       ON du.user_id = d.user_id
    JOIN departments dep ON dep.department_id = d.department_id
    LEFT JOIN queue q   ON q.appointment_id = a.appointment_id`;

async function getAppointmentById(id, db = pool) {
  const [[row]] = await db.query(`${APPT_SELECT} WHERE a.appointment_id = ?`, [id]);
  return row || null;
}

/**
 * Books a slot and generates the queue token in ONE transaction.
 * The doctor row is locked (FOR UPDATE) so two people can never get the same slot or token,
 * and the unique active_slot column in MySQL is a second safety net.
 */
async function bookAppointment({ doctorId, patientId, date, time, reason }) {
  if (!doctorId || !patientId) throw new HttpError(400, 'Doctor and patient are required');
  if (!isValidDate(date)) throw new HttpError(400, 'Please choose a valid appointment date');
  const t = normTime(time);
  if (!t) throw new HttpError(400, 'Please choose a valid appointment time');

  const settings = await getSettings(pool);
  const today = todayStr();
  if (date < today) throw new HttpError(400, 'You cannot book an appointment in the past');
  if (date > addDays(today, settings.max_advance_days)) {
    throw new HttpError(400, `Appointments can be booked up to ${settings.max_advance_days} days in advance`);
  }

  const conn = await pool.getConnection();
  let appointmentId;
  try {
    await conn.beginTransaction();

    const [[doc]] = await conn.query(
      `SELECT d.doctor_id FROM doctors d JOIN users u ON u.user_id = d.user_id
        WHERE d.doctor_id = ? AND u.is_active = 1 FOR UPDATE`,
      [doctorId]
    );
    if (!doc) throw new HttpError(404, 'Doctor not found or currently unavailable');
    const [[pat]] = await conn.query('SELECT patient_id FROM patients WHERE patient_id = ?', [patientId]);
    if (!pat) throw new HttpError(404, 'Patient not found');

    const slots = await generateSlots(conn, doctorId, date, settings);
    const slot = slots.find((s) => `${s.time}:00` === t);
    if (!slot) throw new HttpError(400, "The selected time is not part of the doctor's schedule");
    if (slot.past) throw new HttpError(400, 'That time has already passed. Please choose a later slot');
    if (slot.booked) throw new HttpError(409, 'This slot has just been booked. Please choose another slot');

    const [[clash]] = await conn.query(
      `SELECT appointment_id FROM appointments
        WHERE patient_id = ? AND appointment_date = ? AND appointment_time = ? AND status <> 'cancelled'`,
      [patientId, date, t]
    );
    if (clash) throw new HttpError(409, 'The patient already has another appointment at this date and time');

    const [ins] = await conn.query(
      `INSERT INTO appointments (patient_id, doctor_id, appointment_date, appointment_time, status, reason)
       VALUES (?, ?, ?, ?, 'confirmed', ?)`,
      [patientId, doctorId, date, t, reason ? String(reason).slice(0, 255) : null]
    );
    appointmentId = ins.insertId;

    // Tokens restart every day for every doctor and are never re-used (cancelled tokens stay in the table)
    const [[tok]] = await conn.query(
      `SELECT COALESCE(MAX(q.token_number), 0) + 1 AS next_token
         FROM queue q JOIN appointments a ON a.appointment_id = q.appointment_id
        WHERE a.doctor_id = ? AND a.appointment_date = ?`,
      [doctorId, date]
    );
    await conn.query("INSERT INTO queue (appointment_id, token_number, queue_status) VALUES (?, ?, 'waiting')", [
      appointmentId,
      tok.next_token,
    ]);
    await conn.commit();
  } catch (err) {
    await conn.rollback();
    if (err.code === 'ER_DUP_ENTRY') throw new HttpError(409, 'This slot has just been booked. Please choose another slot');
    throw err;
  } finally {
    conn.release();
  }

  await recalcQueue(pool, doctorId, date);
  const appt = await getAppointmentById(appointmentId);
  await notifyPatient(
    pool,
    patientId,
    `Your appointment with ${appt.doctor_name} on ${prettyDate(appt.appointment_date)} at ${prettyTime(appt.appointment_time)} is confirmed. Token number: ${appt.token_number}.`,
    'appointment',
    { email: true }
  );
  return appt;
}

async function cancelAppointment(appointmentId, user) {
  const appt = await getAppointmentById(appointmentId);
  if (!appt) throw new HttpError(404, 'Appointment not found');
  if (user.role === 'patient' && appt.patient_id !== user.patientId) throw new HttpError(403, 'This is not your appointment');
  if (user.role === 'doctor' && appt.doctor_id !== user.doctorId) throw new HttpError(403, 'This is not your appointment');
  if (appt.status !== 'confirmed') throw new HttpError(409, 'Only confirmed appointments can be cancelled');
  if (appt.queue_status === 'in_consultation') throw new HttpError(409, 'The consultation has already started');

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    await conn.query("UPDATE appointments SET status = 'cancelled', cancelled_at = NOW() WHERE appointment_id = ?", [appointmentId]);
    await conn.query("UPDATE queue SET queue_status = 'cancelled', position = NULL WHERE appointment_id = ?", [appointmentId]);
    await conn.commit();
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }

  await recalcQueue(pool, appt.doctor_id, appt.appointment_date);
  await notifyPatient(
    pool,
    appt.patient_id,
    user.role === 'patient'
      ? `You cancelled your appointment with ${appt.doctor_name} on ${prettyDate(appt.appointment_date)} at ${prettyTime(appt.appointment_time)}.`
      : `Your appointment with ${appt.doctor_name} on ${prettyDate(appt.appointment_date)} at ${prettyTime(appt.appointment_time)} was cancelled by the hospital. Please book a new slot.`,
    'appointment',
    { email: true }
  );
  if (appt.appointment_date === todayStr()) await notifyNextInLine(pool, appt.doctor_id, appt.appointment_date);
  return getAppointmentById(appointmentId);
}

module.exports = { APPT_SELECT, getAppointmentById, bookAppointment, cancelAppointment };
