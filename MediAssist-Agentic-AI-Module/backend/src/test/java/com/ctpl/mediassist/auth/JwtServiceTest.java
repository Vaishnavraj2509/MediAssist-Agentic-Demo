package com.ctpl.mediassist.auth;

import org.junit.jupiter.api.Test;

import java.nio.charset.StandardCharsets;
import java.util.Base64;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class JwtServiceTest {

    @Test
    void generateAndParseTokenForPatientRoundTripsClaims() {
        JwtService jwtService = new JwtService("plain-secret-key-for-tests", 60_000L);
        AuthenticatedUser user = AuthenticatedUser.builder()
                .patientId(1L)
                .hospitalId("org-1")
                .name("Riya Shah")
                .email("riya@example.com")
                .portal("patient")
                .build();

        String token = jwtService.generateToken(user);
        AuthenticatedUser parsed = jwtService.parseToken(token);

        assertThat(parsed.getPatientId()).isEqualTo(1L);
        assertThat(parsed.getDoctorId()).isNull();
        assertThat(parsed.getHospitalId()).isEqualTo("org-1");
        assertThat(parsed.getEmail()).isEqualTo("riya@example.com");
        assertThat(parsed.getPortal()).isEqualTo("patient");
    }

    @Test
    void generateAndParseTokenForDoctorSupportsBase64Secret() {
        String base64Secret = Base64.getEncoder()
                .encodeToString("abcdefghijklmnopqrstuvwxyz123456".getBytes(StandardCharsets.UTF_8));
        JwtService jwtService = new JwtService("base64:" + base64Secret, 60_000L);
        AuthenticatedUser user = AuthenticatedUser.builder()
                .doctorId("doc-1")
                .hospitalId("org-1")
                .name("Asha Patel")
                .email("doctor@example.com")
                .portal("doctor")
                .build();

        String token = jwtService.generateToken(user);
        AuthenticatedUser parsed = jwtService.parseToken(token);

        assertThat(parsed.getPatientId()).isNull();
        assertThat(parsed.getDoctorId()).isEqualTo("doc-1");
        assertThat(parsed.getHospitalId()).isEqualTo("org-1");
        assertThat(parsed.getName()).isEqualTo("Asha Patel");
        assertThat(parsed.getPortal()).isEqualTo("doctor");
    }

    @Test
    void constructorRejectsNullSecret() {
        assertThatThrownBy(() -> new JwtService(null, 60_000L))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessage("Secret cannot be null");
    }
}
