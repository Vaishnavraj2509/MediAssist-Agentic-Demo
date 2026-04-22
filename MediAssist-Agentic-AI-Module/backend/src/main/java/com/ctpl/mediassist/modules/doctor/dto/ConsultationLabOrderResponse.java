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
public class ConsultationLabOrderResponse {
    private Long labOrderId;
    private String testName;
    private String status;
    private String labName;
    private String resultSummary;
    private LocalDateTime orderedAt;
    private String requestedBy;
}
