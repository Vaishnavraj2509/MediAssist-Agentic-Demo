package com.ctpl.mediassist.modules.doctorMode.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class DoctorModeMedicineDto {
    private String name;
    private String dosage;
    private String frequency;
    private String duration;
    private String timing;
    private String instructions;
}
