package com.example.hospital.service;

import com.example.hospital.dto.MedicalRecordRequest;
import com.example.hospital.dto.MedicalRecordResponse;
import com.example.hospital.exception.BusinessValidationException;
import com.example.hospital.exception.ConflictException;
import com.example.hospital.exception.ResourceNotFoundException;
import com.example.hospital.model.*;
import com.example.hospital.repository.MedicalRecordRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
public class MedicalRecordService {

    private final MedicalRecordRepository medicalRecordRepository;
    private final AppointmentService appointmentService;
    private final PatientService patientService;
    private final DoctorService doctorService;

    public MedicalRecordService(
            MedicalRecordRepository medicalRecordRepository,
            AppointmentService appointmentService,
            PatientService patientService,
            DoctorService doctorService) {
        this.medicalRecordRepository = medicalRecordRepository;
        this.appointmentService = appointmentService;
        this.patientService = patientService;
        this.doctorService = doctorService;
    }

    @Transactional
    public MedicalRecordResponse createMedicalRecord(MedicalRecordRequest request) {
        Appointment appointment = appointmentService.findEntityById(request.getAppointmentId());
        Patient patient = patientService.findEntityById(request.getPatientId());
        Doctor doctor = doctorService.findEntityById(request.getDoctorId());

        if (appointment.getStatus() == AppointmentStatus.CANCELLED) {
            throw new BusinessValidationException("Medical record cannot be created for a cancelled appointment");
        }
        if (!appointment.getPatient().getPatientId().equals(patient.getPatientId())) {
            throw new BusinessValidationException("Patient ID does not match the patient registered on this appointment");
        }
        if (!appointment.getDoctor().getDoctorId().equals(doctor.getDoctorId())) {
            throw new BusinessValidationException(
                    "Only the doctor associated with the appointment consultation can create its medical record"
            );
        }
        if (medicalRecordRepository.existsByAppointment_AppointmentId(appointment.getAppointmentId())) {
            throw new ConflictException(
                    "A medical record already exists for appointment #" + appointment.getAppointmentId()
            );
        }

        MedicalRecord record = new MedicalRecord();
        record.setAppointment(appointment);
        record.setPatient(patient);
        record.setDoctor(doctor);
        record.setSymptoms(request.getSymptoms().trim());
        record.setDiagnosis(request.getDiagnosis().trim());
        record.setPrescription(request.getPrescription().trim());
        record.setNotes(request.getNotes());

        MedicalRecord saved = medicalRecordRepository.save(record);
        return toResponse(saved);
    }

    @Transactional(readOnly = true)
    public List<MedicalRecordResponse> getAllMedicalRecords() {
        return medicalRecordRepository.findAll().stream()
                .map(this::toResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public MedicalRecordResponse getMedicalRecordById(Long id) {
        return toResponse(findEntityById(id));
    }

    @Transactional(readOnly = true)
    public List<MedicalRecordResponse> getMedicalRecordsByPatient(Long patientId) {
        patientService.findEntityById(patientId);
        return medicalRecordRepository.findByPatient_PatientIdOrderByRecordDateDesc(patientId).stream()
                .map(this::toResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<MedicalRecordResponse> getMedicalRecordsByDoctor(Long doctorId) {
        doctorService.findEntityById(doctorId);
        return medicalRecordRepository.findByDoctor_DoctorIdOrderByRecordDateDesc(doctorId).stream()
                .map(this::toResponse)
                .toList();
    }

    @Transactional
    public MedicalRecordResponse updateMedicalRecord(Long id, MedicalRecordRequest request) {
        MedicalRecord record = findEntityById(id);

        if (!record.getAppointment().getAppointmentId().equals(request.getAppointmentId())) {
            throw new BusinessValidationException("Appointment ID cannot be changed for an existing medical record");
        }
        if (!record.getPatient().getPatientId().equals(request.getPatientId())) {
            throw new BusinessValidationException("Patient ID cannot be changed for an existing medical record");
        }
        if (!record.getDoctor().getDoctorId().equals(request.getDoctorId())) {
            throw new BusinessValidationException(
                    "Only the doctor associated with the consultation is allowed to update its medical record"
            );
        }

        record.setSymptoms(request.getSymptoms().trim());
        record.setDiagnosis(request.getDiagnosis().trim());
        record.setPrescription(request.getPrescription().trim());
        record.setNotes(request.getNotes());

        MedicalRecord updated = medicalRecordRepository.save(record);
        return toResponse(updated);
    }

    @Transactional
    public void deleteMedicalRecord(Long id) {
        MedicalRecord record = findEntityById(id);
        if (record.getAppointment().getStatus() == AppointmentStatus.COMPLETED) {
            throw new BusinessValidationException(
                    "Cannot delete medical record of a COMPLETED appointment"
            );
        }
        medicalRecordRepository.delete(record);
    }

    public MedicalRecord findEntityById(Long id) {
        return medicalRecordRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("MedicalRecord", "id", id));
    }

    private MedicalRecordResponse toResponse(MedicalRecord record) {
        MedicalRecordResponse response = new MedicalRecordResponse();
        response.setRecordId(record.getRecordId());
        response.setPatientId(record.getPatient().getPatientId());
        response.setPatientName(record.getPatient().getPatientName());
        response.setDoctorId(record.getDoctor().getDoctorId());
        response.setDoctorName(record.getDoctor().getDoctorName());
        response.setDoctorSpecialization(record.getDoctor().getSpecialization());
        response.setAppointmentId(record.getAppointment().getAppointmentId());
        response.setAppointmentDate(record.getAppointment().getAppointmentDate());
        response.setAppointmentTime(record.getAppointment().getAppointmentTime());
        response.setSymptoms(record.getSymptoms());
        response.setDiagnosis(record.getDiagnosis());
        response.setPrescription(record.getPrescription());
        response.setNotes(record.getNotes());
        response.setRecordDate(record.getRecordDate());
        return response;
    }
}
