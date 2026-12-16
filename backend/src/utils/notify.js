const { sendMail } = require('./mailer');

/**
 * Stores an in-app notification for a patient and (optionally) e-mails it.
 * Never throws – a notification failure must not break the main action.
 */
async function notifyPatient(db, patientId, message, type = 'system', { recordId = null, email = false } = {}) {
  try {
    await db.query('INSERT INTO notifications (patient_id, record_id, type, message) VALUES (?, ?, ?, ?)', [
      patientId,
      recordId,
      type,
      String(message).slice(0, 255),
    ]);
    if (email) {
      const [[row]] = await db.query(
        'SELECT u.email FROM patients p JOIN users u ON u.user_id = p.user_id WHERE p.patient_id = ?',
        [patientId]
      );
      if (row) sendMail(row.email, 'Smart Hospital - Notification', message); // fire and forget
    }
  } catch (err) {
    console.error('notifyPatient failed:', err.message);
  }
}

module.exports = { notifyPatient };
