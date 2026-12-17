package com.example.hospital.repository;

import com.example.hospital.model.MedicalRecord;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface MedicalRecordRepository extends JpaRepository<MedicalRecord, Long> {

    List<MedicalRecord> findByPatient_PatientIdOrderByRecordDateDesc(Long patientId);

    List<MedicalRecord> findByDoctor_DoctorIdOrderByRecordDateDesc(Long doctorId);

    Optional<MedicalRecord> findByAppointment_AppointmentId(Long appointmentId);

    boolean existsByAppointment_AppointmentId(Long appointmentId);
}
