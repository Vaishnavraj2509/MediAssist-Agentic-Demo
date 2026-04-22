package com.ctpl.mediassist.modules.patient.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class AuthResponse {
    private String patientId;
    private String doctorId;
    private String token;
    private String tokenType;
    private String portal;
    private String hospitalId;
    private String firstName;
    private String lastName;
    private String email;
    private String phone;
    private String specialization;
    private String licenseNumber;
    private String department;
    private String room;
    private String hospitalStartTime;
    private Integer slotMinutes;
    private Boolean profileCompleted;
    private String message;
    private boolean success;
}
