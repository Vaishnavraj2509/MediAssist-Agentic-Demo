package com.ctpl.mediassist.modules.doctor.controller;

import com.ctpl.mediassist.auth.AuthenticatedUser;
import com.ctpl.mediassist.modules.doctor.dto.ConsultationVitalsRequest;
import com.ctpl.mediassist.modules.doctor.dto.ConsultationVitalsResponse;
import com.ctpl.mediassist.modules.doctor.dto.DoctorConsultationCompletionResponse;
import com.ctpl.mediassist.modules.doctor.dto.DoctorConsultationResponse;
import com.ctpl.mediassist.modules.doctor.dto.DoctorConsultationUpdateRequest;
import com.ctpl.mediassist.modules.doctor.dto.DoctorAvailabilityUpdateRequest;
import com.ctpl.mediassist.modules.doctor.dto.DoctorDashboardSummaryResponse;
import com.ctpl.mediassist.modules.doctor.dto.DoctorMedicalHistoryResponse;
import com.ctpl.mediassist.modules.doctor.dto.DoctorPatientProfileResponse;
import com.ctpl.mediassist.modules.doctor.dto.DoctorPatientSummaryResponse;
import com.ctpl.mediassist.modules.doctor.dto.DoctorProfileResponse;
import com.ctpl.mediassist.modules.doctor.dto.DoctorProfileSetupRequest;
import com.ctpl.mediassist.modules.doctor.dto.DoctorQueueItemResponse;
import com.ctpl.mediassist.modules.doctor.dto.DoctorResponse;
import com.ctpl.mediassist.modules.doctor.dto.DoctorRegisterRequest;
import com.ctpl.mediassist.modules.doctor.service.DoctorConsultationService;
import com.ctpl.mediassist.modules.doctor.service.DoctorDashboardService;
import com.ctpl.mediassist.modules.doctor.service.DoctorService;
import com.ctpl.mediassist.modules.patient.dto.AuthResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.web.bind.annotation.CrossOrigin;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.format.annotation.DateTimeFormat;

import java.time.LocalDate;
import java.util.List;

@RestController
@RequestMapping("/auth/doctors")
@RequiredArgsConstructor
@CrossOrigin(originPatterns = {"http://localhost:*", "http://127.0.0.1:*"})
public class DoctorController {

    private final DoctorService doctorService;
    private final DoctorDashboardService doctorDashboardService;
    private final DoctorConsultationService doctorConsultationService;

    @Value("${app.hospital.id:org-001}")
    private String defaultHospitalId;

    @PostMapping("/register")
    public ResponseEntity<AuthResponse> registerDoctor(@RequestBody DoctorRegisterRequest request) {
        AuthResponse response = doctorService.register(request);
        if (response.isSuccess()) {
            return ResponseEntity.status(HttpStatus.CREATED).body(response);
        }
        return ResponseEntity.badRequest().body(response);
    }

    @GetMapping("/profile/me")
    public ResponseEntity<DoctorProfileResponse> getMyProfile(@AuthenticationPrincipal AuthenticatedUser user) {
        return ResponseEntity.ok(doctorService.getProfile(resolveDoctorId(user)));
    }

    @PutMapping("/profile/setup")
    public ResponseEntity<DoctorProfileResponse> setupProfile(
            @AuthenticationPrincipal AuthenticatedUser user,
            @RequestBody DoctorProfileSetupRequest request) {
        return ResponseEntity.ok(doctorService.setupProfile(resolveDoctorId(user), request));
    }

    @PutMapping("/availability")
    public ResponseEntity<DoctorProfileResponse> updateAvailability(
            @AuthenticationPrincipal AuthenticatedUser user,
            @RequestBody DoctorAvailabilityUpdateRequest request) {
        return ResponseEntity.ok(doctorService.updateAvailability(user.getDoctorId(), request.getActive()));
    }

