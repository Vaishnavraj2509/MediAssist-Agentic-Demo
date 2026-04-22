package com.ctpl.mediassist.auth;

import java.util.Locale;
import java.util.Optional;

import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

import com.ctpl.mediassist.modules.doctor.entity.Doctor;
import com.ctpl.mediassist.modules.doctor.service.DoctorService;
import com.ctpl.mediassist.modules.patient.dto.AuthResponse;
import com.ctpl.mediassist.modules.patient.dto.LoginRequest;
import com.ctpl.mediassist.modules.patient.entity.Patient;
import com.ctpl.mediassist.modules.patient.repository.PatientRepository;

import lombok.RequiredArgsConstructor;

@Service
@RequiredArgsConstructor
public class AuthService {
    private static final String CLAIM_PATIENT_ID = "patientId";
    private static final String CLAIM_HOSPITAL_ID = "hospitalId";

    // ✅ Constants (NO duplication now)
    private static final String PORTAL_DOCTOR = "doctor";
    private static final String PORTAL_PATIENT = "patient";

    private final PatientRepository patientRepository;
    private final DoctorService doctorService;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;

    public AuthResponse login(LoginRequest request) {
        String portal = normalizePortal(request.getPortal());

        if (PORTAL_DOCTOR.equals(portal)) {
            return loginDoctor(request);
        }

        return loginPatient(request);
    }

    private AuthResponse loginPatient(LoginRequest request) {
        Optional<Patient> patientOpt = patientRepository.findByEmail(request.getEmail());

        if (patientOpt.isEmpty()) {
            return invalidCredentials();
        }

        Patient patient = patientOpt.get();

        if (!passwordEncoder.matches(request.getPassword(), patient.getPasswordHash())) {
            return invalidCredentials();
        }

        AuthenticatedUser user = AuthenticatedUser.builder()
                .patientId(patient.getId())
                .hospitalId(patient.getHospitalId())
                .name(formatName(patient.getFirstName(), patient.getLastName()))
                .email(patient.getEmail())
                .portal(PORTAL_PATIENT) // ✅ used constant
                .build();

        return AuthResponse.builder()
                .patientId(resolveClaimValue(CLAIM_PATIENT_ID, patient, null))
                .hospitalId(resolveClaimValue(CLAIM_HOSPITAL_ID, patient, null))
                .firstName(patient.getFirstName())
                .lastName(patient.getLastName())
                .email(patient.getEmail())
                .phone(patient.getPhone())
                .profileCompleted(Boolean.TRUE.equals(patient.getProfileCompleted()))
                .portal(PORTAL_PATIENT) // ✅ used constant
                .token(jwtService.generateToken(user))
                .tokenType("Bearer")
                .success(true)
                .message("Login successful")
                .build();
    }

    private AuthResponse loginDoctor(LoginRequest request) {
        Optional<Doctor> doctorOpt = doctorService.findActiveDoctorByEmail(request.getEmail());

        if (doctorOpt.isEmpty()) {
            return invalidCredentials();
        }

        Doctor doctor = doctorOpt.get();

        if (!passwordEncoder.matches(request.getPassword(), doctor.getPasswordHash())) {
            return invalidCredentials();
        }

        AuthenticatedUser user = AuthenticatedUser.builder()
                .doctorId(doctor.getDoctorId())
                .hospitalId(doctor.getHospitalId())
                .name(formatName(doctor.getFirstName(), doctor.getLastName()))
                .email(doctor.getEmail())
                .portal(PORTAL_DOCTOR) // ✅ used constant
                .build();

        AuthResponse response = doctorService.buildAuthResponse(doctor, true, "Login successful");
        response.setToken(jwtService.generateToken(user));
        response.setTokenType("Bearer");
        return response;
    }

    private AuthResponse invalidCredentials() {
        return AuthResponse.builder()
                .success(false)
                .message("Invalid email or password")
                .build();
    }

    private String normalizePortal(String portal) {
        if (portal == null || portal.isBlank()) {
            return PORTAL_PATIENT;
        }

        String normalized = portal.trim().toLowerCase(Locale.ROOT);

        return PORTAL_DOCTOR.equals(normalized) ? PORTAL_DOCTOR : PORTAL_PATIENT;
    }

    private String formatName(String firstName, String lastName) {
        String combined = ((firstName != null ? firstName : "") + " " +
                (lastName != null ? lastName : "")).trim();

        return combined.isBlank() ? null : combined;
    }

    private String resolveClaimValue(String claimName, Patient patient, Doctor doctor) {
        return switch (claimName) {

            case CLAIM_PATIENT_ID ->
                patient != null ? patient.getId().toString() : null;

            case CLAIM_HOSPITAL_ID -> {
                if (patient != null) {
                    yield patient.getHospitalId();
                } else if (doctor != null) {
                    yield doctor.getHospitalId();
                } else {
                    yield null;
                }
            }

            default -> null;
        };
    }
}
