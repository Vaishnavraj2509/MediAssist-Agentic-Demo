package com.ctpl.mediassist.modules.doctorMode.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class DoctorModeQueuePatientResponse {
    private String queueId;
    private String appointmentId;
    private Integer queueNumber;
    private String status;
    private Long patientId;
    private String patientFirstName;
    private String patientLastName;
    private Integer age;
    private String gender;
    private String bloodGroup;
    private String chiefComplaint;
    private Integer estimatedWaitMinutes;
}
