package com.ctpl.mediassist.modules.doctorMode.dto;

import com.ctpl.mediassist.modules.doctor.dto.ConsultationVitalsResponse;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class DoctorModePatientContextResponse {
    private Long id;
    private String appointmentId;
    private String consultationId;
    private String firstName;
    private String lastName;
    private String name;
    private Integer age;
    private String gender;
    private String bloodGroup;
    private String allergies;
    private String chiefComplaint;
    private Integer queueNumber;
    private String queueStatus;
    private ConsultationVitalsResponse vitals;
    private List<String> symptoms;
    private String liveTranscript;
    private String medicalSummary;
}
