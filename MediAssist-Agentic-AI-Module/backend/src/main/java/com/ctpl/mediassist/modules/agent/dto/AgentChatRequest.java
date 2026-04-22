package com.ctpl.mediassist.modules.agent.dto;

import lombok.Data;

@Data
public class AgentChatRequest {
    private String transcript;
    private String message;
    private String language;
}
