const router = require('express').Router();
const pool = require('../config/db');
const asyncHandler = require('../utils/asyncHandler');
const HttpError = require('../utils/httpError');
const { todayStr, isValidDate } = require('../utils/datetime');
const { authenticate, authorize } = require('../middleware/auth');
const qs = require('../services/queueService');

router.use(authenticate);

// ---------- Patient : Get Queue Status ----------
// GET /queue/my                    -> today's active appointments + status of the first (or chosen) one
router.get('/my', authorize('patient'), asyncHandler(async (req, res) => {
  const [todays] = await pool.query(
    `SELECT a.appointment_id, a.appointment_time, du.name AS doctor_name, q.token_number, q.queue_status
       FROM appointments a
       JOIN doctors d ON d.doctor_id = a.doctor_id JOIN users du ON du.user_id = d.user_id
       JOIN queue q ON q.appointment_id = a.appointment_id
      WHERE a.patient_id = ? AND a.appointment_date = ? AND a.status IN ('confirmed','completed','no_show')
      ORDER BY (q.queue_status IN ('waiting','in_consultation')) DESC, a.appointment_time`,
    [req.user.patientId, todayStr()]
  );

  let appointmentId = Number(req.query.appointment_id) || (todays[0] && todays[0].appointment_id);
  if (!appointmentId) {
    // nothing today – show the next upcoming appointment if any
    const [[next]] = await pool.query(
      `SELECT appointment_id FROM appointments WHERE patient_id = ? AND status = 'confirmed' AND appointment_date > ?
        ORDER BY appointment_date, appointment_time LIMIT 1`,
      [req.user.patientId, todayStr()]
    );
    if (!next) return res.json({ todays: [], status: null });
    appointmentId = next.appointment_id;
  }
  const [[own]] = await pool.query('SELECT patient_id FROM appointments WHERE appointment_id = ?', [appointmentId]);
  if (!own || own.patient_id !== req.user.patientId) throw new HttpError(403, 'This is not your appointment');

  res.json({ todays, status: await qs.getPatientQueueStatus(pool, appointmentId) });
}));

// ---------- Overview of every doctor today (Receptionist / Admin dashboards) ----------
router.get('/overview', authorize('receptionist', 'admin'), asyncHandler(async (req, res) => {
  const date = req.query.date && isValidDate(req.query.date) ? req.query.date : todayStr();
  const [rows] = await pool.query(
    `SELECT d.doctor_id, du.name AS doctor_name, d.specialization, dep.department_name, dep.icon,
            COUNT(a.appointment_id) AS total,
            COUNT(CASE WHEN q.queue_status = 'waiting' THEN 1 END) AS waiting,
            COUNT(CASE WHEN q.queue_status = 'in_consultation' THEN 1 END) AS in_consultation,
            COUNT(CASE WHEN q.queue_status = 'completed' THEN 1 END) AS completed,
            MAX(CASE WHEN q.queue_status = 'in_consultation' THEN q.token_number END) AS current_token
       FROM doctors d
       JOIN users du ON du.user_id = d.user_id AND du.is_active = 1
       JOIN departments dep ON dep.department_id = d.department_id
       LEFT JOIN appointments a ON a.doctor_id = d.doctor_id AND a.appointment_date = ? AND a.status <> 'cancelled'
       LEFT JOIN queue q ON q.appointment_id = a.appointment_id
      GROUP BY d.doctor_id, du.name, d.specialization, dep.department_name, dep.icon
      ORDER BY du.name`,
    [date]
  );
  res.json({ date, doctors: rows });
}));

// ---------- Doctor / Receptionist / Admin : Manage Queue ----------
router.get('/doctor/:doctorId', authorize('doctor', 'receptionist', 'admin'), asyncHandler(async (req, res) => {
  const doctorId = Number(req.params.doctorId);
  if (req.user.role === 'doctor' && req.user.doctorId !== doctorId) throw new HttpError(403, "You can only view your own queue");
  const date = req.query.date && isValidDate(req.query.date) ? req.query.date : todayStr();
  res.json(await qs.getDoctorQueue(pool, doctorId, date));
}));

const staff = authorize('doctor', 'receptionist');

// call the first waiting patient
router.post('/doctor/:doctorId/call-next', staff, asyncHandler(async (req, res) => {
  const doctorId = Number(req.params.doctorId);
  if (req.user.role === 'doctor' && req.user.doctorId !== doctorId) throw new HttpError(403, 'You can only manage your own queue');
  const q = await qs.getDoctorQueue(pool, doctorId, todayStr());
  if (q.summary.current) throw new HttpError(409, `Token ${q.summary.current.token_number} is still in consultation. Complete it first.`);
  if (!q.summary.next) throw new HttpError(404, 'No patients are waiting');
  await qs.startConsultation(q.summary.next.queue_id, req.user);
  res.json({ message: `Token ${q.summary.next.token_number} called`, ...(await qs.getDoctorQueue(pool, doctorId, todayStr())) });
}));

router.post('/:id/call', staff, asyncHandler(async (req, res) => {
  const e = await qs.startConsultation(req.params.id, req.user);
  res.json({ message: `Token ${e.token_number} called` });
}));

router.post('/:id/complete', staff, asyncHandler(async (req, res) => {
  const e = await qs.completeConsultation(req.params.id, req.user);
  res.json({ message: `Token ${e.token_number} completed` });
}));

router.post('/:id/skip', staff, asyncHandler(async (req, res) => {
  const e = await qs.skipEntry(req.params.id, req.user);
  res.json({ message: `Token ${e.token_number} skipped` });
}));

router.post('/:id/requeue', staff, asyncHandler(async (req, res) => {
  const e = await qs.requeueEntry(req.params.id, req.user);
  res.json({ message: `Token ${e.token_number} is back in the queue` });
}));

module.exports = router;
