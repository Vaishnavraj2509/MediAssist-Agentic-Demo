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
public class DoctorQueueItemResponse {
    private String queueId;
    private String appointmentId;
    private Integer queueNumber;
    private String status;
    private LocalDateTime scheduledTime;
    private LocalDateTime joinedAt;
    private Long patientId;
    private String patientFirstName;
    private String patientLastName;
    private Integer age;
    private String gender;
    private String bloodGroup;
    private String chiefComplaint;
    private Integer estimatedWaitMinutes;
}
