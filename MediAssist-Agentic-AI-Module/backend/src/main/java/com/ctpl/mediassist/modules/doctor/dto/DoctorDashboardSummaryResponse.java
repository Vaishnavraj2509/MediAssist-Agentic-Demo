package com.ctpl.mediassist.modules.doctor.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class DoctorDashboardSummaryResponse {
    private String doctorId;
    private String doctorName;
    private String specialization;
    private Integer todayQueueCount;
    private Integer waitingNowCount;
    private Integer completedTodayCount;
    private boolean profileCompleted;
}
