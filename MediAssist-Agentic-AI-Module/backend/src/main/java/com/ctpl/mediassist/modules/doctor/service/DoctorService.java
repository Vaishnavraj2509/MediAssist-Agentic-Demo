package com.ctpl.mediassist.modules.doctor.service;

import com.ctpl.mediassist.modules.doctor.dto.DoctorProfileResponse;
import com.ctpl.mediassist.modules.doctor.dto.DoctorProfileSetupRequest;
import com.ctpl.mediassist.modules.doctor.dto.DoctorRegisterRequest;
import com.ctpl.mediassist.modules.doctor.entity.Doctor;
import com.ctpl.mediassist.modules.doctor.entity.DoctorProfile;
import com.ctpl.mediassist.modules.doctor.repository.DoctorProfileRepository;
import com.ctpl.mediassist.modules.doctor.repository.DoctorRepository;
import com.ctpl.mediassist.modules.patient.dto.AuthResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Optional;

@Service
@RequiredArgsConstructor
public class DoctorService {

    private static final String DOCTOR_NOT_FOUND_MESSAGE = "Doctor not found";
    private static final String DOCTOR_PORTAL = "doctor";

    private final DoctorRepository doctorRepository;
    private final DoctorProfileRepository doctorProfileRepository;
    private final PasswordEncoder passwordEncoder;

    @Value("${app.hospital.id:org-001}")
    private String defaultHospitalId;

    @Value("${hospital.start-time:10:00}")
    private String hospitalStartTime;

    @Value("${hospital.slot-minutes:30}")
    private Integer hospitalSlotMinutes;

    public AuthResponse register(DoctorRegisterRequest request) {
        String hospitalId = hasText(request.getHospitalId()) ? request.getHospitalId() : defaultHospitalId;
        if (doctorRepository.existsByEmail(request.getEmail())) {
            return AuthResponse.builder()
                    .success(false)
                    .message("Email already registered")
                    .build();
        }

        if (doctorRepository.existsByLicenseNumber(request.getLicenseNumber())) {
            return AuthResponse.builder()
                    .success(false)
                    .message("License number already registered")
                    .build();
        }

        Doctor doctor = Doctor.builder()
                .hospitalId(hospitalId)
                .licenseNumber(request.getLicenseNumber())
                .firstName(trimToNull(request.getFirstName()))
                .lastName(trimToNull(request.getLastName()))
                .email(request.getEmail())
                .phone(request.getPhone())
                .specialization(request.getSpecialization())
                .passwordHash(passwordEncoder.encode(request.getPassword()))
                .build();
        doctor.setProfileCompleted(false);

        Doctor savedDoctor = doctorRepository.save(doctor);
        return buildAuthResponse(savedDoctor, true, "Doctor registration successful. Please login.");
    }

    public Optional<Doctor> findActiveDoctorByEmail(String email) {
        return doctorRepository.findByEmail(email);
    }

    public Doctor resolveDoctor(String hospitalId, String requestedDoctorId) {
        String resolvedHospitalId = hasText(hospitalId) ? hospitalId : defaultHospitalId;
        if (hasText(requestedDoctorId)) {
            return doctorRepository.findByDoctorIdAndHospitalId(requestedDoctorId, resolvedHospitalId)
                    .orElseThrow(() -> new IllegalStateException("Selected doctor is not available"));
        }

        return doctorRepository.findFirstByHospitalIdOrderByFirstNameAscLastNameAsc(resolvedHospitalId)
                .orElseThrow(() -> new IllegalStateException("No doctor registered for this hospital"));
    }

    public List<Doctor> getAvailableDoctors(String hospitalId) {
        String resolvedHospitalId = hasText(hospitalId) ? hospitalId : defaultHospitalId;
        return doctorRepository.findByHospitalIdOrderByFirstNameAscLastNameAsc(resolvedHospitalId);
    }

