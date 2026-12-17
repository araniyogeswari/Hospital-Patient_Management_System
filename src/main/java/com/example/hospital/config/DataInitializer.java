package com.example.hospital.config;

import com.example.hospital.model.*;
import com.example.hospital.repository.*;
import org.springframework.boot.CommandLineRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.List;

@Configuration
public class DataInitializer {

    @Bean
    @ConditionalOnProperty(name = "app.seed.enabled", havingValue = "true")
    public CommandLineRunner seedHospitalData(
            DepartmentRepository departmentRepository,
            DoctorRepository doctorRepository,
            PatientRepository patientRepository,
            AppointmentRepository appointmentRepository,
            MedicalRecordRepository medicalRecordRepository,
            PaymentRepository paymentRepository) {
        return args -> {
            if (departmentRepository.count() > 0) {
                return;
            }

            Department cardiology = new Department(
                    "Cardiology",
                    "Heart, vascular diagnostics, and interventional cardiovascular care",
                    2,
                    DepartmentStatus.ACTIVE
            );
            Department neurology = new Department(
                    "Neurology",
                    "Brain, spine, and nervous system clinical evaluation and treatment",
                    3,
                    DepartmentStatus.ACTIVE
            );
            Department orthopedics = new Department(
                    "Orthopedics",
                    "Bone, joint, sports injury, and rehabilitation services",
                    1,
                    DepartmentStatus.ACTIVE
            );
            Department pediatrics = new Department(
                    "Pediatrics",
                    "Comprehensive outpatient and preventive healthcare for children",
                    1,
                    DepartmentStatus.ACTIVE
            );
            departmentRepository.saveAll(List.of(cardiology, neurology, orthopedics, pediatrics));

            Doctor drArun = createDoctor(
                    "Dr. Arun Kumar", "arun@hospital.com", "9876543210",
                    "Cardiologist", "MBBS, MD, DM (Cardiology)", new BigDecimal("700.00"),
                    cardiology, AvailabilityStatus.AVAILABLE
            );
            Doctor drMeera = createDoctor(
                    "Dr. Meera Nair", "meera@hospital.com", "9876543220",
                    "Neurologist", "MBBS, DM (Neurology)", new BigDecimal("850.00"),
                    neurology, AvailabilityStatus.AVAILABLE
            );
            Doctor drVikram = createDoctor(
                    "Dr. Vikram Rao", "vikram@hospital.com", "9876543230",
                    "Orthopedic Surgeon", "MBBS, MS (Ortho)", new BigDecimal("650.00"),
                    orthopedics, AvailabilityStatus.AVAILABLE
            );
            Doctor drSneha = createDoctor(
                    "Dr. Sneha Iyer", "sneha@hospital.com", "9876543240",
                    "Pediatrician", "MBBS, MD (Pediatrics)", new BigDecimal("500.00"),
                    pediatrics, AvailabilityStatus.UNAVAILABLE
            );
            doctorRepository.saveAll(List.of(drArun, drMeera, drVikram, drSneha));

            Patient rahul = createPatient(
                    "Rahul Sharma", "rahul@gmail.com", "9876543211",
                    LocalDate.of(2002, 5, 15), Gender.MALE, "O+", "Mysuru, Karnataka"
            );
            Patient ananya = createPatient(
                    "Ananya Verma", "ananya@gmail.com", "9876543212",
                    LocalDate.of(1995, 11, 22), Gender.FEMALE, "A+", "Bengaluru, Karnataka"
            );
            Patient karthik = createPatient(
                    "Karthik Reddy", "karthik@gmail.com", "9876543213",
                    LocalDate.of(1988, 3, 9), Gender.MALE, "B+", "Hyderabad, Telangana"
            );
            patientRepository.saveAll(List.of(rahul, ananya, karthik));

            LocalDate today = LocalDate.now();

            Appointment apt1 = createAppointment(
                    rahul, drArun, today, LocalTime.of(9, 30),
                    "Annual cardiac screening and ECG follow-up", AppointmentStatus.COMPLETED
            );
            Appointment apt2 = createAppointment(
                    ananya, drMeera, today, LocalTime.of(11, 0),
                    "Recurring migraine and dizziness", AppointmentStatus.CONFIRMED
            );
            Appointment apt3 = createAppointment(
                    karthik, drVikram, today.plusDays(1), LocalTime.of(15, 30),
                    "Right knee pain after running", AppointmentStatus.BOOKED
            );
            Appointment apt4 = createAppointment(
                    rahul, drArun, today.plusDays(3), LocalTime.of(10, 30),
                    "Regular heart checkup", AppointmentStatus.BOOKED
            );
            appointmentRepository.saveAll(List.of(apt1, apt2, apt3, apt4));

            MedicalRecord rec1 = new MedicalRecord();
            rec1.setPatient(rahul);
            rec1.setDoctor(drArun);
            rec1.setAppointment(apt1);
            rec1.setSymptoms("Mild chest tightness during brisk walking and occasional fatigue");
            rec1.setDiagnosis("Mild borderline hypertension; ECG within normal sinus rhythm");
            rec1.setPrescription("Tab. Amlodipine 2.5mg once daily; low-sodium diet");
            rec1.setNotes("Monitor blood pressure twice weekly and return in 4 weeks");
            rec1.setRecordDate(LocalDateTime.now().minusHours(2));
            medicalRecordRepository.save(rec1);

            Payment pay1 = createPayment(rahul, apt1, drArun.getConsultationFee(), PaymentMethod.UPI, PaymentStatus.PAID);
            Payment pay2 = createPayment(ananya, apt2, drMeera.getConsultationFee(), PaymentMethod.CARD, PaymentStatus.PAID);
            Payment pay3 = createPayment(karthik, apt3, drVikram.getConsultationFee(), PaymentMethod.CASH, PaymentStatus.PENDING);
            paymentRepository.saveAll(List.of(pay1, pay2, pay3));
        };
    }

