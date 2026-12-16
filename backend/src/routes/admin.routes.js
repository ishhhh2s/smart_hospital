const router = require('express').Router();
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const pool = require('../config/db');
const asyncHandler = require('../utils/asyncHandler');
const HttpError = require('../utils/httpError');
const { isValidDate } = require('../utils/datetime');
const { authenticate, authorize } = require('../middleware/auth');

router.use(authenticate, authorize('admin'));

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const ROLES = ['patient', 'doctor', 'receptionist', 'admin'];

const USER_SELECT = `
  SELECT u.user_id, u.name, u.email, u.phone, u.role, u.is_active, u.created_at,
         p.patient_id, d.doctor_id, d.department_id, dep.department_name, d.specialization, d.qualification, d.experience_years, d.bio
    FROM users u
    LEFT JOIN patients p ON p.user_id = u.user_id
    LEFT JOIN doctors d ON d.user_id = u.user_id
    LEFT JOIN departments dep ON dep.department_id = d.department_id`;

// Manage Users (Patients, Doctors, Staff)
router.get('/users', asyncHandler(async (req, res) => {
  const where = [];
  const params = [];
  if (req.query.role) { where.push('u.role = ?'); params.push(req.query.role); }
  if (req.query.q) {
    where.push('(u.name LIKE ? OR u.email LIKE ? OR u.phone LIKE ?)');
    const like = `%${req.query.q}%`;
    params.push(like, like, like);
  }
  const [rows] = await pool.query(`${USER_SELECT} ${where.length ? `WHERE ${where.join(' AND ')}` : ''} ORDER BY u.role, u.name LIMIT 300`, params);
  res.json(rows);
}));

async function assertDoctorFields(body) {
  if (!body.department_id) throw new HttpError(400, 'Please select a department for the doctor');
  const [[dep]] = await pool.query('SELECT department_id FROM departments WHERE department_id = ?', [body.department_id]);
  if (!dep) throw new HttpError(400, 'Selected department does not exist');
  if (!body.specialization || !String(body.specialization).trim()) throw new HttpError(400, 'Specialization is required for a doctor');
}

router.post('/users', asyncHandler(async (req, res) => {
  const { name, email, phone, role, password } = req.body;
  if (!ROLES.includes(role)) throw new HttpError(400, 'Please select a valid role');
  if (!name || name.trim().length < 2) throw new HttpError(400, 'Name is required');
  if (!EMAIL_RE.test(email || '')) throw new HttpError(400, 'A valid email is required');
  if (!password || password.length < 8) throw new HttpError(400, 'Password must be at least 8 characters');
  if (role === 'doctor') await assertDoctorFields(req.body);
  if (role === 'patient' && req.body.date_of_birth && !isValidDate(req.body.date_of_birth)) throw new HttpError(400, 'Invalid date of birth');

  const conn = await pool.getConnection();
  let userId;
  try {
    await conn.beginTransaction();
    const [u] = await conn.query('INSERT INTO users (name, email, phone, password_hash, role) VALUES (?, ?, ?, ?, ?)', [name.trim(), email.trim().toLowerCase(), phone || null, await bcrypt.hash(password, 10), role]);
    userId = u.insertId;
    if (role === 'doctor') {
      await conn.query(
        'INSERT INTO doctors (user_id, department_id, specialization, qualification, experience_years, bio) VALUES (?, ?, ?, ?, ?, ?)',
        [userId, req.body.department_id, String(req.body.specialization).trim(), req.body.qualification || null, Math.max(0, Number(req.body.experience_years) || 0), req.body.bio || null]
      );
    } else if (role === 'patient') {
      await conn.query('INSERT INTO patients (user_id, date_of_birth, gender, address) VALUES (?, ?, ?, ?)', [userId, req.body.date_of_birth || null, req.body.gender || null, req.body.address || null]);
    }
    await conn.commit();
  } catch (err) {
    await conn.rollback();
    if (err.code === 'ER_DUP_ENTRY') throw new HttpError(409, 'A user with this email already exists');
    throw err;
  } finally {
    conn.release();
  }
  res.status(201).json({ user_id: userId, message: 'User created' });
}));

router.put('/users/:id', asyncHandler(async (req, res) => {
  const [[user]] = await pool.query('SELECT user_id, role FROM users WHERE user_id = ?', [req.params.id]);
  if (!user) throw new HttpError(404, 'User not found');
  const { name, email, phone } = req.body;
  if (!name || name.trim().length < 2) throw new HttpError(400, 'Name is required');
  if (!EMAIL_RE.test(email || '')) throw new HttpError(400, 'A valid email is required');
  if (user.role === 'doctor') await assertDoctorFields(req.body);

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    await conn.query('UPDATE users SET name = ?, email = ?, phone = ? WHERE user_id = ?', [name.trim(), email.trim().toLowerCase(), phone || null, user.user_id]);
    if (user.role === 'doctor') {
      await conn.query(
        'UPDATE doctors SET department_id = ?, specialization = ?, qualification = ?, experience_years = ?, bio = ? WHERE user_id = ?',
        [req.body.department_id, String(req.body.specialization).trim(), req.body.qualification || null, Math.max(0, Number(req.body.experience_years) || 0), req.body.bio || null, user.user_id]
      );
    }
    await conn.commit();
  } catch (err) {
    await conn.rollback();
    if (err.code === 'ER_DUP_ENTRY') throw new HttpError(409, 'Another user already uses this email');
    throw err;
  } finally {
    conn.release();
  }
  res.json({ message: 'User updated' });
}));

router.patch('/users/:id/status', asyncHandler(async (req, res) => {
  if (Number(req.params.id) === req.user.id) throw new HttpError(400, 'You cannot deactivate your own account');
  const active = req.body.is_active ? 1 : 0;
  const [r] = await pool.query('UPDATE users SET is_active = ? WHERE user_id = ?', [active, req.params.id]);
  if (!r.affectedRows) throw new HttpError(404, 'User not found');
  res.json({ message: active ? 'User activated' : 'User deactivated' });
}));

router.post('/users/:id/reset-password', asyncHandler(async (req, res) => {
  const temp = `HMS-${crypto.randomBytes(4).toString('hex')}`;
  const [r] = await pool.query('UPDATE users SET password_hash = ? WHERE user_id = ?', [await bcrypt.hash(temp, 10), req.params.id]);
  if (!r.affectedRows) throw new HttpError(404, 'User not found');
  res.json({ temp_password: temp, message: 'Temporary password generated' });
}));

module.exports = router;
