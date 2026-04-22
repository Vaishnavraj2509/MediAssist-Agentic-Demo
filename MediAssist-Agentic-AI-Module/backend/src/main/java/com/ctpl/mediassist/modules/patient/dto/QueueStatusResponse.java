package com.ctpl.mediassist.modules.patient.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import java.time.LocalDateTime;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class QueueStatusResponse {
    private String queueId;
    private String appointmentId;
    private String patientId;
    private String hospitalId;
    private String doctorId;
    private String doctorName;
    private String department;
    private String doctorRoom;
    private Boolean doctorActive;
    private Integer slotMinutes;
    private Integer queueNumber;
    private Integer position;
    private Integer patientsAhead;
    private Integer estimatedWaitMinutes;
    private String status;
    private LocalDateTime joinedAt;
    private LocalDateTime estimatedStartTime;
    private LocalDateTime estimatedEndTime;
    private String appointmentNumber;
    private boolean preview;
    private boolean success;
    private String message;
}
