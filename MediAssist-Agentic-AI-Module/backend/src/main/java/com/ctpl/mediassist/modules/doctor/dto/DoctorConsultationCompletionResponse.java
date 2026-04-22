package com.ctpl.mediassist.modules.doctor.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class DoctorConsultationCompletionResponse {
    private String consultationId;
    private String patientName;
    private List<String> diagnoses;
    private Integer medicinesCount;
    private List<String> labTests;
    private String followUpInstructions;
    private Integer visitDurationMinutes;
    private DoctorQueueItemResponse nextPatient;
}
