package com.example.hospital.repository;

import com.example.hospital.model.Payment;
import com.example.hospital.model.PaymentStatus;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface PaymentRepository extends JpaRepository<Payment, Long> {

    List<Payment> findByPatient_PatientIdOrderByTransactionDateDesc(Long patientId);

    List<Payment> findByPaymentStatusOrderByTransactionDateDesc(PaymentStatus paymentStatus);

    List<Payment> findByAppointment_AppointmentIdOrderByTransactionDateDesc(Long appointmentId);

    boolean existsByAppointment_AppointmentId(Long appointmentId);
}
