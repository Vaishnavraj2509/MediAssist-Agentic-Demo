package com.ctpl.mediassist.modules.doctor.service;

import com.ctpl.mediassist.modules.doctor.dto.DoctorDashboardSummaryResponse;
import com.ctpl.mediassist.modules.doctor.dto.DoctorPatientProfileResponse;
import com.ctpl.mediassist.modules.doctor.dto.DoctorPatientSummaryResponse;
import com.ctpl.mediassist.modules.doctor.dto.DoctorQueueItemResponse;
import com.ctpl.mediassist.modules.doctor.entity.Doctor;
import com.ctpl.mediassist.modules.patient.entity.Appointment;
import com.ctpl.mediassist.modules.patient.entity.Patient;
import com.ctpl.mediassist.modules.patient.entity.QueueEntry;
import com.ctpl.mediassist.modules.patient.repository.AppointmentRepository;
import com.ctpl.mediassist.modules.patient.repository.PatientRepository;
import com.ctpl.mediassist.modules.patient.repository.QueueEntryRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.test.util.ReflectionTestUtils;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class DoctorDashboardServiceTest {

    @Mock
    private DoctorService doctorService;
    @Mock
    private QueueEntryRepository queueEntryRepository;
    @Mock
    private AppointmentRepository appointmentRepository;
    @Mock
    private PatientRepository patientRepository;

    @InjectMocks
    private DoctorDashboardService doctorDashboardService;

    @BeforeEach
    void setUp() {
        ReflectionTestUtils.setField(doctorDashboardService, "defaultSlotMinutes", 15);
    }

    @Test
    void getSummaryCountsQueueStatusesCorrectly() {
        Doctor doctor = Doctor.builder()
                .doctorId("doc-1")
                .firstName("Asha")
                .lastName("Patel")
                .specialization("Cardiology")
                .profileCompleted(true)
                .build();
        List<QueueEntry> queueEntries = List.of(
                queueEntry("q1", "JOINED", 1, nowMinusMinutes(20)),
                queueEntry("q2", "JOINED", 2, nowMinusMinutes(10)),
                queueEntry("q3", "COMPLETED", 3, nowMinusMinutes(5)),
                queueEntry("q4", "CANCELLED", 4, nowMinusMinutes(1))
        );
        when(doctorService.resolveDoctor("org-1", "doc-1")).thenReturn(doctor);
        when(queueEntryRepository.findByHospitalIdAndDoctorIdAndJoinedAtBetweenOrderByQueueNumberAsc(eq("org-1"), eq("doc-1"), any(), any()))
                .thenReturn(queueEntries);

        DoctorDashboardSummaryResponse response = doctorDashboardService.getSummary("doc-1", "org-1");

        assertThat(response.getDoctorName()).isEqualTo("Asha Patel");
        assertThat(response.getTodayQueueCount()).isEqualTo(3);
        assertThat(response.getWaitingNowCount()).isEqualTo(2);
        assertThat(response.getCompletedTodayCount()).isEqualTo(1);
    }

    @Test
    void getTodayQueueFiltersCancelledEntriesAndMapsPatientData() {
        QueueEntry joined = queueEntry("q1", "JOINED", 1, nowMinusMinutes(5));
        QueueEntry cancelled = queueEntry("q2", "CANCELLED", 2, nowMinusMinutes(3));
        when(queueEntryRepository.findByHospitalIdAndDoctorIdAndJoinedAtBetweenOrderByQueueNumberAsc(eq("org-1"), eq("doc-1"), any(), any()))
                .thenReturn(List.of(joined, cancelled));
        when(patientRepository.findById(1L)).thenReturn(Optional.of(patient(1L, "Riya", "Shah", "1995-03-30")));
        when(appointmentRepository.findByQueueId("q1")).thenReturn(Optional.of(appointment("q1", 1L, "Headache")));

        List<DoctorQueueItemResponse> response = doctorDashboardService.getTodayQueue("doc-1", "org-1");

        assertThat(response).hasSize(1);
        assertThat(response.get(0).getQueueId()).isEqualTo("q1");
        assertThat(response.get(0).getPatientFirstName()).isEqualTo("Riya");
        assertThat(response.get(0).getChiefComplaint()).isEqualTo("Headache");
    }

    @Test
    void getCurrentPatientReturnsAssignedQueueOnly() {
        QueueEntry joined = queueEntry("q1", "JOINED", 1, nowMinusMinutes(5));
        QueueEntry assigned = queueEntry("q2", "ASSIGNED", 2, nowMinusMinutes(1));
        when(queueEntryRepository.findByHospitalIdAndDoctorIdAndJoinedAtBetweenOrderByQueueNumberAsc(eq("org-1"), eq("doc-1"), any(), any()))
                .thenReturn(List.of(joined, assigned));
        when(patientRepository.findById(2L)).thenReturn(Optional.of(patient(2L, "Maya", "Rao", "1992-03-30")));
        when(appointmentRepository.findByQueueId("q2")).thenReturn(Optional.of(appointment("q2", 2L, "Fever")));

        Optional<DoctorQueueItemResponse> response = doctorDashboardService.getCurrentPatient("doc-1", "org-1");

        assertThat(response).isPresent();
        assertThat(response.orElseThrow().getQueueId()).isEqualTo("q2");
    }

    @Test
    void getCurrentPatientReturnsEmptyWhenNoAssignedQueueExists() {
        QueueEntry joined = queueEntry("q1", "JOINED", 1, nowMinusMinutes(5));
        when(queueEntryRepository.findByHospitalIdAndDoctorIdAndJoinedAtBetweenOrderByQueueNumberAsc(eq("org-1"), eq("doc-1"), any(), any()))
                .thenReturn(List.of(joined));

        Optional<DoctorQueueItemResponse> response = doctorDashboardService.getCurrentPatient("doc-1", "org-1");

        assertThat(response).isEmpty();
    }

    @Test
    void startConsultationRevertsExistingAssignedQueueAndMarksSelectedQueueInProgress() {
        QueueEntry selected = queueEntry("q-new", "JOINED", 2, nowMinusMinutes(2));
        QueueEntry existingAssigned = queueEntry("q-old", "ASSIGNED", 1, nowMinusMinutes(10));
        when(queueEntryRepository.findById("q-new")).thenReturn(Optional.of(selected));
        when(queueEntryRepository.findByHospitalIdAndDoctorIdAndStatusAndJoinedAtBetweenOrderByJoinedAtAsc(eq("org-1"), eq("doc-1"), eq("ASSIGNED"), any(), any()))
                .thenReturn(List.of(existingAssigned));
        when(queueEntryRepository.findByHospitalIdAndDoctorIdAndJoinedAtBetweenOrderByQueueNumberAsc(eq("org-1"), eq("doc-1"), any(), any()))
                .thenReturn(List.of(existingAssigned, selected));
        when(appointmentRepository.findByQueueId("q-old")).thenReturn(Optional.of(appointment("q-old", 1L, "Cough")));
        when(appointmentRepository.findByQueueId("q-new")).thenReturn(Optional.of(appointment("q-new", 2L, "Fever")));
        when(patientRepository.findById(2L)).thenReturn(Optional.of(patient(2L, "New", "Patient", "1991-03-30")));
        when(queueEntryRepository.save(any(QueueEntry.class))).thenAnswer(invocation -> invocation.getArgument(0));
        when(appointmentRepository.save(any(Appointment.class))).thenAnswer(invocation -> invocation.getArgument(0));

        DoctorQueueItemResponse response = doctorDashboardService.startConsultation("doc-1", "org-1", "q-new");

        assertThat(existingAssigned.getStatus()).isEqualTo("JOINED");
        assertThat(selected.getStatus()).isEqualTo("ASSIGNED");
        assertThat(response.getQueueId()).isEqualTo("q-new");
        verify(appointmentRepository, org.mockito.Mockito.times(2)).save(any(Appointment.class));
    }

    @Test
    void startConsultationAllowsQueueWithoutLinkedAppointment() {
        QueueEntry selected = queueEntry("q-new", "JOINED", 2, nowMinusMinutes(2));
        when(queueEntryRepository.findById("q-new")).thenReturn(Optional.of(selected));
        when(queueEntryRepository.findByHospitalIdAndDoctorIdAndStatusAndJoinedAtBetweenOrderByJoinedAtAsc(eq("org-1"), eq("doc-1"), eq("ASSIGNED"), any(), any()))
                .thenReturn(List.of());
        when(queueEntryRepository.findByHospitalIdAndDoctorIdAndJoinedAtBetweenOrderByQueueNumberAsc(eq("org-1"), eq("doc-1"), any(), any()))
                .thenReturn(List.of(selected));
        when(appointmentRepository.findByQueueId("q-new")).thenReturn(Optional.empty());
        when(patientRepository.findById(2L)).thenReturn(Optional.empty());
        when(queueEntryRepository.save(any(QueueEntry.class))).thenAnswer(invocation -> invocation.getArgument(0));

        DoctorQueueItemResponse response = doctorDashboardService.startConsultation("doc-1", "org-1", "q-new");

        assertThat(response.getQueueId()).isEqualTo("q-new");
        assertThat(response.getAppointmentId()).isEqualTo("apt-q-new");
        assertThat(response.getPatientFirstName()).isNull();
        assertThat(response.getScheduledTime()).isEqualTo(selected.getEstimatedStartTime());
    }

    @Test
    void startConsultationRejectsCompletedQueue() {
        QueueEntry queue = queueEntry("q1", "COMPLETED", 1, nowMinusMinutes(1));
        when(queueEntryRepository.findById("q1")).thenReturn(Optional.of(queue));

        assertThatThrownBy(() -> doctorDashboardService.startConsultation("doc-1", "org-1", "q1"))
                .isInstanceOf(IllegalStateException.class)
                .hasMessage("Only waiting queue entries can be started");
    }

    @Test
    void completeConsultationMarksAppointmentCompleted() {
        QueueEntry queue = queueEntry("q1", "ASSIGNED", 1, nowMinusMinutes(1));
        Appointment appointment = appointment("q1", 1L, "Fever");
        when(queueEntryRepository.findById("q1")).thenReturn(Optional.of(queue));
        when(queueEntryRepository.save(any(QueueEntry.class))).thenAnswer(invocation -> invocation.getArgument(0));
        when(appointmentRepository.findByQueueId("q1")).thenReturn(Optional.of(appointment));
        when(appointmentRepository.save(any(Appointment.class))).thenAnswer(invocation -> invocation.getArgument(0));
        when(queueEntryRepository.findByHospitalIdAndDoctorIdAndJoinedAtBetweenOrderByQueueNumberAsc(eq("org-1"), eq("doc-1"), any(), any()))
                .thenReturn(List.of(queue));
        when(patientRepository.findById(1L)).thenReturn(Optional.of(patient(1L, "Riya", "Shah", "1995-03-30")));

        DoctorQueueItemResponse response = doctorDashboardService.completeConsultation("doc-1", "org-1", "q1");

        assertThat(queue.getStatus()).isEqualTo("COMPLETED");
        assertThat(appointment.getStatus()).isEqualTo("COMPLETED");
        assertThat(response.getStatus()).isEqualTo("COMPLETED");
    }

    @Test
    void completeConsultationRejectsCancelledQueue() {
        QueueEntry queue = queueEntry("q1", "CANCELLED", 1, nowMinusMinutes(1));
        when(queueEntryRepository.findById("q1")).thenReturn(Optional.of(queue));

        assertThatThrownBy(() -> doctorDashboardService.completeConsultation("doc-1", "org-1", "q1"))
                .isInstanceOf(IllegalStateException.class)
                .hasMessage("Cancelled queue entries cannot be completed");
    }

    @Test
    void getPatientProfileUsesLiveQueueTimingWhenQueueExists() {
        Doctor doctor = Doctor.builder().doctorId("doc-1").hospitalId("org-1").build();
        Patient patient = patient(7L, "Riya", "Shah", "1995-03-30");
        QueueEntry latestQueue = queueEntry("q1", "JOINED", 1, nowMinusMinutes(5));
        Appointment appointment = appointment("q1", 7L, "Migraine");
        when(doctorService.resolveDoctor("org-1", "doc-1")).thenReturn(doctor);
        when(patientRepository.findById(7L)).thenReturn(Optional.of(patient));
        when(queueEntryRepository.findTopByPatientIdAndDoctorIdAndHospitalIdOrderByJoinedAtDesc(7L, "doc-1", "org-1"))
                .thenReturn(Optional.of(latestQueue));
        when(appointmentRepository.findTopByPatientIdAndDoctorIdAndHospitalIdOrderByScheduledTimeDesc(7L, "doc-1", "org-1"))
                .thenReturn(Optional.of(appointment));
        when(queueEntryRepository.findByHospitalIdAndDoctorIdAndJoinedAtBetweenOrderByQueueNumberAsc(eq("org-1"), eq("doc-1"), any(), any()))
                .thenReturn(List.of(latestQueue));

        DoctorPatientProfileResponse response = doctorDashboardService.getPatientProfile("doc-1", "org-1", 7L);

        assertThat(response.getPatientId()).isEqualTo("7");
        assertThat(response.getChiefComplaint()).isEqualTo("Migraine");
        assertThat(response.getQueueNumber()).isEqualTo(1);
        assertThat(response.getEstimatedWaitMinutes()).isNotNull();
    }

    @Test
    void getPatientProfileFallsBackToQueueEstimateWhenAppointmentIsMissing() {
        Doctor doctor = Doctor.builder().doctorId("doc-1").hospitalId("org-1").build();
        Patient patient = patient(7L, "Riya", "Shah", "not-a-date");
        QueueEntry latestQueue = queueEntry("q1", "JOINED", 4, nowMinusMinutes(5));
        when(doctorService.resolveDoctor("org-1", "doc-1")).thenReturn(doctor);
        when(patientRepository.findById(7L)).thenReturn(Optional.of(patient));
        when(queueEntryRepository.findTopByPatientIdAndDoctorIdAndHospitalIdOrderByJoinedAtDesc(7L, "doc-1", "org-1"))
                .thenReturn(Optional.of(latestQueue));
        when(appointmentRepository.findTopByPatientIdAndDoctorIdAndHospitalIdOrderByScheduledTimeDesc(7L, "doc-1", "org-1"))
                .thenReturn(Optional.empty());
        when(queueEntryRepository.findByHospitalIdAndDoctorIdAndJoinedAtBetweenOrderByQueueNumberAsc(eq("org-1"), eq("doc-1"), any(), any()))
                .thenReturn(List.of(latestQueue));

        DoctorPatientProfileResponse response = doctorDashboardService.getPatientProfile("doc-1", "org-1", 7L);

        assertThat(response.getQueueId()).isEqualTo("q1");
        assertThat(response.getChiefComplaint()).isNull();
        assertThat(response.getScheduledTime()).isEqualTo(latestQueue.getEstimatedStartTime());
        assertThat(response.getAge()).isNull();
    }

    @Test
    void getDoctorPatientsMapsLastVisitFromQueueOrAppointment() {
        Doctor doctor = Doctor.builder().doctorId("doc-1").build();
        Patient patient = patient(8L, "Maya", "Rao", "1990-03-30");
        LocalDateTime queueTime = nowMinusMinutes(30);
        QueueEntry queue = queueEntry("q1", "JOINED", 1, queueTime);
        when(doctorService.resolveDoctor("org-1", "doc-1")).thenReturn(doctor);
        when(patientRepository.findDoctorPatients("org-1", "doc-1", "maya", PageRequest.of(0, 10)))
                .thenReturn(new PageImpl<>(List.of(patient)));
        when(appointmentRepository.findTopByPatientIdAndDoctorIdAndHospitalIdOrderByScheduledTimeDesc(8L, "doc-1", "org-1"))
                .thenReturn(Optional.of(appointment("q1", 8L, "Checkup")));
        when(queueEntryRepository.findTopByPatientIdAndDoctorIdAndHospitalIdOrderByJoinedAtDesc(8L, "doc-1", "org-1"))
                .thenReturn(Optional.of(queue));

        var page = doctorDashboardService.getDoctorPatients("doc-1", "org-1", "maya", PageRequest.of(0, 10));

        DoctorPatientSummaryResponse response = page.getContent().get(0);
        assertThat(response.getPatientId()).isEqualTo(8L);
        assertThat(response.getLastVisit()).isEqualTo(queueTime);
    }

    @Test
    void getDoctorPatientsFallsBackToAppointmentWhenQueueIsMissing() {
        Doctor doctor = Doctor.builder().doctorId("doc-1").build();
        Patient patient = patient(8L, "Maya", "Rao", "");
        LocalDateTime appointmentTime = nowMinusMinutes(45);
        Appointment appointment = Appointment.builder()
                .appointmentId("apt-q1")
                .queueId("q1")
                .hospitalId("org-1")
                .doctorId("doc-1")
                .patientId(8L)
                .scheduledTime(appointmentTime)
                .chiefComplaint("Checkup")
                .status("CONFIRMED")
                .build();
        when(doctorService.resolveDoctor("org-1", "doc-1")).thenReturn(doctor);
        when(patientRepository.findDoctorPatients("org-1", "doc-1", "maya", PageRequest.of(0, 10)))
                .thenReturn(new PageImpl<>(List.of(patient)));
        when(appointmentRepository.findTopByPatientIdAndDoctorIdAndHospitalIdOrderByScheduledTimeDesc(8L, "doc-1", "org-1"))
                .thenReturn(Optional.of(appointment));
        when(queueEntryRepository.findTopByPatientIdAndDoctorIdAndHospitalIdOrderByJoinedAtDesc(8L, "doc-1", "org-1"))
                .thenReturn(Optional.empty());

        var page = doctorDashboardService.getDoctorPatients("doc-1", "org-1", "maya", PageRequest.of(0, 10));

        DoctorPatientSummaryResponse response = page.getContent().get(0);
        assertThat(response.getLastVisit()).isEqualTo(appointmentTime);
        assertThat(response.getAge()).isNull();
    }

    @Test
    void getQueueByDateDefaultsNullDateToToday() {
        when(queueEntryRepository.findByHospitalIdAndDoctorIdAndJoinedAtBetweenOrderByQueueNumberAsc(eq("org-1"), eq("doc-1"), any(), any()))
                .thenReturn(List.of());

        List<DoctorQueueItemResponse> response = doctorDashboardService.getQueueByDate("doc-1", "org-1", null);

        assertThat(response).isEmpty();
    }

    @Test
    void queueEntryMustBelongToDoctor() {
        QueueEntry queue = queueEntry("q1", "JOINED", 1, nowMinusMinutes(1));
        queue.setDoctorId("other-doctor");
        when(queueEntryRepository.findById("q1")).thenReturn(Optional.of(queue));

        assertThatThrownBy(() -> doctorDashboardService.completeConsultation("doc-1", "org-1", "q1"))
                .isInstanceOf(IllegalStateException.class)
                .hasMessage("Queue entry does not belong to this doctor");
    }

    private QueueEntry queueEntry(String queueId, String status, int queueNumber, LocalDateTime joinedAt) {
        return QueueEntry.builder()
                .queueId(queueId)
                .hospitalId("org-1")
                .doctorId("doc-1")
                .patientId((long) queueNumber)
                .queueNumber(queueNumber)
                .status(status)
                .joinedAt(joinedAt)
                .estimatedStartTime(LocalDateTime.now().plusMinutes(10))
                .appointmentId("apt-" + queueId)
                .build();
    }

    private Appointment appointment(String queueId, Long patientId, String complaint) {
        return Appointment.builder()
                .appointmentId("apt-" + queueId)
                .queueId(queueId)
                .hospitalId("org-1")
                .doctorId("doc-1")
                .patientId(patientId)
                .scheduledTime(LocalDateTime.now().plusMinutes(10))
                .chiefComplaint(complaint)
                .status("CONFIRMED")
                .build();
    }

    private Patient patient(Long id, String firstName, String lastName, String dob) {
        return Patient.builder()
                .id(id)
                .hospitalId("org-1")
                .firstName(firstName)
                .lastName(lastName)
                .email(firstName.toLowerCase() + "@example.com")
                .phone("9999999999")
                .dateOfBirth(dob)
                .passwordHash("hash")
                .build();
    }

    private LocalDateTime nowMinusMinutes(long minutes) {
        return LocalDateTime.now().minusMinutes(minutes).withSecond(0).withNano(0);
    }
}
