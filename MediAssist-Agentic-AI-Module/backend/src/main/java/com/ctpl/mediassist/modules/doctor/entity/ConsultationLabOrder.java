package com.ctpl.mediassist.modules.doctor.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

@Entity
@Table(name = "consultation_lab_orders")
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ConsultationLabOrder {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "consultation_id", nullable = false, length = 36)
    private String consultationId;

    @Column(name = "test_name", nullable = false)
    private String testName;

    @Column(nullable = false)
    @Builder.Default
    private String status = "ORDERED";

    @Column(name = "lab_name")
    private String labName;

    @Column(name = "result_summary")
    private String resultSummary;

    @Column(name = "ordered_at", nullable = false)
    private LocalDateTime orderedAt;

    @PrePersist
    protected void onCreate() {
        if (orderedAt == null) {
            orderedAt = LocalDateTime.now();
        }
        if (status == null || status.isBlank()) {
            status = "ORDERED";
        }
    }
}
