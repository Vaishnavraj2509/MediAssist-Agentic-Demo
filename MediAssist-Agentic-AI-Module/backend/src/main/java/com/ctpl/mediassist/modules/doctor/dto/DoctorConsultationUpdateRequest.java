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
public class DoctorConsultationUpdateRequest {
    private ConsultationVitalsRequest vitals;
    private List<String> diagnoses;
    private List<ConsultationMedicationRequest> medicines;
    private List<String> orderedTests;
    private String doctorNotes;
    private String followUpInstructions;
}
