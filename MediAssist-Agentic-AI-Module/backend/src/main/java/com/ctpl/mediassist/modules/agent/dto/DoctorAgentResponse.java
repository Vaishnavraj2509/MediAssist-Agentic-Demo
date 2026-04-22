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
public class DoctorAgentResponse {
    private String patientBrief;
    private String symptomSummary;
    private List<String> diagnosisSuggestions;
    private List<AgentMedicationSuggestion> prescriptionSuggestions;
    private List<String> suggestedTests;
    private List<String> historyHighlights;
    private List<String> aiSuggestions;
    private String agentReply;
    private boolean liveModelUsed;
    private String disclaimer;
}
