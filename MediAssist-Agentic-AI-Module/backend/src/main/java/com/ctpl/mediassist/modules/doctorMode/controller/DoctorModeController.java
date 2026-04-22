package com.ctpl.mediassist.modules.doctorMode.controller;

import com.ctpl.mediassist.auth.AuthenticatedUser;
import com.ctpl.mediassist.modules.doctorMode.dto.DoctorModeAiAnalysisResponse;
import com.ctpl.mediassist.modules.doctorMode.dto.DoctorModeAssistantResponse;
import com.ctpl.mediassist.modules.doctorMode.dto.DoctorModeApiResponse;
import com.ctpl.mediassist.modules.doctorMode.dto.DoctorModeConsultationCompletionResponse;
import com.ctpl.mediassist.modules.doctorMode.dto.DoctorModeConsultationResponse;
import com.ctpl.mediassist.modules.doctorMode.dto.DoctorModePatientContextResponse;
import com.ctpl.mediassist.modules.doctorMode.dto.DoctorModePrescriptionResponse;
import com.ctpl.mediassist.modules.doctorMode.dto.DoctorModeQueueResponse;
import com.ctpl.mediassist.modules.doctorMode.dto.DoctorModeSessionResponse;
import com.ctpl.mediassist.modules.doctorMode.payload.DoctorModeConsultationRequest;
import com.ctpl.mediassist.modules.doctorMode.payload.DoctorModeAssistantRequest;
import com.ctpl.mediassist.modules.doctorMode.payload.DoctorModePrescriptionRequest;
import com.ctpl.mediassist.modules.doctorMode.payload.DoctorModeSessionStartRequest;
import com.ctpl.mediassist.modules.doctorMode.service.DoctorModeService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.CrossOrigin;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/doctor-mode")
@RequiredArgsConstructor
@CrossOrigin(originPatterns = {"http://localhost:*", "http://127.0.0.1:*"})
public class DoctorModeController {

    private final DoctorModeService doctorModeService;

    @PostMapping("/session/start")
    public ResponseEntity<DoctorModeApiResponse<DoctorModeSessionResponse>> startSession(
            @AuthenticationPrincipal AuthenticatedUser user,
            @RequestBody(required = false) DoctorModeSessionStartRequest request) {
        try {
            return ResponseEntity.ok(DoctorModeApiResponse.success(
                    "Doctor consultation session started",
                    doctorModeService.startSession(user, request)));
        } catch (Exception exception) {
            return buildErrorResponse(exception);
        }
    }

    @GetMapping("/queue")
    public ResponseEntity<DoctorModeApiResponse<DoctorModeQueueResponse>> getQueue(
            @AuthenticationPrincipal AuthenticatedUser user) {
        try {
            return ResponseEntity.ok(DoctorModeApiResponse.success(
                    "Doctor queue loaded",
                    doctorModeService.getQueue(user)));
        } catch (Exception exception) {
            return buildErrorResponse(exception);
        }
    }

    @GetMapping("/patients/{id}")
    public ResponseEntity<DoctorModeApiResponse<DoctorModePatientContextResponse>> getPatient(
            @AuthenticationPrincipal AuthenticatedUser user,
            @PathVariable("id") Long patientId) {
        try {
            return ResponseEntity.ok(DoctorModeApiResponse.success(
                    "Patient context loaded",
                    doctorModeService.getPatient(user, patientId)));
        } catch (Exception exception) {
            return buildErrorResponse(exception);
        }
    }

    @GetMapping("/patients/{id}/history")
    public ResponseEntity<DoctorModeApiResponse<Object>> getHistory(
            @AuthenticationPrincipal AuthenticatedUser user,
            @PathVariable("id") Long patientId) {
        try {
            return ResponseEntity.ok(DoctorModeApiResponse.success(
                    "Patient consultation history loaded",
                    doctorModeService.getHistory(user, patientId)));
        } catch (Exception exception) {
            return buildErrorResponse(exception);
        }
    }

    @PostMapping("/consultation")
    public ResponseEntity<DoctorModeApiResponse<DoctorModeConsultationResponse>> createConsultation(
            @AuthenticationPrincipal AuthenticatedUser user,
            @RequestBody DoctorModeConsultationRequest request) {
        try {
            return ResponseEntity.status(HttpStatus.CREATED).body(DoctorModeApiResponse.success(
                    "Doctor Mode consultation saved",
                    doctorModeService.createConsultation(user, request)));
        } catch (Exception exception) {
            return buildErrorResponse(exception);
        }
    }