    @GetMapping({"/appointments/summary", "/dashboard/summary"})
    public ResponseEntity<DoctorDashboardSummaryResponse> getDashboardSummary(
            @AuthenticationPrincipal AuthenticatedUser user) {
        String doctorId = resolveDoctorId(user);
        return ResponseEntity.ok(doctorDashboardService.getSummary(doctorId, user.getHospitalId()));
    }

    @GetMapping("/queue/today")
    public ResponseEntity<List<DoctorQueueItemResponse>> getTodayQueue(
            @AuthenticationPrincipal AuthenticatedUser user) {
        String doctorId = resolveDoctorId(user);
        return ResponseEntity.ok(doctorDashboardService.getTodayQueue(doctorId, user.getHospitalId()));
    }

    @GetMapping("/queue")
    public ResponseEntity<List<DoctorQueueItemResponse>> getQueueByDate(
            @AuthenticationPrincipal AuthenticatedUser user,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date) {
        String doctorId = resolveDoctorId(user);
        LocalDate selectedDate = date != null ? date : LocalDate.now();
        return ResponseEntity.ok(doctorDashboardService.getQueueByDate(doctorId, user.getHospitalId(), selectedDate));
    }

    @GetMapping("/queue/current")
    public ResponseEntity<DoctorQueueItemResponse> getCurrentPatient(
            @AuthenticationPrincipal AuthenticatedUser user) {
        String doctorId = resolveDoctorId(user);
        return doctorDashboardService.getCurrentPatient(doctorId, user.getHospitalId())
                .map(ResponseEntity::ok)
                .orElseGet(() -> ResponseEntity.noContent().build());
    }

    @GetMapping("/queue/upcoming")
    public ResponseEntity<List<DoctorQueueItemResponse>> getUpcomingPatients(
            @AuthenticationPrincipal AuthenticatedUser user) {
        String doctorId = resolveDoctorId(user);
        return ResponseEntity.ok(doctorDashboardService.getUpcomingPatients(doctorId, user.getHospitalId()));
    }

    @GetMapping("/patients/{patientId}")
    public ResponseEntity<DoctorPatientProfileResponse> getPatientProfile(
            @AuthenticationPrincipal AuthenticatedUser user,
            @PathVariable Long patientId) {
        String doctorId = resolveDoctorId(user);
        return ResponseEntity.ok(doctorDashboardService.getPatientProfile(
                doctorId,
                user.getHospitalId(),
                patientId));
    }

