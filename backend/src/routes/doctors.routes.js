const router = require('express').Router();
const pool = require('../config/db');
const asyncHandler = require('../utils/asyncHandler');
const HttpError = require('../utils/httpError');
const { isValidDate, weekdayName, todayStr, addDays } = require('../utils/datetime');
const { authenticate } = require('../middleware/auth');
const { generateSlots, getSettings } = require('../services/slotService');

router.use(authenticate);

const DAY_ORDER = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

async function attachSchedules(doctors) {
  if (!doctors.length) return doctors;
  const [rows] = await pool.query(
    `SELECT schedule_id, doctor_id, day, TIME_FORMAT(start_time, '%H:%i') AS start_time, TIME_FORMAT(end_time, '%H:%i') AS end_time
       FROM doctor_schedule WHERE doctor_id IN (?)`,
    [doctors.map((d) => d.doctor_id)]
  );
  rows.sort((a, b) => DAY_ORDER.indexOf(a.day) - DAY_ORDER.indexOf(b.day) || a.start_time.localeCompare(b.start_time));
  doctors.forEach((d) => {
    d.schedule = rows.filter((r) => r.doctor_id === d.doctor_id);
    d.available_days = [...new Set(d.schedule.map((r) => r.day))];
  });
  return doctors;
}

const DOCTOR_SELECT = `
  SELECT d.doctor_id, u.user_id, u.name, u.email, u.phone, u.is_active, d.specialization, d.qualification,
         d.experience_years, d.bio, dep.department_id, dep.department_name, dep.icon
    FROM doctors d
    JOIN users u ON u.user_id = d.user_id
    JOIN departments dep ON dep.department_id = d.department_id`;

// Search Doctor : ?department_id=1&q=arun
router.get('/', asyncHandler(async (req, res) => {
  const where = [];
  const params = [];
  if (!(req.user.role === 'admin' && req.query.include_inactive === '1')) where.push('u.is_active = 1');
  if (req.query.department_id) { where.push('d.department_id = ?'); params.push(req.query.department_id); }
  if (req.query.q) {
    where.push('(u.name LIKE ? OR d.specialization LIKE ? OR dep.department_name LIKE ?)');
    const like = `%${req.query.q}%`;
    params.push(like, like, like);
  }
  const [rows] = await pool.query(`${DOCTOR_SELECT} ${where.length ? `WHERE ${where.join(' AND ')}` : ''} ORDER BY u.name`, params);
  res.json(await attachSchedules(rows));
}));

// View Doctor Profile
router.get('/:id', asyncHandler(async (req, res) => {
  const [rows] = await pool.query(`${DOCTOR_SELECT} WHERE d.doctor_id = ?`, [req.params.id]);
  if (!rows.length) throw new HttpError(404, 'Doctor not found');
  const [doctor] = await attachSchedules(rows);
  res.json(doctor);
}));

// Check Doctor Availability : ?date=2026-05-20
router.get('/:id/slots', asyncHandler(async (req, res) => {
  const date = req.query.date;
  if (!isValidDate(date)) throw new HttpError(400, 'A valid date (YYYY-MM-DD) is required');
  const settings = await getSettings(pool);
  const [[doc]] = await pool.query('SELECT doctor_id FROM doctors WHERE doctor_id = ?', [req.params.id]);
  if (!doc) throw new HttpError(404, 'Doctor not found');

  const today = todayStr();
  let message = null;
  let slots = [];
  if (date < today) message = 'This date has already passed.';
  else if (date > addDays(today, settings.max_advance_days)) message = `Bookings open up to ${settings.max_advance_days} days in advance.`;
  else {
    slots = await generateSlots(pool, req.params.id, date, settings);
    if (!slots.length) message = `The doctor is not available on ${weekdayName(date)}s.`;
  }
  res.json({ date, weekday: weekdayName(date), slot_minutes: settings.slot_duration_minutes, message, slots });
}));

module.exports = router;
