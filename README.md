# Smart Hospital Appointment and Queue Management System

A web-based system that centrally manages **appointments, doctor schedules, consultation queues, patient records and hospital operations** – built exactly to the project review presentation.

| Layer | Technology |
|---|---|
| Frontend framework | **React.js** (Vite, React Router) |
| UI framework | **Bootstrap 5** + Bootstrap Icons |
| Backend framework | **Node.js** (Express) |
| Database | **MySQL 8** |
| Language | **JavaScript** |
| Development tool | **VS Code** |

---

## 1. How the project maps to the review PPT

| PPT slide | What was in it | Where it is in the project |
|---|---|---|
| 2 – Problem identification | Manual booking, conflicts, long waits, no queue transparency, manual records, no admin insight | Conflict-proof booking (`appointmentService.js` + unique `active_slot` in MySQL), live queue (`queueService.js`, Queue Status screen), digital records, Reports & Analytics |
| 3 – Framework selection | React, Node.js, MySQL, JavaScript, Bootstrap, VS Code | Exactly this stack |
| 4 – ER diagram | DEPARTMENT, DOCTOR, DOCTOR_SCHEDULE, PATIENT, APPOINTMENT, QUEUE, MEDICAL_RECORD, NOTIFICATION | `database/schema.sql` (same 8 entities, same relationships, same attributes) |
| 5 – Sequence diagram | Login → Select Doctor → Check Availability → Show Slots → Select Slot → Create Appointment → Generate Token → Confirmation + Token | `POST /auth/login` → `GET /doctors` → `GET /doctors/:id/slots` → `POST /appointments` (creates appointment **and** token in one transaction) → Confirmation page |
| 6 – Use-case diagram | 4 actors (Patient, Doctor, Receptionist, Admin) and every use case | See table in section 2 |
| 7 – UI: Login/Registration, Select Role | | `pages/auth/Login.jsx`, `Register.jsx`, `SelectRole.jsx` |
| 8 – UI: Patient Dashboard, Doctor Selection & Booking | | `pages/patient/Dashboard.jsx`, `pages/shared/BookAppointment.jsx` (4-step wizard) |
| 9 – UI: Appointment Confirmation, Queue Status | | `pages/shared/Confirmation.jsx` (+ Download Slip PDF), `pages/patient/QueueStatus.jsx` |

### ER diagram → tables
`departments`, `doctors`, `doctor_schedule`, `patients`, `appointments`, `queue`, `medical_records`, `notifications` (+ supporting tables `users`, `settings`, `password_resets`).
The `name / email / phone` attributes of PATIENT and DOCTOR are stored once in `users` (normalisation, and it is also the login table); the views `v_patients` and `v_doctors` expose them exactly as drawn in the ER diagram.

---

## 2. Use cases → features

| Actor | Use case (from the diagram) | Implemented as |
|---|---|---|
| All | Login, Select Role | Two-step login: credentials → role card. The API issues a token that works only after the role is confirmed |
| Patient | Register | `/register` |
| Patient | Search Doctor / View Doctor Profile | *Find Doctors* page + profile modal |
| Patient | Book Appointment (include Check Doctor Availability) | 4-step wizard: Department → Doctor → Date & Time → Confirm |
| Patient | View / Cancel Appointment (include Manage Appointment) | *My Appointments* |
| Patient | View Queue Status (include Get Queue Status) | *Queue Status* – token, estimated time, people ahead, live queue, auto-refresh every 5 s |
| Patient | View Medical Records | *Medical Records* |
| Patient | Receive Notifications | *Notifications* page + bell badge (+ optional e-mail) |
| Doctor | Manage Schedule / Availability | *My Schedule* (weekly sessions; slots are generated from them) |
| Doctor | View Appointments | *Appointments* |
| Doctor | Manage Queue | *Manage Queue* – call next, call, skip, re-add, complete |
| Doctor | Consult Patient | *Consult Patient* – patient details, history, diagnosis & prescription |
| Doctor | Update Medical Records | *Medical Records* → Update |
| Receptionist | Register Patient (include Send Notification) | *Register Patient* (temporary password generated) |
| Receptionist | Manage Appointments | *Book Appointment* for a patient, *Appointments* (search, cancel) |
| Receptionist | Manage Queue | Same queue screen with a doctor selector + live overview on the dashboard |
| Receptionist | Generate Reports | *Reports* (date range, charts, print, CSV export) |
| Admin | Manage Users (Patients, Doctors, Staff) | *Manage Users* – add, edit, activate/deactivate, reset password, edit a doctor's schedule |
| Admin | Manage Departments & Specializations | *Departments* |
| Admin | View Reports & Analytics | *Dashboard* + *Reports & Analytics* |
| Admin | System Settings | *System Settings* – hospital name, slot length, average consultation time, booking window |

---

## 3. Getting started

**Prerequisites:** Node.js 18+ and MySQL 8+ (MySQL Workbench is optional).

```bash
# 1. Backend
cd backend
cp .env.example .env          # Windows: copy .env.example .env   -> then put your MySQL password in .env
npm install
npm run db:init               # creates the smart_hospital database, tables and demo data
npm run dev                   # API on http://localhost:5000

# 2. Frontend (new terminal)
cd frontend
npm install
npm run dev                   # App on http://localhost:5173
```

*No Node setup for the database?* You can also import `database/schema.sql` and then `database/seed.sql` in MySQL Workbench.

**Single-server / production style:** `cd frontend && npm run build`, then `cd backend && npm start` – the API also serves the built React app on http://localhost:5000.

