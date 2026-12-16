const router = require('express').Router();
const pool = require('../config/db');
const asyncHandler = require('../utils/asyncHandler');
const HttpError = require('../utils/httpError');
const { todayStr, isValidDate } = require('../utils/datetime');
const { authenticate, authorize } = require('../middleware/auth');
const { APPT_SELECT, getAppointmentById, bookAppointment, cancelAppointment } = require('../services/appointmentService');

router.use(authenticate);

// Book Appointment (Patient books for self, Receptionist books on behalf of a patient)
router.post('/', authorize('patient', 'receptionist'), asyncHandler(async (req, res) => {
  const { doctor_id, appointment_date, appointment_time, reason, patient_id } = req.body;
  const patientId = req.user.role === 'patient' ? req.user.patientId : Number(patient_id);
  if (!patientId) throw new HttpError(400, 'Please select a patient');
  const appt = await bookAppointment({
    doctorId: Number(doctor_id), patientId, date: appointment_date, time: appointment_time, reason,
  });
  res.status(201).json(appt);
}));

/**
 * View / search appointments – automatically scoped by role:
 *   patient -> own, doctor -> own, receptionist / admin -> everything
 * Filters: date, from, to, status, doctor_id, department_id, q (patient name/phone), upcoming=1, sort=asc|desc
 */
router.get('/', asyncHandler(async (req, res) => {
  const where = [];
  const params = [];
  if (req.user.role === 'patient') { where.push('a.patient_id = ?'); params.push(req.user.patientId); }
  if (req.user.role === 'doctor') { where.push('a.doctor_id = ?'); params.push(req.user.doctorId); }

  const { date, from, to, status, doctor_id, department_id, q, upcoming, patient_id } = req.query;
  if (date) { if (!isValidDate(date)) throw new HttpError(400, 'Invalid date'); where.push('a.appointment_date = ?'); params.push(date); }
  if (from) { where.push('a.appointment_date >= ?'); params.push(from); }
  if (to) { where.push('a.appointment_date <= ?'); params.push(to); }
  if (status) { where.push('a.status = ?'); params.push(status); }
  if (doctor_id) { where.push('a.doctor_id = ?'); params.push(doctor_id); }
  if (department_id) { where.push('d.department_id = ?'); params.push(department_id); }
  if (patient_id && req.user.role !== 'patient') { where.push('a.patient_id = ?'); params.push(patient_id); }
  if (q) { where.push('(pu.name LIKE ? OR pu.phone LIKE ?)'); params.push(`%${q}%`, `%${q}%`); }
  if (upcoming === '1') { where.push("a.status = 'confirmed' AND a.appointment_date >= ?"); params.push(todayStr()); }

  const dir = req.query.sort === 'asc' ? 'ASC' : 'DESC';
  const [rows] = await pool.query(
    `${APPT_SELECT} ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
      ORDER BY a.appointment_date ${dir}, a.appointment_time ${dir} LIMIT 500`,
    params
  );
  res.json(rows);
}));

router.get('/:id', asyncHandler(async (req, res) => {
  const appt = await getAppointmentById(req.params.id);
  if (!appt) throw new HttpError(404, 'Appointment not found');
  if (req.user.role === 'patient' && appt.patient_id !== req.user.patientId) throw new HttpError(403, 'This is not your appointment');
  if (req.user.role === 'doctor' && appt.doctor_id !== req.user.doctorId) throw new HttpError(403, 'This is not your appointment');
  res.json(appt);
}));

// Cancel Appointment
router.patch('/:id/cancel', authorize('patient', 'receptionist', 'doctor'), asyncHandler(async (req, res) => {
  res.json(await cancelAppointment(req.params.id, req.user));
}));

module.exports = router;
