package com.ctpl.mediassist.modules.doctor.service;

import com.ctpl.mediassist.modules.doctor.dto.ConsultationHistoryItemResponse;
import com.ctpl.mediassist.modules.doctor.dto.ConsultationLabOrderResponse;
import com.ctpl.mediassist.modules.doctor.dto.ConsultationMedicationResponse;
import com.ctpl.mediassist.modules.doctor.dto.ConsultationVisitSummaryResponse;
import com.ctpl.mediassist.modules.doctor.dto.ConsultationVitalsRequest;
import com.ctpl.mediassist.modules.doctor.dto.ConsultationVitalsResponse;
import com.ctpl.mediassist.modules.doctor.dto.DoctorConsultationCompletionResponse;
import com.ctpl.mediassist.modules.doctor.dto.DoctorConsultationResponse;
import com.ctpl.mediassist.modules.doctor.dto.DoctorConsultationUpdateRequest;
import com.ctpl.mediassist.modules.doctor.dto.DoctorMedicalHistoryResponse;
import com.ctpl.mediassist.modules.doctor.dto.DoctorQueueItemResponse;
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
import jakarta.transaction.Transactional;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

import java.time.Duration;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.Period;
import java.time.format.DateTimeParseException;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;

@Service
@RequiredArgsConstructor
@Slf4j
public class DoctorConsultationService {

    private static final String STATUS_COMPLETED = "COMPLETED";
    private static final String PATIENT_NOT_FOUND_MESSAGE = "Patient not found";

    private final DoctorService doctorService;
    private final DoctorDashboardService doctorDashboardService;
    private final PatientRepository patientRepository;
    private final QueueEntryRepository queueEntryRepository;
    private final AppointmentRepository appointmentRepository;
    private final ConsultationRepository consultationRepository;
    private final ConsultationDiagnosisRepository consultationDiagnosisRepository;
    private final ConsultationLabOrderRepository consultationLabOrderRepository;
    private final ConsultationVitalsRepository consultationVitalsRepository;
    private final PrescriptionRepository prescriptionRepository;

    public DoctorMedicalHistoryResponse getMedicalHistory(String doctorId, String hospitalId, Long patientId) {
        doctorService.resolveDoctor(hospitalId, doctorId);
        Patient patient = resolvePatient(patientId, hospitalId);

        List<Consultation> completedConsultations = consultationRepository
                .findByPatientIdAndHospitalIdAndStatusOrderByCompletedAtDescStartedAtDesc(patientId, hospitalId, STATUS_COMPLETED);

        List<ConsultationHistoryItemResponse> history = completedConsultations.stream()
                .map(this::mapHistoryItem)
                .toList();

        List<ConsultationLabOrderResponse> labReports = completedConsultations.stream()
                .flatMap(consultation -> {
                    String doctorName = resolveDoctorName(consultation.getDoctorId(), consultation.getHospitalId());
                    return consultationLabOrderRepository.findByConsultationIdOrderByOrderedAtDescIdDesc(consultation.getConsultationId())
                            .stream()
                            .map(order -> mapLabOrder(order, doctorName));
                })
                .sorted(Comparator.comparing(ConsultationLabOrderResponse::getOrderedAt, Comparator.nullsLast(Comparator.reverseOrder())))
                .toList();

        return DoctorMedicalHistoryResponse.builder()
                .patientId(String.valueOf(patient.getId()))
                .patientName(formatName(patient.getFirstName(), patient.getLastName()))
                .totalVisits(history.size())
                .history(history)
                .labReports(labReports)
                .build();
    }

    @Transactional
    public DoctorConsultationResponse getConsultation(String doctorId, String hospitalId, Long patientId) {
        Patient patient = resolvePatient(patientId, hospitalId);
        QueueEntry queue = resolvePatientQueue(doctorId, hospitalId, patientId);
        Appointment appointment = resolveAppointment(queue);
        Consultation consultation = getOrCreateConsultation(queue, appointment, patientId, doctorId, hospitalId);
        doctorService.resolveDoctor(hospitalId, doctorId);
        return buildConsultationResponse(patient, queue, appointment, consultation);
    }

