/**
 * End-to-end API check.  Run with the API already started and a freshly seeded database:
 *   npm run db:reset && npm start      (terminal 1)
 *   npm run test:api                   (terminal 2)
 */
const BASE = process.env.API_URL || 'http://localhost:5000/api';
let passed = 0;
let failed = 0;

async function call(method, path, body, token) {
  const res = await fetch(BASE + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  let data = null;
  try { data = await res.json(); } catch { /* empty */ }
  return { status: res.status, data };
}
function check(name, cond, extra = '') {
  if (cond) { passed += 1; console.log(`  PASS  ${name}`); } else { failed += 1; console.log(`  FAIL  ${name} ${extra}`); }
}
async function login(email, role, password = 'Password@123') {
  const a = await call('POST', '/auth/login', { email, password });
  if (a.status !== 200) return { error: a };
  const b = await call('POST', '/auth/select-role', { role }, a.data.token);
  return { token: b.data.token, user: b.data.user, pending: a.data.token };
}
const pad = (n) => String(n).padStart(2, '0');
const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
function nextWorkingDate() { // tomorrow, skipping Sunday (seed doctors work Mon-Sat)
  const d = new Date(); d.setDate(d.getDate() + 1);
  if (d.getDay() === 0) d.setDate(d.getDate() + 1);
  return ymd(d);
}

(async () => {
  console.log('\n[1] Authentication (Login -> Select Role)');
  let r = await call('POST', '/auth/login', { email: 'ramesh@example.com', password: 'wrong' });
  check('wrong password rejected (401)', r.status === 401);
  const ramesh = await login('ramesh@example.com', 'patient');
  check('patient login + select role', !!ramesh.token && ramesh.user.roleConfirmed);
  r = await call('GET', '/appointments', null, ramesh.pending);
  check('pending (role not selected) token blocked (403)', r.status === 403);
  r = await call('POST', '/auth/select-role', { role: 'admin' }, ramesh.pending);
  check('selecting a role the account does not have is refused (403)', r.status === 403);
  r = await call('GET', '/appointments');
  check('no token -> 401', r.status === 401);

  console.log('\n[2] Doctors, departments and slots');
  r = await call('GET', '/departments', null, ramesh.token);
  check('6 departments', r.data.length === 6);
  r = await call('GET', '/doctors?department_id=1', null, ramesh.token);
  check('2 cardiologists with schedules', r.data.length === 2 && r.data[0].schedule.length > 0);
  r = await call('GET', '/doctors?q=arun', null, ramesh.token);
  check('doctor search by name', r.data.length === 1 && r.data[0].name === 'Dr. Arun Kumar');
  const date = nextWorkingDate();
  r = await call('GET', `/doctors/1/slots?date=${date}`, null, ramesh.token);
  check('slots generated for a working day', r.data.slots.length > 10 && r.data.slots[0].available, JSON.stringify(r.data).slice(0, 120));
  const slotTime = r.data.slots[2].time;
  const sundayDate = (() => { const d = new Date(); d.setDate(d.getDate() + ((7 - d.getDay()) % 7 || 7)); return ymd(d); })();
  r = await call('GET', `/doctors/1/slots?date=${sundayDate}`, null, ramesh.token);
  check('no slots on a day the doctor is off', r.data.slots.length === 0 && !!r.data.message);

  console.log('\n[3] Booking + token generation');
  r = await call('POST', '/appointments', { doctor_id: 1, appointment_date: date, appointment_time: slotTime, reason: 'Test' }, ramesh.token);
  check('appointment booked (201) with token 1', r.status === 201 && r.data.token_number === 1, JSON.stringify(r.data));
  const apptId = r.data.appointment_id;
  const ravi = await login('ravi@example.com', 'patient');
  r = await call('POST', '/appointments', { doctor_id: 1, appointment_date: date, appointment_time: slotTime }, ravi.token);
  check('same slot cannot be double-booked (409)', r.status === 409, JSON.stringify(r.data));
  r = await call('POST', '/appointments', { doctor_id: 1, appointment_date: date, appointment_time: '03:00' }, ravi.token);
  check('time outside doctor schedule rejected (400)', r.status === 400);
  r = await call('POST', '/appointments', { doctor_id: 1, appointment_date: '2020-01-01', appointment_time: slotTime }, ravi.token);
  check('past date rejected (400)', r.status === 400);
  r = await call('POST', '/appointments', { doctor_id: 2, appointment_date: date, appointment_time: slotTime }, ramesh.token);
  check('same patient, same time, other doctor -> conflict (409) or ok', r.status === 409 || r.status === 400 || r.status === 201);
  if (r.status === 201) await call('PATCH', `/appointments/${r.data.appointment_id}/cancel`, null, ramesh.token);

  // parallel booking race: 6 patients-requests for one slot => exactly one winner
  const slot2 = (await call('GET', `/doctors/1/slots?date=${date}`, null, ravi.token)).data.slots[5].time;
  const tokens = [ravi.token, (await login('meena@example.com', 'patient')).token, (await login('suresh@example.com', 'patient')).token];
  const race = await Promise.all([...tokens, ...tokens].map((t) => call('POST', '/appointments', { doctor_id: 1, appointment_date: date, appointment_time: slot2 }, t)));
  check('race: exactly one of 6 parallel bookings wins', race.filter((x) => x.status === 201).length === 1, race.map((x) => x.status).join(','));

  console.log('\n[4] Cancel + re-book freed slot');
  r = await call('PATCH', `/appointments/${apptId}/cancel`, null, ravi.token);
  check("another patient cannot cancel someone else's appointment (403)", r.status === 403);
  r = await call('PATCH', `/appointments/${apptId}/cancel`, null, ramesh.token);
  check('patient cancels own appointment', r.status === 200 && r.data.status === 'cancelled');
  r = await call('POST', '/appointments', { doctor_id: 1, appointment_date: date, appointment_time: slotTime }, ravi.token);
  check('cancelled slot can be booked again; token never reused', r.status === 201 && r.data.token_number >= 3, JSON.stringify(r.data));

  console.log('\n[5] Live queue (today, seeded: token 4 = Ramesh)');
  r = await call('GET', '/queue/my', null, ramesh.token);
  const st = r.data.status;
  check('Ramesh: token 4, 3 people ahead, now serving 1', st.token_number === 4 && st.people_ahead === 3 && st.now_serving_token === 1, JSON.stringify(st).slice(0, 200));
  check('ETA range shown', st.eta_max === 30 && st.eta_min === 20, `${st.eta_min}-${st.eta_max}`);
  check('other patients names are masked', st.live_queue.some((x) => x.patient_name === 'Ravi K.') && st.live_queue.some((x) => x.is_me));

  console.log('\n[6] Doctor: manage queue and consult');
  const arun = await login('arun.kumar@smarthospital.com', 'doctor');
  const today = ymd(new Date());
  r = await call('GET', `/queue/doctor/1?date=${today}`, null, arun.token);
  check('doctor sees own queue', r.data.summary.in_consultation === 1 && r.data.summary.waiting === 3);
  r = await call('POST', '/queue/doctor/1/call-next', {}, arun.token);
  check('cannot call next while someone is in consultation (409)', r.status === 409);
  const cur = (await call('GET', `/queue/doctor/1?date=${today}`, null, arun.token)).data.summary.current;
  r = await call('POST', '/records', { appointment_id: cur.appointment_id, diagnosis: 'Viral fever', prescription: 'Paracetamol 500 mg', notes: 'Rest' }, arun.token);
  check('consultation saved -> record created, token completed', r.status === 201, JSON.stringify(r.data));
  r = await call('POST', '/queue/doctor/1/call-next', {}, arun.token);
  check('call next -> token 2 in consultation', r.status === 200 && r.data.summary.current.token_number === 2, JSON.stringify(r.data).slice(0, 150));
  r = await call('GET', '/queue/my', null, ramesh.token);
  check('Ramesh now has 2 ahead', r.data.status.people_ahead === 2, JSON.stringify(r.data.status).slice(0, 200));
  const q = (await call('GET', `/queue/doctor/1?date=${today}`, null, arun.token)).data;
  const t3 = q.entries.find((e) => e.token_number === 3);
  r = await call('POST', `/queue/${t3.queue_id}/skip`, null, arun.token);
  check('skip a waiting patient', r.status === 200);
  r = await call('POST', `/queue/${t3.queue_id}/requeue`, null, arun.token);
  check('re-add skipped patient', r.status === 200);
  r = await call('GET', '/records?patient_id=2', null, arun.token);
  check('doctor reads patient history', r.data.length >= 1 && r.data[0].diagnosis === 'Viral fever');
  r = await call('PUT', `/records/${r.data[0].record_id}`, { diagnosis: 'Viral fever (updated)', prescription: 'Paracetamol' }, arun.token);
  check('doctor updates a record', r.status === 200);
  r = await call('GET', '/records', null, ravi.token);
  check('patient sees own records', r.data.length >= 1 && r.data[0].patient_id === 2);
  r = await call('GET', '/notifications/unread-count', null, ravi.token);
  check('patient received notifications', r.data.count >= 2, JSON.stringify(r.data));

  console.log('\n[7] Doctor schedule');
  r = await call('POST', '/schedule', { day: 'Sunday', start_time: '10:00', end_time: '12:00' }, arun.token);
  check('doctor adds Sunday session', r.status === 201);
  const sid = r.data.schedule_id;
  r = await call('POST', '/schedule', { day: 'Sunday', start_time: '11:00', end_time: '13:00' }, arun.token);
  check('overlapping session refused (409)', r.status === 409);
  r = await call('GET', `/doctors/1/slots?date=${sundayDate}`, null, ramesh.token);
  check('new Sunday slots appear for patients', r.data.slots.length > 0);
  r = await call('DELETE', `/schedule/${sid}`, null, arun.token);
  check('doctor removes session', r.status === 200);

  console.log('\n[8] Receptionist');
  const rec = await login('reception@smarthospital.com', 'receptionist');
  r = await call('POST', '/patients', { name: 'Walk In Patient', email: 'walkin@example.com', phone: '9123456789', gender: 'Male' }, rec.token);
  check('register walk-in patient (temp password returned)', r.status === 201 && !!r.data.temp_password, JSON.stringify(r.data));
  const walkId = r.data.patient_id;
  const slot3 = (await call('GET', `/doctors/6/slots?date=${date}`, null, rec.token)).data.slots[1].time;
  r = await call('POST', '/appointments', { doctor_id: 6, patient_id: walkId, appointment_date: date, appointment_time: slot3 }, rec.token);
  check('receptionist books for the patient', r.status === 201 && r.data.patient_id === walkId);
  r = await call('GET', '/queue/overview', null, rec.token);
  check('queue overview lists every doctor', r.data.doctors.length === 8);
  r = await call('GET', '/records', null, rec.token);
  check('receptionist cannot read medical records (403)', r.status === 403);
  r = await call('GET', '/patients?q=walk', null, rec.token);
  check('patient search', r.data.length === 1);
  r = await call('GET', '/reports/summary', null, rec.token);
  check('receptionist can generate reports', r.status === 200 && r.data.totals.total > 20);

  console.log('\n[9] Admin');
  const admin = await login('admin@smarthospital.com', 'admin');
  r = await call('GET', '/reports/summary', null, ramesh.token);
  check('patient cannot open reports (403)', r.status === 403);
  r = await call('GET', '/reports/summary', null, admin.token);
  check('summary has charts data', r.data.by_day.length === 30 && r.data.by_department.length === 6 && r.data.users.doctor === 8, JSON.stringify(r.data.users));
  r = await call('POST', '/admin/users', { name: 'Dr. New Doc', email: 'newdoc@smarthospital.com', role: 'doctor', password: 'Password@123', department_id: 3, specialization: 'Spine Surgeon' }, admin.token);
  check('admin creates a doctor', r.status === 201);
  const newDocUser = r.data.user_id;
  r = await call('GET', '/admin/users?role=doctor', null, admin.token);
  check('9 doctors listed', r.data.length === 9);
  r = await call('PATCH', `/admin/users/${newDocUser}/status`, { is_active: false }, admin.token);
  check('admin deactivates user', r.status === 200);
  r = await call('POST', '/auth/login', { email: 'newdoc@smarthospital.com', password: 'Password@123' });
  check('deactivated user cannot log in (403)', r.status === 403);
  r = await call('POST', '/departments', { department_name: 'ENT', icon: '👂' }, admin.token);
  check('admin adds department', r.status === 201);
  const depId = r.data.department_id;
  r = await call('DELETE', '/departments/1', null, admin.token);
  check('department with doctors cannot be deleted (409)', r.status === 409);
  r = await call('DELETE', `/departments/${depId}`, null, admin.token);
  check('empty department deleted', r.status === 200);
  r = await call('PUT', '/settings', { hospital_name: 'Smart Hospital', slot_duration_minutes: 20, avg_consultation_minutes: 12, max_advance_days: 45 }, admin.token);
  check('settings saved', r.status === 200 && r.data.settings.slot_duration_minutes === 20);
  r = await call('GET', `/doctors/1/slots?date=${date}`, null, ramesh.token);
  check('new slot length applied to slots', r.data.slot_minutes === 20);
  r = await call('PUT', '/settings', { hospital_name: 'Smart Hospital', slot_duration_minutes: 0, avg_consultation_minutes: 12, max_advance_days: 45 }, admin.token);
  check('invalid setting refused (400)', r.status === 400);
  await call('PUT', '/settings', { hospital_name: 'Smart Hospital', slot_duration_minutes: 15, avg_consultation_minutes: 10, max_advance_days: 30 }, admin.token);

  console.log('\n[10] Register / profile / password reset');
  r = await call('POST', '/auth/register', { name: 'New Patient', email: 'newpatient@example.com', phone: '9000011111', password: 'Secret@123', date_of_birth: '2000-02-02', gender: 'Female' });
  check('patient self-registration', r.status === 201);
  r = await call('POST', '/auth/register', { name: 'New Patient', email: 'newpatient@example.com', password: 'Secret@123' });
  check('duplicate email refused (409)', r.status === 409);
  r = await call('POST', '/auth/register', { name: 'X', email: 'bad', password: '1' });
  check('validation errors (400)', r.status === 400);
  const np = await login('newpatient@example.com', 'patient', 'Secret@123');
  r = await call('PUT', '/auth/password', { current_password: 'Secret@123', new_password: 'Changed@123' }, np.token);
  check('change password', r.status === 200);
  r = await call('POST', '/auth/forgot-password', { email: 'newpatient@example.com' });
  check('forgot password returns dev link', !!r.data.dev_reset_link);
  const tok = new URL(r.data.dev_reset_link).searchParams.get('token');
  r = await call('POST', '/auth/reset-password', { token: tok, password: 'Reset@1234' });
  check('reset password with token', r.status === 200);
  r = await call('POST', '/auth/reset-password', { token: tok, password: 'Reset@1234' });
  check('reset token is single-use (400)', r.status === 400);
  const again = await login('newpatient@example.com', 'patient', 'Reset@1234');
  check('login with the new password', !!again.token);
  r = await call('GET', '/auth/me', null, again.token);
  check('/auth/me returns patient details', r.data.gender === 'Female' && r.data.role === 'patient');

  console.log(`\nResult: ${passed} passed, ${failed} failed`);
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