### Demo accounts (password for all: `Password@123`)

| Role | Email |
|---|---|
| Patient | `ramesh@example.com` (also `ravi@…`, `meena@…`, `suresh@example.com`) |
| Doctor | `arun.kumar@smarthospital.com` (Cardiology – has a live queue today) |
| Receptionist | `reception@smarthospital.com` |
| Admin | `admin@smarthospital.com` |

The seed data creates today's live queue for Dr. Arun Kumar: token 1 in consultation, tokens 2–4 waiting. **Ramesh holds token 4 with 3 people ahead** – the same situation as the Queue Status screen in the PPT.
`npm run db:reset` rebuilds everything (dates in the demo data are relative to "today").

### Suggested demo for the review
1. Login as **Ramesh** → Select Role → Dashboard → **Queue Status** (token 4, 3 ahead, estimated time).
2. **Book Appointment** → Cardiology → Dr. Arun Kumar → pick a slot → Confirm → token + **Download Slip**.
3. Log out, login as **Dr. Arun Kumar** → *Consult Patient* → save diagnosis (token 1 completed) → *Manage Queue* → **Call next patient**.
4. Back as Ramesh → Queue Status now shows fewer people ahead; *Notifications* shows "you are next".
5. **Receptionist** → Register Patient → Book for that patient → Reports.
6. **Admin** → Users, Departments, Settings, Analytics.

---

## 4. Design decisions worth explaining in the review

* **No double booking.** Booking runs in one DB transaction that locks the doctor row; additionally `appointments.active_slot` is a UNIQUE generated column, so MySQL itself rejects a second active appointment for the same doctor/date/time. (`npm run test:api` fires 6 parallel bookings for one slot – exactly one wins.)
* **Token = queue entry.** A token is generated together with the appointment. Tokens restart daily for every doctor and are never re-used after a cancellation.
* **Queue order** = patient in consultation first, then waiting patients by appointment time (token number breaks ties). `queue.position` is re-calculated after every change.
* **Estimated waiting time** = people ahead × average consultation time (range shown as *(n-1)×avg – n×avg*). Once the doctor has finished 3 consultations that day, the real average replaces the admin setting.
* **Privacy.** Patients see other patients' names abbreviated (e.g. "Ravi K.") in the live queue; medical records are visible only to the patient and doctors (receptionist/admin are blocked by the API).
* **Security.** bcrypt password hashes, JWT, role-based route guards on both API and UI, parameterised SQL everywhere, deactivated accounts are rejected on every request.
* **Real-time** is implemented with 5-second polling – simple and reliable; WebSockets (Socket.IO) are listed under future scope.

---

## 5. Project structure

```
smart-hospital/
├── database/
│   ├── schema.sql            tables, keys, views (ER diagram)
│   └── seed.sql              demo departments, doctors, patients, queue, history
├── backend/                  Node.js + Express REST API
│   ├── scripts/              initDb.js (db:init / db:reset), smokeTest.js (64 API checks)
│   └── src/
│       ├── config/db.js
│       ├── middleware/       auth (JWT + roles), error handler
│       ├── routes/           auth, departments, doctors, schedule, appointments, queue,
│       │                     records, notifications, patients, admin, settings, reports
│       ├── services/         appointmentService, queueService, slotService
│       └── utils/            date helpers, notifications, optional mailer
└── frontend/                 React + Vite + Bootstrap
    └── src/
        ├── api/ context/ components/ utils/
        └── pages/            auth, patient, doctor, receptionist, admin, shared
```

## 6. API overview (`/api`)

| Area | Endpoints |
|---|---|
| Auth | `POST /auth/register` · `/auth/login` · `/auth/select-role` · `/auth/forgot-password` · `/auth/reset-password` · `GET /auth/me` · `PUT /auth/profile` · `PUT /auth/password` |
| Catalogue | `GET /departments` · `GET /doctors?department_id&q` · `GET /doctors/:id` · `GET /doctors/:id/slots?date=` |
| Appointments | `POST /appointments` · `GET /appointments` · `GET /appointments/:id` · `PATCH /appointments/:id/cancel` |
| Queue | `GET /queue/my` · `GET /queue/overview` · `GET /queue/doctor/:id` · `POST /queue/doctor/:id/call-next` · `POST /queue/:id/call｜complete｜skip｜requeue` |
| Records | `GET /records` · `POST /records` · `PUT /records/:id` |
| Schedule | `GET｜POST /schedule` · `PUT｜DELETE /schedule/:id` |
| Notifications | `GET /notifications` · `GET /notifications/unread-count` · `PATCH /notifications/read-all` · `PATCH /notifications/:id/read` |
| Patients | `GET /patients?q=` · `POST /patients` (walk-in registration) |
| Admin | `GET｜POST /admin/users` · `PUT /admin/users/:id` · `PATCH /admin/users/:id/status` · `POST /admin/users/:id/reset-password` · `GET｜PUT /settings` · `GET /reports/summary` · `GET /reports/appointments` |

## 7. Testing
```bash
cd backend
npm run db:reset && npm start      # terminal 1
npm run test:api                   # terminal 2  -> 64 end-to-end API checks
```

## 8. Limitations and future scope
* SMS / WhatsApp notifications need a gateway (Twilio, MSG91); e-mail works when `SMTP_*` is set in `backend/.env`.
* Live queue uses polling; Socket.IO can push updates instantly.
* Online payments, insurance, lab and pharmacy modules, and a mobile app are natural extensions.
