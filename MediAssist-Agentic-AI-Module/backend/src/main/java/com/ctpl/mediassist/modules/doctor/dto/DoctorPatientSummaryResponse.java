package com.ctpl.mediassist.modules.doctor.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class DoctorPatientSummaryResponse {
    private Long patientId;
    private String firstName;
    private String lastName;
    private Integer age;
    private String gender;
    private String phone;
    private LocalDateTime lastVisit;
}
