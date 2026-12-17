package com.example.hospital.service;

import com.example.hospital.dto.DepartmentRequest;
import com.example.hospital.dto.DepartmentResponse;
import com.example.hospital.exception.BusinessValidationException;
import com.example.hospital.exception.ConflictException;
import com.example.hospital.exception.ResourceNotFoundException;
import com.example.hospital.model.Department;
import com.example.hospital.model.DepartmentStatus;
import com.example.hospital.repository.DepartmentRepository;
import com.example.hospital.repository.DoctorRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
public class DepartmentService {

    private final DepartmentRepository departmentRepository;
    private final DoctorRepository doctorRepository;

    public DepartmentService(DepartmentRepository departmentRepository, DoctorRepository doctorRepository) {
        this.departmentRepository = departmentRepository;
        this.doctorRepository = doctorRepository;
    }

    @Transactional
    public DepartmentResponse createDepartment(DepartmentRequest request) {
        String trimmedName = request.getDepartmentName().trim();
        if (departmentRepository.existsByDepartmentNameIgnoreCase(trimmedName)) {
            throw new ConflictException("Department already exists with name: " + trimmedName);
        }

        Department department = new Department();
        department.setDepartmentName(trimmedName);
        department.setDescription(request.getDescription());
        department.setFloorNumber(request.getFloorNumber());
        department.setDepartmentStatus(
                request.getDepartmentStatus() != null ? request.getDepartmentStatus() : DepartmentStatus.ACTIVE
        );

        Department saved = departmentRepository.save(department);
        return toResponse(saved);
    }

    @Transactional(readOnly = true)
    public List<DepartmentResponse> getAllDepartments() {
        return departmentRepository.findAll().stream()
                .map(this::toResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public DepartmentResponse getDepartmentById(Long id) {
        Department department = findEntityById(id);
        return toResponse(department);
    }

    @Transactional
    public DepartmentResponse updateDepartment(Long id, DepartmentRequest request) {
        Department department = findEntityById(id);
        String trimmedName = request.getDepartmentName().trim();

        departmentRepository.findByDepartmentNameIgnoreCase(trimmedName)
                .filter(existing -> !existing.getDepartmentId().equals(id))
                .ifPresent(existing -> {
                    throw new ConflictException("Another department already exists with name: " + trimmedName);
                });

        department.setDepartmentName(trimmedName);
        department.setDescription(request.getDescription());
        department.setFloorNumber(request.getFloorNumber());
        if (request.getDepartmentStatus() != null) {
            department.setDepartmentStatus(request.getDepartmentStatus());
        }

        Department updated = departmentRepository.save(department);
        return toResponse(updated);
    }

    @Transactional
    public void deleteDepartment(Long id) {
        Department department = findEntityById(id);
        if (doctorRepository.existsByDepartment_DepartmentId(id)) {
            throw new BusinessValidationException(
                    "Cannot delete department '" + department.getDepartmentName() + "' because doctors are assigned to it"
            );
        }
        departmentRepository.delete(department);
    }

    public Department findEntityById(Long id) {
        return departmentRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Department", "id", id));
    }

    private DepartmentResponse toResponse(Department department) {
        DepartmentResponse response = new DepartmentResponse();
        response.setDepartmentId(department.getDepartmentId());
        response.setDepartmentName(department.getDepartmentName());
        response.setDescription(department.getDescription());
        response.setFloorNumber(department.getFloorNumber());
        response.setDepartmentStatus(department.getDepartmentStatus());
        response.setDoctorCount(department.getDoctors() != null ? department.getDoctors().size() : 0);
        return response;
    }
}
