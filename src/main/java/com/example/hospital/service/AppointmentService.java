package com.example.hospital.service;

import com.example.hospital.dto.AppointmentRequest;
import com.example.hospital.dto.AppointmentResponse;
import com.example.hospital.exception.BusinessValidationException;
import com.example.hospital.exception.ConflictException;
import com.example.hospital.exception.ResourceNotFoundException;
import com.example.hospital.model.*;
import com.example.hospital.repository.AppointmentRepository;
import com.example.hospital.repository.MedicalRecordRepository;
import com.example.hospital.repository.PaymentRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.Comparator;
import java.util.List;

@Service
public class AppointmentService {

    private final AppointmentRepository appointmentRepository;
    private final PatientService patientService;
    private final DoctorService doctorService;
    private final MedicalRecordRepository medicalRecordRepository;
    private final PaymentRepository paymentRepository;

    public AppointmentService(
            AppointmentRepository appointmentRepository,
            PatientService patientService,
            DoctorService doctorService,
            MedicalRecordRepository medicalRecordRepository,
            PaymentRepository paymentRepository) {
        this.appointmentRepository = appointmentRepository;
        this.patientService = patientService;
        this.doctorService = doctorService;
        this.medicalRecordRepository = medicalRecordRepository;
        this.paymentRepository = paymentRepository;
    }

    @Transactional
    public AppointmentResponse bookAppointment(AppointmentRequest request) {
        Patient patient = patientService.findEntityById(request.getPatientId());
        Doctor doctor = doctorService.findEntityById(request.getDoctorId());

        validateDoctorAvailable(doctor);
        validateNotPastDate(request.getAppointmentDate());

        boolean slotTaken = appointmentRepository
                .existsByDoctor_DoctorIdAndAppointmentDateAndAppointmentTimeAndStatusNot(
                        doctor.getDoctorId(),
                        request.getAppointmentDate(),
                        request.getAppointmentTime(),
                        AppointmentStatus.CANCELLED
                );
        if (slotTaken) {
            throw new ConflictException(
                    "Doctor already has an appointment scheduled on "
                            + request.getAppointmentDate() + " at " + request.getAppointmentTime()
            );
        }

        AppointmentStatus initialStatus = request.getStatus() != null ? request.getStatus() : AppointmentStatus.BOOKED;
        if (initialStatus == AppointmentStatus.COMPLETED || initialStatus == AppointmentStatus.CANCELLED) {
            throw new BusinessValidationException("New appointments can only be created with BOOKED or CONFIRMED status");
        }

        Appointment appointment = new Appointment();
        appointment.setPatient(patient);
        appointment.setDoctor(doctor);
        appointment.setAppointmentDate(request.getAppointmentDate());
        appointment.setAppointmentTime(request.getAppointmentTime());
        appointment.setReason(request.getReason());
        appointment.setStatus(initialStatus);

        Appointment saved = appointmentRepository.save(appointment);
        return toResponse(saved);
    }

