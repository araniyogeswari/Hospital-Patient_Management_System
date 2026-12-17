package com.example.hospital.service;

import com.example.hospital.dto.DoctorRequest;
import com.example.hospital.dto.DoctorResponse;
import com.example.hospital.exception.BusinessValidationException;
import com.example.hospital.exception.ConflictException;
import com.example.hospital.exception.ResourceNotFoundException;
import com.example.hospital.model.AvailabilityStatus;
import com.example.hospital.model.Department;
import com.example.hospital.model.Doctor;
import com.example.hospital.repository.AppointmentRepository;
import com.example.hospital.repository.DoctorRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
public class DoctorService {

    private final DoctorRepository doctorRepository;
    private final DepartmentService departmentService;
    private final AppointmentRepository appointmentRepository;

    public DoctorService(
            DoctorRepository doctorRepository,
            DepartmentService departmentService,
            AppointmentRepository appointmentRepository) {
        this.doctorRepository = doctorRepository;
        this.departmentService = departmentService;
        this.appointmentRepository = appointmentRepository;
    }

    @Transactional
    public DoctorResponse createDoctor(DoctorRequest request) {
        String email = request.getEmail().trim();
        if (doctorRepository.existsByEmailIgnoreCase(email)) {
            throw new ConflictException("Doctor already registered with email: " + email);
        }

        Department department = departmentService.findEntityById(request.getDepartmentId());

        Doctor doctor = new Doctor();
        mapRequestToEntity(request, doctor, department);
        Doctor saved = doctorRepository.save(doctor);
        return toResponse(saved);
    }

    @Transactional(readOnly = true)
    public List<DoctorResponse> getAllDoctors() {
        return doctorRepository.findAll().stream()
                .map(this::toResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public DoctorResponse getDoctorById(Long id) {
        return toResponse(findEntityById(id));
    }

    @Transactional(readOnly = true)
    public List<DoctorResponse> getDoctorsByDepartment(Long departmentId) {
        departmentService.findEntityById(departmentId);
        return doctorRepository.findByDepartment_DepartmentId(departmentId).stream()
                .map(this::toResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<DoctorResponse> getDoctorsBySpecialization(String specialization) {
        return doctorRepository.findBySpecializationContainingIgnoreCase(specialization.trim()).stream()
                .map(this::toResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<DoctorResponse> getAvailableDoctors() {
        return doctorRepository.findByAvailabilityStatus(AvailabilityStatus.AVAILABLE).stream()
                .map(this::toResponse)
                .toList();
    }

    @Transactional
    public DoctorResponse updateDoctor(Long id, DoctorRequest request) {
        Doctor doctor = findEntityById(id);
        String email = request.getEmail().trim();

        doctorRepository.findByEmailIgnoreCase(email)
                .filter(existing -> !existing.getDoctorId().equals(id))
                .ifPresent(existing -> {
                    throw new ConflictException("Another doctor is already registered with email: " + email);
                });

        Department department = departmentService.findEntityById(request.getDepartmentId());
        mapRequestToEntity(request, doctor, department);

        Doctor updated = doctorRepository.save(doctor);
        return toResponse(updated);
    }

    @Transactional
    public void deleteDoctor(Long id) {
        Doctor doctor = findEntityById(id);
        if (appointmentRepository.existsByDoctor_DoctorId(id)) {
            throw new BusinessValidationException(
                    "Cannot delete doctor '" + doctor.getDoctorName() + "' because appointments are linked to this doctor"
            );
        }
        doctorRepository.delete(doctor);
    }

    public Doctor findEntityById(Long id) {
        return doctorRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Doctor", "id", id));
    }

    private void mapRequestToEntity(DoctorRequest request, Doctor doctor, Department department) {
        doctor.setDoctorName(request.getDoctorName().trim());
        doctor.setEmail(request.getEmail().trim());
        doctor.setPhone(request.getPhone().trim());
        doctor.setSpecialization(request.getSpecialization().trim());
        doctor.setQualification(request.getQualification().trim());
        doctor.setConsultationFee(request.getConsultationFee());
        doctor.setDepartment(department);
        doctor.setAvailabilityStatus(
                request.getAvailabilityStatus() != null ? request.getAvailabilityStatus() : AvailabilityStatus.AVAILABLE
        );
    }

    private DoctorResponse toResponse(Doctor doctor) {
        DoctorResponse response = new DoctorResponse();
        response.setDoctorId(doctor.getDoctorId());
        response.setDoctorName(doctor.getDoctorName());
        response.setEmail(doctor.getEmail());
        response.setPhone(doctor.getPhone());
        response.setSpecialization(doctor.getSpecialization());
        response.setQualification(doctor.getQualification());
        response.setConsultationFee(doctor.getConsultationFee());
        response.setDepartmentId(doctor.getDepartment().getDepartmentId());
        response.setDepartmentName(doctor.getDepartment().getDepartmentName());
        response.setAvailabilityStatus(doctor.getAvailabilityStatus());
        return response;
    }
}
