package com.ctpl.mediassist.modules.doctorMode.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class DoctorModeConsultationResponse {
    private String consultationId;
    private String appointmentId;
    private Long patientId;
    private String doctorId;
    private String symptomsText;
    private String diagnosis;
    private String notes;
    private Integer confidenceScore;
    private String aiAnalysisJson;
    private String audioNoteUrl;
    private String status;
    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;
}
