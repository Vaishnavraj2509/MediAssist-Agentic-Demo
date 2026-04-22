package com.ctpl.mediassist.modules.patient.repository;

import com.ctpl.mediassist.modules.patient.entity.Appointment;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Optional;
import java.time.LocalDateTime;
import java.util.List;

@Repository
public interface AppointmentRepository extends JpaRepository<Appointment, String> {
    Optional<Appointment> findByQueueId(String queueId);

    List<Appointment> findByPatientIdAndHospitalIdOrderByScheduledTimeDesc(
            Long patientId,
            String hospitalId);

    Optional<Appointment> findTopByPatientIdAndDoctorIdAndHospitalIdOrderByScheduledTimeDesc(
            Long patientId,
            String doctorId,
            String hospitalId);

    Optional<Appointment> findTopByDoctorIdAndHospitalIdAndScheduledTimeBetweenOrderByScheduledTimeDesc(
            String doctorId,
            String hospitalId,
            LocalDateTime start,
            LocalDateTime end);
}
