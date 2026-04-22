package com.ctpl.mediassist.modules.patient.service;

import com.ctpl.mediassist.modules.doctor.entity.Doctor;
import com.ctpl.mediassist.modules.doctor.repository.ConsultationDiagnosisRepository;
import com.ctpl.mediassist.modules.doctor.repository.ConsultationLabOrderRepository;
import com.ctpl.mediassist.modules.doctor.repository.ConsultationRepository;
import com.ctpl.mediassist.modules.doctor.repository.DoctorRepository;
import com.ctpl.mediassist.modules.doctorMode.repository.PrescriptionRepository;
import com.ctpl.mediassist.modules.doctor.service.DoctorService;
import com.ctpl.mediassist.modules.patient.dto.PatientProfileSetupRequest;
import com.ctpl.mediassist.modules.patient.dto.QueueJoinRequest;
import com.ctpl.mediassist.modules.patient.dto.RegisterRequest;
import com.ctpl.mediassist.modules.patient.entity.Appointment;
import com.ctpl.mediassist.modules.patient.entity.Patient;
import com.ctpl.mediassist.modules.patient.entity.QueueEntry;
import com.ctpl.mediassist.modules.patient.repository.AppointmentRepository;
import com.ctpl.mediassist.modules.patient.repository.PatientRepository;
import com.ctpl.mediassist.modules.patient.repository.QueueEntryRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.util.ReflectionTestUtils;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class PatientServiceTest {

    @Mock
    private PatientRepository patientRepository;
    @Mock
    private PasswordEncoder passwordEncoder;
    @Mock
    private QueueEntryRepository queueEntryRepository;
    @Mock
    private AppointmentRepository appointmentRepository;
    @Mock
    private DoctorService doctorService;
    @Mock
    private ConsultationRepository consultationRepository;
    @Mock
    private ConsultationDiagnosisRepository consultationDiagnosisRepository;
    @Mock
    private ConsultationLabOrderRepository consultationLabOrderRepository;
    @Mock
    private PrescriptionRepository prescriptionRepository;
    @Mock
    private DoctorRepository doctorRepository;

    @InjectMocks
    private PatientService patientService;

    @BeforeEach
    void setUp() {
        ReflectionTestUtils.setField(patientService, "defaultHospitalId", "org-default");
        ReflectionTestUtils.setField(patientService, "defaultSlotMinutes", 20);
        ReflectionTestUtils.setField(patientService, "hospitalStartTime", "09:00");
        lenient().when(consultationRepository.findByQueueId(anyString())).thenReturn(Optional.empty());
    }

    @Test
    void registerUsesDefaultHospitalIdAndCompletesProfileWhenRequiredFieldsExist() {
        RegisterRequest request = RegisterRequest.builder()
                .firstName("  Riya ")
                .lastName(" Shah  ")
                .dateOfBirth("1995-03-30")
                .gender("Female")
                .age(29)
                .address("Pune")
                .emergencyContact("9876543210")
                .bloodGroup("A+")
                .email("riya@example.com")
                .phone("9999999999")
                .password("secret")
                .build();
        when(patientRepository.existsByEmail("riya@example.com")).thenReturn(false);
        when(patientRepository.existsByPhone("9999999999")).thenReturn(false);
        when(passwordEncoder.encode("secret")).thenReturn("encoded-secret");
        when(patientRepository.save(any(Patient.class))).thenAnswer(invocation -> {
            Patient patient = invocation.getArgument(0);
            patient.setId(1L);
            return patient;
        });

        var response = patientService.register(request);

        ArgumentCaptor<Patient> patientCaptor = ArgumentCaptor.forClass(Patient.class);
        verify(patientRepository).save(patientCaptor.capture());
        Patient savedPatient = patientCaptor.getValue();
        assertThat(savedPatient.getHospitalId()).isEqualTo("org-default");
        assertThat(savedPatient.getFirstName()).isEqualTo("Riya");
        assertThat(savedPatient.getLastName()).isEqualTo("Shah");
        assertThat(savedPatient.getPasswordHash()).isEqualTo("encoded-secret");
        assertThat(savedPatient.getProfileCompleted()).isTrue();
        assertThat(response.isSuccess()).isTrue();
        assertThat(response.getHospitalId()).isEqualTo("org-default");
        assertThat(response.getProfileCompleted()).isTrue();
    }

    @Test
    void registerReturnsFailureWhenPhoneAlreadyExists() {
        RegisterRequest request = RegisterRequest.builder()
                .email("riya@example.com")
                .phone("9999999999")
                .build();
        when(patientRepository.existsByEmail("riya@example.com")).thenReturn(false);
        when(patientRepository.existsByPhone("9999999999")).thenReturn(true);

        var response = patientService.register(request);

        assertThat(response.isSuccess()).isFalse();
        assertThat(response.getMessage()).isEqualTo("Phone number already registered");
        verify(patientRepository, never()).save(any(Patient.class));
    }

    @Test
    void getPatientInfoReturnsPatientDetailsWhenFound() {
        Patient patient = patient(1L);
        patient.setProfileCompleted(true);
        when(patientRepository.findById(1L)).thenReturn(Optional.of(patient));

        var response = patientService.getPatientInfo(1L);

        assertThat(response.isSuccess()).isTrue();
        assertThat(response.getPatientId()).isEqualTo("1");
        assertThat(response.getHospitalId()).isEqualTo("org-1");
        assertThat(response.getProfileCompleted()).isTrue();
    }

    @Test
    void getPatientInfoReturnsFailureWhenPatientIsMissing() {
        when(patientRepository.findById(99L)).thenReturn(Optional.empty());

        var response = patientService.getPatientInfo(99L);

        assertThat(response.isSuccess()).isFalse();
        assertThat(response.getMessage()).isEqualTo("Patient not found");
    }

    @Test
    void setupProfilePreservesExistingValuesAndMarksProfileCompleted() {
        Patient patient = Patient.builder()
                .id(1L)
                .hospitalId("org-1")
                .firstName("Riya")
                .lastName("Shah")
                .email("riya@example.com")
                .phone("9999999999")
                .dateOfBirth("1995-03-30")
                .gender("Female")
                .address("Old Address")
                .emergencyContact("9876543210")
                .bloodGroup("A+")
                .passwordHash("hash")
                .profileCompleted(false)
                .build();
        PatientProfileSetupRequest request = PatientProfileSetupRequest.builder()
                .address("  New Address ")
                .allergies(" Dust ")
                .build();
        when(patientRepository.findById(1L)).thenReturn(Optional.of(patient));
        when(patientRepository.save(any(Patient.class))).thenAnswer(invocation -> invocation.getArgument(0));

        var response = patientService.setupProfile(1L, request);

        assertThat(response.getFirstName()).isEqualTo("Riya");
        assertThat(response.getAddress()).isEqualTo("New Address");
        assertThat(response.getAllergies()).isEqualTo("Dust");
        assertThat(response.getProfileCompleted()).isTrue();
    }

    @Test
    void getProfileThrowsWhenPatientDoesNotExist() {
        when(patientRepository.findById(99L)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> patientService.getProfile(99L))
                .isInstanceOf(IllegalStateException.class)
                .hasMessage("Patient not found");
    }

    @Test
    void previewQueueReturnsExistingQueueAndUpdatesChiefComplaint() {
        QueueEntry queueEntry = QueueEntry.builder()
                .queueId("queue-1")
                .hospitalId("org-1")
                .patientId(1L)
                .doctorId("doc-1")
                .queueNumber(3)
                .status("JOINED")
                .joinedAt(LocalDateTime.now().minusMinutes(15))
                .estimatedStartTime(LocalDateTime.now().plusMinutes(20))
                .estimatedEndTime(LocalDateTime.now().plusMinutes(40))
                .appointmentId("apt-1")
                .build();
        Appointment appointment = Appointment.builder()
                .appointmentId("apt-1")
                .appointmentNumber("APT-0001")
                .queueId("queue-1")
                .hospitalId("org-1")
                .doctorId("doc-1")
                .patientId(1L)
                .scheduledTime(queueEntry.getEstimatedStartTime())
                .chiefComplaint("Old cause")
                .status("CONFIRMED")
                .build();
        when(patientRepository.findById(1L)).thenReturn(Optional.of(patient(1L)));
        when(queueEntryRepository.findTopByPatientIdAndDoctorIdAndHospitalIdOrderByJoinedAtDesc(1L, "doc-1", "org-1"))
                .thenReturn(Optional.of(queueEntry));
        when(appointmentRepository.findByQueueId("queue-1")).thenReturn(Optional.of(appointment));
        when(appointmentRepository.save(any(Appointment.class))).thenAnswer(invocation -> invocation.getArgument(0));
        when(doctorService.resolveDoctor("org-1", "doc-1")).thenReturn(doctor("doc-1"));
        when(queueEntryRepository.findByHospitalIdAndDoctorIdAndJoinedAtBetweenOrderByQueueNumberAsc(eq("org-1"), eq("doc-1"), any(), any()))
                .thenReturn(List.of(queueEntry));

        var response = patientService.previewQueue(QueueJoinRequest.builder()
                .patientId("1")
                .hospitalId("org-1")
                .doctorId("doc-1")
                .medicalCause("  Headache ")
                .build());

        assertThat(response.isSuccess()).isTrue();
        assertThat(response.isPreview()).isFalse();
        assertThat(response.getMessage()).isEqualTo("You already have an active appointment with this doctor.");
        assertThat(appointment.getChiefComplaint()).isEqualTo("Headache");
        verify(appointmentRepository).save(appointment);
    }

    @Test
    void previewQueueAllowsAnotherDoctorWhenExistingActiveQueueIsForDifferentDoctor() {
        QueueEntry queueEntry = QueueEntry.builder()
                .queueId("queue-1")
                .hospitalId("org-1")
                .patientId(1L)
                .doctorId("doc-1")
                .status("JOINED")
                .joinedAt(LocalDateTime.now().minusMinutes(15))
                .estimatedStartTime(LocalDateTime.now().plusMinutes(20))
                .estimatedEndTime(LocalDateTime.now().plusMinutes(40))
                .build();
        Doctor secondDoctor = doctor("doc-2");
        when(patientRepository.findById(1L)).thenReturn(Optional.of(patient(1L)));
        when(queueEntryRepository.findTopByPatientIdAndDoctorIdAndHospitalIdOrderByJoinedAtDesc(1L, "doc-2", "org-1"))
                .thenReturn(Optional.empty());
        when(doctorService.resolveDoctor("org-1", "doc-2")).thenReturn(secondDoctor);
        when(queueEntryRepository.findByHospitalIdAndDoctorIdAndJoinedAtBetweenOrderByQueueNumberAsc(eq("org-1"), eq("doc-2"), any(), any()))
                .thenReturn(List.of());
        when(queueEntryRepository.findMaxQueueNumberForDay(eq("org-1"), eq("doc-2"), any(), any())).thenReturn(0);

        var response = patientService.previewQueue(QueueJoinRequest.builder()
                .patientId("1")
                .hospitalId("org-1")
                .doctorId("doc-2")
                .build());

        assertThat(response.isSuccess()).isTrue();
        assertThat(response.isPreview()).isTrue();
    }

    @Test
    void previewQueueReturnsFailureWhenPatientDoesNotExist() {
        when(patientRepository.findById(99L)).thenReturn(Optional.empty());

        var response = patientService.previewQueue(QueueJoinRequest.builder()
                .patientId("99")
                .hospitalId("org-1")
                .doctorId("doc-1")
                .build());

        assertThat(response.isSuccess()).isFalse();
        assertThat(response.getMessage()).isEqualTo("Patient not found");
    }

    @Test
    void previewQueueReturnsFailureWhenDoctorIsNotSelected() {
        when(patientRepository.findById(1L)).thenReturn(Optional.of(patient(1L)));

        var response = patientService.previewQueue(QueueJoinRequest.builder()
                .patientId("1")
                .hospitalId("org-1")
                .doctorId(" ")
                .build());

        assertThat(response.isSuccess()).isFalse();
        assertThat(response.getMessage()).isEqualTo("Please select a doctor before continuing");
    }

    @Test
    void previewQueueReturnsFailureWhenSelectedDoctorIsUnavailable() {
        when(patientRepository.findById(1L)).thenReturn(Optional.of(patient(1L)));
        when(queueEntryRepository.findTopByPatientIdAndDoctorIdAndHospitalIdOrderByJoinedAtDesc(1L, "missing-doc", "org-1"))
                .thenReturn(Optional.empty());
        when(doctorService.resolveDoctor("org-1", "missing-doc"))
                .thenThrow(new IllegalStateException("Selected doctor is not available"));

        var response = patientService.previewQueue(QueueJoinRequest.builder()
                .patientId("1")
                .hospitalId("org-1")
                .doctorId("missing-doc")
                .build());

        assertThat(response.isSuccess()).isFalse();
        assertThat(response.getMessage()).isEqualTo("Selected doctor is not available");
    }

    @Test
    void previewQueueBuildsPendingPreviewUsingDoctorScheduleAndExistingQueue() {
        Doctor doctor = doctor("doc-1");
        doctor.setAvailabilitySchedule("9:30 AM - 5:00 PM");
        QueueEntry existingQueue = QueueEntry.builder()
                .queueId("queue-existing")
                .hospitalId("org-1")
                .doctorId("doc-1")
                .patientId(5L)
                .queueNumber(4)
                .status("JOINED")
                .joinedAt(LocalDateTime.now().minusMinutes(20))
                .estimatedStartTime(LocalDateTime.now().plusMinutes(10))
                .estimatedEndTime(LocalDateTime.now().plusMinutes(30))
                .build();
        when(patientRepository.findById(1L)).thenReturn(Optional.of(patient(1L)));
        when(queueEntryRepository.findTopByPatientIdAndDoctorIdAndHospitalIdOrderByJoinedAtDesc(1L, "doc-1", "org-1"))
                .thenReturn(Optional.empty());
        when(doctorService.resolveDoctor("org-1", "doc-1")).thenReturn(doctor);
        when(queueEntryRepository.findByHospitalIdAndDoctorIdAndJoinedAtBetweenOrderByQueueNumberAsc(eq("org-1"), eq("doc-1"), any(), any()))
                .thenReturn(List.of(existingQueue));
        when(queueEntryRepository.findMaxQueueNumberForDay(eq("org-1"), eq("doc-1"), any(), any())).thenReturn(4);

        var response = patientService.previewQueue(QueueJoinRequest.builder()
                .patientId("1")
                .hospitalId("org-1")
                .doctorId("doc-1")
                .build());

        assertThat(response.isSuccess()).isTrue();
        assertThat(response.isPreview()).isTrue();
        assertThat(response.getStatus()).isEqualTo("PENDING_CONFIRMATION");
        assertThat(response.getQueueNumber()).isEqualTo(5);
        assertThat(response.getEstimatedStartTime()).isNotNull();
        assertThat(response.getEstimatedEndTime()).isNotNull();
    }

    @Test
    void joinQueueCreatesQueueAppointmentAndUpdatesPatientIntakeFields() {
        Patient patient = patient(1L);
        patient.setGender("Female");
        Doctor doctor = doctor("doc-1");
        when(patientRepository.findById(1L)).thenReturn(Optional.of(patient));
        when(queueEntryRepository.findTopByPatientIdAndDoctorIdAndHospitalIdOrderByJoinedAtDesc(1L, "doc-1", "org-1"))
                .thenReturn(Optional.empty());
        when(doctorService.resolveDoctor("org-1", "doc-1")).thenReturn(doctor);
        when(queueEntryRepository.findByHospitalIdAndDoctorIdAndJoinedAtBetweenOrderByQueueNumberAsc(eq("org-1"), eq("doc-1"), any(), any()))
                .thenReturn(List.of());
        when(queueEntryRepository.findMaxQueueNumberForDay(eq("org-1"), eq("doc-1"), any(), any())).thenReturn(0);
        when(patientRepository.save(any(Patient.class))).thenAnswer(invocation -> invocation.getArgument(0));
        when(queueEntryRepository.save(any(QueueEntry.class))).thenAnswer(invocation -> {
            QueueEntry queue = invocation.getArgument(0);
            if (queue.getQueueId() == null) {
                queue.setQueueId("queue-1");
                queue.setJoinedAt(LocalDateTime.now());
            }
            return queue;
        });
        when(appointmentRepository.save(any(Appointment.class))).thenAnswer(invocation -> {
            Appointment appointment = invocation.getArgument(0);
            appointment.setAppointmentId("apt-1");
            appointment.setAppointmentNumber("APT-0001");
            return appointment;
        });

        var response = patientService.joinQueue(QueueJoinRequest.builder()
                .patientId("1")
                .hospitalId("org-1")
                .doctorId("doc-1")
                .medicalCause("  Fever ")
                .bloodGroup(" B+ ")
                .allergies(" Dust ")
                .age(30)
                .build());

        ArgumentCaptor<QueueEntry> queueCaptor = ArgumentCaptor.forClass(QueueEntry.class);
        verify(queueEntryRepository, times(2)).save(queueCaptor.capture());
        QueueEntry savedQueue = queueCaptor.getAllValues().get(0);
        assertThat(savedQueue.getDoctorId()).isEqualTo("doc-1");
        assertThat(savedQueue.getStatus()).isEqualTo("JOINED");
        assertThat(patient.getBloodGroup()).isEqualTo("B+");
        assertThat(patient.getAllergies()).isEqualTo("Dust");
        assertThat(patient.getAge()).isEqualTo(30);
        assertThat(response.isSuccess()).isTrue();
        assertThat(response.getQueueId()).isEqualTo("queue-1");
        assertThat(response.getAppointmentId()).isEqualTo("apt-1");
        assertThat(response.getAppointmentNumber()).isEqualTo("APT-0001");
    }

    @Test
    void joinQueueReturnsExistingActiveAppointmentForSameDoctor() {
        Patient patient = patient(1L);
        QueueEntry queueEntry = QueueEntry.builder()
                .queueId("queue-1")
                .hospitalId("org-1")
                .patientId(1L)
                .doctorId("doc-1")
                .queueNumber(2)
                .status("JOINED")
                .joinedAt(LocalDateTime.now().minusMinutes(10))
                .estimatedStartTime(LocalDateTime.now().plusMinutes(10))
                .estimatedEndTime(LocalDateTime.now().plusMinutes(30))
                .appointmentId("apt-1")
                .build();
        Appointment appointment = Appointment.builder()
                .appointmentId("apt-1")
                .appointmentNumber("APT-1001")
                .queueId("queue-1")
                .hospitalId("org-1")
                .doctorId("doc-1")
                .patientId(1L)
                .scheduledTime(queueEntry.getEstimatedStartTime())
                .status("CONFIRMED")
                .build();
        when(patientRepository.findById(1L)).thenReturn(Optional.of(patient));
        when(queueEntryRepository.findTopByPatientIdAndDoctorIdAndHospitalIdOrderByJoinedAtDesc(1L, "doc-1", "org-1"))
                .thenReturn(Optional.of(queueEntry));
        when(appointmentRepository.findByQueueId("queue-1")).thenReturn(Optional.of(appointment));
        when(doctorService.resolveDoctor("org-1", "doc-1")).thenReturn(doctor("doc-1"));
        when(queueEntryRepository.findByHospitalIdAndDoctorIdAndJoinedAtBetweenOrderByQueueNumberAsc(eq("org-1"), eq("doc-1"), any(), any()))
                .thenReturn(List.of(queueEntry));

        var response = patientService.joinQueue(QueueJoinRequest.builder()
                .patientId("1")
                .hospitalId("org-1")
                .doctorId("doc-1")
                .medicalCause("Follow-up")
                .build());

        assertThat(response.isSuccess()).isTrue();
        assertThat(response.getMessage()).isEqualTo("You already have an active appointment with this doctor.");
        verify(queueEntryRepository, never()).save(any(QueueEntry.class));
    }

    @Test
    void getAppointmentsReturnsAppointmentSummaries() {
        Appointment appointment = Appointment.builder()
                .appointmentId("apt-1")
                .appointmentNumber("APT-1234")
                .queueId("queue-1")
                .hospitalId("org-1")
                .doctorId("doc-1")
                .patientId(1L)
                .scheduledTime(LocalDateTime.now().plusHours(1))
                .chiefComplaint("Fever")
                .status("CONFIRMED")
                .build();
        QueueEntry queueEntry = QueueEntry.builder()
                .queueId("queue-1")
                .hospitalId("org-1")
                .patientId(1L)
                .doctorId("doc-1")
                .queueNumber(3)
                .position(3)
                .status("JOINED")
                .estimatedStartTime(appointment.getScheduledTime())
                .estimatedEndTime(appointment.getScheduledTime().plusMinutes(20))
                .build();
        when(appointmentRepository.findByPatientIdAndHospitalIdOrderByScheduledTimeDesc(1L, "org-1"))
                .thenReturn(List.of(appointment));
        when(queueEntryRepository.findById("queue-1")).thenReturn(Optional.of(queueEntry));
        when(doctorService.resolveDoctor("org-1", "doc-1")).thenReturn(doctor("doc-1"));

        var response = patientService.getAppointments("1", "org-1");

        assertThat(response.isSuccess()).isTrue();
        assertThat(response.getAppointments()).hasSize(1);
        assertThat(response.getAppointments().get(0).getDoctorName()).isEqualTo("Asha Patel");
        assertThat(response.getAppointments().get(0).isActive()).isTrue();
    }

    @Test
    void joinQueueReturnsFailureWhenPatientDoesNotExist() {
        when(patientRepository.findById(99L)).thenReturn(Optional.empty());

        var response = patientService.joinQueue(QueueJoinRequest.builder()
                .patientId("99")
                .hospitalId("org-1")
                .doctorId("doc-1")
                .build());

        assertThat(response.isSuccess()).isFalse();
        assertThat(response.getMessage()).isEqualTo("Patient not found");
    }

    @Test
    void joinQueueReturnsFailureWhenDoctorIsNotSelected() {
        when(patientRepository.findById(1L)).thenReturn(Optional.of(patient(1L)));

        var response = patientService.joinQueue(QueueJoinRequest.builder()
                .patientId("1")
                .hospitalId("org-1")
                .doctorId(" ")
                .build());

        assertThat(response.isSuccess()).isFalse();
        assertThat(response.getMessage()).isEqualTo("Please select a doctor before confirming the appointment");
    }

    @Test
    void joinQueueReturnsFailureWhenDoctorCannotBeResolved() {
        when(patientRepository.findById(1L)).thenReturn(Optional.of(patient(1L)));
        when(queueEntryRepository.findTopByPatientIdAndDoctorIdAndHospitalIdOrderByJoinedAtDesc(1L, "missing-doc", "org-1"))
                .thenReturn(Optional.empty());
        when(doctorService.resolveDoctor("org-1", "missing-doc"))
                .thenThrow(new IllegalStateException("Selected doctor is not available"));

        var response = patientService.joinQueue(QueueJoinRequest.builder()
                .patientId("1")
                .hospitalId("org-1")
                .doctorId("missing-doc")
                .build());

        assertThat(response.isSuccess()).isFalse();
        assertThat(response.getMessage()).isEqualTo("Selected doctor is not available");
    }

    @Test
    void cancelQueueCancelsQueueAndLinkedAppointment() {
        QueueEntry queueEntry = QueueEntry.builder()
                .queueId("queue-1")
                .hospitalId("org-1")
                .doctorId("doc-1")
                .patientId(1L)
                .status("JOINED")
                .build();
        Appointment appointment = Appointment.builder()
                .appointmentId("apt-1")
                .queueId("queue-1")
                .status("CONFIRMED")
                .build();
        when(queueEntryRepository.findById("queue-1")).thenReturn(Optional.of(queueEntry));
        when(queueEntryRepository.save(any(QueueEntry.class))).thenAnswer(invocation -> invocation.getArgument(0));
        when(appointmentRepository.findByQueueId("queue-1")).thenReturn(Optional.of(appointment));
        when(appointmentRepository.save(any(Appointment.class))).thenAnswer(invocation -> invocation.getArgument(0));

        var response = patientService.cancelQueue("queue-1", "org-1", 1L);

        assertThat(response.isSuccess()).isTrue();
        assertThat(queueEntry.getStatus()).isEqualTo("CANCELLED");
        assertThat(appointment.getStatus()).isEqualTo("CANCELLED");
    }

    @Test
    void cancelQueueReturnsFailureWhenQueueBelongsToDifferentHospital() {
        QueueEntry queueEntry = QueueEntry.builder()
                .queueId("queue-1")
                .hospitalId("other-org")
                .status("JOINED")
                .build();
        when(queueEntryRepository.findById("queue-1")).thenReturn(Optional.of(queueEntry));

        var response = patientService.cancelQueue("queue-1", "org-1", 1L);

        assertThat(response.isSuccess()).isFalse();
        assertThat(response.getMessage()).isEqualTo("Queue entry not found");
    }

    @Test
    void cancelQueueReturnsFailureWhenQueueDoesNotBelongToPatient() {
        QueueEntry queueEntry = QueueEntry.builder()
                .queueId("queue-1")
                .hospitalId("org-1")
                .patientId(9L)
                .status("JOINED")
                .build();
        when(queueEntryRepository.findById("queue-1")).thenReturn(Optional.of(queueEntry));

        var response = patientService.cancelQueue("queue-1", "org-1", 1L);

        assertThat(response.isSuccess()).isFalse();
        assertThat(response.getMessage()).isEqualTo("Queue entry not found");
    }

    @Test
    void cancelQueueAllowsAssignedQueue() {
        QueueEntry queueEntry = QueueEntry.builder()
                .queueId("queue-1")
                .hospitalId("org-1")
                .patientId(1L)
                .status("ASSIGNED")
                .build();
        Appointment appointment = Appointment.builder()
                .appointmentId("apt-1")
                .queueId("queue-1")
                .status("IN_PROGRESS")
                .build();
        when(queueEntryRepository.findById("queue-1")).thenReturn(Optional.of(queueEntry));
        when(queueEntryRepository.save(any(QueueEntry.class))).thenAnswer(invocation -> invocation.getArgument(0));
        when(appointmentRepository.findByQueueId("queue-1")).thenReturn(Optional.of(appointment));
        when(appointmentRepository.save(any(Appointment.class))).thenAnswer(invocation -> invocation.getArgument(0));

        var response = patientService.cancelQueue("queue-1", "org-1", 1L);

        assertThat(response.isSuccess()).isTrue();
        assertThat(queueEntry.getStatus()).isEqualTo("CANCELLED");
        assertThat(appointment.getStatus()).isEqualTo("CANCELLED");
    }

    @Test
    void cancelQueueReturnsFailureWhenQueueIsInactive() {
        QueueEntry queueEntry = QueueEntry.builder()
                .queueId("queue-1")
                .hospitalId("org-1")
                .patientId(1L)
                .status("COMPLETED")
                .build();
        when(queueEntryRepository.findById("queue-1")).thenReturn(Optional.of(queueEntry));

        var response = patientService.cancelQueue("queue-1", "org-1", 1L);

        assertThat(response.isSuccess()).isFalse();
        assertThat(response.getMessage()).isEqualTo("Cannot cancel inactive queue");
    }

    @Test
    void getQueueStatusReturnsFailureWhenNoActiveQueueExists() {
        when(queueEntryRepository.findTopByPatientIdAndHospitalIdOrderByJoinedAtDesc(1L, "org-1"))
                .thenReturn(Optional.empty());

        var response = patientService.getQueueStatus("1", "org-1");

        assertThat(response.isSuccess()).isFalse();
        assertThat(response.getMessage()).isEqualTo("No active queue entry found");
    }

    @Test
    void getQueueStatusFallsBackToQueueEstimateWhenAppointmentIsMissing() {
        QueueEntry queueEntry = QueueEntry.builder()
                .queueId("queue-1")
                .hospitalId("org-1")
                .patientId(1L)
                .doctorId("doc-1")
                .queueNumber(4)
                .status("JOINED")
                .joinedAt(LocalDateTime.now().minusMinutes(10))
                .estimatedStartTime(LocalDateTime.now().plusMinutes(15))
                .build();
        when(queueEntryRepository.findTopByPatientIdAndHospitalIdOrderByJoinedAtDesc(1L, "org-1"))
                .thenReturn(Optional.of(queueEntry));
        when(doctorService.resolveDoctor("org-1", "doc-1")).thenReturn(doctor("doc-1"));
        when(queueEntryRepository.findByHospitalIdAndDoctorIdAndJoinedAtBetweenOrderByQueueNumberAsc(eq("org-1"), eq("doc-1"), any(), any()))
                .thenReturn(List.of(queueEntry));
        when(appointmentRepository.findByQueueId("queue-1")).thenReturn(Optional.empty());

        var response = patientService.getQueueStatus("1", "org-1");

        assertThat(response.isSuccess()).isTrue();
        assertThat(response.getAppointmentId()).isNull();
        assertThat(response.getQueueNumber()).isEqualTo(1);
        assertThat(response.getEstimatedStartTime()).isEqualTo(queueEntry.getEstimatedStartTime());
        assertThat(response.getEstimatedEndTime()).isNotNull();
    }

    @Test
    void getQueueStatusReturnsLiveQueueDetailsWhenQueueExists() {
        QueueEntry queueEntry = QueueEntry.builder()
                .queueId("queue-1")
                .hospitalId("org-1")
                .patientId(1L)
                .doctorId("doc-1")
                .queueNumber(2)
                .status("JOINED")
                .joinedAt(LocalDateTime.now().minusMinutes(10))
                .estimatedStartTime(LocalDateTime.now().plusMinutes(15))
                .estimatedEndTime(LocalDateTime.now().plusMinutes(35))
                .appointmentId("apt-1")
                .build();
        Appointment appointment = Appointment.builder()
                .appointmentId("apt-1")
                .appointmentNumber("APT-0002")
                .queueId("queue-1")
                .scheduledTime(queueEntry.getEstimatedStartTime())
                .status("CONFIRMED")
                .chiefComplaint("Fever")
                .build();
        when(queueEntryRepository.findTopByPatientIdAndHospitalIdOrderByJoinedAtDesc(1L, "org-1"))
                .thenReturn(Optional.of(queueEntry));
        when(doctorService.resolveDoctor("org-1", "doc-1")).thenReturn(doctor("doc-1"));
        when(queueEntryRepository.findByHospitalIdAndDoctorIdAndJoinedAtBetweenOrderByQueueNumberAsc(eq("org-1"), eq("doc-1"), any(), any()))
                .thenReturn(List.of(queueEntry));
        when(appointmentRepository.findByQueueId("queue-1")).thenReturn(Optional.of(appointment));

        var response = patientService.getQueueStatus("1", "org-1");

        assertThat(response.isSuccess()).isTrue();
        assertThat(response.getQueueId()).isEqualTo("queue-1");
        assertThat(response.getAppointmentId()).isEqualTo("apt-1");
        assertThat(response.getQueueNumber()).isEqualTo(1);
        assertThat(response.getMessage()).isEqualTo("Queue status retrieved");
    }

    @Test
    void getQueueStatusKeepsAssignedQueueActive() {
        QueueEntry queueEntry = QueueEntry.builder()
                .queueId("queue-1")
                .hospitalId("org-1")
                .patientId(1L)
                .doctorId("doc-1")
                .queueNumber(1)
                .status("ASSIGNED")
                .joinedAt(LocalDateTime.now().minusMinutes(10))
                .estimatedStartTime(LocalDateTime.now().plusMinutes(5))
                .estimatedEndTime(LocalDateTime.now().plusMinutes(25))
                .appointmentId("apt-1")
                .build();
        when(queueEntryRepository.findTopByPatientIdAndHospitalIdOrderByJoinedAtDesc(1L, "org-1"))
                .thenReturn(Optional.of(queueEntry));
        when(doctorService.resolveDoctor("org-1", "doc-1")).thenReturn(doctor("doc-1"));
        when(queueEntryRepository.findByHospitalIdAndDoctorIdAndJoinedAtBetweenOrderByQueueNumberAsc(eq("org-1"), eq("doc-1"), any(), any()))
                .thenReturn(List.of(queueEntry));
        when(appointmentRepository.findByQueueId("queue-1")).thenReturn(Optional.empty());

        var response = patientService.getQueueStatus("1", "org-1");

        assertThat(response.isSuccess()).isTrue();
        assertThat(response.getStatus()).isEqualTo("ASSIGNED");
    }

    private Patient patient(Long id) {
        return Patient.builder()
                .id(id)
                .hospitalId("org-1")
                .firstName("Riya")
                .lastName("Shah")
                .email("riya@example.com")
                .phone("9999999999")
                .dateOfBirth("1995-03-30")
                .passwordHash("hash")
                .build();
    }

    private Doctor doctor(String doctorId) {
        return Doctor.builder()
                .doctorId(doctorId)
                .hospitalId("org-1")
                .firstName("Asha")
                .lastName("Patel")
                .specialization("Cardiology")
                .isActive(true)
                .availabilitySchedule("09:00")
                .build();
    }
}
