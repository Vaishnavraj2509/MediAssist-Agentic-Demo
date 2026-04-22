package com.ctpl.mediassist.auth;

import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.Date;
import java.util.HashMap;
import java.util.Map;

import javax.crypto.SecretKey;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import io.jsonwebtoken.Claims;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.io.Decoders;
import io.jsonwebtoken.security.Keys;

@Service
public class JwtService {

    private static final String CLAIM_PATIENT_ID = "patientId";
    private static final String CLAIM_DOCTOR_ID = "doctorId";
    private static final String CLAIM_HOSPITAL_ID = "hospitalId";
    private static final String CLAIM_NAME = "name";
    private static final String CLAIM_EMAIL = "email";
    private static final String CLAIM_PORTAL = "portal";

    private final SecretKey signingKey;
    private final long expirationMs;

    public JwtService(
            @Value("${app.jwt.secret}") String secret,
            @Value("${app.jwt.expiration-ms:86400000}") long expirationMs) {
        this.signingKey = buildSigningKey(secret);
        this.expirationMs = expirationMs;
    }

    public String generateToken(AuthenticatedUser user) {
        Instant now = Instant.now();
        Map<String, Object> claims = new HashMap<>();
        if (user.getPatientId() != null) {
            claims.put(CLAIM_PATIENT_ID, String.valueOf(user.getPatientId()));
        }
        if (user.getDoctorId() != null) {
            claims.put(CLAIM_DOCTOR_ID, user.getDoctorId());
        }
        claims.put(CLAIM_HOSPITAL_ID, user.getHospitalId());
        claims.put(CLAIM_NAME, user.getName());
        claims.put(CLAIM_EMAIL, user.getEmail());
        claims.put(CLAIM_PORTAL, user.getPortal());

        return Jwts.builder()
                .claims(claims)
                .subject(user.getEmail())
                .issuedAt(Date.from(now))
                .expiration(Date.from(now.plusMillis(expirationMs)))
                .signWith(signingKey)
                .compact();
    }

    public AuthenticatedUser parseToken(String token) {
        Claims claims = Jwts.parser()
                .verifyWith(signingKey)
                .build()
                .parseSignedClaims(token)
                .getPayload();

        return AuthenticatedUser.builder()
                .patientId(claims.get(CLAIM_PATIENT_ID) != null
                        ? Long.valueOf(String.valueOf(claims.get(CLAIM_PATIENT_ID)))
                        : null)
                .doctorId(claims.get(CLAIM_DOCTOR_ID) != null ? String.valueOf(claims.get(CLAIM_DOCTOR_ID)) : null)
                .hospitalId(claims.get(CLAIM_HOSPITAL_ID) != null ? String.valueOf(claims.get(CLAIM_HOSPITAL_ID)) : null)
                .name(String.valueOf(claims.get(CLAIM_NAME)))
                .email(String.valueOf(claims.get(CLAIM_EMAIL)))
                .portal(String.valueOf(claims.get(CLAIM_PORTAL)))
                .build();
    }

    private SecretKey buildSigningKey(String secret) {
        if (secret == null) {
            throw new IllegalArgumentException("Secret cannot be null");
        }

        if (secret.startsWith("base64:")) {
            return Keys.hmacShaKeyFor(
                    Decoders.BASE64.decode(secret.substring("base64:".length()))
            );
        }

        return Keys.hmacShaKeyFor(
                padSecret(secret.getBytes(StandardCharsets.UTF_8))
        );
    }

    private byte[] padSecret(byte[] secretBytes) {
        if (secretBytes.length >= 32) {
            return secretBytes;
        }
        byte[] padded = new byte[32];
        System.arraycopy(secretBytes, 0, padded, 0, secretBytes.length);
        for (int i = secretBytes.length; i < padded.length; i++) {
            padded[i] = (byte) '0';
        }
        return padded;
    }
}