    public DoctorProfileResponse getProfile(String doctorId) {
        Doctor doctor = doctorRepository.findById(doctorId)
                .orElseThrow(() -> new IllegalStateException(DOCTOR_NOT_FOUND_MESSAGE));
        DoctorProfile profile = doctorProfileRepository.findById(doctorId).orElse(null);
        doctor.setProfileCompleted(isDoctorProfileComplete(doctor));
        doctorRepository.save(doctor);
        return mapProfile(doctor, profile);
    }

    public DoctorProfileResponse setupProfile(String doctorId, DoctorProfileSetupRequest request) {
        Doctor doctor = doctorRepository.findById(doctorId)
                .orElseThrow(() -> new IllegalStateException(DOCTOR_NOT_FOUND_MESSAGE));
        DoctorProfile profile = doctorProfileRepository.findById(doctorId)
                .orElseGet(() -> DoctorProfile.builder().doctorId(doctorId).build());

        applyProfileUpdates(doctor, profile, request);
        doctor.setProfileCompleted(isDoctorProfileComplete(doctor));

        Doctor savedDoctor = doctorRepository.save(doctor);
        DoctorProfile savedProfile = doctorProfileRepository.save(profile);
        return mapProfile(savedDoctor, savedProfile);
    }

    public DoctorProfileResponse updateAvailability(String doctorId, Boolean active) {
        Doctor doctor = doctorRepository.findById(doctorId)
                .orElseThrow(() -> new IllegalStateException(DOCTOR_NOT_FOUND_MESSAGE));
        doctor.setIsActive(active == null || active);
        Doctor savedDoctor = doctorRepository.save(doctor);
        DoctorProfile profile = doctorProfileRepository.findById(doctorId).orElse(null);
        return mapProfile(savedDoctor, profile);
    }

    public AuthResponse buildAuthResponse(Doctor doctor, boolean success, String message) {
        return AuthResponse.builder()
                .doctorId(doctor.getDoctorId())
                .hospitalId(doctor.getHospitalId())
                .firstName(doctor.getFirstName())
                .lastName(doctor.getLastName())
                .email(doctor.getEmail())
                .phone(doctor.getPhone())
                .specialization(doctor.getSpecialization())
                .licenseNumber(doctor.getLicenseNumber())
                .department(doctor.getSpecialization())
                .hospitalStartTime(hospitalStartTime)
                .slotMinutes(hospitalSlotMinutes)
                .profileCompleted(Boolean.TRUE.equals(doctor.getProfileCompleted()))
                .portal(DOCTOR_PORTAL)
                .success(success)
                .message(message)
                .build();
    }

    private void applyProfileUpdates(Doctor doctor, DoctorProfile profile, DoctorProfileSetupRequest request) {
        doctor.setFirstName(normalize(request.getFirstName(), doctor.getFirstName()));
        doctor.setLastName(normalize(request.getLastName(), doctor.getLastName()));
        doctor.setAvailabilitySchedule(normalize(request.getAvailabilitySchedule(), doctor.getAvailabilitySchedule()));
        profile.setHighestQualification(normalize(request.getHighestQualification(), profile.getHighestQualification()));
        profile.setBachelorsDegree(normalize(request.getBachelorsDegree(), profile.getBachelorsDegree()));
        profile.setMastersDegree(normalize(request.getMastersDegree(), profile.getMastersDegree()));
        profile.setDoctorateDegree(normalize(request.getDoctorateDegree(), profile.getDoctorateDegree()));
        profile.setOtherEducation(normalize(request.getOtherEducation(), profile.getOtherEducation()));
        profile.setCertificationDetails(normalize(request.getCertificationDetails(), profile.getCertificationDetails()));
        profile.setCertificationLink(normalize(request.getCertificationLink(), profile.getCertificationLink()));
        profile.setRegistrationCouncil(normalize(request.getRegistrationCouncil(), profile.getRegistrationCouncil()));
        profile.setYearsOfExperience(normalizeInteger(request.getYearsOfExperience(), profile.getYearsOfExperience()));
        profile.setHospitalName(normalize(request.getHospitalName(), profile.getHospitalName()));
        profile.setHospitalAddress(normalize(request.getHospitalAddress(), profile.getHospitalAddress()));
        profile.setAddressLine1(normalize(request.getAddressLine1(), profile.getAddressLine1()));
        profile.setAddressLine2(normalize(request.getAddressLine2(), profile.getAddressLine2()));
        profile.setCity(normalize(request.getCity(), profile.getCity()));
        profile.setState(normalize(request.getState(), profile.getState()));
        profile.setPostalCode(normalize(request.getPostalCode(), profile.getPostalCode()));
        profile.setCountry(normalize(request.getCountry(), profile.getCountry()));
    }

