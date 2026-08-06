-- Healthcare Database Initialization
CREATE DATABASE healthcare;
\c healthcare;

-- Extensions
CREATE EXTENSION IF NOT EXISTS uuid-ossp;
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- ==================== CORE ENTITIES ====================

CREATE TABLE patients (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  first_name VARCHAR(255) NOT NULL,
  last_name VARCHAR(255) NOT NULL,
  email VARCHAR(255) NOT NULL UNIQUE,
  phone_number VARCHAR(20) NOT NULL,
  date_of_birth DATE NOT NULL,
  gender VARCHAR(10),
  ssn VARCHAR(11) UNIQUE,
  address_line1 VARCHAR(255),
  address_line2 VARCHAR(255),
  city VARCHAR(100),
  state VARCHAR(2),
  postal_code VARCHAR(10),
  country VARCHAR(100),
  medical_history TEXT,
  allergies TEXT,
  status VARCHAR(20) DEFAULT 'ACTIVE',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT gender_check CHECK (gender IN ('M', 'F', 'O', 'U')),
  CONSTRAINT status_check CHECK (status IN ('ACTIVE', 'INACTIVE', 'MAINTENANCE', 'DEGRADED'))
);

CREATE TABLE appointments (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  patient_id UUID NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
  provider_name VARCHAR(255) NOT NULL,
  appointment_type VARCHAR(100) NOT NULL,
  appointment_date TIMESTAMP NOT NULL,
  duration_minutes INTEGER,
  location VARCHAR(255),
  notes TEXT,
  status VARCHAR(50) DEFAULT 'SCHEDULED',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT appt_status_check CHECK (status IN ('SCHEDULED', 'CONFIRMED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED', 'NO_SHOW'))
);

CREATE TABLE lab_orders (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  patient_id UUID NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
  appointment_id UUID REFERENCES appointments(id) ON DELETE SET NULL,
  test_name VARCHAR(255) NOT NULL,
  test_description TEXT,
  specimen_type VARCHAR(100),
  status VARCHAR(50) DEFAULT 'ORDERED',
  results TEXT,
  notes TEXT,
  ordered_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  expected_completion_date TIMESTAMP,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT lab_status_check CHECK (status IN ('ORDERED', 'SAMPLE_COLLECTED', 'IN_PROGRESS', 'COMPLETED', 'REVIEWED', 'CANCELLED'))
);

CREATE TABLE prescriptions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  patient_id UUID NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
  appointment_id UUID REFERENCES appointments(id) ON DELETE SET NULL,
  medication_name VARCHAR(255) NOT NULL,
  dosage VARCHAR(100) NOT NULL,
  frequency VARCHAR(100) NOT NULL,
  quantity INTEGER NOT NULL,
  days_supply INTEGER,
  refills_authorized INTEGER DEFAULT 0,
  start_date DATE NOT NULL,
  end_date DATE,
  status VARCHAR(50) DEFAULT 'ACTIVE',
  prescriber_name VARCHAR(255),
  pharmacy_instructions TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT rx_status_check CHECK (status IN ('ACTIVE', 'FULFILLED', 'REFILL_REQUESTED', 'EXPIRED', 'CANCELLED'))
);

CREATE TABLE billing (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  patient_id UUID NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
  service_date DATE NOT NULL,
  service_description TEXT,
  provider_name VARCHAR(255),
  amount_charged DECIMAL(10, 2) NOT NULL,
  insurance_claim_id UUID,
  status VARCHAR(50) DEFAULT 'PENDING',
  payment_date DATE,
  payment_method VARCHAR(50),
  notes TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT billing_status_check CHECK (status IN ('PENDING', 'SUBMITTED', 'APPROVED', 'PAID', 'REJECTED', 'APPEALED'))
);

CREATE TABLE notifications (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  patient_id UUID NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
  type VARCHAR(100) NOT NULL,
  subject VARCHAR(255),
  message TEXT NOT NULL,
  recipient_email VARCHAR(255),
  recipient_phone VARCHAR(20),
  status VARCHAR(50) DEFAULT 'SENT',
  sent_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  read_at TIMESTAMP,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT notification_type_check CHECK (type IN ('APPOINTMENT_SCHEDULED', 'APPOINTMENT_REMINDER', 'APPOINTMENT_CANCELLED', 'LAB_RESULT_READY', 'PRESCRIPTION_READY', 'BILLING_UPDATED', 'SYSTEM_ALERT'))
);

-- ==================== MESSAGE & EVENT TRACKING (RabbitMQ System) ====================

CREATE TABLE dlq_messages (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  message_id VARCHAR(255) UNIQUE,
  exchange_name VARCHAR(255),
  queue_name VARCHAR(255),
  routing_key VARCHAR(255),
  payload JSONB,
  headers JSONB,
  retry_count INTEGER DEFAULT 0,
  error_message TEXT,
  failed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  replayed_at TIMESTAMP,
  status VARCHAR(50) DEFAULT 'PENDING',
  CONSTRAINT dlq_status_check CHECK (status IN ('PENDING', 'REPLAYED', 'ARCHIVED', 'DISCARDED'))
);

