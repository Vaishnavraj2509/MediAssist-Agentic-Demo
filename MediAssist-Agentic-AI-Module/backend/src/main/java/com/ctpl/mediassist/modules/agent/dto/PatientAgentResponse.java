package com.ctpl.mediassist.modules.agent.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class PatientAgentResponse {
    private String reply;
    private List<String> quickActions;
    private String translatedLanguage;
    private boolean liveModelUsed;
    private String disclaimer;
}