    @Transactional
    public ConsultationVitalsResponse saveVitals(String doctorId, String hospitalId, Long patientId, ConsultationVitalsRequest request) {
        QueueEntry queue = resolvePatientQueue(doctorId, hospitalId, patientId);
        Appointment appointment = resolveAppointment(queue);
        Consultation consultation = getOrCreateConsultation(queue, appointment, patientId, doctorId, hospitalId);

        ConsultationVitals vitals = consultationVitalsRepository.findById(consultation.getConsultationId())
                .orElseGet(() -> ConsultationVitals.builder().consultationId(consultation.getConsultationId()).build());

        vitals.setHeartRate(request.getHeartRate());
        vitals.setSystolicBp(request.getSystolicBp());
        vitals.setDiastolicBp(request.getDiastolicBp());
        vitals.setTemperatureF(request.getTemperatureF());
        vitals.setOxygenSaturation(request.getOxygenSaturation());

        return mapVitals(consultationVitalsRepository.save(vitals));
    }

    @Transactional
    public DoctorConsultationResponse saveDraft(String doctorId, String hospitalId, Long patientId, DoctorConsultationUpdateRequest request) {
        Patient patient = resolvePatient(patientId, hospitalId);
        QueueEntry queue = resolvePatientQueue(doctorId, hospitalId, patientId);
        Appointment appointment = resolveAppointment(queue);
        Consultation consultation = getOrCreateConsultation(queue, appointment, patientId, doctorId, hospitalId);
        doctorService.resolveDoctor(hospitalId, doctorId);

        applyConsultationUpdates(consultation, request);
        consultationRepository.save(consultation);

        return buildConsultationResponse(patient, queue, appointment, consultation);
    }

    @Transactional
    public DoctorConsultationCompletionResponse completeConsultation(
            String doctorId,
            String hospitalId,
            Long patientId,
            DoctorConsultationUpdateRequest request) {
        QueueEntry queue = resolvePatientQueue(doctorId, hospitalId, patientId);
        Appointment appointment = resolveAppointment(queue);
        Consultation consultation = getOrCreateConsultation(queue, appointment, patientId, doctorId, hospitalId);

        applyConsultationUpdates(consultation, request);
        consultation.setStatus(STATUS_COMPLETED);
        consultation.setCompletedAt(LocalDateTime.now());
        consultationRepository.save(consultation);

        try {
            doctorDashboardService.completeConsultation(doctorId, hospitalId, queue.getQueueId());
        } catch (Exception exception) {
            log.warn("Queue completion follow-up failed for consultation {} and queue {}: {}",
                    consultation.getConsultationId(), queue.getQueueId(), exception.getMessage(), exception);
        }

        Patient patient = resolvePatient(patientId, hospitalId);
        List<String> diagnoses = safeLoadDiagnoses(consultation.getConsultationId());
        List<String> labTests = safeLoadLabTests(consultation.getConsultationId());
        int medicinesCount = safeLoadMedicinesCount(consultation.getConsultationId());
        DoctorQueueItemResponse nextPatient = safeLoadNextPatient(doctorId, hospitalId);

        return DoctorConsultationCompletionResponse.builder()
                .consultationId(consultation.getConsultationId())
                .patientName(formatName(patient.getFirstName(), patient.getLastName()))
                .diagnoses(diagnoses)
                .medicinesCount(medicinesCount)
                .labTests(labTests)
                .followUpInstructions(consultation.getFollowUpInstructions())
                .visitDurationMinutes(calculateVisitDurationMinutes(consultation))
                .nextPatient(nextPatient)
                .build();
    }

    private List<String> safeLoadDiagnoses(String consultationId) {
        try {
            return loadDiagnoses(consultationId);
        } catch (Exception exception) {
            log.warn("Unable to load diagnoses for consultation {}: {}", consultationId, exception.getMessage(), exception);
            return List.of();
        }
    }

    private List<String> safeLoadLabTests(String consultationId) {
        try {
            return consultationLabOrderRepository.findByConsultationIdOrderByOrderedAtDescIdDesc(consultationId)
                    .stream()
                    .map(ConsultationLabOrder::getTestName)
                    .toList();
        } catch (Exception exception) {
            log.warn("Unable to load lab tests for consultation {}: {}", consultationId, exception.getMessage(), exception);
            return List.of();
        }
    }

    private int safeLoadMedicinesCount(String consultationId) {
        try {
            return loadMedicines(consultationId).size();
        } catch (Exception exception) {
            log.warn("Unable to load medicines for consultation {}: {}", consultationId, exception.getMessage(), exception);
            return 0;
        }
    }

