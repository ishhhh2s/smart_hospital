const router = require('express').Router();
const pool = require('../config/db');
const asyncHandler = require('../utils/asyncHandler');
const HttpError = require('../utils/httpError');
const { authenticate, authorize } = require('../middleware/auth');

router.use(authenticate);

router.get('/', asyncHandler(async (req, res) => {
  const [rows] = await pool.query(
    `SELECT dep.department_id, dep.department_name, dep.description, dep.icon, COUNT(u.user_id) AS doctor_count
       FROM departments dep
       LEFT JOIN doctors d ON d.department_id = dep.department_id
       LEFT JOIN users u ON u.user_id = d.user_id AND u.is_active = 1
      GROUP BY dep.department_id, dep.department_name, dep.description, dep.icon
      ORDER BY dep.department_id`
  );
  res.json(rows);
}));

const clean = (body) => {
  const name = String(body.department_name || '').trim();
  if (name.length < 2) throw new HttpError(400, 'Department name is required');
  return [name, body.description ? String(body.description).trim().slice(0, 255) : null, (body.icon || '🩺').slice(0, 8)];
};

router.post('/', authorize('admin'), asyncHandler(async (req, res) => {
  const [r] = await pool.query('INSERT INTO departments (department_name, description, icon) VALUES (?, ?, ?)', clean(req.body));
  res.status(201).json({ department_id: r.insertId, message: 'Department created' });
}));

router.put('/:id', authorize('admin'), asyncHandler(async (req, res) => {
  const [r] = await pool.query('UPDATE departments SET department_name = ?, description = ?, icon = ? WHERE department_id = ?', [...clean(req.body), req.params.id]);
  if (!r.affectedRows) throw new HttpError(404, 'Department not found');
  res.json({ message: 'Department updated' });
}));

router.delete('/:id', authorize('admin'), asyncHandler(async (req, res) => {
  const [[{ c }]] = await pool.query('SELECT COUNT(*) AS c FROM doctors WHERE department_id = ?', [req.params.id]);
  if (c > 0) throw new HttpError(409, 'Move or remove the doctors of this department first');
  const [r] = await pool.query('DELETE FROM departments WHERE department_id = ?', [req.params.id]);
  if (!r.affectedRows) throw new HttpError(404, 'Department not found');
  res.json({ message: 'Department deleted' });
}));

module.exports = router;
