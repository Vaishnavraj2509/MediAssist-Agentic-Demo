package com.ctpl.mediassist.modules.patient.repository;

import com.ctpl.mediassist.modules.patient.entity.Patient;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;
import java.util.Optional;

@Repository
public interface PatientRepository extends JpaRepository<Patient, Long> {
    Optional<Patient> findByEmail(String email); // Legacy

    boolean existsByEmail(String email); // Legacy

    boolean existsByPhone(String phone); // Legacy

    Optional<Patient> findByEmailAndHospitalId(String email, String hospitalId);

    Optional<Patient> findByIdAndHospitalId(Long id, String hospitalId);

    boolean existsByEmailAndHospitalId(String email, String hospitalId);

    boolean existsByPhoneAndHospitalId(String phone, String hospitalId);

    @Query("""
            SELECT DISTINCT p
            FROM Patient p
            JOIN QueueEntry q ON q.patientId = p.id
            WHERE p.hospitalId = :hospitalId
              AND q.hospitalId = :hospitalId
              AND q.doctorId = :doctorId
              AND q.status <> 'CANCELLED'
              AND (
                :search IS NULL OR :search = '' OR
                LOWER(p.firstName) LIKE LOWER(CONCAT('%', :search, '%')) OR
                LOWER(p.lastName) LIKE LOWER(CONCAT('%', :search, '%')) OR
                LOWER(CONCAT(p.firstName, ' ', p.lastName)) LIKE LOWER(CONCAT('%', :search, '%'))
              )
            """)
    Page<Patient> findDoctorPatients(
            @Param("hospitalId") String hospitalId,
            @Param("doctorId") String doctorId,
            @Param("search") String search,
            Pageable pageable);
}
