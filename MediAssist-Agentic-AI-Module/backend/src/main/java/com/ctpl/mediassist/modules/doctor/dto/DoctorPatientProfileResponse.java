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
public class DoctorPatientProfileResponse {
    private String patientId;
    private String hospitalId;
    private String firstName;
    private String lastName;
    private String email;
    private String phone;
    private String dateOfBirth;
    private Integer age;
    private String gender;
    private String address;
    private String emergencyContact;
    private String bloodGroup;
    private String allergies;
    private String chiefComplaint;
    private String queueId;
    private Integer queueNumber;
    private String queueStatus;
    private LocalDateTime scheduledTime;
    private Integer estimatedWaitMinutes;
    private Boolean profileCompleted;
}
