package com.ctpl.mediassist.modules.doctorMode.payload;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.Map;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class DoctorModeConsultationRequest {
    private String consultationId;
    private String appointmentId;
    private Long patientId;
    private String symptomsText;
    private String diagnosis;
    private String notes;
    private Integer confidenceScore;
    private Map<String, Object> aiAnalysisJson;
    private String audioNoteUrl;
    private String status;
}
