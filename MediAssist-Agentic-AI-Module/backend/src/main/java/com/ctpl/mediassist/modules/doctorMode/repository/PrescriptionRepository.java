package com.ctpl.mediassist.modules.doctorMode.repository;

import com.ctpl.mediassist.modules.doctorMode.entity.Prescription;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface PrescriptionRepository extends JpaRepository<Prescription, Long> {
    Optional<Prescription> findTopByConsultationIdOrderByCreatedAtDescIdDesc(String consultationId);
}
