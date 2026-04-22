package com.ctpl.mediassist.modules.doctor.service;

import com.ctpl.mediassist.modules.doctor.dto.ConsultationMedicationRequest;
import com.ctpl.mediassist.modules.doctor.dto.ConsultationVitalsRequest;
import com.ctpl.mediassist.modules.doctor.dto.DoctorConsultationUpdateRequest;
import com.ctpl.mediassist.modules.doctor.entity.Consultation;
import com.ctpl.mediassist.modules.doctor.entity.ConsultationDiagnosis;
import com.ctpl.mediassist.modules.doctor.entity.ConsultationLabOrder;
import com.ctpl.mediassist.modules.doctor.entity.ConsultationVitals;
import com.ctpl.mediassist.modules.doctor.entity.Doctor;
import com.ctpl.mediassist.modules.doctor.repository.ConsultationDiagnosisRepository;
import com.ctpl.mediassist.modules.doctor.repository.ConsultationLabOrderRepository;
import com.ctpl.mediassist.modules.doctor.repository.ConsultationRepository;
import com.ctpl.mediassist.modules.doctor.repository.ConsultationVitalsRepository;
import com.ctpl.mediassist.modules.doctorMode.entity.Prescription;
import com.ctpl.mediassist.modules.doctorMode.entity.PrescriptionMedicine;
import com.ctpl.mediassist.modules.doctorMode.repository.PrescriptionRepository;
import com.ctpl.mediassist.modules.patient.entity.Appointment;
import com.ctpl.mediassist.modules.patient.entity.Patient;
import com.ctpl.mediassist.modules.patient.entity.QueueEntry;
import com.ctpl.mediassist.modules.patient.repository.AppointmentRepository;
import com.ctpl.mediassist.modules.patient.repository.PatientRepository;
import com.ctpl.mediassist.modules.patient.repository.QueueEntryRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class DoctorConsultationServiceTest {

    @Mock
    private DoctorService doctorService;
    @Mock
    private DoctorDashboardService doctorDashboardService;
    @Mock
    private PatientRepository patientRepository;
    @Mock
    private QueueEntryRepository queueEntryRepository;
    @Mock
    private AppointmentRepository appointmentRepository;
    @Mock
    private ConsultationRepository consultationRepository;
    @Mock
    private ConsultationDiagnosisRepository consultationDiagnosisRepository;
    @Mock
    private ConsultationLabOrderRepository consultationLabOrderRepository;
    @Mock
    private ConsultationVitalsRepository consultationVitalsRepository;
    @Mock
    private PrescriptionRepository prescriptionRepository;

    @InjectMocks
    private DoctorConsultationService doctorConsultationService;

    @Test
    void getConsultationCreatesDraftWhenConsultationDoesNotExist() {
        Patient patient = patient();
        QueueEntry queue = activeQueue();
        Appointment appointment = appointment();
        Doctor doctor = doctor();
        Consultation persisted = Consultation.builder()
                .consultationId("cons-1")
                .queueId("queue-1")
                .appointmentId("apt-1")
                .patientId(1L)
                .doctorId("doc-1")
                .hospitalId("org-1")
                .status("DRAFT")
                .startedAt(LocalDateTime.now().minusMinutes(5))
                .build();

        stubResolvedConsultation(patient, queue, appointment, doctor);
        when(consultationRepository.findByQueueId("queue-1")).thenReturn(Optional.empty());
        when(consultationRepository.save(any(Consultation.class))).thenReturn(persisted);
        when(consultationVitalsRepository.findById("cons-1")).thenReturn(Optional.empty());
        when(consultationDiagnosisRepository.findByConsultationIdOrderByIdAsc("cons-1")).thenReturn(List.of());
        when(prescriptionRepository.findTopByConsultationIdOrderByCreatedAtDescIdDesc("cons-1")).thenReturn(Optional.empty());
        when(consultationLabOrderRepository.findByConsultationIdOrderByOrderedAtDescIdDesc("cons-1")).thenReturn(List.of());
        when(consultationRepository.findByPatientIdAndHospitalIdAndStatusOrderByCompletedAtDescStartedAtDesc(1L, "org-1", "COMPLETED"))
                .thenReturn(List.of());

        var response = doctorConsultationService.getConsultation("doc-1", "org-1", 1L);

        assertThat(response.getConsultationId()).isEqualTo("cons-1");
        assertThat(response.getPatientName()).isEqualTo("Riya Shah");
        assertThat(response.getDiagnoses()).isEmpty();
    }

    @Test
    void saveVitalsCreatesOrUpdatesVitalsRecord() {
        QueueEntry queue = activeQueue();
        Appointment appointment = appointment();
        Consultation consultation = consultationDraft();
        when(doctorService.resolveDoctor("org-1", "doc-1")).thenReturn(doctor());
        when(queueEntryRepository.findTopByPatientIdAndDoctorIdAndHospitalIdOrderByJoinedAtDesc(1L, "doc-1", "org-1"))
                .thenReturn(Optional.of(queue));
        when(appointmentRepository.findByQueueId("queue-1")).thenReturn(Optional.of(appointment));
        when(consultationRepository.findByQueueId("queue-1")).thenReturn(Optional.of(consultation));
        when(consultationVitalsRepository.findById("cons-1")).thenReturn(Optional.empty());
        when(consultationVitalsRepository.save(any(ConsultationVitals.class))).thenAnswer(invocation -> invocation.getArgument(0));

        var response = doctorConsultationService.saveVitals("doc-1", "org-1", 1L,
                ConsultationVitalsRequest.builder()
                        .heartRate(80)
                        .systolicBp(120)
                        .diastolicBp(80)
                        .temperatureF(98.6)
                        .oxygenSaturation(99)
                        .build());

        assertThat(response.getHeartRate()).isEqualTo(80);
        assertThat(response.getSystolicBp()).isEqualTo(120);
        assertThat(response.getTemperatureF()).isEqualTo(98.6);
    }

    @Test
    void saveDraftUpdatesVitalsDiagnosesMedicinesAndTests() {
        Patient patient = patient();
        QueueEntry queue = activeQueue();
        Appointment appointment = appointment();
        Consultation consultation = consultationDraft();
        Doctor doctor = doctor();
        ConsultationVitals vitals = ConsultationVitals.builder().consultationId("cons-1").build();

        stubResolvedConsultation(patient, queue, appointment, doctor);
        when(consultationRepository.findByQueueId("queue-1")).thenReturn(Optional.of(consultation));
        when(consultationVitalsRepository.findById("cons-1")).thenReturn(Optional.of(vitals));
        when(consultationVitalsRepository.save(any(ConsultationVitals.class))).thenAnswer(invocation -> invocation.getArgument(0));
        when(consultationRepository.save(any(Consultation.class))).thenAnswer(invocation -> invocation.getArgument(0));
        when(consultationDiagnosisRepository.findByConsultationIdOrderByIdAsc("cons-1"))
                .thenReturn(List.of(ConsultationDiagnosis.builder().id(1L).consultationId("cons-1").diagnosis("Flu").build()));
        when(prescriptionRepository.findTopByConsultationIdOrderByCreatedAtDescIdDesc("cons-1"))
                .thenReturn(Optional.of(Prescription.builder()
                        .consultationId("cons-1")
                        .doctorId("doc-1")
                        .patientId(1L)
                        .medicines(List.of(
                                PrescriptionMedicine.builder().name("Paracetamol").dosage("500mg").frequency("OD").duration("3 days").build()))
                        .build()));
        when(consultationLabOrderRepository.findByConsultationIdOrderByOrderedAtDescIdDesc("cons-1"))
                .thenReturn(List.of(ConsultationLabOrder.builder().id(1L).consultationId("cons-1").testName("CBC").status("ORDERED").orderedAt(LocalDateTime.now()).build()));
        when(consultationRepository.findByPatientIdAndHospitalIdAndStatusOrderByCompletedAtDescStartedAtDesc(1L, "org-1", "COMPLETED"))
                .thenReturn(List.of());

        var response = doctorConsultationService.saveDraft("doc-1", "org-1", 1L, draftRequest());

        assertThat(response.getDoctorNotes()).isEqualTo("Patient stable");
        assertThat(response.getFollowUpInstructions()).isEqualTo("Rest well");
        assertThat(response.getDiagnoses()).containsExactly("Flu");
        assertThat(response.getOrderedTests()).containsExactly("CBC");
        verify(consultationDiagnosisRepository).deleteByConsultationId("cons-1");
        verify(consultationLabOrderRepository).deleteByConsultationId("cons-1");
        verify(prescriptionRepository).save(any(Prescription.class));
    }

    @Test
    void saveDraftAllowsNullRequestWithoutChangingConsultationDetails() {
        Patient patient = patient();
        QueueEntry queue = activeQueue();
        Appointment appointment = appointment();
        Consultation consultation = consultationDraft();
        consultation.setDoctorNotes("Existing note");
        consultation.setFollowUpInstructions("Existing follow-up");
        Doctor doctor = doctor();

        stubResolvedConsultation(patient, queue, appointment, doctor);
        when(consultationRepository.findByQueueId("queue-1")).thenReturn(Optional.of(consultation));
        when(consultationRepository.save(any(Consultation.class))).thenAnswer(invocation -> invocation.getArgument(0));
        when(consultationVitalsRepository.findById("cons-1")).thenReturn(Optional.empty());
        when(consultationDiagnosisRepository.findByConsultationIdOrderByIdAsc("cons-1")).thenReturn(List.of());
        when(prescriptionRepository.findTopByConsultationIdOrderByCreatedAtDescIdDesc("cons-1")).thenReturn(Optional.empty());
        when(consultationLabOrderRepository.findByConsultationIdOrderByOrderedAtDescIdDesc("cons-1")).thenReturn(List.of());
        when(consultationRepository.findByPatientIdAndHospitalIdAndStatusOrderByCompletedAtDescStartedAtDesc(1L, "org-1", "COMPLETED"))
                .thenReturn(List.of());

        var response = doctorConsultationService.saveDraft("doc-1", "org-1", 1L, null);

        assertThat(response.getDoctorNotes()).isEqualTo("Existing note");
        assertThat(response.getFollowUpInstructions()).isEqualTo("Existing follow-up");
        assertThat(response.getDiagnoses()).isEmpty();
    }

    @Test
    void completeConsultationMarksConsultationCompletedAndReturnsSummary() {
        QueueEntry queue = activeQueue();
        Appointment appointment = appointment();
        Consultation consultation = consultationDraft();
        consultation.setStartedAt(LocalDateTime.now().minusMinutes(20));

        when(doctorService.resolveDoctor("org-1", "doc-1")).thenReturn(doctor());
        when(queueEntryRepository.findTopByPatientIdAndDoctorIdAndHospitalIdOrderByJoinedAtDesc(1L, "doc-1", "org-1"))
                .thenReturn(Optional.of(queue));
        when(appointmentRepository.findByQueueId("queue-1")).thenReturn(Optional.of(appointment));
        when(consultationRepository.findByQueueId("queue-1")).thenReturn(Optional.of(consultation));
        when(consultationRepository.save(any(Consultation.class))).thenAnswer(invocation -> invocation.getArgument(0));
        when(consultationVitalsRepository.findById("cons-1")).thenReturn(Optional.empty());
        when(patientRepository.findByIdAndHospitalId(1L, "org-1")).thenReturn(Optional.of(patient()));
        when(consultationDiagnosisRepository.findByConsultationIdOrderByIdAsc("cons-1"))
                .thenReturn(List.of(ConsultationDiagnosis.builder().diagnosis("Flu").build()));
        when(consultationLabOrderRepository.findByConsultationIdOrderByOrderedAtDescIdDesc("cons-1"))
                .thenReturn(List.of(ConsultationLabOrder.builder().testName("CBC").orderedAt(LocalDateTime.now()).build()));
        when(prescriptionRepository.findTopByConsultationIdOrderByCreatedAtDescIdDesc("cons-1"))
                .thenReturn(Optional.of(Prescription.builder()
                        .consultationId("cons-1")
                        .doctorId("doc-1")
                        .patientId(1L)
                        .medicines(List.of(
                                PrescriptionMedicine.builder().name("Paracetamol").build(),
                                PrescriptionMedicine.builder().name("Cetrizine").build()))
                        .build()));
        when(doctorDashboardService.getUpcomingPatients("doc-1", "org-1"))
                .thenReturn(List.of(com.ctpl.mediassist.modules.doctor.dto.DoctorQueueItemResponse.builder().queueId("queue-2").build()));

        var response = doctorConsultationService.completeConsultation("doc-1", "org-1", 1L, draftRequest());

        assertThat(response.getConsultationId()).isEqualTo("cons-1");
        assertThat(response.getDiagnoses()).containsExactly("Flu");
        assertThat(response.getLabTests()).containsExactly("CBC");
        assertThat(response.getMedicinesCount()).isEqualTo(1);
        assertThat(response.getNextPatient()).isNotNull();
        verify(doctorDashboardService).completeConsultation("doc-1", "org-1", "queue-1");
    }

    @Test
    void getConsultationReturnsNullAgeWhenDateOfBirthIsInvalid() {
        Patient patient = patient();
        patient.setDateOfBirth("bad-date");
        QueueEntry queue = activeQueue();
        Appointment appointment = appointment();
        Doctor doctor = doctor();
        Consultation persisted = consultationDraft();

        stubResolvedConsultation(patient, queue, appointment, doctor);
        when(consultationRepository.findByQueueId("queue-1")).thenReturn(Optional.of(persisted));
        when(consultationVitalsRepository.findById("cons-1")).thenReturn(Optional.empty());
        when(consultationDiagnosisRepository.findByConsultationIdOrderByIdAsc("cons-1")).thenReturn(List.of());
        when(prescriptionRepository.findTopByConsultationIdOrderByCreatedAtDescIdDesc("cons-1")).thenReturn(Optional.empty());
        when(consultationLabOrderRepository.findByConsultationIdOrderByOrderedAtDescIdDesc("cons-1")).thenReturn(List.of());
        when(consultationRepository.findByPatientIdAndHospitalIdAndStatusOrderByCompletedAtDescStartedAtDesc(1L, "org-1", "COMPLETED"))
                .thenReturn(List.of());

        var response = doctorConsultationService.getConsultation("doc-1", "org-1", 1L);

        assertThat(response.getAge()).isNull();
        assertThat(response.getPatientName()).isEqualTo("Riya Shah");
    }

    @Test
    void getMedicalHistoryBuildsHistoryAndLabReports() {
        Consultation consultation = Consultation.builder()
                .consultationId("cons-1")
                .appointmentId("apt-1")
                .queueId("queue-1")
                .patientId(1L)
                .doctorId("doc-1")
                .hospitalId("org-1")
                .status("COMPLETED")
                .doctorNotes("Recovered well")
                .startedAt(LocalDateTime.now().minusHours(2))
                .completedAt(LocalDateTime.now().minusHours(1))
                .build();
        when(doctorService.resolveDoctor("org-1", "doc-1")).thenReturn(doctor());
        when(patientRepository.findByIdAndHospitalId(1L, "org-1")).thenReturn(Optional.of(patient()));
        when(consultationRepository.findByPatientIdAndHospitalIdAndStatusOrderByCompletedAtDescStartedAtDesc(1L, "org-1", "COMPLETED"))
                .thenReturn(List.of(consultation));
        when(consultationDiagnosisRepository.findByConsultationIdOrderByIdAsc("cons-1"))
                .thenReturn(List.of(ConsultationDiagnosis.builder().diagnosis("Flu").build()));
        when(prescriptionRepository.findTopByConsultationIdOrderByCreatedAtDescIdDesc("cons-1"))
                .thenReturn(Optional.of(Prescription.builder()
                        .consultationId("cons-1")
                        .doctorId("doc-1")
                        .patientId(1L)
                        .medicines(List.of(PrescriptionMedicine.builder().name("Paracetamol").dosage("500mg").build()))
                        .build()));
        when(consultationLabOrderRepository.findByConsultationIdOrderByOrderedAtDescIdDesc("cons-1"))
                .thenReturn(List.of(ConsultationLabOrder.builder().id(9L).consultationId("cons-1").testName("CBC").status("READY").orderedAt(LocalDateTime.now()).build()));

        var response = doctorConsultationService.getMedicalHistory("doc-1", "org-1", 1L);

        assertThat(response.getPatientName()).isEqualTo("Riya Shah");
        assertThat(response.getTotalVisits()).isEqualTo(1);
        assertThat(response.getHistory()).hasSize(1);
        assertThat(response.getLabReports()).hasSize(1);
    }

    @Test
    void cancelledQueueCannotBeUsedForConsultation() {
        QueueEntry queue = activeQueue();
        queue.setStatus("CANCELLED");
        when(doctorService.resolveDoctor("org-1", "doc-1")).thenReturn(doctor());
        when(patientRepository.findByIdAndHospitalId(1L, "org-1")).thenReturn(Optional.of(patient()));
        when(queueEntryRepository.findTopByPatientIdAndDoctorIdAndHospitalIdOrderByJoinedAtDesc(1L, "doc-1", "org-1"))
                .thenReturn(Optional.of(queue));

        assertThatThrownBy(() -> doctorConsultationService.getConsultation("doc-1", "org-1", 1L))
                .isInstanceOf(IllegalStateException.class)
                .hasMessage("Cancelled queue entry cannot be used for consultation");
    }

    @Test
    void getConsultationThrowsWhenAppointmentIsMissing() {
        when(doctorService.resolveDoctor("org-1", "doc-1")).thenReturn(doctor());
        when(patientRepository.findByIdAndHospitalId(1L, "org-1")).thenReturn(Optional.of(patient()));
        when(queueEntryRepository.findTopByPatientIdAndDoctorIdAndHospitalIdOrderByJoinedAtDesc(1L, "doc-1", "org-1"))
                .thenReturn(Optional.of(activeQueue()));
        when(appointmentRepository.findByQueueId("queue-1")).thenReturn(Optional.empty());

        assertThatThrownBy(() -> doctorConsultationService.getConsultation("doc-1", "org-1", 1L))
                .isInstanceOf(IllegalStateException.class)
                .hasMessage("Appointment not found for queue entry");
    }

    private void stubResolvedConsultation(Patient patient, QueueEntry queue, Appointment appointment, Doctor doctor) {
        when(doctorService.resolveDoctor("org-1", "doc-1")).thenReturn(doctor);
        when(patientRepository.findByIdAndHospitalId(1L, "org-1")).thenReturn(Optional.of(patient));
        when(queueEntryRepository.findTopByPatientIdAndDoctorIdAndHospitalIdOrderByJoinedAtDesc(1L, "doc-1", "org-1"))
                .thenReturn(Optional.of(queue));
        when(appointmentRepository.findByQueueId("queue-1")).thenReturn(Optional.of(appointment));
    }

    private DoctorConsultationUpdateRequest draftRequest() {
        return DoctorConsultationUpdateRequest.builder()
                .vitals(ConsultationVitalsRequest.builder().heartRate(78).systolicBp(120).diastolicBp(80).temperatureF(98.6).oxygenSaturation(99).build())
                .diagnoses(List.of(" Flu ", " "))
                .medicines(List.of(
                        ConsultationMedicationRequest.builder().name(" Paracetamol ").dosage("500mg").frequency("OD").duration("3 days").build(),
                        ConsultationMedicationRequest.builder().name(" ").build()))
                .orderedTests(List.of(" CBC ", " "))
                .doctorNotes(" Patient stable ")
                .followUpInstructions(" Rest well ")
                .build();
    }

    private Consultation consultationDraft() {
        return Consultation.builder()
                .consultationId("cons-1")
                .queueId("queue-1")
                .appointmentId("apt-1")
                .patientId(1L)
                .doctorId("doc-1")
                .hospitalId("org-1")
                .status("DRAFT")
                .startedAt(LocalDateTime.now().minusMinutes(10))
                .build();
    }

    private Doctor doctor() {
        return Doctor.builder()
                .doctorId("doc-1")
                .hospitalId("org-1")
                .firstName("Asha")
                .lastName("Patel")
                .specialization("Cardiology")
                .build();
    }

    private Patient patient() {
        return Patient.builder()
                .id(1L)
                .hospitalId("org-1")
                .firstName("Riya")
                .lastName("Shah")
                .email("riya@example.com")
                .phone("9999999999")
                .dateOfBirth("1995-03-30")
                .gender("Female")
                .bloodGroup("A+")
                .allergies("Dust")
                .passwordHash("hash")
                .build();
    }

    private QueueEntry activeQueue() {
        return QueueEntry.builder()
                .queueId("queue-1")
                .hospitalId("org-1")
                .doctorId("doc-1")
                .patientId(1L)
                .queueNumber(1)
                .status("JOINED")
                .joinedAt(LocalDateTime.now().minusMinutes(20))
                .appointmentId("apt-1")
                .estimatedStartTime(LocalDateTime.now().plusMinutes(10))
                .build();
    }

    private Appointment appointment() {
        return Appointment.builder()
                .appointmentId("apt-1")
                .hospitalId("org-1")
                .doctorId("doc-1")
                .patientId(1L)
                .queueId("queue-1")
                .status("CONFIRMED")
                .scheduledTime(LocalDateTime.now().plusMinutes(10))
                .chiefComplaint("Fever")
                .build();
    }
}
