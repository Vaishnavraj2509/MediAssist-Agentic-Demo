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
public class ConsultationVitalsResponse {
    private Integer heartRate;
    private Integer systolicBp;
    private Integer diastolicBp;
    private Double temperatureF;
    private Integer oxygenSaturation;
    private LocalDateTime recordedAt;
}
