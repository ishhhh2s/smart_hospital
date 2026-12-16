const router = require('express').Router();
const pool = require('../config/db');
const asyncHandler = require('../utils/asyncHandler');
const HttpError = require('../utils/httpError');
const { authenticate, authorize } = require('../middleware/auth');
const qs = require('../services/queueService');
const { notifyPatient } = require('../utils/notify');
const { prettyDate } = require('../utils/datetime');

// Medical data is visible only to the patient themself and to doctors
router.use(authenticate, authorize('patient', 'doctor'));

const RECORD_SELECT = `
  SELECT r.record_id, r.patient_id, r.doctor_id, r.appointment_id, r.diagnosis, r.prescription, r.notes,
         r.consultation_date, r.updated_at, pu.name AS patient_name, du.name AS doctor_name,
         d.specialization, dep.department_name
    FROM medical_records r
    JOIN patients p ON p.patient_id = r.patient_id JOIN users pu ON pu.user_id = p.user_id
    JOIN doctors d ON d.doctor_id = r.doctor_id JOIN users du ON du.user_id = d.user_id
    JOIN departments dep ON dep.department_id = d.department_id`;

// Patient: own records.  Doctor: ?patient_id= (full history of that patient) or all records written by the doctor.
router.get('/', asyncHandler(async (req, res) => {
  const where = [];
  const params = [];
  if (req.user.role === 'patient') {
    where.push('r.patient_id = ?'); params.push(req.user.patientId);
  } else if (req.query.patient_id) {
    where.push('r.patient_id = ?'); params.push(req.query.patient_id);
  } else {
    where.push('r.doctor_id = ?'); params.push(req.user.doctorId);
  }
  const [rows] = await pool.query(`${RECORD_SELECT} WHERE ${where.join(' AND ')} ORDER BY r.consultation_date DESC, r.record_id DESC LIMIT 200`, params);
  res.json(rows);
}));

// Consult Patient -> save diagnosis & prescription, finish the consultation
router.post('/', authorize('doctor'), asyncHandler(async (req, res) => {
  const { appointment_id, diagnosis, prescription, notes } = req.body;
  if (!diagnosis || !String(diagnosis).trim()) throw new HttpError(400, 'Diagnosis is required');

  const [[appt]] = await pool.query(
    `SELECT a.appointment_id, a.patient_id, a.doctor_id, a.appointment_date, q.queue_id, q.queue_status
       FROM appointments a JOIN queue q ON q.appointment_id = a.appointment_id WHERE a.appointment_id = ?`,
    [appointment_id]
  );
  if (!appt) throw new HttpError(404, 'Appointment not found');
  if (appt.doctor_id !== req.user.doctorId) throw new HttpError(403, 'This is not your patient');
  if (appt.queue_status !== 'in_consultation') throw new HttpError(409, 'Call the patient into consultation before saving the record');

  const entry = await qs.loadEntry(pool, appt.queue_id);
  const conn = await pool.getConnection();
  let recordId;
  try {
    await conn.beginTransaction();
    const [r] = await conn.query(
      `INSERT INTO medical_records (patient_id, doctor_id, appointment_id, diagnosis, prescription, notes, consultation_date)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [appt.patient_id, appt.doctor_id, appt.appointment_id, String(diagnosis).trim(), prescription || null, notes || null, appt.appointment_date]
    );
    recordId = r.insertId;
    await qs.markCompleted(conn, entry);
    await conn.commit();
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
  await qs.recalcQueue(pool, appt.doctor_id, appt.appointment_date);
  await qs.notifyNextInLine(pool, appt.doctor_id, appt.appointment_date);
  await notifyPatient(pool, appt.patient_id, `Your consultation record for ${prettyDate(appt.appointment_date)} is now available in Medical Records.`, 'record', { recordId });
  res.status(201).json({ record_id: recordId, message: 'Consultation completed and record saved' });
}));

// Update Medical Records
router.put('/:id', authorize('doctor'), asyncHandler(async (req, res) => {
  const { diagnosis, prescription, notes } = req.body;
  if (!diagnosis || !String(diagnosis).trim()) throw new HttpError(400, 'Diagnosis is required');
  const [[rec]] = await pool.query('SELECT record_id, doctor_id, patient_id, consultation_date FROM medical_records WHERE record_id = ?', [req.params.id]);
  if (!rec) throw new HttpError(404, 'Record not found');
  if (rec.doctor_id !== req.user.doctorId) throw new HttpError(403, 'Only the doctor who created this record can edit it');
  await pool.query('UPDATE medical_records SET diagnosis = ?, prescription = ?, notes = ? WHERE record_id = ?', [String(diagnosis).trim(), prescription || null, notes || null, rec.record_id]);
  await notifyPatient(pool, rec.patient_id, `Your medical record of ${prettyDate(rec.consultation_date)} was updated by your doctor.`, 'record', { recordId: rec.record_id });
  res.json({ message: 'Record updated' });
}));

module.exports = router;