CREATE TABLE event_log (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  event_id VARCHAR(255) UNIQUE,
  event_type VARCHAR(255),
  aggregate_id UUID,
  aggregate_type VARCHAR(100),
  payload JSONB,
  source_service VARCHAR(100),
  correlation_id VARCHAR(255),
  timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE saga_state (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  saga_id VARCHAR(255) UNIQUE NOT NULL,
  saga_type VARCHAR(100),
  correlation_id VARCHAR(255),
  status VARCHAR(50) DEFAULT 'PENDING',
  payload JSONB,
  current_step VARCHAR(100),
  error_message TEXT,
  compensations_pending TEXT[],
  started_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  completed_at TIMESTAMP,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT saga_status_check CHECK (status IN ('PENDING', 'IN_PROGRESS', 'COMPENSATING', 'COMPLETED', 'FAILED'))
);

CREATE TABLE idempotency_keys (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  idempotency_key VARCHAR(255) UNIQUE NOT NULL,
  request_hash VARCHAR(64),
  response JSONB,
  status VARCHAR(50) DEFAULT 'PENDING',
  expires_at TIMESTAMP,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT idempotency_status_check CHECK (status IN ('PENDING', 'COMPLETED', 'FAILED'))
);

-- ==================== INDEXES ====================

CREATE INDEX idx_patients_email ON patients(email);
CREATE INDEX idx_patients_phone ON patients(phone_number);
CREATE INDEX idx_patients_status ON patients(status);
CREATE INDEX idx_appointments_patient_id ON appointments(patient_id);
CREATE INDEX idx_appointments_date ON appointments(appointment_date);
CREATE INDEX idx_appointments_status ON appointments(status);
CREATE INDEX idx_lab_orders_patient_id ON lab_orders(patient_id);
CREATE INDEX idx_lab_orders_status ON lab_orders(status);
CREATE INDEX idx_prescriptions_patient_id ON prescriptions(patient_id);
CREATE INDEX idx_prescriptions_status ON prescriptions(status);
CREATE INDEX idx_billing_patient_id ON billing(patient_id);
CREATE INDEX idx_billing_status ON billing(status);
CREATE INDEX idx_notifications_patient_id ON notifications(patient_id);
CREATE INDEX idx_dlq_status ON dlq_messages(status);
CREATE INDEX idx_dlq_queue ON dlq_messages(queue_name);
CREATE INDEX idx_event_log_aggregate ON event_log(aggregate_id);
CREATE INDEX idx_event_log_type ON event_log(event_type);
CREATE INDEX idx_saga_state_saga_id ON saga_state(saga_id);
CREATE INDEX idx_saga_state_status ON saga_state(status);
CREATE INDEX idx_idempotency_key ON idempotency_keys(idempotency_key);

-- ==================== TRIGGER FUNCTIONS ====================

CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = CURRENT_TIMESTAMP;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER patients_updated_at BEFORE UPDATE ON patients FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER appointments_updated_at BEFORE UPDATE ON appointments FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER lab_orders_updated_at BEFORE UPDATE ON lab_orders FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER prescriptions_updated_at BEFORE UPDATE ON prescriptions FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER billing_updated_at BEFORE UPDATE ON billing FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER saga_state_updated_at BEFORE UPDATE ON saga_state FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- ==================== SEED DATA ====================

INSERT INTO patients (first_name, last_name, email, phone_number, date_of_birth, gender, address_line1, city, state, postal_code, country, allergies) VALUES
('John', 'Doe', 'john.doe@example.com', '+1-555-0101', '1985-03-15', 'M', '123 Oak St', 'Springfield', 'IL', '62701', 'USA', 'Penicillin'),
('Jane', 'Smith', 'jane.smith@example.com', '+1-555-0102', '1990-07-22', 'F', '456 Elm Ave', 'Springfield', 'IL', '62702', 'USA', 'None'),
('Michael', 'Johnson', 'michael.j@example.com', '+1-555-0103', '1978-11-08', 'M', '789 Maple Ln', 'Springfield', 'IL', '62703', 'USA', 'Aspirin'),
('Sarah', 'Williams', 'sarah.w@example.com', '+1-555-0104', '1992-05-30', 'F', '321 Pine Rd', 'Springfield', 'IL', '62704', 'USA', 'Ibuprofen'),
('David', 'Brown', 'david.brown@example.com', '+1-555-0105', '1988-09-12', 'M', '654 Birch St', 'Springfield', 'IL', '62705', 'USA', 'None');

INSERT INTO appointments (patient_id, provider_name, appointment_type, appointment_date, duration_minutes, location, status) VALUES
((SELECT id FROM patients WHERE email = 'john.doe@example.com'), 'Dr. Adams', 'General Checkup', NOW() + INTERVAL '3 days', 30, 'Room 101', 'SCHEDULED'),
((SELECT id FROM patients WHERE email = 'jane.smith@example.com'), 'Dr. Baker', 'Dental Cleaning', NOW() + INTERVAL '5 days', 45, 'Dental Suite A', 'SCHEDULED'),
((SELECT id FROM patients WHERE email = 'michael.j@example.com'), 'Dr. Chen', 'Eye Exam', NOW() + INTERVAL '7 days', 30, 'Ophthalmology', 'CONFIRMED'),
((SELECT id FROM patients WHERE email = 'sarah.w@example.com'), 'Dr. Davis', 'Follow-up', NOW() + INTERVAL '2 days', 20, 'Room 205', 'SCHEDULED'),
((SELECT id FROM patients WHERE email = 'david.brown@example.com'), 'Dr. Evans', 'Physical Therapy', NOW() + INTERVAL '4 days', 60, 'PT Lab', 'CONFIRMED');

INSERT INTO lab_orders (patient_id, appointment_id, test_name, specimen_type, status) VALUES
((SELECT id FROM patients WHERE email = 'john.doe@example.com'), (SELECT id FROM appointments WHERE patient_id = (SELECT id FROM patients WHERE email = 'john.doe@example.com')), 'Complete Blood Count', 'Blood', 'ORDERED'),
((SELECT id FROM patients WHERE email = 'jane.smith@example.com'), NULL, 'Lipid Panel', 'Blood', 'ORDERED'),
((SELECT id FROM patients WHERE email = 'michael.j@example.com'), (SELECT id FROM appointments WHERE patient_id = (SELECT id FROM patients WHERE email = 'michael.j@example.com')), 'Urinalysis', 'Urine', 'ORDERED'),
((SELECT id FROM patients WHERE email = 'sarah.w@example.com'), (SELECT id FROM appointments WHERE patient_id = (SELECT id FROM patients WHERE email = 'sarah.w@example.com')), 'Thyroid Function Test', 'Blood', 'ORDERED'),
((SELECT id FROM patients WHERE email = 'david.brown@example.com'), (SELECT id FROM appointments WHERE patient_id = (SELECT id FROM patients WHERE email = 'david.brown@example.com')), 'X-Ray', 'Imaging', 'ORDERED');

INSERT INTO prescriptions (patient_id, medication_name, dosage, frequency, quantity, days_supply, start_date, status, prescriber_name) VALUES
((SELECT id FROM patients WHERE email = 'john.doe@example.com'), 'Lisinopril', '10mg', 'Once daily', 30, 30, CURRENT_DATE, 'ACTIVE', 'Dr. Adams'),
((SELECT id FROM patients WHERE email = 'jane.smith@example.com'), 'Atorvastatin', '20mg', 'Once daily', 30, 30, CURRENT_DATE, 'ACTIVE', 'Dr. Baker'),
((SELECT id FROM patients WHERE email = 'michael.j@example.com'), 'Metformin', '500mg', 'Twice daily', 60, 30, CURRENT_DATE, 'ACTIVE', 'Dr. Chen'),
((SELECT id FROM patients WHERE email = 'sarah.w@example.com'), 'Levothyroxine', '50mcg', 'Once daily', 30, 30, CURRENT_DATE, 'ACTIVE', 'Dr. Davis'),
((SELECT id FROM patients WHERE email = 'david.brown@example.com'), 'Ibuprofen', '400mg', 'As needed', 20, 60, CURRENT_DATE, 'ACTIVE', 'Dr. Evans');

INSERT INTO billing (patient_id, service_date, service_description, provider_name, amount_charged, status) VALUES
((SELECT id FROM patients WHERE email = 'john.doe@example.com'), CURRENT_DATE - INTERVAL '10 days', 'General Checkup', 'Dr. Adams', 150.00, 'PENDING'),
((SELECT id FROM patients WHERE email = 'jane.smith@example.com'), CURRENT_DATE - INTERVAL '5 days', 'Dental Cleaning', 'Dr. Baker', 200.00, 'SUBMITTED'),
((SELECT id FROM patients WHERE email = 'michael.j@example.com'), CURRENT_DATE - INTERVAL '3 days', 'Lab Work', 'Lab Services', 250.00, 'APPROVED'),
((SELECT id FROM patients WHERE email = 'sarah.w@example.com'), CURRENT_DATE, 'Follow-up Visit', 'Dr. Davis', 100.00, 'PENDING'),
((SELECT id FROM patients WHERE email = 'david.brown@example.com'), CURRENT_DATE - INTERVAL '1 day', 'Physical Therapy', 'PT Lab', 180.00, 'PENDING');
