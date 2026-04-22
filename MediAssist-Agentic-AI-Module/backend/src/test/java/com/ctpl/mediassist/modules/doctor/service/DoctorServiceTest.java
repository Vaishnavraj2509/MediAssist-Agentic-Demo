package com.ctpl.mediassist.modules.doctor.service;

import com.ctpl.mediassist.modules.doctor.dto.DoctorProfileSetupRequest;
import com.ctpl.mediassist.modules.doctor.dto.DoctorRegisterRequest;
import com.ctpl.mediassist.modules.doctor.entity.Doctor;
import com.ctpl.mediassist.modules.doctor.entity.DoctorProfile;
import com.ctpl.mediassist.modules.doctor.repository.DoctorProfileRepository;
import com.ctpl.mediassist.modules.doctor.repository.DoctorRepository;
import com.ctpl.mediassist.modules.patient.dto.AuthResponse;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.util.ReflectionTestUtils;

import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class DoctorServiceTest {

    @Mock
    private DoctorRepository doctorRepository;
    @Mock
    private DoctorProfileRepository doctorProfileRepository;
    @Mock
    private PasswordEncoder passwordEncoder;

    @InjectMocks
    private DoctorService doctorService;

    @BeforeEach
    void setUp() {
        ReflectionTestUtils.setField(doctorService, "defaultHospitalId", "org-default");
        ReflectionTestUtils.setField(doctorService, "hospitalStartTime", "09:00");
        ReflectionTestUtils.setField(doctorService, "hospitalSlotMinutes", 20);
    }

    @Test
    void registerReturnsFailureWhenEmailAlreadyExists() {
        DoctorRegisterRequest request = DoctorRegisterRequest.builder()
                .email("doctor@example.com")
                .licenseNumber("LIC-001")
                .build();
        when(doctorRepository.existsByEmail("doctor@example.com")).thenReturn(true);

        AuthResponse response = doctorService.register(request);

        assertThat(response.isSuccess()).isFalse();
        assertThat(response.getMessage()).isEqualTo("Email already registered");
    }

    @Test
    void registerReturnsFailureWhenLicenseAlreadyExists() {
        DoctorRegisterRequest request = DoctorRegisterRequest.builder()
                .email("doctor@example.com")
                .licenseNumber("LIC-001")
                .build();
        when(doctorRepository.existsByEmail("doctor@example.com")).thenReturn(false);
        when(doctorRepository.existsByLicenseNumber("LIC-001")).thenReturn(true);

        AuthResponse response = doctorService.register(request);

        assertThat(response.isSuccess()).isFalse();
        assertThat(response.getMessage()).isEqualTo("License number already registered");
    }

    @Test
    void registerUsesDefaultHospitalIdAndEncodesPassword() {
        DoctorRegisterRequest request = DoctorRegisterRequest.builder()
                .firstName("  Asha  ")
                .lastName("  Patel ")
                .email("doctor@example.com")
                .phone("9999999999")
                .specialization("Cardiology")
                .licenseNumber("LIC-001")
                .password("secret")
                .build();
        when(doctorRepository.existsByEmail("doctor@example.com")).thenReturn(false);
        when(doctorRepository.existsByLicenseNumber("LIC-001")).thenReturn(false);
        when(passwordEncoder.encode("secret")).thenReturn("encoded-secret");
        when(doctorRepository.save(any(Doctor.class))).thenAnswer(invocation -> {
            Doctor doctor = invocation.getArgument(0);
            doctor.setDoctorId("doc-1");
            return doctor;
        });

        AuthResponse response = doctorService.register(request);

        ArgumentCaptor<Doctor> doctorCaptor = ArgumentCaptor.forClass(Doctor.class);
        verify(doctorRepository).save(doctorCaptor.capture());
        Doctor savedDoctor = doctorCaptor.getValue();
        assertThat(savedDoctor.getHospitalId()).isEqualTo("org-default");
        assertThat(savedDoctor.getFirstName()).isEqualTo("Asha");
        assertThat(savedDoctor.getLastName()).isEqualTo("Patel");
        assertThat(savedDoctor.getPasswordHash()).isEqualTo("encoded-secret");
        assertThat(response.isSuccess()).isTrue();
        assertThat(response.getPortal()).isEqualTo("doctor");
        assertThat(response.getHospitalStartTime()).isEqualTo("09:00");
        assertThat(response.getSlotMinutes()).isEqualTo(20);
    }

    @Test
    void resolveDoctorReturnsRequestedDoctorWhenPresent() {
        Doctor doctor = Doctor.builder().doctorId("doc-1").hospitalId("org-1").build();
        when(doctorRepository.findByDoctorIdAndHospitalId("doc-1", "org-1")).thenReturn(Optional.of(doctor));

        Doctor resolved = doctorService.resolveDoctor("org-1", "doc-1");

        assertThat(resolved).isSameAs(doctor);
    }

    @Test
    void resolveDoctorReturnsFirstAvailableDoctorWhenRequestedDoctorIsMissing() {
        Doctor doctor = Doctor.builder().doctorId("doc-1").hospitalId("org-default").build();
        when(doctorRepository.findFirstByHospitalIdOrderByFirstNameAscLastNameAsc("org-default")).thenReturn(Optional.of(doctor));

        Doctor resolved = doctorService.resolveDoctor(null, " ");

        assertThat(resolved).isSameAs(doctor);
    }

    @Test
    void resolveDoctorThrowsWhenNoDoctorExistsForHospital() {
        when(doctorRepository.findFirstByHospitalIdOrderByFirstNameAscLastNameAsc("org-default")).thenReturn(Optional.empty());

        assertThatThrownBy(() -> doctorService.resolveDoctor(null, null))
                .isInstanceOf(IllegalStateException.class)
                .hasMessage("No doctor registered for this hospital");
    }

    @Test
    void getAvailableDoctorsUsesDefaultHospitalWhenInputIsBlank() {
        Doctor doctor = Doctor.builder().doctorId("doc-1").build();
        when(doctorRepository.findByHospitalIdOrderByFirstNameAscLastNameAsc("org-default")).thenReturn(List.of(doctor));

        List<Doctor> doctors = doctorService.getAvailableDoctors("  ");

        assertThat(doctors).containsExactly(doctor);
    }

    @Test
    void getProfileMarksDoctorProfileCompletedWhenMandatoryFieldsExist() {
        Doctor doctor = Doctor.builder()
                .doctorId("doc-1")
                .hospitalId("org-1")
                .firstName("Asha")
                .lastName("Patel")
                .availabilitySchedule("10-6")
                .isActive(true)
                .build();
        DoctorProfile profile = DoctorProfile.builder().doctorId("doc-1").highestQualification("MBBS").build();
        when(doctorRepository.findById("doc-1")).thenReturn(Optional.of(doctor));
        when(doctorProfileRepository.findById("doc-1")).thenReturn(Optional.of(profile));
        when(doctorRepository.save(any(Doctor.class))).thenAnswer(invocation -> invocation.getArgument(0));

        var response = doctorService.getProfile("doc-1");

        assertThat(response.getDoctorId()).isEqualTo("doc-1");
        assertThat(response.getProfileCompleted()).isTrue();
    }

    @Test
    void setupProfileCreatesNewProfileAndNormalizesValues() {
        Doctor doctor = Doctor.builder()
                .doctorId("doc-1")
                .hospitalId("org-1")
                .firstName("Old")
                .lastName("Name")
                .availabilitySchedule("9-5")
                .isActive(true)
                .build();
        DoctorProfileSetupRequest request = DoctorProfileSetupRequest.builder()
                .firstName("  Asha ")
                .lastName(" Patel  ")
                .availabilitySchedule(" 10-6 ")
                .highestQualification(" MBBS ")
                .yearsOfExperience(8)
                .hospitalName("City Hospital")
                .city("Pune")
                .state("MH")
                .postalCode("411001")
                .country("India")
                .addressLine1("Address 1")
                .hospitalAddress("Hospital Address")
                .build();

        when(doctorRepository.findById("doc-1")).thenReturn(Optional.of(doctor));
        when(doctorProfileRepository.findById("doc-1")).thenReturn(Optional.empty());
        when(doctorRepository.save(any(Doctor.class))).thenAnswer(invocation -> invocation.getArgument(0));
        when(doctorProfileRepository.save(any(DoctorProfile.class))).thenAnswer(invocation -> invocation.getArgument(0));

        var response = doctorService.setupProfile("doc-1", request);

        assertThat(response.getFirstName()).isEqualTo("Asha");
        assertThat(response.getLastName()).isEqualTo("Patel");
        assertThat(response.getAvailabilitySchedule()).isEqualTo("10-6");
        assertThat(response.getHighestQualification()).isEqualTo("MBBS");
        assertThat(response.getProfileCompleted()).isTrue();
    }

    @Test
    void updateAvailabilityDefaultsToActiveWhenInputIsNull() {
        Doctor doctor = Doctor.builder().doctorId("doc-1").isActive(false).build();
        when(doctorRepository.findById("doc-1")).thenReturn(Optional.of(doctor));
        when(doctorRepository.save(any(Doctor.class))).thenAnswer(invocation -> invocation.getArgument(0));
        when(doctorProfileRepository.findById("doc-1")).thenReturn(Optional.empty());

        var response = doctorService.updateAvailability("doc-1", null);

        assertThat(response.getActive()).isTrue();
    }

    @Test
    void buildAuthResponseMapsDoctorFieldsAndProfileFlag() {
        Doctor doctor = Doctor.builder()
                .doctorId("doc-1")
                .hospitalId("org-1")
                .firstName("Asha")
                .lastName("Patel")
                .email("doctor@example.com")
                .phone("9999999999")
                .specialization("Cardiology")
                .licenseNumber("LIC-001")
                .profileCompleted(true)
                .build();

        AuthResponse response = doctorService.buildAuthResponse(doctor, true, "ok");

        assertThat(response.getDoctorId()).isEqualTo("doc-1");
        assertThat(response.getDepartment()).isEqualTo("Cardiology");
        assertThat(response.getPortal()).isEqualTo("doctor");
        assertThat(response.getProfileCompleted()).isTrue();
    }
}
