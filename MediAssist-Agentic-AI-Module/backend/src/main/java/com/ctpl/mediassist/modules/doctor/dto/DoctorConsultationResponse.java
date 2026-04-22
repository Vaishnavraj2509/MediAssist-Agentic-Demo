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
public class DoctorConsultationResponse {
    private String consultationId;
    private String queueId;
    private String appointmentId;
    private String patientId;
    private String patientName;
    private Integer age;
    private String gender;
    private String bloodGroup;
    private Integer queueNumber;
    private String chiefComplaint;
    private String allergies;
    private ConsultationVitalsResponse vitals;
    private List<String> diagnoses;
    private List<ConsultationMedicationResponse> medicines;
    private List<String> orderedTests;
    private String doctorNotes;
    private String followUpInstructions;
    private LocalDateTime startedAt;
    private String queueStatus;
    private List<ConsultationVisitSummaryResponse> previousVisits;
}
