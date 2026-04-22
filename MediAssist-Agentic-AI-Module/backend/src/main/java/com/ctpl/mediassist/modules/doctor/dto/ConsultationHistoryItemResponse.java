package com.ctpl.mediassist.modules.doctor.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;
import java.util.List;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ConsultationHistoryItemResponse {
    private String consultationId;
    private String appointmentId;
    private String queueId;
    private LocalDateTime consultationDate;
    private String title;
    private String doctorName;
    private String specialty;
    private Integer visitDurationMinutes;
    private String doctorNotes;
    private List<String> diagnoses;
    private List<ConsultationMedicationResponse> prescriptions;
}
