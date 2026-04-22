package com.ctpl.mediassist.modules.doctor.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class DoctorRegisterRequest {
    private String hospitalId;
    private String licenseNumber;
    private String firstName;
    private String lastName;
    private String specialization;
    private String phone;
    private String email;
    private String password;
    private String availabilitySchedule;
    private String room;
    private String hospitalStartTime;
    private Integer slotMinutes;
}