    private DoctorQueueItemResponse safeLoadNextPatient(String doctorId, String hospitalId) {
        try {
            return doctorDashboardService.getUpcomingPatients(doctorId, hospitalId).stream()
                    .findFirst()
                    .orElse(null);
        } catch (Exception exception) {
            log.warn("Unable to load next patient for doctor {} in hospital {}: {}", doctorId, hospitalId, exception.getMessage(), exception);
            return null;
        }
    }

    private DoctorConsultationResponse buildConsultationResponse(
            Patient patient,
            QueueEntry queue,
            Appointment appointment,
            Consultation consultation) {
        return DoctorConsultationResponse.builder()
                .consultationId(consultation.getConsultationId())
                .queueId(queue.getQueueId())
                .appointmentId(appointment.getAppointmentId())
                .patientId(String.valueOf(patient.getId()))
                .patientName(formatName(patient.getFirstName(), patient.getLastName()))
                .age(resolvePatientAge(patient))
                .gender(patient.getGender())
                .bloodGroup(patient.getBloodGroup())
                .queueNumber(queue.getQueueNumber())
                .chiefComplaint(appointment.getChiefComplaint())
                .allergies(patient.getAllergies())
                .vitals(consultationVitalsRepository.findById(consultation.getConsultationId()).map(this::mapVitals).orElse(null))
                .diagnoses(loadDiagnoses(consultation.getConsultationId()))
                .medicines(loadMedicines(consultation.getConsultationId()))
                .orderedTests(consultationLabOrderRepository.findByConsultationIdOrderByOrderedAtDescIdDesc(consultation.getConsultationId())
                        .stream()
                        .map(ConsultationLabOrder::getTestName)
                        .toList())
                .doctorNotes(consultation.getDoctorNotes())
                .followUpInstructions(consultation.getFollowUpInstructions())
                .startedAt(consultation.getStartedAt())
                .queueStatus(queue.getStatus())
                .previousVisits(buildPreviousVisits(patient.getId(), patient.getHospitalId(), consultation.getConsultationId()))
                .build();
    }

    private List<ConsultationVisitSummaryResponse> buildPreviousVisits(Long patientId, String hospitalId, String currentConsultationId) {
        return consultationRepository.findByPatientIdAndHospitalIdAndStatusOrderByCompletedAtDescStartedAtDesc(patientId, hospitalId, STATUS_COMPLETED)
                .stream()
                .filter(item -> !item.getConsultationId().equals(currentConsultationId))
                .limit(3)
                .map(item -> {
                    List<String> diagnoses = loadDiagnoses(item.getConsultationId());
                    List<ConsultationMedicationResponse> medicines = loadMedicines(item.getConsultationId());
                    String summary = medicines.isEmpty()
                            ? defaultText(item.getDoctorNotes(), "Consultation completed")
                            : medicines.stream()
                                    .map(ConsultationMedicationResponse::getName)
                                    .filter(this::hasText)
                                    .limit(2)
                                    .reduce((a, b) -> a + ", " + b)
                                    .orElse(defaultText(item.getDoctorNotes(), "Consultation completed"));
                    return ConsultationVisitSummaryResponse.builder()
                            .label(formatSummaryLabel(item, diagnoses))
                            .summary(summary)
                            .build();
                })
                .toList();
    }

    private String formatSummaryLabel(Consultation consultation, List<String> diagnoses) {
        LocalDateTime visitDate = consultation.getCompletedAt() != null ? consultation.getCompletedAt() : consultation.getStartedAt();
        String month = visitDate != null
                ? visitDate.getMonth().name().substring(0, 1) + visitDate.getMonth().name().substring(1, 3).toLowerCase()
                : "Recent";
        String suffix = diagnoses.isEmpty() ? "Consultation" : diagnoses.get(0);
        return month + " " + (visitDate != null ? visitDate.getYear() : "") + " - " + suffix;
    }