    @PutMapping("/consultation/{id}")
    public ResponseEntity<DoctorModeApiResponse<DoctorModeConsultationResponse>> updateConsultation(
            @AuthenticationPrincipal AuthenticatedUser user,
            @PathVariable("id") String consultationId,
            @RequestBody DoctorModeConsultationRequest request) {
        try {
            return ResponseEntity.ok(DoctorModeApiResponse.success(
                    "Doctor Mode consultation updated",
                    doctorModeService.updateConsultation(user, consultationId, request)));
        } catch (Exception exception) {
            return buildErrorResponse(exception);
        }
    }

    @PostMapping("/prescription")
    public ResponseEntity<DoctorModeApiResponse<DoctorModePrescriptionResponse>> createPrescription(
            @AuthenticationPrincipal AuthenticatedUser user,
            @RequestBody DoctorModePrescriptionRequest request) {
        try {
            return ResponseEntity.status(HttpStatus.CREATED).body(DoctorModeApiResponse.success(
                    "Prescription draft saved",
                    doctorModeService.createPrescription(user, request)));
        } catch (Exception exception) {
            return buildErrorResponse(exception);
        }
    }

    @PutMapping("/prescription/{id}")
    public ResponseEntity<DoctorModeApiResponse<DoctorModePrescriptionResponse>> updatePrescription(
            @AuthenticationPrincipal AuthenticatedUser user,
            @PathVariable("id") Long prescriptionId,
            @RequestBody DoctorModePrescriptionRequest request) {
        try {
            return ResponseEntity.ok(DoctorModeApiResponse.success(
                    "Prescription draft updated",
                    doctorModeService.updatePrescription(user, prescriptionId, request)));
        } catch (Exception exception) {
            return buildErrorResponse(exception);
        }
    }

    @PostMapping("/prescription/{id}/confirm")
    public ResponseEntity<DoctorModeApiResponse<DoctorModePrescriptionResponse>> confirmPrescription(
            @AuthenticationPrincipal AuthenticatedUser user,
            @PathVariable("id") Long prescriptionId) {
        try {
            return ResponseEntity.ok(DoctorModeApiResponse.success(
                    "Prescription confirmed and sent",
                    doctorModeService.confirmPrescription(user, prescriptionId)));
        } catch (Exception exception) {
            return buildErrorResponse(exception);
        }
    }

    @PostMapping("/consultation/{id}/complete")
    public ResponseEntity<DoctorModeApiResponse<DoctorModeConsultationCompletionResponse>> completeConsultation(
            @AuthenticationPrincipal AuthenticatedUser user,
            @PathVariable("id") String consultationId) {
        try {
            return ResponseEntity.ok(DoctorModeApiResponse.success(
                    "Doctor Mode consultation completed",
                    doctorModeService.completeConsultation(user, consultationId)));
        } catch (Exception exception) {
            return buildErrorResponse(exception);
        }
    }

    @GetMapping("/ai/analyze")
    public ResponseEntity<DoctorModeApiResponse<DoctorModeAiAnalysisResponse>> analyze(
            @AuthenticationPrincipal AuthenticatedUser user,
            @RequestParam Long patientId,
            @RequestParam(required = false) String symptomsText) {
        try {
            return ResponseEntity.ok(DoctorModeApiResponse.success(
                    "AI analysis generated",
                    doctorModeService.analyzeSymptoms(user, patientId, symptomsText)));
        } catch (Exception exception) {
            return buildErrorResponse(exception);
        }
    }

    @PostMapping("/ai/assistant")
    public ResponseEntity<DoctorModeApiResponse<DoctorModeAssistantResponse>> askAssistant(
            @AuthenticationPrincipal AuthenticatedUser user,
            @RequestBody DoctorModeAssistantRequest request) {
        try {
            return ResponseEntity.ok(DoctorModeApiResponse.success(
                    "Doctor AI assistant response generated",
                    doctorModeService.askAssistant(user, request)));
        } catch (Exception exception) {
            return buildErrorResponse(exception);
        }
    }

    private <T> ResponseEntity<DoctorModeApiResponse<T>> buildErrorResponse(Exception exception) {
        if (exception instanceof org.springframework.web.server.ResponseStatusException responseStatusException) {
            return ResponseEntity.status(HttpStatus.valueOf(responseStatusException.getStatusCode().value()))
                    .body(DoctorModeApiResponse.failure(responseStatusException.getReason()));
        }
        return ResponseEntity.badRequest().body(DoctorModeApiResponse.failure(exception.getMessage()));
    }
}
