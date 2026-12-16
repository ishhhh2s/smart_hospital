-- =====================================================================
--  Demo data.  Every demo account uses the password:  Password@123
-- =====================================================================
USE smart_hospital;

INSERT INTO settings (setting_key, setting_value, description) VALUES
 ('hospital_name',            'Smart Hospital', 'Name shown on slips and confirmation pages'),
 ('slot_duration_minutes',    '15',             'Length of one appointment slot'),
 ('avg_consultation_minutes', '10',             'Default consultation time used for waiting-time estimates'),
 ('max_advance_days',         '30',             'How many days ahead a patient may book');

INSERT INTO departments (department_id, department_name, description, icon) VALUES
 (1, 'Cardiology',       'Heart and blood-vessel care',           '❤️'),
 (2, 'Neurology',        'Brain, spine and nervous system',       '🧠'),
 (3, 'Orthopedics',      'Bones, joints and muscles',             '🦴'),
 (4, 'Pediatrics',       'Health care for infants and children',  '👶'),
 (5, 'Dermatology',      'Skin, hair and nail care',              '🧴'),
 (6, 'General Medicine', 'Primary care and general check-ups',    '🩺');

-- password for all = Password@123
SET @pw = '$2b$10$By07JS2D40JRS4uRW18zmugb8ITe3bLCdKA2Il.45XTc7iyD8KwUa';

INSERT INTO users (user_id, name, email, phone, password_hash, role) VALUES
 (1,  'Admin',                  'admin@smarthospital.com',        '9000000001', @pw, 'admin'),
 (2,  'Kavitha R',              'reception@smarthospital.com',    '9000000002', @pw, 'receptionist'),
 (3,  'Dr. Arun Kumar',         'arun.kumar@smarthospital.com',   '9000000003', @pw, 'doctor'),
 (4,  'Dr. Meenakshi Sundaram', 'meenakshi@smarthospital.com',    '9000000004', @pw, 'doctor'),
 (5,  'Dr. Karthik Raja',       'karthik@smarthospital.com',      '9000000005', @pw, 'doctor'),
 (6,  'Dr. Lakshmi Priya',      'lakshmi@smarthospital.com',      '9000000006', @pw, 'doctor'),
 (7,  'Dr. Sanjay Venkat',      'sanjay@smarthospital.com',       '9000000007', @pw, 'doctor'),
 (8,  'Dr. Anitha Rajan',       'anitha@smarthospital.com',       '9000000008', @pw, 'doctor'),
 (9,  'Dr. Suresh Babu',        'suresh.babu@smarthospital.com',  '9000000009', @pw, 'doctor'),
 (10, 'Dr. Divya Bharathi',     'divya@smarthospital.com',        '9000000010', @pw, 'doctor'),
 (11, 'Ramesh',                 'ramesh@example.com',             '9876543210', @pw, 'patient'),
 (12, 'Ravi Kumar',             'ravi@example.com',               '9876543211', @pw, 'patient'),
 (13, 'Meena S',                'meena@example.com',              '9876543212', @pw, 'patient'),
 (14, 'Suresh T',               'suresh@example.com',             '9876543213', @pw, 'patient');

INSERT INTO doctors (doctor_id, user_id, department_id, specialization, qualification, experience_years, bio) VALUES
 (1, 3,  1, 'Cardiologist',       'MBBS, MD (Cardiology)',        14, 'Senior consultant cardiologist focusing on hypertension, heart failure and preventive cardiology.'),
 (2, 4,  2, 'Neurologist',        'MBBS, DM (Neurology)',         12, 'Treats migraine, epilepsy, stroke recovery and neuro-degenerative disorders.'),
 (3, 5,  3, 'Orthopedic Surgeon', 'MBBS, MS (Orthopedics)',       10, 'Specialises in joint replacement, sports injuries and fracture care.'),
 (4, 6,  4, 'Pediatrician',       'MBBS, MD (Pediatrics)',         9, 'Child health, vaccination, growth and development monitoring.'),
 (5, 7,  5, 'Dermatologist',      'MBBS, MD (Dermatology)',        8, 'Acne, allergies, hair loss and cosmetic dermatology.'),
 (6, 8,  6, 'General Physician',  'MBBS, MD (General Medicine)',  11, 'Primary care, fever, diabetes and lifestyle-disease management.'),
 (7, 9,  6, 'General Physician',  'MBBS',                          6, 'Family medicine and routine health check-ups.'),
 (8, 10, 1, 'Cardiologist',       'MBBS, DNB (Cardiology)',        7, 'Non-invasive cardiology, ECG and echocardiography.');

