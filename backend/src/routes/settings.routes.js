const router = require('express').Router();
const pool = require('../config/db');
const asyncHandler = require('../utils/asyncHandler');
const HttpError = require('../utils/httpError');
const { authenticate, authorize } = require('../middleware/auth');
const { getSettings } = require('../services/slotService');

router.use(authenticate);

// any logged-in user: values needed by the UI (hospital name for slips, booking window)
router.get('/public', asyncHandler(async (req, res) => {
  const s = await getSettings(pool);
  res.json({ hospital_name: s.hospital_name, max_advance_days: s.max_advance_days, slot_duration_minutes: s.slot_duration_minutes });
}));

// Admin -> System Settings
router.get('/', authorize('admin'), asyncHandler(async (req, res) => res.json(await getSettings(pool))));

router.put('/', authorize('admin'), asyncHandler(async (req, res) => {
  const b = req.body;
  const num = (v, label, min, max) => {
    const n = Number(v);
    if (!Number.isInteger(n) || n < min || n > max) throw new HttpError(400, `${label} must be a whole number between ${min} and ${max}`);
    return n;
  };
  const name = String(b.hospital_name || '').trim();
  if (name.length < 2) throw new HttpError(400, 'Hospital name is required');
  const values = {
    hospital_name: name.slice(0, 100),
    slot_duration_minutes: num(b.slot_duration_minutes, 'Slot duration', 5, 120),
    avg_consultation_minutes: num(b.avg_consultation_minutes, 'Average consultation time', 1, 120),
    max_advance_days: num(b.max_advance_days, 'Advance booking days', 1, 180),
  };
  for (const [k, v] of Object.entries(values)) {
    await pool.query(
      'INSERT INTO settings (setting_key, setting_value) VALUES (?, ?) ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value)',
      [k, String(v)]
    );
  }
  res.json({ message: 'Settings saved', settings: await getSettings(pool) });
}));

module.exports = router;