    private Doctor createDoctor(
            String name, String email, String phone, String specialization,
            String qualification, BigDecimal fee, Department department, AvailabilityStatus status) {
        Doctor doctor = new Doctor();
        doctor.setDoctorName(name);
        doctor.setEmail(email);
        doctor.setPhone(phone);
        doctor.setSpecialization(specialization);
        doctor.setQualification(qualification);
        doctor.setConsultationFee(fee);
        doctor.setDepartment(department);
        doctor.setAvailabilityStatus(status);
        return doctor;
    }

    private Patient createPatient(
            String name, String email, String phone, LocalDate dob,
            Gender gender, String bloodGroup, String address) {
        Patient patient = new Patient();
        patient.setPatientName(name);
        patient.setEmail(email);
        patient.setPhone(phone);
        patient.setDateOfBirth(dob);
        patient.setGender(gender);
        patient.setBloodGroup(bloodGroup);
        patient.setAddress(address);
        return patient;
    }

    private Appointment createAppointment(
            Patient patient, Doctor doctor, LocalDate date, LocalTime time,
            String reason, AppointmentStatus status) {
        Appointment appointment = new Appointment();
        appointment.setPatient(patient);
        appointment.setDoctor(doctor);
        appointment.setAppointmentDate(date);
        appointment.setAppointmentTime(time);
        appointment.setReason(reason);
        appointment.setStatus(status);
        return appointment;
    }

    private Payment createPayment(
            Patient patient, Appointment appointment, BigDecimal amount,
            PaymentMethod method, PaymentStatus status) {
        Payment payment = new Payment();
        payment.setPatient(patient);
        payment.setAppointment(appointment);
        payment.setAmount(amount);
        payment.setPaymentMethod(method);
        payment.setPaymentStatus(status);
        return payment;
    }
}
