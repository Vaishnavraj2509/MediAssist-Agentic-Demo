package com.ctpl.mediassist.auth;

import com.ctpl.mediassist.modules.doctor.entity.Doctor;
import com.ctpl.mediassist.modules.doctor.service.DoctorService;
import com.ctpl.mediassist.modules.patient.dto.AuthResponse;
import com.ctpl.mediassist.modules.patient.dto.LoginRequest;
import com.ctpl.mediassist.modules.patient.entity.Patient;
import com.ctpl.mediassist.modules.patient.repository.PatientRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class AuthServiceTest {

    @Mock
    private PatientRepository patientRepository;
    @Mock
    private DoctorService doctorService;
    @Mock
    private PasswordEncoder passwordEncoder;
    @Mock
    private JwtService jwtService;

    @InjectMocks
    private AuthService authService;

    @Test
    void loginUsesPatientPortalByDefaultWhenPortalIsBlank() {
        Patient patient = Patient.builder()
                .id(1L)
                .hospitalId("org-1")
                .firstName("Riya")
                .lastName("Shah")
                .email("riya@example.com")
                .phone("9999999999")
                .passwordHash("hash")
                .profileCompleted(true)
                .build();
        when(patientRepository.findByEmail("riya@example.com")).thenReturn(Optional.of(patient));
        when(passwordEncoder.matches("secret", "hash")).thenReturn(true);
        when(jwtService.generateToken(any(AuthenticatedUser.class))).thenReturn("patient-token");

        AuthResponse response = authService.login(LoginRequest.builder()
                .email("riya@example.com")
                .password("secret")
                .portal(" ")
                .build());

        ArgumentCaptor<AuthenticatedUser> userCaptor = ArgumentCaptor.forClass(AuthenticatedUser.class);
        verify(jwtService).generateToken(userCaptor.capture());
        AuthenticatedUser generatedUser = userCaptor.getValue();
        assertThat(generatedUser.getPatientId()).isEqualTo(1L);
        assertThat(generatedUser.getHospitalId()).isEqualTo("org-1");
        assertThat(generatedUser.getPortal()).isEqualTo("patient");
        assertThat(response.isSuccess()).isTrue();
        assertThat(response.getPortal()).isEqualTo("patient");
        assertThat(response.getToken()).isEqualTo("patient-token");
        assertThat(response.getHospitalId()).isEqualTo("org-1");
    }

    @Test
    void loginReturnsInvalidCredentialsWhenPatientPasswordDoesNotMatch() {
        Patient patient = Patient.builder()
                .id(1L)
                .email("riya@example.com")
                .passwordHash("hash")
                .build();
        when(patientRepository.findByEmail("riya@example.com")).thenReturn(Optional.of(patient));
        when(passwordEncoder.matches("wrong", "hash")).thenReturn(false);

        AuthResponse response = authService.login(LoginRequest.builder()
                .email("riya@example.com")
                .password("wrong")
                .build());

        assertThat(response.isSuccess()).isFalse();
        assertThat(response.getMessage()).isEqualTo("Invalid email or password");
    }

    @Test
    void loginUsesDoctorFlowWhenDoctorPortalRequested() {
        Doctor doctor = Doctor.builder()
                .doctorId("doc-1")
                .hospitalId("org-1")
                .firstName("Asha")
                .lastName("Patel")
                .email("doctor@example.com")
                .passwordHash("hash")
                .build();
        AuthResponse baseResponse = AuthResponse.builder()
                .doctorId("doc-1")
                .hospitalId("org-1")
                .portal("doctor")
                .success(true)
                .message("Login successful")
                .build();
        when(doctorService.findActiveDoctorByEmail("doctor@example.com")).thenReturn(Optional.of(doctor));
        when(passwordEncoder.matches("secret", "hash")).thenReturn(true);
        when(doctorService.buildAuthResponse(doctor, true, "Login successful")).thenReturn(baseResponse);
        when(jwtService.generateToken(any(AuthenticatedUser.class))).thenReturn("doctor-token");

        AuthResponse response = authService.login(LoginRequest.builder()
                .email("doctor@example.com")
                .password("secret")
                .portal("DOCTOR")
                .build());

        ArgumentCaptor<AuthenticatedUser> userCaptor = ArgumentCaptor.forClass(AuthenticatedUser.class);
        verify(jwtService).generateToken(userCaptor.capture());
        AuthenticatedUser generatedUser = userCaptor.getValue();
        assertThat(generatedUser.getDoctorId()).isEqualTo("doc-1");
        assertThat(generatedUser.getPortal()).isEqualTo("doctor");
        assertThat(response.isSuccess()).isTrue();
        assertThat(response.getPortal()).isEqualTo("doctor");
        assertThat(response.getToken()).isEqualTo("doctor-token");
        assertThat(response.getTokenType()).isEqualTo("Bearer");
    }

    @Test
    void loginReturnsInvalidCredentialsWhenDoctorNotFound() {
        when(doctorService.findActiveDoctorByEmail("doctor@example.com")).thenReturn(Optional.empty());

        AuthResponse response = authService.login(LoginRequest.builder()
                .email("doctor@example.com")
                .password("secret")
                .portal("doctor")
                .build());

        assertThat(response.isSuccess()).isFalse();
        assertThat(response.getMessage()).isEqualTo("Invalid email or password");
    }
}
