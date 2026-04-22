package com.ctpl.mediassist.modules.doctor.repository;

import com.ctpl.mediassist.modules.doctor.entity.Consultation;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface ConsultationRepository extends JpaRepository<Consultation, String> {
    Optional<Consultation> findByQueueId(String queueId);

    List<Consultation> findByPatientIdAndHospitalIdOrderByStartedAtDesc(Long patientId, String hospitalId);

    List<Consultation> findByPatientIdAndHospitalIdAndStatusOrderByCompletedAtDescStartedAtDesc(
            Long patientId,
            String hospitalId,
            String status);
}
