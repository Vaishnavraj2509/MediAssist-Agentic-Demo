package com.ctpl.mediassist.modules.doctorMode.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class DoctorModeSessionResponse {
    private String queueId;
    private String consultationId;
    private String appointmentId;
    private Long patientId;
    private String status;
}