    private ConsultationHistoryItemResponse mapHistoryItem(Consultation consultation) {
        String doctorName = resolveDoctorName(consultation.getDoctorId(), consultation.getHospitalId());
        String specialty = resolveDoctorSpecialty(consultation.getDoctorId(), consultation.getHospitalId());
        List<String> diagnoses = loadDiagnoses(consultation.getConsultationId());

        return ConsultationHistoryItemResponse.builder()
                .consultationId(consultation.getConsultationId())
                .appointmentId(consultation.getAppointmentId())
                .queueId(consultation.getQueueId())
                .consultationDate(consultation.getCompletedAt() != null ? consultation.getCompletedAt() : consultation.getStartedAt())
                .title(diagnoses.isEmpty() ? "Consultation" : diagnoses.get(0))
                .doctorName(doctorName)
                .specialty(specialty)
                .visitDurationMinutes(calculateVisitDurationMinutes(consultation))
                .doctorNotes(consultation.getDoctorNotes())
                .diagnoses(diagnoses)
                .prescriptions(loadMedicines(consultation.getConsultationId()))
                .build();
    }

    private ConsultationLabOrderResponse mapLabOrder(ConsultationLabOrder order, String doctorName) {
        return ConsultationLabOrderResponse.builder()
                .labOrderId(order.getId())
                .testName(order.getTestName())
                .status(order.getStatus())
                .labName(order.getLabName())
                .resultSummary(order.getResultSummary())
                .orderedAt(order.getOrderedAt())
                .requestedBy(doctorName)
                .build();
    }

    private Consultation getOrCreateConsultation(
            QueueEntry queue,
            Appointment appointment,
            Long patientId,
            String doctorId,
            String hospitalId) {
        return consultationRepository.findByQueueId(queue.getQueueId())
                .orElseGet(() -> consultationRepository.save(Consultation.builder()
                        .hospitalId(hospitalId)
                        .queueId(queue.getQueueId())
                        .appointmentId(appointment.getAppointmentId())
                        .patientId(patientId)
                        .doctorId(doctorId)
                        .status("DRAFT")
                        .startedAt(LocalDateTime.now())
                        .build()));
    }

    private void applyConsultationUpdates(Consultation consultation, DoctorConsultationUpdateRequest request) {
        if (request == null) {
            return;
        }

        if (request.getVitals() != null) {
            ConsultationVitals vitals = consultationVitalsRepository.findById(consultation.getConsultationId())
                    .orElseGet(() -> ConsultationVitals.builder().consultationId(consultation.getConsultationId()).build());
            vitals.setHeartRate(request.getVitals().getHeartRate());
            vitals.setSystolicBp(request.getVitals().getSystolicBp());
            vitals.setDiastolicBp(request.getVitals().getDiastolicBp());
            vitals.setTemperatureF(request.getVitals().getTemperatureF());
            vitals.setOxygenSaturation(request.getVitals().getOxygenSaturation());
            consultationVitalsRepository.save(vitals);
        }

        if (request.getDiagnoses() != null) {
            consultationDiagnosisRepository.deleteByConsultationId(consultation.getConsultationId());
            consultationDiagnosisRepository.saveAll(request.getDiagnoses().stream()
                    .filter(this::hasText)
                    .map(value -> ConsultationDiagnosis.builder()
                            .consultationId(consultation.getConsultationId())
                            .diagnosis(value.trim())
                            .build())
                    .toList());
        }

        if (request.getMedicines() != null) {
            Prescription prescription = prescriptionRepository.findTopByConsultationIdOrderByCreatedAtDescIdDesc(consultation.getConsultationId())
                    .orElseGet(() -> Prescription.builder()
                            .consultationId(consultation.getConsultationId())
                            .doctorId(consultation.getDoctorId())
                            .patientId(consultation.getPatientId())
                            .status("draft")
                            .build());
            prescription.setMedicines(new ArrayList<>(request.getMedicines().stream()
                    .filter(item -> item != null && hasText(item.getName()))
                    .map(item -> PrescriptionMedicine.builder()
                            .name(item.getName().trim())
                            .dosage(trimToNull(item.getDosage()))
                            .frequency(trimToNull(item.getFrequency()))
                            .duration(trimToNull(item.getDuration()))
                            .build())
                    .toList()));
            prescription.setStatus("draft");
            prescriptionRepository.save(prescription);
        }

        if (request.getOrderedTests() != null) {
            consultationLabOrderRepository.deleteByConsultationId(consultation.getConsultationId());
            consultationLabOrderRepository.saveAll(request.getOrderedTests().stream()
                    .filter(this::hasText)
                    .map(test -> ConsultationLabOrder.builder()
                            .consultationId(consultation.getConsultationId())
                            .testName(test.trim())
                            .status("ORDERED")
                            .build())
                    .toList());
        }

        if (request.getDoctorNotes() != null) {
            consultation.setDoctorNotes(trimToNull(request.getDoctorNotes()));
        }
        if (request.getFollowUpInstructions() != null) {
            consultation.setFollowUpInstructions(trimToNull(request.getFollowUpInstructions()));
        }
    }

