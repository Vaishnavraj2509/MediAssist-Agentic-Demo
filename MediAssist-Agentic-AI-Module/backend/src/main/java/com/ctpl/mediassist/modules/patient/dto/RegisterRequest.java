package com.ctpl.mediassist.modules.patient.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class RegisterRequest {
    private String hospitalId = "org-001";
    private String firstName;
    private String lastName;
    private String dateOfBirth;
    private String gender;
    private Integer age;
    private String address;
    private String emergencyContact;
    private String bloodGroup;
    private String email;
    private String phone;
    private String password;
}
