const router = require('express').Router();
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const pool = require('../config/db');
const asyncHandler = require('../utils/asyncHandler');
const HttpError = require('../utils/httpError');
const { isValidDate } = require('../utils/datetime');
const { signToken, authenticate, authenticatePending } = require('../middleware/auth');
const { notifyPatient } = require('../utils/notify');
const { sendMail, emailEnabled } = require('../utils/mailer');

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_RE = /^[0-9+\-\s]{7,15}$/;

const publicUser = (u, roleConfirmed) => ({
  id: u.user_id, name: u.name, email: u.email, role: u.role,
  patientId: u.patient_id || null, doctorId: u.doctor_id || null, roleConfirmed,
});

// ---------- Register (patients only – staff accounts are created by the Admin) ----------
router.post('/register', asyncHandler(async (req, res) => {
  const { name, email, phone, password, date_of_birth, gender } = req.body;
  if (!name || name.trim().length < 2) throw new HttpError(400, 'Please enter your full name');
  if (!EMAIL_RE.test(email || '')) throw new HttpError(400, 'Please enter a valid email address');
  if (phone && !PHONE_RE.test(phone)) throw new HttpError(400, 'Please enter a valid phone number');
  if (!password || password.length < 8) throw new HttpError(400, 'Password must be at least 8 characters');
  if (date_of_birth && !isValidDate(date_of_birth)) throw new HttpError(400, 'Please enter a valid date of birth');
  if (gender && !['Male', 'Female', 'Other'].includes(gender)) throw new HttpError(400, 'Invalid gender');

  const hash = await bcrypt.hash(password, 10);
  const conn = await pool.getConnection();
  let patientId;
  try {
    await conn.beginTransaction();
    const [u] = await conn.query(
      "INSERT INTO users (name, email, phone, password_hash, role) VALUES (?, ?, ?, ?, 'patient')",
      [name.trim(), email.trim().toLowerCase(), phone || null, hash]
    );
    const [p] = await conn.query('INSERT INTO patients (user_id, date_of_birth, gender) VALUES (?, ?, ?)', [
      u.insertId, date_of_birth || null, gender || null,
    ]);
    patientId = p.insertId;
    await conn.commit();
  } catch (err) {
    await conn.rollback();
    if (err.code === 'ER_DUP_ENTRY') throw new HttpError(409, 'An account with this email already exists');
    throw err;
  } finally {
    conn.release();
  }
  await notifyPatient(pool, patientId, 'Welcome to Smart Hospital! You can now book appointments and track your queue online.', 'system');
  res.status(201).json({ message: 'Registration successful. Please log in.' });
}));

// ---------- Step 1 of login ----------
router.post('/login', asyncHandler(async (req, res) => {
  const { email, password, remember } = req.body;
  if (!email || !password) throw new HttpError(400, 'Email and password are required');

  const [[user]] = await pool.query(
    `SELECT u.*, p.patient_id, d.doctor_id
       FROM users u
       LEFT JOIN patients p ON p.user_id = u.user_id
       LEFT JOIN doctors d ON d.user_id = u.user_id
      WHERE u.email = ?`,
    [email.trim().toLowerCase()]
  );
  const ok = user && (await bcrypt.compare(password, user.password_hash));
  if (!ok) throw new HttpError(401, 'Incorrect email or password');
  if (!user.is_active) throw new HttpError(403, 'This account has been deactivated. Please contact the hospital');

  res.json({ token: signToken(user, { roleConfirmed: false, remember }), user: publicUser(user, false) });
}));

// ---------- Step 2 of login : Select Role ----------
router.post('/select-role', authenticatePending, asyncHandler(async (req, res) => {
  const { role, remember } = req.body;
  if (!['patient', 'doctor', 'receptionist', 'admin'].includes(role)) throw new HttpError(400, 'Invalid role');
  if (role !== req.user.role) {
    throw new HttpError(403, `This account is registered as ${req.user.role}. Please select the ${req.user.role} role.`);
  }
  const [[user]] = await pool.query(
    `SELECT u.*, p.patient_id, d.doctor_id FROM users u
       LEFT JOIN patients p ON p.user_id = u.user_id LEFT JOIN doctors d ON d.user_id = u.user_id
      WHERE u.user_id = ?`,
    [req.user.id]
  );
  res.json({ token: signToken(user, { roleConfirmed: true, remember }), user: publicUser(user, true) });
}));

// ---------- Profile ----------
router.get('/me', authenticate, asyncHandler(async (req, res) => {
  const [[u]] = await pool.query('SELECT user_id, name, email, phone, role, created_at FROM users WHERE user_id = ?', [req.user.id]);
  let extra = {};
  if (u.role === 'patient') {
    [[extra]] = await pool.query('SELECT patient_id, date_of_birth, gender, address FROM patients WHERE user_id = ?', [u.user_id]);
  } else if (u.role === 'doctor') {
    [[extra]] = await pool.query(
      `SELECT d.doctor_id, d.specialization, d.qualification, d.experience_years, d.bio, dep.department_name
         FROM doctors d JOIN departments dep ON dep.department_id = d.department_id WHERE d.user_id = ?`,
      [u.user_id]
    );
  }
  res.json({ ...u, ...extra });
}));

