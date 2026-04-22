package com.ctpl.mediassist.modules.doctorMode.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class DoctorModeAiAnalysisResponse {
    private String consultationId;
    private Long prescriptionId;
    private String diagnosis;
    private Integer confidence;
    private List<String> symptomsDetected;
    private List<DoctorModeMedicineDto> prescription;
    private String notes;
    private String prescriptionStatus;
}