    @Transactional(readOnly = true)
    public List<AppointmentResponse> getAllAppointments() {
        return appointmentRepository.findAll().stream()
                .map(this::toResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public AppointmentResponse getAppointmentById(Long id) {
        return toResponse(findEntityById(id));
    }

    @Transactional(readOnly = true)
    public List<AppointmentResponse> getAppointmentsByPatient(Long patientId) {
        patientService.findEntityById(patientId);
        return appointmentRepository
                .findByPatient_PatientIdOrderByAppointmentDateDescAppointmentTimeDesc(patientId)
                .stream()
                .map(this::toResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<AppointmentResponse> getAppointmentsByDoctor(Long doctorId) {
        doctorService.findEntityById(doctorId);
        return appointmentRepository
                .findByDoctor_DoctorIdOrderByAppointmentDateAscAppointmentTimeAsc(doctorId)
                .stream()
                .map(this::toResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<AppointmentResponse> getAppointmentsByDate(LocalDate date) {
        return appointmentRepository
                .findByAppointmentDateOrderByAppointmentTimeAsc(date)
                .stream()
                .map(this::toResponse)
                .toList();
    }

    @Transactional
    public AppointmentResponse rescheduleAppointment(Long id, AppointmentRequest request) {
        Appointment appointment = findEntityById(id);

        if (appointment.getStatus() != AppointmentStatus.BOOKED
                && appointment.getStatus() != AppointmentStatus.CONFIRMED) {
            throw new BusinessValidationException(
                    "Only BOOKED or CONFIRMED appointments can be rescheduled. Current status: " + appointment.getStatus()
            );
        }

        Patient patient = patientService.findEntityById(request.getPatientId());
        Doctor doctor = doctorService.findEntityById(request.getDoctorId());

        validateDoctorAvailable(doctor);
        validateNotPastDate(request.getAppointmentDate());

        boolean slotTaken = appointmentRepository
                .existsByDoctor_DoctorIdAndAppointmentDateAndAppointmentTimeAndStatusNotAndAppointmentIdNot(
                        doctor.getDoctorId(),
                        request.getAppointmentDate(),
                        request.getAppointmentTime(),
                        AppointmentStatus.CANCELLED,
                        id
                );
        if (slotTaken) {
            throw new ConflictException(
                    "Doctor already has another appointment scheduled on "
                            + request.getAppointmentDate() + " at " + request.getAppointmentTime()
            );
        }

        if (request.getStatus() != null) {
            validateStatusTransition(appointment, request.getStatus());
            appointment.setStatus(request.getStatus());
        }

        appointment.setPatient(patient);
        appointment.setDoctor(doctor);
        appointment.setAppointmentDate(request.getAppointmentDate());
        appointment.setAppointmentTime(request.getAppointmentTime());
        appointment.setReason(request.getReason());

        Appointment updated = appointmentRepository.save(appointment);
        return toResponse(updated);
    }

    @Transactional
    public AppointmentResponse updateAppointmentStatus(Long id, AppointmentStatus newStatus) {
        Appointment appointment = findEntityById(id);
        validateStatusTransition(appointment, newStatus);
        appointment.setStatus(newStatus);
        Appointment updated = appointmentRepository.save(appointment);
        return toResponse(updated);
    }

    @Transactional
    public void deleteAppointment(Long id) {
        Appointment appointment = findEntityById(id);
        if (medicalRecordRepository.existsByAppointment_AppointmentId(id)) {
            throw new BusinessValidationException(
                    "Cannot delete appointment #" + id + " because a consultation medical record exists for it"
            );
        }
        if (paymentRepository.existsByAppointment_AppointmentId(id)) {
            throw new BusinessValidationException(
                    "Cannot delete appointment #" + id + " because payment records exist for it"
            );
        }
        appointmentRepository.delete(appointment);
    }

    public Appointment findEntityById(Long id) {
        return appointmentRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Appointment", "id", id));
    }

    private void validateDoctorAvailable(Doctor doctor) {
        if (doctor.getDepartment().getDepartmentStatus() != DepartmentStatus.ACTIVE) {
            throw new BusinessValidationException(
                    "Cannot book appointment because department '" + doctor.getDepartment().getDepartmentName() + "' is inactive"
            );
        }
        if (doctor.getAvailabilityStatus() != AvailabilityStatus.AVAILABLE) {
            throw new BusinessValidationException(
                    "Doctor '" + doctor.getDoctorName() + "' is currently unavailable for appointments"
            );
        }
    }

    private void validateNotPastDate(LocalDate appointmentDate) {
        if (appointmentDate.isBefore(LocalDate.now())) {
            throw new BusinessValidationException("Appointment date cannot be in the past");
        }
    }

    private void validateStatusTransition(Appointment appointment, AppointmentStatus targetStatus) {
        AppointmentStatus currentStatus = appointment.getStatus();
        if (currentStatus == targetStatus) {
            return;
        }
        if (currentStatus == AppointmentStatus.CANCELLED && targetStatus == AppointmentStatus.COMPLETED) {
            throw new BusinessValidationException("A cancelled appointment cannot be marked as completed");
        }
        if (currentStatus == AppointmentStatus.CANCELLED) {
            throw new BusinessValidationException("A cancelled appointment cannot change status to " + targetStatus);
        }
        if (currentStatus == AppointmentStatus.COMPLETED) {
            throw new BusinessValidationException("A completed appointment cannot change status to " + targetStatus);
        }
        if (targetStatus == AppointmentStatus.COMPLETED
                && !medicalRecordRepository.existsByAppointment_AppointmentId(appointment.getAppointmentId())) {
            throw new BusinessValidationException(
                    "Cannot mark appointment as COMPLETED before a consultation medical record is created"
            );
        }
    }

    private AppointmentResponse toResponse(Appointment appointment) {
        AppointmentResponse response = new AppointmentResponse();
        response.setAppointmentId(appointment.getAppointmentId());
        response.setPatientId(appointment.getPatient().getPatientId());
        response.setPatientName(appointment.getPatient().getPatientName());
        response.setPatientPhone(appointment.getPatient().getPhone());
        response.setDoctorId(appointment.getDoctor().getDoctorId());
        response.setDoctorName(appointment.getDoctor().getDoctorName());
        response.setDoctorSpecialization(appointment.getDoctor().getSpecialization());
        response.setDepartmentName(appointment.getDoctor().getDepartment().getDepartmentName());
        response.setConsultationFee(appointment.getDoctor().getConsultationFee());
        response.setAppointmentDate(appointment.getAppointmentDate());
        response.setAppointmentTime(appointment.getAppointmentTime());
        response.setReason(appointment.getReason());
        response.setStatus(appointment.getStatus());
        response.setCreatedAt(appointment.getCreatedAt());
        response.setHasMedicalRecord(
                medicalRecordRepository.existsByAppointment_AppointmentId(appointment.getAppointmentId())
        );

        String latestPaymentStatus = appointment.getPayments().stream()
                .max(Comparator.comparing(Payment::getTransactionDate))
                .map(p -> p.getPaymentStatus().name())
                .orElse(null);
        response.setPaymentStatus(latestPaymentStatus);

        return response;
    }
}
