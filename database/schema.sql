-- =====================================================================
--  Smart Hospital Appointment and Queue Management System
--  MySQL 8+ schema  (matches the ER diagram in the project review PPT)
-- =====================================================================
CREATE DATABASE IF NOT EXISTS smart_hospital CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE smart_hospital;

-- ---------------------------------------------------------------------
-- USERS : login identity for every actor (Patient, Doctor, Receptionist, Admin)
-- The ER attributes name / email / phone of PATIENT and DOCTOR are stored here
-- (normalised) and exposed again through the views v_patients / v_doctors below.
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS users (
  user_id       INT AUTO_INCREMENT PRIMARY KEY,
  name          VARCHAR(100) NOT NULL,
  email         VARCHAR(120) NOT NULL UNIQUE,
  phone         VARCHAR(20),
  password_hash VARCHAR(100) NOT NULL,
  role          ENUM('patient','doctor','receptionist','admin') NOT NULL,
  is_active     TINYINT(1) NOT NULL DEFAULT 1,
  created_at    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_users_role (role)
) ENGINE=InnoDB;

-- DEPARTMENT (department_id, department_name)
CREATE TABLE IF NOT EXISTS departments (
  department_id   INT AUTO_INCREMENT PRIMARY KEY,
  department_name VARCHAR(100) NOT NULL UNIQUE,
  description     VARCHAR(255),
  icon            VARCHAR(16) NOT NULL DEFAULT '🩺'
) ENGINE=InnoDB;

