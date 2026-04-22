package com.ctpl.mediassist.modules.patient.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class QueueJoinRequest {
    private String patientId;
    private String hospitalId;
    private String doctorId;
    private String medicalCause;
    private String gender;
    private String bloodGroup;
    private String allergies;
    private Integer age;
}
