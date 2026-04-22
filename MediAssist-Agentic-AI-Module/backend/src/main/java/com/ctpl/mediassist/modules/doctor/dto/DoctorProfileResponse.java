package com.ctpl.mediassist.modules.doctor.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class DoctorProfileResponse {
    private String doctorId;
    private String hospitalId;
    private String firstName;
    private String lastName;
    private String email;
    private String phone;
    private String specialization;
    private String licenseNumber;
    private String availabilitySchedule;
    private String highestQualification;
    private String bachelorsDegree;
    private String mastersDegree;
    private String doctorateDegree;
    private String otherEducation;
    private String certificationDetails;
    private String certificationLink;
    private String registrationCouncil;
    private Integer yearsOfExperience;
    private String hospitalName;
    private String hospitalAddress;
    private String addressLine1;
    private String addressLine2;
    private String city;
    private String state;
    private String postalCode;
    private String country;
    private Boolean profileCompleted;
    private Boolean active;
}
