package com.ctpl.mediassist.modules.doctorMode.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class DoctorModeApiResponse<T> {
    private boolean success;
    private String message;
    private T data;

    public static <T> DoctorModeApiResponse<T> success(String message, T data) {
        return DoctorModeApiResponse.<T>builder()
                .success(true)
                .message(message)
                .data(data)
                .build();
    }

    public static <T> DoctorModeApiResponse<T> failure(String message) {
        return DoctorModeApiResponse.<T>builder()
                .success(false)
                .message(message)
                .build();
    }
}
