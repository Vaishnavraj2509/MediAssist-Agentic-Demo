package com.ctpl.mediassist.modules.patient.repository;

import com.ctpl.mediassist.modules.patient.entity.QueueEntry;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

@Repository
public interface QueueEntryRepository extends JpaRepository<QueueEntry, String> {

    List<QueueEntry> findByHospitalIdAndDoctorIdAndJoinedAtBetweenOrderByQueueNumberAsc(
            String hospitalId, String doctorId, LocalDateTime dateStart, LocalDateTime dateEnd);

    List<QueueEntry> findByHospitalIdAndDoctorIdAndStatusAndJoinedAtBetweenOrderByJoinedAtAsc(
            String hospitalId, String doctorId, String status, LocalDateTime dateStart, LocalDateTime dateEnd);

    @Query("SELECT COUNT(q) FROM QueueEntry q WHERE q.hospitalId = :hospitalId AND q.doctorId = :doctorId " +
            "AND q.status = 'JOINED' AND q.joinedAt >= :dayStart AND q.joinedAt < :dayEnd AND q.joinedAt < :joinedAt")
    long countPatientsBefore(@Param("hospitalId") String hospitalId,
            @Param("doctorId") String doctorId,
            @Param("dayStart") LocalDateTime dayStart,
            @Param("dayEnd") LocalDateTime dayEnd,
            @Param("joinedAt") LocalDateTime joinedAt);

    Optional<QueueEntry> findTopByPatientIdAndHospitalIdAndStatusOrderByJoinedAtDesc(
            Long patientId, String hospitalId, String status);

    Optional<QueueEntry> findTopByPatientIdAndHospitalIdOrderByJoinedAtDesc(
            Long patientId,
            String hospitalId);

    Optional<QueueEntry> findTopByPatientIdAndDoctorIdAndHospitalIdOrderByJoinedAtDesc(
            Long patientId,
            String doctorId,
            String hospitalId);

    @Query("SELECT COUNT(q) FROM QueueEntry q WHERE q.hospitalId = :hospitalId AND q.doctorId = :doctorId " +
            "AND q.status = 'JOINED' AND q.joinedAt >= :dayStart AND q.joinedAt < :dayEnd")
    long countTodayQueue(@Param("hospitalId") String hospitalId,
            @Param("doctorId") String doctorId,
            @Param("dayStart") LocalDateTime dayStart,
            @Param("dayEnd") LocalDateTime dayEnd);

    @Query("SELECT MAX(q.queueNumber) FROM QueueEntry q WHERE q.hospitalId = :hospitalId AND q.doctorId = :doctorId " +
            "AND q.joinedAt >= :dayStart AND q.joinedAt < :dayEnd AND q.status <> 'CANCELLED'")
    Integer findMaxQueueNumberForDay(@Param("hospitalId") String hospitalId,
            @Param("doctorId") String doctorId,
            @Param("dayStart") LocalDateTime dayStart,
            @Param("dayEnd") LocalDateTime dayEnd);
}
