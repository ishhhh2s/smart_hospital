const router = require('express').Router();
const pool = require('../config/db');
const asyncHandler = require('../utils/asyncHandler');
const HttpError = require('../utils/httpError');
const { normTime, toMinutes } = require('../utils/datetime');
const { authenticate, authorize } = require('../middleware/auth');

router.use(authenticate, authorize('doctor', 'admin'));

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

// Doctors manage their own schedule; the Admin passes doctor_id explicitly.
const resolveDoctorId = (req, bodyOrQuery) => {
  if (req.user.role === 'doctor') return req.user.doctorId;
  const id = Number(bodyOrQuery.doctor_id);
  if (!id) throw new HttpError(400, 'doctor_id is required');
  return id;
};

async function validate(doctorId, body, ignoreId = 0) {
  if (!DAYS.includes(body.day)) throw new HttpError(400, 'Please choose a valid day');
  const start = normTime(body.start_time);
  const end = normTime(body.end_time);
  if (!start || !end) throw new HttpError(400, 'Please enter valid start and end times');
  if (toMinutes(start) >= toMinutes(end)) throw new HttpError(400, 'End time must be after start time');
  const [overlap] = await pool.query(
    `SELECT schedule_id FROM doctor_schedule
      WHERE doctor_id = ? AND day = ? AND schedule_id <> ? AND start_time < ? AND end_time > ?`,
    [doctorId, body.day, ignoreId, end, start]
  );
  if (overlap.length) throw new HttpError(409, 'This time overlaps with another session on the same day');
  return { start, end };
}

router.get('/', asyncHandler(async (req, res) => {
  const doctorId = resolveDoctorId(req, req.query);
  const [rows] = await pool.query(
    `SELECT schedule_id, doctor_id, day, TIME_FORMAT(start_time, '%H:%i') AS start_time, TIME_FORMAT(end_time, '%H:%i') AS end_time
       FROM doctor_schedule WHERE doctor_id = ?
      ORDER BY FIELD(day, 'Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'), start_time`,
    [doctorId]
  );
  res.json(rows);
}));

router.post('/', asyncHandler(async (req, res) => {
  const doctorId = resolveDoctorId(req, req.body);
  const { start, end } = await validate(doctorId, req.body);
  const [r] = await pool.query('INSERT INTO doctor_schedule (doctor_id, day, start_time, end_time) VALUES (?, ?, ?, ?)', [doctorId, req.body.day, start, end]);
  res.status(201).json({ schedule_id: r.insertId, message: 'Schedule added' });
}));

async function ownedSchedule(req) {
  const [[row]] = await pool.query('SELECT schedule_id, doctor_id FROM doctor_schedule WHERE schedule_id = ?', [req.params.id]);
  if (!row) throw new HttpError(404, 'Schedule not found');
  if (req.user.role === 'doctor' && row.doctor_id !== req.user.doctorId) throw new HttpError(403, 'This is not your schedule');
  return row;
}

router.put('/:id', asyncHandler(async (req, res) => {
  const row = await ownedSchedule(req);
  const { start, end } = await validate(row.doctor_id, req.body, row.schedule_id);
  await pool.query('UPDATE doctor_schedule SET day = ?, start_time = ?, end_time = ? WHERE schedule_id = ?', [req.body.day, start, end, row.schedule_id]);
  res.json({ message: 'Schedule updated' });
}));

router.delete('/:id', asyncHandler(async (req, res) => {
  const row = await ownedSchedule(req);
  await pool.query('DELETE FROM doctor_schedule WHERE schedule_id = ?', [row.schedule_id]);
  res.json({ message: 'Schedule removed' });
}));

module.exports = router;
