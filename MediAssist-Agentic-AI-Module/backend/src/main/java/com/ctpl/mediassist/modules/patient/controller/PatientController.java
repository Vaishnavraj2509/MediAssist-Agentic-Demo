package com.ctpl.mediassist.modules.patient.controller;

import com.ctpl.mediassist.auth.AuthService;
import com.ctpl.mediassist.auth.AuthenticatedUser;
import com.ctpl.mediassist.modules.patient.dto.AuthResponse;
import com.ctpl.mediassist.modules.patient.dto.PatientAppointmentsResponse;
import com.ctpl.mediassist.modules.patient.dto.PatientLabReportsResponse;
import com.ctpl.mediassist.modules.patient.dto.PatientProfileResponse;
import com.ctpl.mediassist.modules.patient.dto.PatientProfileSetupRequest;
import com.ctpl.mediassist.modules.patient.dto.QueueStatusResponse;
import com.ctpl.mediassist.modules.patient.dto.QueueJoinRequest;
import com.ctpl.mediassist.modules.patient.dto.LoginRequest;
import com.ctpl.mediassist.modules.patient.dto.RegisterRequest;
import com.ctpl.mediassist.modules.patient.service.PatientService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/auth")
@RequiredArgsConstructor
@CrossOrigin(originPatterns = {"http://localhost:*", "http://127.0.0.1:*"})
public class PatientController {

    private final AuthService authService;
    private final PatientService patientService;

    /**
     * Register new patient
     * POST /api/auth/register
     */
    @PostMapping("/register")
    public ResponseEntity<AuthResponse> register(@RequestBody RegisterRequest request) {
        AuthResponse response = patientService.register(request);

        if (response.isSuccess()) {
            return ResponseEntity.status(HttpStatus.CREATED).body(response);
        } else {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(response);
        }
    }

    /**
     * Patient login
     * POST /api/auth/login
     */
    @PostMapping("/login")
    public ResponseEntity<AuthResponse> login(@RequestBody LoginRequest request) {
        AuthResponse response = authService.login(request);

        if (response.isSuccess()) {
            return ResponseEntity.ok(response);
        } else {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(response);
        }
    }

    /**
     * Get patient info by ID
     * GET /api/auth/patient/{id}
     */
    @GetMapping("/patient/{id}")
    public ResponseEntity<AuthResponse> getPatientInfo(@PathVariable Long id) {
        AuthResponse response = patientService.getPatientInfo(id);

        if (response.isSuccess()) {
            return ResponseEntity.ok(response);
        } else {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(response);
        }
    }

    @GetMapping("/patient/profile/me")
    public ResponseEntity<PatientProfileResponse> getMyProfile(@AuthenticationPrincipal AuthenticatedUser user) {
        return ResponseEntity.ok(patientService.getProfile(user.getPatientId()));
    }

    @PutMapping("/patient/profile/setup")
    public ResponseEntity<PatientProfileResponse> setupProfile(
            @AuthenticationPrincipal AuthenticatedUser user,
            @RequestBody PatientProfileSetupRequest request) {
        return ResponseEntity.ok(patientService.setupProfile(user.getPatientId(), request));
    }

    @GetMapping("/patient/appointments")
    public ResponseEntity<PatientAppointmentsResponse> getMyAppointments(
            @AuthenticationPrincipal AuthenticatedUser user,
            @RequestParam(required = false) String hospitalId) {
        String resolvedHospitalId = hospitalId != null ? hospitalId : user.getHospitalId();
        return ResponseEntity.ok(patientService.getAppointments(String.valueOf(user.getPatientId()), resolvedHospitalId));
    }

    @GetMapping("/patient/lab-reports")
    public ResponseEntity<PatientLabReportsResponse> getMyLabReports(@AuthenticationPrincipal AuthenticatedUser user) {
        return ResponseEntity.ok(patientService.getLabReports(user.getPatientId(), user.getHospitalId()));
    }

    /**
     * Health check endpoint
     * GET /api/auth/health
     */
    @GetMapping("/health")
    public ResponseEntity<String> health() {
        return ResponseEntity.ok("Auth service is running");
    }

    /**
     * Preview queue slot after face scan
     * POST /api/auth/queue/preview
     */
    @PostMapping("/queue/preview")
    public ResponseEntity<QueueStatusResponse> previewQueue(@RequestBody QueueJoinRequest request) {
        QueueStatusResponse response = patientService.previewQueue(request);
        if (response.isSuccess()) {
            return ResponseEntity.ok(response);
        } else {
            return ResponseEntity.badRequest().body(response);
        }
    }

    /**
     * Join queue after face scan
     * POST /api/auth/queue/join
     */
    @PostMapping("/queue/join")
    public ResponseEntity<QueueStatusResponse> joinQueue(@RequestBody QueueJoinRequest request) {
        QueueStatusResponse response = patientService.joinQueue(request);
        if (response.isSuccess()) {
            return ResponseEntity.status(HttpStatus.CREATED).body(response);
        } else {
            return ResponseEntity.badRequest().body(response);
        }
    }

    /**
     * Get queue status
     * GET /api/auth/queue/status?patientId=1
     */
    @GetMapping("/queue/status")
    public ResponseEntity<QueueStatusResponse> getQueueStatus(@RequestParam String patientId,
            @RequestParam(required = false) String hospitalId) {
        String resolvedHospitalId = hospitalId != null ? hospitalId : "org-001";
        QueueStatusResponse response = patientService.getQueueStatus(patientId, resolvedHospitalId);
        if (response.isSuccess()) {
            return ResponseEntity.ok(response);
        } else {
            return ResponseEntity.notFound().build();
        }
    }

    /**
     * Cancel queue entry
     * DELETE /api/auth/queue/{queueId}/cancel?hospitalId=org-001
     */
    @DeleteMapping("/queue/{queueId}/cancel")
    public ResponseEntity<QueueStatusResponse> cancelQueue(
            @AuthenticationPrincipal AuthenticatedUser user,
            @PathVariable String queueId,
            @RequestParam(required = false) String hospitalId) {
        if (user == null || user.getPatientId() == null) {
            throw new ResponseStatusException(
                    HttpStatus.UNAUTHORIZED,
                    "Patient authentication required. Please login again.");
        }

        String resolvedHospitalId = hospitalId != null ? hospitalId : user.getHospitalId();
        QueueStatusResponse response = patientService.cancelQueue(queueId, resolvedHospitalId, user.getPatientId());
        if (response.isSuccess()) {
            return ResponseEntity.ok(response);
        } else {
            return ResponseEntity.badRequest().body(response);
        }
    }
}