INSERT INTO patients (patient_id, user_id, date_of_birth, gender, address) VALUES
 (1, 11, '1995-03-14', 'Male',   'Rajapalayam, Tamil Nadu'),
 (2, 12, '1988-07-21', 'Male',   'Sivakasi, Tamil Nadu'),
 (3, 13, '1992-11-05', 'Female', 'Virudhunagar, Tamil Nadu'),
 (4, 14, '1979-01-30', 'Male',   'Madurai, Tamil Nadu');

-- Weekly schedules: every doctor Mon-Sat mornings; some also evenings; Dr. Anitha also Sunday
INSERT INTO doctor_schedule (doctor_id, day, start_time, end_time)
SELECT d.doctor_id, w.day, '09:00:00', '13:00:00'
FROM doctors d
CROSS JOIN (SELECT 'Monday' AS day UNION ALL SELECT 'Tuesday' UNION ALL SELECT 'Wednesday'
            UNION ALL SELECT 'Thursday' UNION ALL SELECT 'Friday' UNION ALL SELECT 'Saturday') w;

INSERT INTO doctor_schedule (doctor_id, day, start_time, end_time)
SELECT d.doctor_id, w.day, '16:00:00', '19:00:00'
FROM doctors d
CROSS JOIN (SELECT 'Monday' AS day UNION ALL SELECT 'Wednesday' UNION ALL SELECT 'Friday') w
WHERE d.doctor_id IN (1, 4, 6, 7);

INSERT INTO doctor_schedule (doctor_id, day, start_time, end_time) VALUES (6, 'Sunday', '10:00:00', '13:00:00');

-- ---------------------------------------------------------------------
-- Today's live queue for Dr. Arun Kumar (so the Queue screens have data)
-- Ramesh (patient 1) holds token 4 with 3 people ahead.
-- ---------------------------------------------------------------------
INSERT INTO appointments (appointment_id, patient_id, doctor_id, appointment_date, appointment_time, status, reason) VALUES
 (1, 2, 1, CURDATE(), '09:00:00', 'confirmed', 'Chest discomfort'),
 (2, 3, 1, CURDATE(), '09:15:00', 'confirmed', 'Routine BP check'),
 (3, 4, 1, CURDATE(), '09:30:00', 'confirmed', 'Follow-up consultation'),
 (4, 1, 1, CURDATE(), '09:45:00', 'confirmed', 'Regular heart check-up');

INSERT INTO queue (appointment_id, token_number, queue_status, position, called_at) VALUES
 (1, 1, 'in_consultation', 1, NOW() - INTERVAL 5 MINUTE),
 (2, 2, 'waiting',         2, NULL),
 (3, 3, 'waiting',         3, NULL),
 (4, 4, 'waiting',         4, NULL);

