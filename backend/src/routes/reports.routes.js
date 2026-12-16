const router = require('express').Router();
const pool = require('../config/db');
const asyncHandler = require('../utils/asyncHandler');
const HttpError = require('../utils/httpError');
const { todayStr, addDays, isValidDate } = require('../utils/datetime');
const { authenticate, authorize } = require('../middleware/auth');
const { APPT_SELECT } = require('../services/appointmentService');

router.use(authenticate, authorize('admin', 'receptionist'));

function range(req) {
  const today = todayStr();
  const from = req.query.from || addDays(today, -29);
  const to = req.query.to || today;
  if (!isValidDate(from) || !isValidDate(to)) throw new HttpError(400, 'Invalid date range');
  if (from > to) throw new HttpError(400, '"From" date must be before "To" date');
  if (to > addDays(from, 366)) throw new HttpError(400, 'Please choose a range of one year or less');
  return { from, to };
}

// Generate Reports / View Reports & Analytics
router.get('/summary', asyncHandler(async (req, res) => {
  const { from, to } = range(req);
  const today = todayStr();

  const [[totals]] = await pool.query(
    `SELECT COUNT(*) AS total,
            COUNT(CASE WHEN status = 'confirmed' THEN 1 END) AS confirmed,
            COUNT(CASE WHEN status = 'completed' THEN 1 END) AS completed,
            COUNT(CASE WHEN status = 'cancelled' THEN 1 END) AS cancelled,
            COUNT(CASE WHEN status = 'no_show' THEN 1 END) AS no_show,
            COUNT(DISTINCT patient_id) AS unique_patients
       FROM appointments WHERE appointment_date BETWEEN ? AND ?`,
    [from, to]
  );

  const [days] = await pool.query(
    `SELECT appointment_date AS date, COUNT(*) AS total,
            COUNT(CASE WHEN status = 'completed' THEN 1 END) AS completed,
            COUNT(CASE WHEN status = 'cancelled' THEN 1 END) AS cancelled
       FROM appointments WHERE appointment_date BETWEEN ? AND ? GROUP BY appointment_date ORDER BY appointment_date`,
    [from, to]
  );
  // fill days with no appointments so charts have a continuous axis
  const byDay = [];
  const map = new Map(days.map((d) => [d.date, d]));
  for (let d = from, guard = 0; d <= to && guard < 400; d = addDays(d, 1), guard += 1) {
    byDay.push(map.get(d) || { date: d, total: 0, completed: 0, cancelled: 0 });
  }

  const [byDepartment] = await pool.query(
    `SELECT dep.department_name, COUNT(a.appointment_id) AS total
       FROM departments dep
       LEFT JOIN doctors d ON d.department_id = dep.department_id
       LEFT JOIN appointments a ON a.doctor_id = d.doctor_id AND a.appointment_date BETWEEN ? AND ?
      GROUP BY dep.department_id, dep.department_name ORDER BY total DESC, dep.department_name`,
    [from, to]
  );

  const [doctorRows] = await pool.query(
    `SELECT d.doctor_id, du.name AS doctor_name, dep.department_name,
            COUNT(a.appointment_id) AS total,
            COUNT(CASE WHEN a.status = 'completed' THEN 1 END) AS completed,
            COUNT(CASE WHEN a.status = 'cancelled' THEN 1 END) AS cancelled,
            COUNT(CASE WHEN a.status = 'no_show' THEN 1 END) AS no_show,
            AVG(TIMESTAMPDIFF(SECOND, q.called_at, q.completed_at)) AS avg_sec
       FROM doctors d
       JOIN users du ON du.user_id = d.user_id
       JOIN departments dep ON dep.department_id = d.department_id
       LEFT JOIN appointments a ON a.doctor_id = d.doctor_id AND a.appointment_date BETWEEN ? AND ?
       LEFT JOIN queue q ON q.appointment_id = a.appointment_id
      GROUP BY d.doctor_id, du.name, dep.department_name ORDER BY total DESC, du.name`,
    [from, to]
  );
  const byDoctor = doctorRows.map(({ avg_sec, ...r }) => ({ ...r, avg_consult_minutes: avg_sec ? Number((avg_sec / 60).toFixed(1)) : null }));

  const [[avg]] = await pool.query(
    `SELECT AVG(TIMESTAMPDIFF(SECOND, q.called_at, q.completed_at)) AS avg_sec
       FROM queue q JOIN appointments a ON a.appointment_id = q.appointment_id
      WHERE a.appointment_date BETWEEN ? AND ? AND q.called_at IS NOT NULL AND q.completed_at IS NOT NULL`,
    [from, to]
  );

  const [[snapshot]] = await pool.query(
    `SELECT COUNT(a.appointment_id) AS total,
            COUNT(CASE WHEN q.queue_status = 'waiting' THEN 1 END) AS waiting,
            COUNT(CASE WHEN q.queue_status = 'in_consultation' THEN 1 END) AS in_consultation,
            COUNT(CASE WHEN q.queue_status = 'completed' THEN 1 END) AS completed
       FROM appointments a LEFT JOIN queue q ON q.appointment_id = a.appointment_id
      WHERE a.appointment_date = ? AND a.status <> 'cancelled'`,
    [today]
  );

  const [roleRows] = await pool.query('SELECT role, COUNT(*) AS c FROM users WHERE is_active = 1 GROUP BY role');
  const users = { patient: 0, doctor: 0, receptionist: 0, admin: 0 };
  roleRows.forEach((r) => { users[r.role] = r.c; });

  res.json({
    range: { from, to },
    totals,
    avg_consult_minutes: avg.avg_sec ? Number((avg.avg_sec / 60).toFixed(1)) : null,
    today: snapshot,
    users,
    by_day: byDay,
    by_department: byDepartment,
    by_doctor: byDoctor,
  });
}));

// Detailed rows for CSV export
router.get('/appointments', asyncHandler(async (req, res) => {
  const { from, to } = range(req);
  const [rows] = await pool.query(`${APPT_SELECT} WHERE a.appointment_date BETWEEN ? AND ? ORDER BY a.appointment_date, a.appointment_time LIMIT 5000`, [from, to]);
  res.json({ range: { from, to }, rows });
}));

module.exports = router;