    private DoctorProfileResponse mapProfile(Doctor doctor, DoctorProfile profile) {
        ProfileView profileView = ProfileView.from(profile);

        return DoctorProfileResponse.builder()
                .doctorId(doctor.getDoctorId())
                .hospitalId(doctor.getHospitalId())
                .firstName(doctor.getFirstName())
                .lastName(doctor.getLastName())
                .email(doctor.getEmail())
                .phone(doctor.getPhone())
                .specialization(doctor.getSpecialization())
                .licenseNumber(doctor.getLicenseNumber())
                .availabilitySchedule(doctor.getAvailabilitySchedule())
                .highestQualification(profileView.highestQualification())
                .bachelorsDegree(profileView.bachelorsDegree())
                .mastersDegree(profileView.mastersDegree())
                .doctorateDegree(profileView.doctorateDegree())
                .otherEducation(profileView.otherEducation())
                .certificationDetails(profileView.certificationDetails())
                .certificationLink(profileView.certificationLink())
                .registrationCouncil(profileView.registrationCouncil())
                .yearsOfExperience(profileView.yearsOfExperience())
                .hospitalName(profileView.hospitalName())
                .hospitalAddress(profileView.hospitalAddress())
                .addressLine1(profileView.addressLine1())
                .addressLine2(profileView.addressLine2())
                .city(profileView.city())
                .state(profileView.state())
                .postalCode(profileView.postalCode())
                .country(profileView.country())
                .profileCompleted(Boolean.TRUE.equals(doctor.getProfileCompleted()))
                .active(Boolean.TRUE.equals(doctor.getIsActive()))
                .build();
    }

    private boolean isDoctorProfileComplete(Doctor doctor) {
        return hasText(doctor.getFirstName())
                && hasText(doctor.getLastName())
                && hasText(doctor.getAvailabilitySchedule());
    }

    private String normalize(String value, String fallback) {
        return hasText(value) ? value.trim() : fallback;
    }

    private boolean hasText(String value) {
        return value != null && !value.isBlank();
    }

    private String trimToNull(String value) {
        return hasText(value) ? value.trim() : null;
    }

    private Integer normalizeInteger(Integer value, Integer fallback) {
        return value != null ? value : fallback;
    }

    private record ProfileView(
            String highestQualification,
            String bachelorsDegree,
            String mastersDegree,
            String doctorateDegree,
            String otherEducation,
            String certificationDetails,
            String certificationLink,
            String registrationCouncil,
            Integer yearsOfExperience,
            String hospitalName,
            String hospitalAddress,
            String addressLine1,
            String addressLine2,
            String city,
            String state,
            String postalCode,
            String country) {

        private static ProfileView from(DoctorProfile profile) {
            if (profile == null) {
                return new ProfileView(null, null, null, null, null, null, null, null, null,
                        null, null, null, null, null, null, null, null);
            }

            return new ProfileView(
                    profile.getHighestQualification(),
                    profile.getBachelorsDegree(),
                    profile.getMastersDegree(),
                    profile.getDoctorateDegree(),
                    profile.getOtherEducation(),
                    profile.getCertificationDetails(),
                    profile.getCertificationLink(),
                    profile.getRegistrationCouncil(),
                    profile.getYearsOfExperience(),
                    profile.getHospitalName(),
                    profile.getHospitalAddress(),
                    profile.getAddressLine1(),
                    profile.getAddressLine2(),
                    profile.getCity(),
                    profile.getState(),
                    profile.getPostalCode(),
                    profile.getCountry());
        }
    }

}