    @GetMapping("/patients")
    public ResponseEntity<Page<DoctorPatientSummaryResponse>> getDoctorPatients(
            @AuthenticationPrincipal AuthenticatedUser user,
            @RequestParam(required = false, defaultValue = "") String search,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "10") int size) {
        String doctorId = resolveDoctorId(user);
        PageRequest pageable = PageRequest.of(Math.max(page, 0), Math.max(size, 1));
        return ResponseEntity.ok(doctorDashboardService.getDoctorPatients(
                doctorId,
                user.getHospitalId(),
                search,
                pageable));
    }

    @GetMapping("/patients/{patientId}/history")
    public ResponseEntity<DoctorMedicalHistoryResponse> getMedicalHistory(
            @AuthenticationPrincipal AuthenticatedUser user,
            @PathVariable Long patientId) {
        String doctorId = resolveDoctorId(user);
        return ResponseEntity.ok(doctorConsultationService.getMedicalHistory(
                doctorId,
                user.getHospitalId(),
                patientId));
    }

    @GetMapping("/patients/{patientId}/consultation")
    public ResponseEntity<DoctorConsultationResponse> getConsultation(
            @AuthenticationPrincipal AuthenticatedUser user,
            @PathVariable Long patientId) {
        String doctorId = resolveDoctorId(user);
        return ResponseEntity.ok(doctorConsultationService.getConsultation(
                doctorId,
                user.getHospitalId(),
                patientId));
    }

    @PutMapping("/patients/{patientId}/consultation/vitals")
    public ResponseEntity<ConsultationVitalsResponse> saveVitals(
            @AuthenticationPrincipal AuthenticatedUser user,
            @PathVariable Long patientId,
            @RequestBody ConsultationVitalsRequest request) {
        String doctorId = resolveDoctorId(user);
        return ResponseEntity.ok(doctorConsultationService.saveVitals(
                doctorId,
                user.getHospitalId(),
                patientId,
                request));
    }

    @PutMapping("/patients/{patientId}/consultation")
    public ResponseEntity<DoctorConsultationResponse> saveConsultationDraft(
            @AuthenticationPrincipal AuthenticatedUser user,
            @PathVariable Long patientId,
            @RequestBody DoctorConsultationUpdateRequest request) {
        String doctorId = resolveDoctorId(user);
        return ResponseEntity.ok(doctorConsultationService.saveDraft(
                doctorId,
                user.getHospitalId(),
                patientId,
                request));
    }

    @PostMapping("/patients/{patientId}/consultation/complete")
    public ResponseEntity<DoctorConsultationCompletionResponse> completeConsultationForPatient(
            @AuthenticationPrincipal AuthenticatedUser user,
            @PathVariable Long patientId,
            @RequestBody DoctorConsultationUpdateRequest request) {
        String doctorId = resolveDoctorId(user);
        return ResponseEntity.ok(doctorConsultationService.completeConsultation(
                doctorId,
                user.getHospitalId(),
                patientId,
                request));
    }

    @PostMapping("/queue/{queueId}/start")
    public ResponseEntity<DoctorQueueItemResponse> startConsultation(
            @AuthenticationPrincipal AuthenticatedUser user,
            @PathVariable String queueId) {
        String doctorId = resolveDoctorId(user);
        return ResponseEntity.ok(doctorDashboardService.startConsultation(
                doctorId,
                user.getHospitalId(),
                queueId));
    }

    @PostMapping("/queue/{queueId}/complete")
    public ResponseEntity<DoctorQueueItemResponse> completeConsultation(
            @AuthenticationPrincipal AuthenticatedUser user,
            @PathVariable String queueId) {
        String doctorId = resolveDoctorId(user);
        return ResponseEntity.ok(doctorDashboardService.completeConsultation(
                doctorId,
                user.getHospitalId(),
                queueId));
    }

    @GetMapping("/available")
    public ResponseEntity<List<DoctorResponse>> getAvailableDoctors(
            @RequestParam(required = false) String hospitalId) {
        String resolvedHospitalId = hospitalId != null && !hospitalId.isBlank()
                ? hospitalId
                : defaultHospitalId;
        List<DoctorResponse> response = doctorService.getAvailableDoctors(resolvedHospitalId).stream()
                .map(doctor -> DoctorResponse.builder()
                        .doctorId(doctor.getDoctorId())
                        .hospitalId(doctor.getHospitalId())
                        .firstName(doctor.getFirstName())
                        .lastName(doctor.getLastName())
                        .email(doctor.getEmail())
                        .phone(doctor.getPhone())
                        .specialization(doctor.getSpecialization())
                        .licenseNumber(doctor.getLicenseNumber())
                        .build())
                .toList();
        return ResponseEntity.ok(response);
    }

    private String resolveDoctorId(AuthenticatedUser user) {
        if (user == null) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Invalid doctor session. Please login again.");
        }

        String doctorId = user.getDoctorId();
        if (doctorId != null && !doctorId.isBlank()) {
            return doctorId;
        }

        String email = user.getEmail();
        if (email != null && !email.isBlank()) {
            return doctorService.findActiveDoctorByEmail(email)
                    .filter(doctor -> user.getHospitalId() == null
                            || user.getHospitalId().isBlank()
                            || user.getHospitalId().equals(doctor.getHospitalId()))
                    .map(doctor -> doctor.getDoctorId())
                    .orElseThrow(() -> new ResponseStatusException(
                            HttpStatus.UNAUTHORIZED,
                            "Doctor account not found for this session. Please login again."));
        }

        throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Invalid doctor session. Please login again.");
    }
}
