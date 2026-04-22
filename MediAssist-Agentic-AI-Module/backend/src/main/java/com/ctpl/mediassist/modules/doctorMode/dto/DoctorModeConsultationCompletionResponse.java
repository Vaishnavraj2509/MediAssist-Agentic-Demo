package com.ctpl.mediassist.modules.doctorMode.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class DoctorModeConsultationCompletionResponse {
    private String consultationId;
    private String patientName;
    private DoctorModeQueuePatientResponse nextPatient;
}
