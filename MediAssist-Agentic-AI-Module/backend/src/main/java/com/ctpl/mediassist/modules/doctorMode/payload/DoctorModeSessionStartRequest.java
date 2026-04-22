package com.ctpl.mediassist.modules.doctorMode.payload;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class DoctorModeSessionStartRequest {
    private String queueId;
    private Long patientId;
}