router.put('/profile', authenticate, asyncHandler(async (req, res) => {
  const { name, phone, date_of_birth, gender, address, qualification, experience_years, bio } = req.body;
  if (!name || name.trim().length < 2) throw new HttpError(400, 'Name is required');
  if (phone && !PHONE_RE.test(phone)) throw new HttpError(400, 'Please enter a valid phone number');
  await pool.query('UPDATE users SET name = ?, phone = ? WHERE user_id = ?', [name.trim(), phone || null, req.user.id]);

  if (req.user.role === 'patient') {
    if (date_of_birth && !isValidDate(date_of_birth)) throw new HttpError(400, 'Please enter a valid date of birth');
    if (gender && !['Male', 'Female', 'Other'].includes(gender)) throw new HttpError(400, 'Invalid gender');
    await pool.query('UPDATE patients SET date_of_birth = ?, gender = ?, address = ? WHERE user_id = ?', [
      date_of_birth || null, gender || null, address || null, req.user.id,
    ]);
  } else if (req.user.role === 'doctor') {
    await pool.query('UPDATE doctors SET qualification = ?, experience_years = ?, bio = ? WHERE user_id = ?', [
      qualification || null, Math.max(0, Number(experience_years) || 0), bio || null, req.user.id,
    ]);
  }
  res.json({ message: 'Profile updated' });
}));

router.put('/password', authenticate, asyncHandler(async (req, res) => {
  const { current_password, new_password } = req.body;
  if (!new_password || new_password.length < 8) throw new HttpError(400, 'New password must be at least 8 characters');
  const [[u]] = await pool.query('SELECT password_hash FROM users WHERE user_id = ?', [req.user.id]);
  if (!(await bcrypt.compare(current_password || '', u.password_hash))) throw new HttpError(400, 'Current password is incorrect');
  await pool.query('UPDATE users SET password_hash = ? WHERE user_id = ?', [await bcrypt.hash(new_password, 10), req.user.id]);
  res.json({ message: 'Password changed successfully' });
}));

// ---------- Forgot / reset password ----------
router.post('/forgot-password', asyncHandler(async (req, res) => {
  const email = String(req.body.email || '').trim().toLowerCase();
  if (!EMAIL_RE.test(email)) throw new HttpError(400, 'Please enter a valid email address');

  const generic = { message: 'If this email is registered, a password reset link has been sent.' };
  const [[user]] = await pool.query('SELECT user_id, email FROM users WHERE email = ? AND is_active = 1', [email]);
  if (!user) return res.json(generic);

  const raw = crypto.randomBytes(32).toString('hex');
  const hash = crypto.createHash('sha256').update(raw).digest('hex');
  await pool.query('INSERT INTO password_resets (user_id, token_hash, expires_at) VALUES (?, ?, DATE_ADD(NOW(), INTERVAL 30 MINUTE))', [user.user_id, hash]);

  const link = `${process.env.CLIENT_URL || 'http://localhost:5173'}/reset-password?token=${raw}`;
  await sendMail(user.email, 'Smart Hospital - Reset your password', `Use this link within 30 minutes to reset your password:\n\n${link}\n\nIf you did not request this, ignore this e-mail.`);

  // With no SMTP configured (local development) the link is returned so the flow can still be demonstrated.
  if (!emailEnabled() && process.env.NODE_ENV !== 'production') {
    console.log(`[dev] Password reset link for ${user.email}: ${link}`);
    return res.json({ ...generic, dev_reset_link: link });
  }
  res.json(generic);
}));

router.post('/reset-password', asyncHandler(async (req, res) => {
  const { token, password } = req.body;
  if (!token) throw new HttpError(400, 'Reset token is missing');
  if (!password || password.length < 8) throw new HttpError(400, 'Password must be at least 8 characters');
  const hash = crypto.createHash('sha256').update(String(token)).digest('hex');
  const [[row]] = await pool.query('SELECT reset_id, user_id FROM password_resets WHERE token_hash = ? AND used = 0 AND expires_at > NOW()', [hash]);
  if (!row) throw new HttpError(400, 'This reset link is invalid or has expired');
  await pool.query('UPDATE users SET password_hash = ? WHERE user_id = ?', [await bcrypt.hash(password, 10), row.user_id]);
  await pool.query('UPDATE password_resets SET used = 1 WHERE reset_id = ?', [row.reset_id]);
  res.json({ message: 'Password reset successful. You can log in now.' });
}));

module.exports = router;
