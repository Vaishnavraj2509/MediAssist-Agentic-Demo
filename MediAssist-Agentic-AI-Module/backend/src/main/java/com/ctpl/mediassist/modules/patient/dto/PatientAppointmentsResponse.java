package com.ctpl.mediassist.modules.patient.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class PatientAppointmentsResponse {
    private boolean success;
    private String message;
    private List<PatientAppointmentResponse> appointments;
}
