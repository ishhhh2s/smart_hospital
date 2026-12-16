const router = require('express').Router();
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const pool = require('../config/db');
const asyncHandler = require('../utils/asyncHandler');
const HttpError = require('../utils/httpError');
const { isValidDate } = require('../utils/datetime');
const { authenticate, authorize } = require('../middleware/auth');
const { notifyPatient } = require('../utils/notify');

router.use(authenticate);

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PATIENT_SELECT = `
  SELECT p.patient_id, u.user_id, u.name, u.email, u.phone, u.is_active, p.date_of_birth, p.gender, p.address, u.created_at
    FROM patients p JOIN users u ON u.user_id = p.user_id`;

// Search patients (receptionist while booking / registering, doctor while looking up history)
router.get('/', authorize('receptionist', 'admin', 'doctor'), asyncHandler(async (req, res) => {
  const where = [];
  const params = [];
  if (req.query.q) {
    where.push('(u.name LIKE ? OR u.email LIKE ? OR u.phone LIKE ?)');
    const like = `%${req.query.q}%`;
    params.push(like, like, like);
  }
  const [rows] = await pool.query(`${PATIENT_SELECT} ${where.length ? `WHERE ${where.join(' AND ')}` : ''} ORDER BY u.name LIMIT 25`, params);
  res.json(rows);
}));

router.get('/:id', authorize('receptionist', 'admin', 'doctor'), asyncHandler(async (req, res) => {
  const [[row]] = await pool.query(`${PATIENT_SELECT} WHERE p.patient_id = ?`, [req.params.id]);
  if (!row) throw new HttpError(404, 'Patient not found');
  res.json(row);
}));

// Register Patient (walk-in registration at the reception desk)
router.post('/', authorize('receptionist', 'admin'), asyncHandler(async (req, res) => {
  const { name, email, phone, date_of_birth, gender, address } = req.body;
  if (!name || name.trim().length < 2) throw new HttpError(400, "Patient's name is required");
  if (!EMAIL_RE.test(email || '')) throw new HttpError(400, 'A valid email address is required');
  if (!phone) throw new HttpError(400, 'Phone number is required');
  if (date_of_birth && !isValidDate(date_of_birth)) throw new HttpError(400, 'Invalid date of birth');
  if (gender && !['Male', 'Female', 'Other'].includes(gender)) throw new HttpError(400, 'Invalid gender');

  const tempPassword = `HMS-${crypto.randomBytes(4).toString('hex')}`;
  const hash = await bcrypt.hash(tempPassword, 10);
  const conn = await pool.getConnection();
  let patientId;
  try {
    await conn.beginTransaction();
    const [u] = await conn.query("INSERT INTO users (name, email, phone, password_hash, role) VALUES (?, ?, ?, ?, 'patient')", [name.trim(), email.trim().toLowerCase(), phone, hash]);
    const [p] = await conn.query('INSERT INTO patients (user_id, date_of_birth, gender, address) VALUES (?, ?, ?, ?)', [u.insertId, date_of_birth || null, gender || null, address || null]);
    patientId = p.insertId;
    await conn.commit();
  } catch (err) {
    await conn.rollback();
    if (err.code === 'ER_DUP_ENTRY') throw new HttpError(409, 'A patient with this email already exists');
    throw err;
  } finally {
    conn.release();
  }
  await notifyPatient(pool, patientId, 'Welcome to Smart Hospital! Your registration was completed at the reception desk.', 'system', { email: true });
  res.status(201).json({ patient_id: patientId, temp_password: tempPassword, message: 'Patient registered' });
}));

module.exports = router;
