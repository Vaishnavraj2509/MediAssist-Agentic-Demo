package com.ctpl.mediassist.modules.agent.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class AgentMedicationSuggestion {
    private String name;
    private String dosage;
    private String frequency;
    private String duration;
    private String instructions;
}