    private Patient resolvePatient(Long patientId, String hospitalId) {
        return patientRepository.findByIdAndHospitalId(patientId, hospitalId)
                .orElseThrow(() -> new IllegalStateException(PATIENT_NOT_FOUND_MESSAGE));
    }

    private QueueEntry resolvePatientQueue(String doctorId, String hospitalId, Long patientId) {
        doctorService.resolveDoctor(hospitalId, doctorId);
        QueueEntry queue = queueEntryRepository.findTopByPatientIdAndDoctorIdAndHospitalIdOrderByJoinedAtDesc(patientId, doctorId, hospitalId)
                .orElseThrow(() -> new IllegalStateException("No queue entry found for this patient"));
        if ("CANCELLED".equalsIgnoreCase(queue.getStatus())) {
            throw new IllegalStateException("Cancelled queue entry cannot be used for consultation");
        }
        return queue;
    }

    private Appointment resolveAppointment(QueueEntry queue) {
        return appointmentRepository.findByQueueId(queue.getQueueId())
                .orElseThrow(() -> new IllegalStateException("Appointment not found for queue entry"));
    }

    private List<String> loadDiagnoses(String consultationId) {
        return consultationDiagnosisRepository.findByConsultationIdOrderByIdAsc(consultationId).stream()
                .map(ConsultationDiagnosis::getDiagnosis)
                .toList();
    }

    private List<ConsultationMedicationResponse> loadMedicines(String consultationId) {
        return prescriptionRepository.findTopByConsultationIdOrderByCreatedAtDescIdDesc(consultationId)
                .map(Prescription::getMedicines)
                .orElse(List.of())
                .stream()
                .map(item -> ConsultationMedicationResponse.builder()
                        .name(item.getName())
                        .dosage(item.getDosage())
                        .frequency(item.getFrequency())
                        .duration(item.getDuration())
                        .build())
                .toList();
    }

    private ConsultationVitalsResponse mapVitals(ConsultationVitals vitals) {
        return ConsultationVitalsResponse.builder()
                .heartRate(vitals.getHeartRate())
                .systolicBp(vitals.getSystolicBp())
                .diastolicBp(vitals.getDiastolicBp())
                .temperatureF(vitals.getTemperatureF())
                .oxygenSaturation(vitals.getOxygenSaturation())
                .recordedAt(vitals.getRecordedAt())
                .build();
    }

    private Integer calculateAge(String dateOfBirth) {
        if (!hasText(dateOfBirth)) {
            return null;
        }
        try {
            return Period.between(LocalDate.parse(dateOfBirth), LocalDate.now()).getYears();
        } catch (DateTimeParseException ex) {
            return null;
        }
    }

    private Integer resolvePatientAge(Patient patient) {
        if (patient == null) {
            return null;
        }
        return patient.getAge() != null ? patient.getAge() : calculateAge(patient.getDateOfBirth());
    }

    private Integer calculateVisitDurationMinutes(Consultation consultation) {
        LocalDateTime start = consultation.getStartedAt();
        LocalDateTime end = consultation.getCompletedAt();
        if (start == null) {
            return null;
        }
        return (int) Duration.between(start, end != null ? end : LocalDateTime.now()).toMinutes();
    }

    private String resolveDoctorName(String doctorId, String hospitalId) {
        Doctor doctor = doctorService.resolveDoctor(hospitalId, doctorId);
        return formatName(doctor.getFirstName(), doctor.getLastName());
    }

    private String resolveDoctorSpecialty(String doctorId, String hospitalId) {
        Doctor doctor = doctorService.resolveDoctor(hospitalId, doctorId);
        return doctor.getSpecialization();
    }

    private String defaultText(String value, String fallback) {
        return hasText(value) ? value.trim() : fallback;
    }

    private String trimToNull(String value) {
        return hasText(value) ? value.trim() : null;
    }

    private boolean hasText(String value) {
        return value != null && !value.isBlank();
    }

    private String formatName(String firstName, String lastName) {
        String combined = ((firstName != null ? firstName : "") + " " + (lastName != null ? lastName : "")).trim();
        return combined.isBlank() ? null : combined;
    }
}