-- ---------------------------------------------------------------------
-- History for the last 10 days (drives reports, analytics and medical records)
-- ---------------------------------------------------------------------
INSERT INTO appointments (patient_id, doctor_id, appointment_date, appointment_time, status, reason)
SELECT patient_id, doctor_id, DATE_SUB(CURDATE(), INTERVAL days_ago DAY), appt_time, status, reason FROM (
  SELECT 1 AS patient_id, 1 AS doctor_id, 14 AS days_ago, '10:00:00' AS appt_time, 'completed' AS status, 'Blood pressure review' AS reason UNION ALL
  SELECT 1, 6,  9, '09:30:00', 'completed', 'Fever and body ache'    UNION ALL
  SELECT 1, 5,  6, '11:00:00', 'cancelled', 'Skin allergy'           UNION ALL
  SELECT 2, 1,  9, '09:00:00', 'completed', 'Chest pain'             UNION ALL
  SELECT 2, 3,  8, '10:15:00', 'completed', 'Knee pain'              UNION ALL
  SELECT 3, 4,  8, '09:00:00', 'completed', 'Child vaccination'      UNION ALL
  SELECT 3, 2,  7, '10:30:00', 'completed', 'Recurring headache'     UNION ALL
  SELECT 4, 6,  7, '09:15:00', 'completed', 'Diabetes follow-up'     UNION ALL
  SELECT 4, 1,  6, '09:30:00', 'no_show',   'ECG'                    UNION ALL
  SELECT 2, 6,  5, '09:45:00', 'completed', 'Cold and cough'         UNION ALL
  SELECT 3, 5,  5, '10:00:00', 'completed', 'Acne treatment'         UNION ALL
  SELECT 4, 3,  4, '11:30:00', 'cancelled', 'Back pain'              UNION ALL
  SELECT 1, 6,  4, '09:00:00', 'completed', 'Follow-up'              UNION ALL
  SELECT 2, 2,  3, '09:30:00', 'completed', 'Dizziness'              UNION ALL
  SELECT 3, 1,  3, '10:00:00', 'completed', 'Palpitations'           UNION ALL
  SELECT 4, 4,  2, '09:45:00', 'completed', 'Paediatric review'      UNION ALL
  SELECT 1, 3,  2, '10:15:00', 'completed', 'Shoulder pain'          UNION ALL
  SELECT 2, 1,  1, '09:00:00', 'completed', 'Follow-up'              UNION ALL
  SELECT 3, 6,  1, '09:30:00', 'completed', 'Weakness'               UNION ALL
  SELECT 4, 5,  1, '10:00:00', 'no_show',   'Skin rash'
) h;

-- Queue rows for the history (token = order of the day per doctor)
INSERT INTO queue (appointment_id, token_number, queue_status, position, called_at, completed_at)
SELECT a.appointment_id,
       ROW_NUMBER() OVER (PARTITION BY a.doctor_id, a.appointment_date ORDER BY a.appointment_time),
       CASE a.status WHEN 'completed' THEN 'completed' WHEN 'cancelled' THEN 'cancelled' ELSE 'skipped' END,
       NULL,
       CASE WHEN a.status = 'completed' THEN TIMESTAMP(a.appointment_date, a.appointment_time) END,
       CASE WHEN a.status = 'completed'
            THEN TIMESTAMP(a.appointment_date, a.appointment_time) + INTERVAL (6 + a.appointment_id MOD 9) MINUTE END
FROM appointments a
WHERE a.appointment_date < CURDATE();

-- Medical records for the completed visits
INSERT INTO medical_records (patient_id, doctor_id, appointment_id, diagnosis, prescription, notes, consultation_date)
SELECT a.patient_id, a.doctor_id, a.appointment_id,
  CASE a.doctor_id
    WHEN 1 THEN 'Mild hypertension'
    WHEN 2 THEN 'Tension-type headache'
    WHEN 3 THEN 'Musculoskeletal strain'
    WHEN 4 THEN 'Routine paediatric check - healthy'
    WHEN 5 THEN 'Mild acne vulgaris'
    ELSE 'Viral fever'
  END,
  CASE a.doctor_id
    WHEN 1 THEN 'Amlodipine 5 mg - once daily after breakfast (30 days)'
    WHEN 2 THEN 'Paracetamol 500 mg SOS; adequate sleep and hydration'
    WHEN 3 THEN 'Diclofenac gel - apply twice daily; physiotherapy exercises'
    WHEN 4 THEN 'Vitamin D3 drops - once daily; next vaccination due in 3 months'
    WHEN 5 THEN 'Topical adapalene at night; sunscreen SPF 30 in the morning'
    ELSE 'Paracetamol 650 mg thrice daily for 3 days; plenty of fluids'
  END,
  'Review after 2 weeks if symptoms persist.',
  a.appointment_date
FROM appointments a
WHERE a.status = 'completed' AND a.appointment_date < CURDATE();

INSERT INTO notifications (patient_id, record_id, type, message, status) VALUES
 (1, NULL, 'system',      'Welcome to Smart Hospital! You can now book appointments and track your queue online.', 'read'),
 (1, NULL, 'appointment', 'Your appointment with Dr. Arun Kumar today at 09:45 AM is confirmed. Token number: 4.',   'unread'),
 (1, NULL, 'queue',       'Live queue is running for Dr. Arun Kumar. Please be in the waiting area 15 minutes early.', 'unread');
