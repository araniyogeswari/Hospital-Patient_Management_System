USE hospital_management_db;

INSERT INTO departments (department_name, description, floor_number, department_status) VALUES
('Cardiology', 'Heart and cardiovascular treatment', 2, 'ACTIVE'),
('Neurology', 'Brain, spine, and nervous system care', 3, 'ACTIVE'),
('Orthopedics', 'Bone, joint, and sports injury services', 1, 'ACTIVE'),
('Pediatrics', 'Comprehensive pediatric healthcare', 1, 'ACTIVE');

INSERT INTO doctors (doctor_name, email, phone, specialization, qualification, consultation_fee, department_id, availability_status) VALUES
('Dr. Arun Kumar', 'arun@hospital.com', '9876543210', 'Cardiologist', 'MBBS, MD', 700.00, 1, 'AVAILABLE'),
('Dr. Meera Nair', 'meera@hospital.com', '9876543220', 'Neurologist', 'MBBS, DM (Neurology)', 850.00, 2, 'AVAILABLE'),
('Dr. Vikram Rao', 'vikram@hospital.com', '9876543230', 'Orthopedic Surgeon', 'MBBS, MS (Ortho)', 650.00, 3, 'AVAILABLE'),
('Dr. Sneha Iyer', 'sneha@hospital.com', '9876543240', 'Pediatrician', 'MBBS, MD (Pediatrics)', 500.00, 4, 'UNAVAILABLE');

INSERT INTO patients (patient_name, email, phone, date_of_birth, gender, blood_group, address, registered_at) VALUES
('Rahul Sharma', 'rahul@gmail.com', '9876543211', '2002-05-15', 'MALE', 'O+', 'Mysuru, Karnataka', NOW()),
('Ananya Verma', 'ananya@gmail.com', '9876543212', '1995-11-22', 'FEMALE', 'A+', 'Bengaluru, Karnataka', NOW()),
('Karthik Reddy', 'karthik@gmail.com', '9876543213', '1988-03-09', 'MALE', 'B+', 'Hyderabad, Telangana', NOW());

INSERT INTO appointments (patient_id, doctor_id, appointment_date, appointment_time, reason, status, created_at) VALUES
(1, 1, '2026-12-20', '10:30:00', 'Regular heart checkup', 'COMPLETED', NOW()),
(2, 2, '2026-12-21', '11:00:00', 'Recurring migraine evaluation', 'CONFIRMED', NOW()),
(3, 3, '2026-12-22', '15:30:00', 'Right knee pain consultation', 'BOOKED', NOW());

INSERT INTO medical_records (patient_id, doctor_id, appointment_id, symptoms, diagnosis, prescription, notes, record_date) VALUES
(1, 1, 1, 'Chest discomfort and fatigue', 'Requires further clinical evaluation', 'As prescribed by the doctor', 'Follow-up recommended', NOW());

INSERT INTO payments (patient_id, appointment_id, amount, payment_method, payment_status, transaction_date) VALUES
(1, 1, 700.00, 'UPI', 'PAID', NOW()),
(2, 2, 850.00, 'CARD', 'PAID', NOW()),
(3, 3, 650.00, 'CASH', 'PENDING', NOW());