-- PATIENT (patient_id, name, email, phone, date_of_birth)
CREATE TABLE IF NOT EXISTS patients (
  patient_id    INT AUTO_INCREMENT PRIMARY KEY,
  user_id       INT NOT NULL UNIQUE,
  date_of_birth DATE,
  gender        ENUM('Male','Female','Other'),
  address       VARCHAR(255),
  CONSTRAINT fk_patient_user FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- DOCTOR (doctor_id, name, specialization, email)  -- DEPARTMENT 1 --has-- M DOCTOR
CREATE TABLE IF NOT EXISTS doctors (
  doctor_id        INT AUTO_INCREMENT PRIMARY KEY,
  user_id          INT NOT NULL UNIQUE,
  department_id    INT NOT NULL,
  specialization   VARCHAR(100) NOT NULL,
  qualification    VARCHAR(150),
  experience_years INT NOT NULL DEFAULT 0,
  bio              TEXT,
  CONSTRAINT fk_doctor_user FOREIGN KEY (user_id)       REFERENCES users(user_id)             ON DELETE CASCADE,
  CONSTRAINT fk_doctor_dept FOREIGN KEY (department_id) REFERENCES departments(department_id)
) ENGINE=InnoDB;

-- DOCTOR_SCHEDULE (schedule_id, day, start_time, end_time)  -- DOCTOR 1 --has-- M SCHEDULE
CREATE TABLE IF NOT EXISTS doctor_schedule (
  schedule_id INT AUTO_INCREMENT PRIMARY KEY,
  doctor_id   INT NOT NULL,
  day         ENUM('Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday') NOT NULL,
  start_time  TIME NOT NULL,
  end_time    TIME NOT NULL,
  CONSTRAINT fk_schedule_doctor FOREIGN KEY (doctor_id) REFERENCES doctors(doctor_id) ON DELETE CASCADE,
  INDEX idx_schedule_doctor_day (doctor_id, day)
) ENGINE=InnoDB;

-- APPOINTMENT (appointment_id, patient_id, doctor_id, appointment_date, appointment_time, status)
-- DOCTOR 1 --books-- M APPOINTMENT.   active_slot makes "two active appointments for the
-- same doctor / date / time" impossible at database level (solves the appointment-conflict problem).
CREATE TABLE IF NOT EXISTS appointments (
  appointment_id   INT AUTO_INCREMENT PRIMARY KEY,
  patient_id       INT NOT NULL,
  doctor_id        INT NOT NULL,
  appointment_date DATE NOT NULL,
  appointment_time TIME NOT NULL,
  status           ENUM('confirmed','completed','cancelled','no_show') NOT NULL DEFAULT 'confirmed',
  reason           VARCHAR(255),
  booked_by        INT NULL,
  created_at       TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  cancelled_at     DATETIME NULL,
  active_slot      VARCHAR(40) GENERATED ALWAYS AS (
                     IF(status = 'cancelled', NULL,
                        CONCAT(doctor_id, '|', appointment_date, '|', appointment_time))
                   ) STORED,
  CONSTRAINT fk_appt_patient FOREIGN KEY (patient_id) REFERENCES patients(patient_id),
  CONSTRAINT fk_appt_doctor  FOREIGN KEY (doctor_id)  REFERENCES doctors(doctor_id),
  UNIQUE KEY uq_active_slot (active_slot),
  INDEX idx_appt_doctor_date (doctor_id, appointment_date),
  INDEX idx_appt_patient (patient_id, appointment_date)
) ENGINE=InnoDB;

-- QUEUE (queue_id, token_number, queue_status, position)  -- APPOINTMENT 1 --generates-- 1 QUEUE
CREATE TABLE IF NOT EXISTS queue (
  queue_id       INT AUTO_INCREMENT PRIMARY KEY,
  appointment_id INT NOT NULL UNIQUE,
  token_number   INT NOT NULL,
  queue_status   ENUM('waiting','in_consultation','completed','skipped','cancelled') NOT NULL DEFAULT 'waiting',
  position       INT NULL,
  called_at      DATETIME NULL,
  completed_at   DATETIME NULL,
  created_at     TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_queue_appt FOREIGN KEY (appointment_id) REFERENCES appointments(appointment_id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- MEDICAL_RECORD (record_id, patient_id, doctor_id, diagnosis, prescription, consultation_date)
-- PATIENT 1 --has-- M MEDICAL_RECORD
CREATE TABLE IF NOT EXISTS medical_records (
  record_id         INT AUTO_INCREMENT PRIMARY KEY,
  patient_id        INT NOT NULL,
  doctor_id         INT NOT NULL,
  appointment_id    INT NULL UNIQUE,
  diagnosis         TEXT NOT NULL,
  prescription      TEXT,
  notes             TEXT,
  consultation_date DATE NOT NULL,
  created_at        TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at        TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_rec_patient FOREIGN KEY (patient_id)     REFERENCES patients(patient_id),
  CONSTRAINT fk_rec_doctor  FOREIGN KEY (doctor_id)      REFERENCES doctors(doctor_id),
  CONSTRAINT fk_rec_appt    FOREIGN KEY (appointment_id) REFERENCES appointments(appointment_id) ON DELETE SET NULL,
  INDEX idx_rec_patient (patient_id, consultation_date)
) ENGINE=InnoDB;

-- NOTIFICATION (notification_id, status, message)
-- PATIENT 1 --receives-- M NOTIFICATION ; MEDICAL_RECORD 1 --created_by-- M NOTIFICATION
CREATE TABLE IF NOT EXISTS notifications (
  notification_id INT AUTO_INCREMENT PRIMARY KEY,
  patient_id      INT NOT NULL,
  record_id       INT NULL,
  type            ENUM('appointment','queue','record','system') NOT NULL DEFAULT 'system',
  message         VARCHAR(255) NOT NULL,
  status          ENUM('unread','read') NOT NULL DEFAULT 'unread',
  created_at      TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_notif_patient FOREIGN KEY (patient_id) REFERENCES patients(patient_id) ON DELETE CASCADE,
  CONSTRAINT fk_notif_record  FOREIGN KEY (record_id)  REFERENCES medical_records(record_id) ON DELETE SET NULL,
  INDEX idx_notif_patient (patient_id, status, created_at)
) ENGINE=InnoDB;

-- System settings (Admin -> System Settings)
CREATE TABLE IF NOT EXISTS settings (
  setting_key   VARCHAR(60) PRIMARY KEY,
  setting_value VARCHAR(255) NOT NULL,
  description   VARCHAR(255)
) ENGINE=InnoDB;

-- Forgot-password support
CREATE TABLE IF NOT EXISTS password_resets (
  reset_id   INT AUTO_INCREMENT PRIMARY KEY,
  user_id    INT NOT NULL,
  token_hash CHAR(64) NOT NULL,
  expires_at DATETIME NOT NULL,
  used       TINYINT(1) NOT NULL DEFAULT 0,
  CONSTRAINT fk_reset_user FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE,
  INDEX idx_reset_token (token_hash)
) ENGINE=InnoDB;

-- Views that expose exactly the ER attributes -------------------------------
CREATE OR REPLACE VIEW v_patients AS
  SELECT p.patient_id, u.name, u.email, u.phone, p.date_of_birth
  FROM patients p JOIN users u ON u.user_id = p.user_id;

CREATE OR REPLACE VIEW v_doctors AS
  SELECT d.doctor_id, u.name, d.specialization, u.email, d.department_id
  FROM doctors d JOIN users u ON u.user_id = d.user_id;
