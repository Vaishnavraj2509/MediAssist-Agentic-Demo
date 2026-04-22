package com.ctpl.mediassist.modules.patient.dto;

import com.ctpl.mediassist.modules.doctor.dto.ConsultationLabOrderResponse;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class PatientLabReportsResponse {
    private String patientId;
    private String patientName;
    private List<ConsultationLabOrderResponse> labReports;
}
