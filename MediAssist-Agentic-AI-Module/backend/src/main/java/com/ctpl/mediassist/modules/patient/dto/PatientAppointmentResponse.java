package com.ctpl.mediassist.modules.patient.dto;

import com.ctpl.mediassist.modules.doctor.dto.ConsultationMedicationResponse;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;
import java.util.List;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class PatientAppointmentResponse {
    private String appointmentId;
    private String appointmentNumber;
    private String queueId;
    private String patientId;
    private String hospitalId;
    private String doctorId;
    private String doctorName;
    private String department;
    private String status;
    private String queueStatus;
    private Integer queueNumber;
    private Integer position;
    private Integer patientsAhead;
    private Integer estimatedWaitMinutes;
    private LocalDateTime scheduledTime;
    private LocalDateTime estimatedStartTime;
    private LocalDateTime estimatedEndTime;
    private String chiefComplaint;
    private String consultationId;
    private String diagnosis;
    private List<ConsultationMedicationResponse> prescriptions;
    private String followUpInstructions;
    private boolean active;
    private boolean canCancel;
}
