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
public class DoctorMedicalHistoryResponse {
    private String patientId;
    private String patientName;
    private Integer totalVisits;
    private List<ConsultationHistoryItemResponse> history;
    private List<ConsultationLabOrderResponse> labReports;
}
