package com.ctpl.mediassist.modules.doctorMode.payload;

import com.ctpl.mediassist.modules.doctorMode.dto.DoctorModeMedicineDto;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;
import java.util.List;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class DoctorModePrescriptionRequest {
    private String consultationId;
    private Long patientId;
    private List<DoctorModeMedicineDto> medicines;
    private String status;
    private LocalDateTime expiresAt;
}
