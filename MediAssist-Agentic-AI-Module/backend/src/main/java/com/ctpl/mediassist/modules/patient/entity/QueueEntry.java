package com.ctpl.mediassist.modules.patient.entity;

import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import java.time.LocalDateTime;

@Entity
@Table(name = "queue_entries")
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class QueueEntry {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    @Column(columnDefinition = "VARCHAR(36)")
    private String queueId;

    @Column(name = "hospital_id", nullable = false)
    private String hospitalId;

    @Column(name = "patient_id", nullable = false)
    private Long patientId;

    @Column(name = "doctor_id", nullable = false)
    private String doctorId;

    @Column(name = "queue_number")
    private Integer queueNumber;

    @Column(name = "position")
    private Integer position;

    @Column(nullable = false)
    private String status = "JOINED"; // JOINED, ASSIGNED, COMPLETED, CANCELLED

    @Column(name = "joined_at", nullable = false)
    private LocalDateTime joinedAt;

    @Column(name = "estimated_start_time")
    private LocalDateTime estimatedStartTime;

    @Column(name = "estimated_end_time")
    private LocalDateTime estimatedEndTime;

    @Column(name = "appointment_id")
    private String appointmentId;

    @PrePersist
    protected void onCreate() {
        if (queueId == null || queueId.isBlank()) {
            queueId = java.util.UUID.randomUUID().toString();
        }
        this.joinedAt = LocalDateTime.now();
    }
}
