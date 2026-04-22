package com.ctpl.mediassist.modules.doctorMode.payload;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class DoctorModeAssistantRequest {
    private Long patientId;
    private String message;
    private List<String> conversationHistory;
}
