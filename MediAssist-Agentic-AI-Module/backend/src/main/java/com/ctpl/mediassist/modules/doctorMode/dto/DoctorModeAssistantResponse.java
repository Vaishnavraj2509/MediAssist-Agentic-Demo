package com.ctpl.mediassist.modules.doctorMode.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class DoctorModeAssistantResponse {
    private String reply;
    private String provider;
    private String model;
    private boolean fallback;
}
