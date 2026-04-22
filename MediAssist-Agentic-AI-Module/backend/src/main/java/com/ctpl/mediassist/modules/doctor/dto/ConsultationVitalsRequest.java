package com.ctpl.mediassist.modules.doctor.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ConsultationVitalsRequest {
    private Integer heartRate;
    private Integer systolicBp;
    private Integer diastolicBp;
    private Double temperatureF;
    private Integer oxygenSaturation;
}
