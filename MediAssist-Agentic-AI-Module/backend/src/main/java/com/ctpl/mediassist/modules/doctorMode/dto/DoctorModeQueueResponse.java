package com.ctpl.mediassist.modules.doctorMode.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class DoctorModeQueueResponse {
    private List<DoctorModeQueuePatientResponse> patients;
    private Integer count;
    private Integer averageWaitMinutes;
}
