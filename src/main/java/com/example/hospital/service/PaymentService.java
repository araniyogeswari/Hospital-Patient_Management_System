package com.example.hospital.service;

import com.example.hospital.dto.PaymentRequest;
import com.example.hospital.dto.PaymentResponse;
import com.example.hospital.exception.BusinessValidationException;
import com.example.hospital.exception.ResourceNotFoundException;
import com.example.hospital.model.*;
import com.example.hospital.repository.PaymentRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.List;

@Service
public class PaymentService {

    private final PaymentRepository paymentRepository;
    private final PatientService patientService;
    private final AppointmentService appointmentService;

    public PaymentService(
            PaymentRepository paymentRepository,
            PatientService patientService,
            AppointmentService appointmentService) {
        this.paymentRepository = paymentRepository;
        this.patientService = patientService;
        this.appointmentService = appointmentService;
    }

    @Transactional
    public PaymentResponse createPayment(PaymentRequest request) {
        Patient patient = patientService.findEntityById(request.getPatientId());
        Appointment appointment = appointmentService.findEntityById(request.getAppointmentId());

        if (!appointment.getPatient().getPatientId().equals(patient.getPatientId())) {
            throw new BusinessValidationException("Patient ID does not match the patient booked on this appointment");
        }
        if (appointment.getStatus() == AppointmentStatus.CANCELLED) {
            throw new BusinessValidationException("Cannot record a new payment for a cancelled appointment");
        }

        validateConsultationFee(request.getAmount(), appointment);

        Payment payment = new Payment();
        payment.setPatient(patient);
        payment.setAppointment(appointment);
        payment.setAmount(request.getAmount());
        payment.setPaymentMethod(request.getPaymentMethod());
        payment.setPaymentStatus(
                request.getPaymentStatus() != null ? request.getPaymentStatus() : PaymentStatus.PENDING
        );

        Payment saved = paymentRepository.save(payment);
        return toResponse(saved);
    }

    @Transactional(readOnly = true)
    public List<PaymentResponse> getAllPayments() {
        return paymentRepository.findAll().stream()
                .map(this::toResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public PaymentResponse getPaymentById(Long id) {
        return toResponse(findEntityById(id));
    }

    @Transactional(readOnly = true)
    public List<PaymentResponse> getPaymentsByPatient(Long patientId) {
        patientService.findEntityById(patientId);
        return paymentRepository.findByPatient_PatientIdOrderByTransactionDateDesc(patientId).stream()
                .map(this::toResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<PaymentResponse> getPaymentsByStatus(PaymentStatus status) {
        return paymentRepository.findByPaymentStatusOrderByTransactionDateDesc(status).stream()
                .map(this::toResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<PaymentResponse> getPaymentsByAppointment(Long appointmentId) {
        appointmentService.findEntityById(appointmentId);
        return paymentRepository.findByAppointment_AppointmentIdOrderByTransactionDateDesc(appointmentId).stream()
                .map(this::toResponse)
                .toList();
    }

    @Transactional
    public PaymentResponse updatePayment(Long id, PaymentRequest request) {
        Payment payment = findEntityById(id);
        Patient patient = patientService.findEntityById(request.getPatientId());
        Appointment appointment = appointmentService.findEntityById(request.getAppointmentId());

        if (!appointment.getPatient().getPatientId().equals(patient.getPatientId())) {
            throw new BusinessValidationException("Patient ID does not match the patient booked on this appointment");
        }

        validateConsultationFee(request.getAmount(), appointment);

        payment.setPatient(patient);
        payment.setAppointment(appointment);
        payment.setAmount(request.getAmount());
        payment.setPaymentMethod(request.getPaymentMethod());
        if (request.getPaymentStatus() != null) {
            payment.setPaymentStatus(request.getPaymentStatus());
        }

        Payment updated = paymentRepository.save(payment);
        return toResponse(updated);
    }

    @Transactional
    public void deletePayment(Long id) {
        Payment payment = findEntityById(id);
        paymentRepository.delete(payment);
    }

    public Payment findEntityById(Long id) {
        return paymentRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Payment", "id", id));
    }

    private void validateConsultationFee(BigDecimal amount, Appointment appointment) {
        BigDecimal consultationFee = appointment.getDoctor().getConsultationFee();
        if (amount.compareTo(consultationFee) != 0) {
            throw new BusinessValidationException(
                    "Payment amount (" + amount + ") must match the doctor's consultation fee (" + consultationFee + ")"
            );
        }
    }

    private PaymentResponse toResponse(Payment payment) {
        PaymentResponse response = new PaymentResponse();
        response.setPaymentId(payment.getPaymentId());
        response.setPatientId(payment.getPatient().getPatientId());
        response.setPatientName(payment.getPatient().getPatientName());
        response.setAppointmentId(payment.getAppointment().getAppointmentId());
        response.setDoctorName(payment.getAppointment().getDoctor().getDoctorName());
        response.setAppointmentDate(payment.getAppointment().getAppointmentDate());
        response.setAppointmentTime(payment.getAppointment().getAppointmentTime());
        response.setAmount(payment.getAmount());
        response.setPaymentMethod(payment.getPaymentMethod());
        response.setPaymentStatus(payment.getPaymentStatus());
        response.setTransactionDate(payment.getTransactionDate());
        return response;
    }
}
