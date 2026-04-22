package com.ctpl.mediassist.modules.patient.entity;

import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import java.time.LocalDateTime;

@Entity
@Table(name = "appointments")
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Appointment {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    @Column(columnDefinition = "VARCHAR(36)")
    private String appointmentId;

    @Column(name = "hospital_id", nullable = false)
    private String hospitalId;

    @Column(name = "patient_id", nullable = false)
    private Long patientId;

    @Column(name = "doctor_id", nullable = false)
    private String doctorId;

    @Column(name = "queue_id", nullable = false)
    private String queueId;

    @Column(name = "appointment_number")
    private String appointmentNumber;

    @Column(nullable = false)
    private String status = "SCHEDULED";

    @Column(name = "scheduled_time", nullable = false)
    private LocalDateTime scheduledTime;

    @Column(name = "chief_complaint")
    private String chiefComplaint;

    @PrePersist
    protected void onCreate() {
        if (this.appointmentId == null || this.appointmentId.isBlank()) {
            this.appointmentId = java.util.UUID.randomUUID().toString();
        }
        if (this.appointmentNumber == null) {
            this.appointmentNumber = "APT-" + this.appointmentId.substring(0, 8).toUpperCase();
        }
    }
}
