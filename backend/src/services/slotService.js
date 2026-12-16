const { weekdayName, toMinutes, fromMinutes, nowMinutes, todayStr } = require('../utils/datetime');

const DEFAULTS = {
  hospital_name: 'Smart Hospital',
  slot_duration_minutes: 15,
  avg_consultation_minutes: 10,
  max_advance_days: 30,
};

async function getSettings(db) {
  const [rows] = await db.query('SELECT setting_key, setting_value FROM settings');
  const s = { ...DEFAULTS };
  rows.forEach((r) => {
    s[r.setting_key] = r.setting_key === 'hospital_name' ? r.setting_value : Number(r.setting_value);
  });
  return s;
}

/**
 * Builds the slot list for one doctor on one date from doctor_schedule.
 * Each slot: { time:'09:00', booked:bool, past:bool, available:bool }
 * `db` can be the pool or a transaction connection.
 */
async function generateSlots(db, doctorId, date, settings) {
  const cfg = settings || (await getSettings(db));
  const [sessions] = await db.query(
    `SELECT TIME_FORMAT(start_time, '%H:%i') AS start_time, TIME_FORMAT(end_time, '%H:%i') AS end_time
       FROM doctor_schedule WHERE doctor_id = ? AND day = ? ORDER BY start_time`,
    [doctorId, weekdayName(date)]
  );
  const [bookedRows] = await db.query(
    `SELECT TIME_FORMAT(appointment_time, '%H:%i') AS t FROM appointments
      WHERE doctor_id = ? AND appointment_date = ? AND status <> 'cancelled'`,
    [doctorId, date]
  );
  const booked = new Set(bookedRows.map((r) => r.t));
  const isToday = date === todayStr();
  const now = nowMinutes();
  const step = cfg.slot_duration_minutes;

  const slots = [];
  sessions.forEach((s) => {
    const end = toMinutes(s.end_time);
    for (let m = toMinutes(s.start_time); m + step <= end; m += step) {
      const time = fromMinutes(m);
      const isBooked = booked.has(time);
      const past = isToday && m <= now;
      slots.push({ time, booked: isBooked, past, available: !isBooked && !past });
    }
  });
  return slots;
}

module.exports = { getSettings, generateSlots };
