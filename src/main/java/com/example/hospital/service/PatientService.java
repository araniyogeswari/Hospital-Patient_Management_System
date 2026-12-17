package com.example.hospital.service;

import com.example.hospital.dto.PatientRequest;
import com.example.hospital.dto.PatientResponse;
import com.example.hospital.exception.BusinessValidationException;
import com.example.hospital.exception.ConflictException;
import com.example.hospital.exception.ResourceNotFoundException;
import com.example.hospital.model.Patient;
import com.example.hospital.repository.AppointmentRepository;
import com.example.hospital.repository.PatientRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
public class PatientService {

    private final PatientRepository patientRepository;
    private final AppointmentRepository appointmentRepository;

    public PatientService(PatientRepository patientRepository, AppointmentRepository appointmentRepository) {
        this.patientRepository = patientRepository;
        this.appointmentRepository = appointmentRepository;
    }

    @Transactional
    public PatientResponse registerPatient(PatientRequest request) {
        String email = request.getEmail().trim();
        String phone = request.getPhone().trim();

        if (patientRepository.existsByEmailIgnoreCase(email)) {
            throw new ConflictException("Patient already registered with email: " + email);
        }
        if (patientRepository.existsByPhone(phone)) {
            throw new ConflictException("Patient already registered with phone: " + phone);
        }

        Patient patient = new Patient();
        mapRequestToEntity(request, patient);
        Patient saved = patientRepository.save(patient);
        return toResponse(saved);
    }

    @Transactional(readOnly = true)
    public List<PatientResponse> getAllPatients() {
        return patientRepository.findAll().stream()
                .map(this::toResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public PatientResponse getPatientById(Long id) {
        return toResponse(findEntityById(id));
    }

    @Transactional(readOnly = true)
    public List<PatientResponse> searchPatientsByName(String name) {
        return patientRepository.findByPatientNameContainingIgnoreCase(name.trim()).stream()
                .map(this::toResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public PatientResponse findPatientByPhone(String phone) {
        Patient patient = patientRepository.findByPhone(phone.trim())
                .orElseThrow(() -> new ResourceNotFoundException("Patient", "phone", phone));
        return toResponse(patient);
    }

    @Transactional
    public PatientResponse updatePatient(Long id, PatientRequest request) {
        Patient patient = findEntityById(id);
        String email = request.getEmail().trim();
        String phone = request.getPhone().trim();

        patientRepository.findByEmailIgnoreCase(email)
                .filter(existing -> !existing.getPatientId().equals(id))
                .ifPresent(existing -> {
                    throw new ConflictException("Another patient is already registered with email: " + email);
                });

        patientRepository.findByPhone(phone)
                .filter(existing -> !existing.getPatientId().equals(id))
                .ifPresent(existing -> {
                    throw new ConflictException("Another patient is already registered with phone: " + phone);
                });

        mapRequestToEntity(request, patient);
        Patient updated = patientRepository.save(patient);
        return toResponse(updated);
    }

    @Transactional
    public void deletePatient(Long id) {
        Patient patient = findEntityById(id);
        if (appointmentRepository.existsByPatient_PatientId(id)) {
            throw new BusinessValidationException(
                    "Cannot delete patient '" + patient.getPatientName() + "' because appointments exist for this patient"
            );
        }
        patientRepository.delete(patient);
    }

    public Patient findEntityById(Long id) {
        return patientRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Patient", "id", id));
    }

    private void mapRequestToEntity(PatientRequest request, Patient patient) {
        patient.setPatientName(request.getPatientName().trim());
        patient.setEmail(request.getEmail().trim());
        patient.setPhone(request.getPhone().trim());
        patient.setDateOfBirth(request.getDateOfBirth());
        patient.setGender(request.getGender());
        patient.setBloodGroup(request.getBloodGroup().trim().toUpperCase());
        patient.setAddress(request.getAddress().trim());
    }

    private PatientResponse toResponse(Patient patient) {
        PatientResponse response = new PatientResponse();
        response.setPatientId(patient.getPatientId());
        response.setPatientName(patient.getPatientName());
        response.setEmail(patient.getEmail());
        response.setPhone(patient.getPhone());
        response.setDateOfBirth(patient.getDateOfBirth());
        response.setGender(patient.getGender());
        response.setBloodGroup(patient.getBloodGroup());
        response.setAddress(patient.getAddress());
        response.setRegisteredAt(patient.getRegisteredAt());
        return response;
    }
}
