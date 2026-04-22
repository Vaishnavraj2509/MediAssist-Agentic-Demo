package com.ctpl.mediassist.modules.doctor.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

@Entity
@Table(name = "consultation_vitals")
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ConsultationVitals {

    @Id
    @Column(name = "consultation_id", length = 36)
    private String consultationId;

    @Column(name = "heart_rate")
    private Integer heartRate;

    @Column(name = "systolic_bp")
    private Integer systolicBp;

    @Column(name = "diastolic_bp")
    private Integer diastolicBp;

    @Column(name = "temperature_f")
    private Double temperatureF;

    @Column(name = "oxygen_saturation")
    private Integer oxygenSaturation;

    @Column(name = "recorded_at", nullable = false)
    private LocalDateTime recordedAt;

    @PrePersist
    @PreUpdate
    protected void touchRecordedAt() {
        recordedAt = LocalDateTime.now();
    }
}
