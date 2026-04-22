package com.ctpl.mediassist.modules.doctor.controller;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import org.mockito.Mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.web.server.ResponseStatusException;

import com.ctpl.mediassist.auth.AuthenticatedUser;
import com.ctpl.mediassist.modules.doctor.dto.ConsultationVitalsRequest;
import com.ctpl.mediassist.modules.doctor.dto.ConsultationVitalsResponse;
import com.ctpl.mediassist.modules.doctor.dto.DoctorAvailabilityUpdateRequest;
import com.ctpl.mediassist.modules.doctor.dto.DoctorConsultationCompletionResponse;
import com.ctpl.mediassist.modules.doctor.dto.DoctorConsultationResponse;
import com.ctpl.mediassist.modules.doctor.dto.DoctorConsultationUpdateRequest;
import com.ctpl.mediassist.modules.doctor.dto.DoctorDashboardSummaryResponse;
import com.ctpl.mediassist.modules.doctor.dto.DoctorPatientProfileResponse;
import com.ctpl.mediassist.modules.doctor.dto.DoctorPatientSummaryResponse;
import com.ctpl.mediassist.modules.doctor.dto.DoctorProfileResponse;
import com.ctpl.mediassist.modules.doctor.dto.DoctorProfileSetupRequest;
import com.ctpl.mediassist.modules.doctor.dto.DoctorQueueItemResponse;
import com.ctpl.mediassist.modules.doctor.dto.DoctorRegisterRequest;
import com.ctpl.mediassist.modules.doctor.dto.DoctorResponse;
import com.ctpl.mediassist.modules.doctor.entity.Doctor;
import com.ctpl.mediassist.modules.doctor.service.DoctorConsultationService;
import com.ctpl.mediassist.modules.doctor.service.DoctorDashboardService;
import com.ctpl.mediassist.modules.doctor.service.DoctorService;
import com.ctpl.mediassist.modules.patient.dto.AuthResponse;

@ExtendWith(MockitoExtension.class)
class DoctorControllerTest {

    @Mock
    private DoctorService doctorService;
    @Mock
    private DoctorDashboardService doctorDashboardService;
    @Mock
    private DoctorConsultationService doctorConsultationService;

    private DoctorController doctorController;

    @BeforeEach
    void setUp() {
        doctorController = new DoctorController(doctorService, doctorDashboardService, doctorConsultationService);
        ReflectionTestUtils.setField(doctorController, "defaultHospitalId", "org-default");
    }

    @Test
    void registerDoctorReturnsCreatedWhenRegistrationSucceeds() {
        AuthResponse response = AuthResponse.builder().success(true).doctorId("doc-1").build();
        when(doctorService.register(any(DoctorRegisterRequest.class))).thenReturn(response);

        ResponseEntity<AuthResponse> result = doctorController.registerDoctor(DoctorRegisterRequest.builder().build());

        assertThat(result.getStatusCode()).isEqualTo(HttpStatus.CREATED);
        assertThat(result.getBody()).isSameAs(response);
    }

