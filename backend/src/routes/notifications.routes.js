const router = require('express').Router();
const pool = require('../config/db');
const asyncHandler = require('../utils/asyncHandler');
const { authenticate, authorize } = require('../middleware/auth');

router.use(authenticate, authorize('patient'));

router.get('/', asyncHandler(async (req, res) => {
  const [rows] = await pool.query(
    `SELECT notification_id, record_id, type, message, status, created_at
       FROM notifications WHERE patient_id = ? ORDER BY created_at DESC, notification_id DESC LIMIT 100`,
    [req.user.patientId]
  );
  res.json(rows);
}));

router.get('/unread-count', asyncHandler(async (req, res) => {
  const [[{ c }]] = await pool.query("SELECT COUNT(*) AS c FROM notifications WHERE patient_id = ? AND status = 'unread'", [req.user.patientId]);
  res.json({ count: c });
}));

router.patch('/read-all', asyncHandler(async (req, res) => {
  await pool.query("UPDATE notifications SET status = 'read' WHERE patient_id = ?", [req.user.patientId]);
  res.json({ message: 'All notifications marked as read' });
}));

router.patch('/:id/read', asyncHandler(async (req, res) => {
  await pool.query("UPDATE notifications SET status = 'read' WHERE notification_id = ? AND patient_id = ?", [req.params.id, req.user.patientId]);
  res.json({ message: 'Marked as read' });
}));

router.delete('/:id', asyncHandler(async (req, res) => {
  await pool.query('DELETE FROM notifications WHERE notification_id = ? AND patient_id = ?', [req.params.id, req.user.patientId]);
  res.json({ message: 'Notification deleted' });
}));

module.exports = router;
