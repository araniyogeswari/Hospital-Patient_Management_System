package com.example.hospital.repository;

import com.example.hospital.model.AvailabilityStatus;
import com.example.hospital.model.Doctor;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface DoctorRepository extends JpaRepository<Doctor, Long> {

    Optional<Doctor> findByEmailIgnoreCase(String email);

    boolean existsByEmailIgnoreCase(String email);

    List<Doctor> findByDepartment_DepartmentId(Long departmentId);

    List<Doctor> findBySpecializationContainingIgnoreCase(String specialization);

    List<Doctor> findByAvailabilityStatus(AvailabilityStatus availabilityStatus);

    boolean existsByDepartment_DepartmentId(Long departmentId);
}