    @Test
    void registerDoctorReturnsBadRequestWhenRegistrationFails() {
        AuthResponse response = AuthResponse.builder().success(false).message("Email already registered").build();
        when(doctorService.register(any(DoctorRegisterRequest.class))).thenReturn(response);

        ResponseEntity<AuthResponse> result = doctorController.registerDoctor(DoctorRegisterRequest.builder().build());

        assertThat(result.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
        assertThat(result.getBody()).isSameAs(response);
    }

    @Test
    void getMyProfileUsesDoctorIdFromPrincipal() {
        DoctorProfileResponse response = DoctorProfileResponse.builder().doctorId("doc-1").build();
        when(doctorService.getProfile("doc-1")).thenReturn(response);

        ResponseEntity<DoctorProfileResponse> result = doctorController.getMyProfile(user("doc-1", "org-1", "doctor@example.com"));

        assertThat(result.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(result.getBody()).isSameAs(response);
    }

    @Test
    void getMyProfileFallsBackToDoctorLookupByEmail() {
        Doctor doctor = Doctor.builder().doctorId("doc-2").hospitalId("org-1").email("doctor@example.com").build();
        DoctorProfileResponse response = DoctorProfileResponse.builder().doctorId("doc-2").build();
        when(doctorService.findActiveDoctorByEmail("doctor@example.com")).thenReturn(Optional.of(doctor));
        when(doctorService.getProfile("doc-2")).thenReturn(response);

        ResponseEntity<DoctorProfileResponse> result = doctorController.getMyProfile(user(null, "org-1", "doctor@example.com"));

        assertThat(result.getBody()).isSameAs(response);
        verify(doctorService).findActiveDoctorByEmail("doctor@example.com");
    }

    @Test
    void getMyProfileThrowsUnauthorizedWhenSessionIsMissing() {
        assertThatThrownBy(() -> doctorController.getMyProfile(null))
                .isInstanceOf(ResponseStatusException.class)
                .extracting("statusCode")
                .isEqualTo(HttpStatus.UNAUTHORIZED);
    }

    @Test
    void getMyProfileThrowsUnauthorizedWhenLookupHospitalDoesNotMatch() {
        Doctor doctor = Doctor.builder().doctorId("doc-2").hospitalId("other-org").email("doctor@example.com").build();
        when(doctorService.findActiveDoctorByEmail("doctor@example.com")).thenReturn(Optional.of(doctor));

    var testUser = user(null, "org-1", "doctor@example.com"); // ✅ moved outside


        assertThatThrownBy(() -> doctorController.getMyProfile(testUser))
                .isInstanceOf(ResponseStatusException.class)
                .extracting("statusCode")
                .isEqualTo(HttpStatus.UNAUTHORIZED);
    }

    @Test
    void setupProfileDelegatesToService() {
        DoctorProfileSetupRequest request = DoctorProfileSetupRequest.builder().firstName("Asha").build();
        DoctorProfileResponse response = DoctorProfileResponse.builder().doctorId("doc-1").build();
        when(doctorService.setupProfile("doc-1", request)).thenReturn(response);

        ResponseEntity<DoctorProfileResponse> result = doctorController.setupProfile(user("doc-1", "org-1", "doctor@example.com"), request);

        assertThat(result.getBody()).isSameAs(response);
    }

    @Test
    void updateAvailabilityDelegatesToService() {
        DoctorAvailabilityUpdateRequest request = DoctorAvailabilityUpdateRequest.builder().active(false).build();
        DoctorProfileResponse response = DoctorProfileResponse.builder().active(false).build();
        when(doctorService.updateAvailability("doc-1", false)).thenReturn(response);

        ResponseEntity<DoctorProfileResponse> result = doctorController.updateAvailability(user("doc-1", "org-1", "doctor@example.com"), request);

        assertThat(result.getBody()).isSameAs(response);
    }

    @Test
    void getDashboardSummaryDelegatesToDashboardService() {
        DoctorDashboardSummaryResponse response = DoctorDashboardSummaryResponse.builder().doctorId("doc-1").build();
        when(doctorDashboardService.getSummary("doc-1", "org-1")).thenReturn(response);

        ResponseEntity<DoctorDashboardSummaryResponse> result = doctorController.getDashboardSummary(user("doc-1", "org-1", "doctor@example.com"));

        assertThat(result.getBody()).isSameAs(response);
    }

    @Test
    void getTodayQueueDelegatesToDashboardService() {
        List<DoctorQueueItemResponse> response = List.of(DoctorQueueItemResponse.builder().queueId("q-1").build());
        when(doctorDashboardService.getTodayQueue("doc-1", "org-1")).thenReturn(response);

        ResponseEntity<List<DoctorQueueItemResponse>> result = doctorController.getTodayQueue(user("doc-1", "org-1", "doctor@example.com"));

        assertThat(result.getBody()).isEqualTo(response);
    }

    @Test
    void getQueueByDateUsesTodayWhenDateIsNull() {
        when(doctorDashboardService.getQueueByDate(eq("doc-1"), eq("org-1"), any(LocalDate.class))).thenReturn(List.of());

        ResponseEntity<List<DoctorQueueItemResponse>> result = doctorController.getQueueByDate(user("doc-1", "org-1", "doctor@example.com"), null);

        assertThat(result.getStatusCode()).isEqualTo(HttpStatus.OK);
        verify(doctorDashboardService).getQueueByDate(eq("doc-1"), eq("org-1"), any(LocalDate.class));
    }

    @Test
    void getCurrentPatientReturnsNoContentWhenAbsent() {
        when(doctorDashboardService.getCurrentPatient("doc-1", "org-1")).thenReturn(Optional.empty());

        ResponseEntity<DoctorQueueItemResponse> result = doctorController.getCurrentPatient(user("doc-1", "org-1", "doctor@example.com"));

        assertThat(result.getStatusCode()).isEqualTo(HttpStatus.NO_CONTENT);
        assertThat(result.getBody()).isNull();
    }

    @Test
    void getUpcomingPatientsDelegatesToDashboardService() {
        List<DoctorQueueItemResponse> response = List.of(DoctorQueueItemResponse.builder().queueId("q-2").build());
        when(doctorDashboardService.getUpcomingPatients("doc-1", "org-1")).thenReturn(response);

        ResponseEntity<List<DoctorQueueItemResponse>> result = doctorController.getUpcomingPatients(user("doc-1", "org-1", "doctor@example.com"));

        assertThat(result.getBody()).isEqualTo(response);
    }

    @Test
    void getPatientProfileDelegatesToDashboardService() {
        DoctorPatientProfileResponse response = DoctorPatientProfileResponse.builder().patientId("7").build();
        when(doctorDashboardService.getPatientProfile("doc-1", "org-1", 7L)).thenReturn(response);

        ResponseEntity<DoctorPatientProfileResponse> result = doctorController.getPatientProfile(user("doc-1", "org-1", "doctor@example.com"), 7L);

        assertThat(result.getBody()).isSameAs(response);
    }

    @Test
    void getDoctorPatientsNormalizesPageAndSize() {
        PageImpl<DoctorPatientSummaryResponse> response = new PageImpl<>(List.of(DoctorPatientSummaryResponse.builder().patientId(11L).build()));
        when(doctorDashboardService.getDoctorPatients("doc-1", "org-1", "maya",PageRequest.of(0, 1)))
                .thenReturn(response);

        ResponseEntity<org.springframework.data.domain.Page<DoctorPatientSummaryResponse>> result =
                doctorController.getDoctorPatients(user("doc-1", "org-1", "doctor@example.com"), "maya", -2, 0);

        assertThat(result.getBody()).isSameAs(response);
    }

    @Test
    void getMedicalHistoryDelegatesToConsultationService() {
        var response = com.ctpl.mediassist.modules.doctor.dto.DoctorMedicalHistoryResponse.builder().patientId("1").build();
        when(doctorConsultationService.getMedicalHistory("doc-1", "org-1", 1L)).thenReturn(response);

        var result = doctorController.getMedicalHistory(user("doc-1", "org-1", "doctor@example.com"), 1L);

        assertThat(result.getBody()).isSameAs(response);
    }

    @Test
    void getConsultationDelegatesToConsultationService() {
        DoctorConsultationResponse response = DoctorConsultationResponse.builder().consultationId("cons-1").build();
        when(doctorConsultationService.getConsultation("doc-1", "org-1", 1L)).thenReturn(response);

        ResponseEntity<DoctorConsultationResponse> result = doctorController.getConsultation(user("doc-1", "org-1", "doctor@example.com"), 1L);

        assertThat(result.getBody()).isSameAs(response);
    }

    @Test
    void saveVitalsDelegatesToConsultationService() {
        ConsultationVitalsRequest request = ConsultationVitalsRequest.builder().heartRate(78).build();
        ConsultationVitalsResponse response = ConsultationVitalsResponse.builder().heartRate(78).build();
        when(doctorConsultationService.saveVitals("doc-1", "org-1", 1L, request)).thenReturn(response);

        ResponseEntity<ConsultationVitalsResponse> result = doctorController.saveVitals(user("doc-1", "org-1", "doctor@example.com"), 1L, request);

        assertThat(result.getBody()).isSameAs(response);
    }

    @Test
    void saveConsultationDraftDelegatesToConsultationService() {
        DoctorConsultationUpdateRequest request = DoctorConsultationUpdateRequest.builder().doctorNotes("Stable").build();
        DoctorConsultationResponse response = DoctorConsultationResponse.builder().consultationId("cons-1").build();
        when(doctorConsultationService.saveDraft("doc-1", "org-1", 1L, request)).thenReturn(response);

        ResponseEntity<DoctorConsultationResponse> result = doctorController.saveConsultationDraft(user("doc-1", "org-1", "doctor@example.com"), 1L, request);

        assertThat(result.getBody()).isSameAs(response);
    }

    @Test
    void completeConsultationForPatientDelegatesToConsultationService() {
        DoctorConsultationUpdateRequest request = DoctorConsultationUpdateRequest.builder().build();
        DoctorConsultationCompletionResponse response = DoctorConsultationCompletionResponse.builder().consultationId("cons-1").build();
        when(doctorConsultationService.completeConsultation("doc-1", "org-1", 1L, request)).thenReturn(response);

        ResponseEntity<DoctorConsultationCompletionResponse> result =
                doctorController.completeConsultationForPatient(user("doc-1", "org-1", "doctor@example.com"), 1L, request);

        assertThat(result.getBody()).isSameAs(response);
    }

    @Test
    void startConsultationDelegatesToDashboardService() {
        DoctorQueueItemResponse response = DoctorQueueItemResponse.builder().queueId("queue-1").build();
        when(doctorDashboardService.startConsultation("doc-1", "org-1", "queue-1")).thenReturn(response);

        ResponseEntity<DoctorQueueItemResponse> result = doctorController.startConsultation(user("doc-1", "org-1", "doctor@example.com"), "queue-1");

        assertThat(result.getBody()).isSameAs(response);
    }

    @Test
    void completeConsultationDelegatesToDashboardService() {
        DoctorQueueItemResponse response = DoctorQueueItemResponse.builder().queueId("queue-1").build();
        when(doctorDashboardService.completeConsultation("doc-1", "org-1", "queue-1")).thenReturn(response);

        ResponseEntity<DoctorQueueItemResponse> result = doctorController.completeConsultation(user("doc-1", "org-1", "doctor@example.com"), "queue-1");

        assertThat(result.getBody()).isSameAs(response);
    }

    @Test
    void getAvailableDoctorsUsesDefaultHospitalIdWhenBlank() {
        Doctor doctor = Doctor.builder()
                .doctorId("doc-1")
                .hospitalId("org-default")
                .firstName("Asha")
                .lastName("Patel")
                .email("doctor@example.com")
                .phone("9999999999")
                .specialization("Cardiology")
                .licenseNumber("LIC-001")
                .build();
        when(doctorService.getAvailableDoctors("org-default")).thenReturn(List.of(doctor));

        ResponseEntity<List<DoctorResponse>> result = doctorController.getAvailableDoctors(" ");

        assertThat(result.getBody()).hasSize(1);
        assertThat(result.getBody().get(0).getDoctorId()).isEqualTo("doc-1");
    }

    private AuthenticatedUser user(String doctorId, String hospitalId, String email) {
        return AuthenticatedUser.builder()
                .doctorId(doctorId)
                .hospitalId(hospitalId)
                .email(email)
                .portal("doctor")
                .build();
    }
}
