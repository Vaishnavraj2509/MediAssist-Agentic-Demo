package com.ctpl.mediassist.modules.doctorMode.service;

import com.ctpl.mediassist.auth.AuthenticatedUser;
import com.ctpl.mediassist.modules.doctor.dto.ConsultationHistoryItemResponse;
import com.ctpl.mediassist.modules.doctor.dto.ConsultationMedicationResponse;
import com.ctpl.mediassist.modules.doctor.dto.DoctorConsultationResponse;
import com.ctpl.mediassist.modules.doctor.dto.DoctorMedicalHistoryResponse;
import com.ctpl.mediassist.modules.doctor.dto.DoctorPatientProfileResponse;
import com.ctpl.mediassist.modules.doctor.dto.DoctorQueueItemResponse;
import com.ctpl.mediassist.modules.doctor.entity.Consultation;
import com.ctpl.mediassist.modules.doctor.repository.ConsultationRepository;
import com.ctpl.mediassist.modules.doctor.service.DoctorConsultationService;
import com.ctpl.mediassist.modules.doctor.service.DoctorDashboardService;
import com.ctpl.mediassist.modules.doctor.service.DoctorService;
import com.ctpl.mediassist.modules.doctorMode.dto.DoctorModeAiAnalysisResponse;
import com.ctpl.mediassist.modules.doctorMode.dto.DoctorModeAssistantResponse;
import com.ctpl.mediassist.modules.doctorMode.dto.DoctorModeConsultationCompletionResponse;
import com.ctpl.mediassist.modules.doctorMode.dto.DoctorModeConsultationResponse;
import com.ctpl.mediassist.modules.doctorMode.dto.DoctorModeMedicineDto;
import com.ctpl.mediassist.modules.doctorMode.dto.DoctorModePatientContextResponse;
import com.ctpl.mediassist.modules.doctorMode.dto.DoctorModePrescriptionResponse;
import com.ctpl.mediassist.modules.doctorMode.dto.DoctorModeQueuePatientResponse;
import com.ctpl.mediassist.modules.doctorMode.dto.DoctorModeQueueResponse;
import com.ctpl.mediassist.modules.doctorMode.dto.DoctorModeSessionResponse;
import com.ctpl.mediassist.modules.doctorMode.entity.Prescription;
import com.ctpl.mediassist.modules.doctorMode.entity.PrescriptionMedicine;
import com.ctpl.mediassist.modules.doctorMode.payload.DoctorModeConsultationRequest;
import com.ctpl.mediassist.modules.doctorMode.payload.DoctorModeAssistantRequest;
import com.ctpl.mediassist.modules.doctorMode.payload.DoctorModePrescriptionRequest;
import com.ctpl.mediassist.modules.doctorMode.payload.DoctorModeSessionStartRequest;
import com.ctpl.mediassist.modules.doctorMode.repository.PrescriptionRepository;
import com.ctpl.mediassist.modules.patient.entity.Appointment;
import com.ctpl.mediassist.modules.patient.entity.Patient;
import com.ctpl.mediassist.modules.patient.entity.QueueEntry;
import com.ctpl.mediassist.modules.patient.repository.AppointmentRepository;
import com.ctpl.mediassist.modules.patient.repository.PatientRepository;
import com.ctpl.mediassist.modules.patient.repository.QueueEntryRepository;
import com.ctpl.mediassist.services.AiAnalysisService;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

@Service
@RequiredArgsConstructor
public class DoctorModeService {

    private final DoctorService doctorService;
    private final DoctorDashboardService doctorDashboardService;
    private final DoctorConsultationService doctorConsultationService;
    private final ConsultationRepository consultationRepository;
    private final PrescriptionRepository prescriptionRepository;
    private final QueueEntryRepository queueEntryRepository;
    private final AppointmentRepository appointmentRepository;
    private final PatientRepository patientRepository;
    private final AiAnalysisService aiAnalysisService;
    private final ObjectMapper objectMapper;

    public DoctorModeSessionResponse startSession(AuthenticatedUser user, DoctorModeSessionStartRequest request) {
        DoctorContext context = resolveDoctorContext(user);
        QueueEntry queue = resolveQueueEntry(context, request != null ? request.getQueueId() : null, request != null ? request.getPatientId() : null);

        DoctorQueueItemResponse queueState = doctorDashboardService.startConsultation(context.doctorId(), context.hospitalId(), queue.getQueueId());
        Appointment appointment = resolveAppointment(queue);
        Consultation consultation = getOrCreateConsultation(queue, appointment, queue.getPatientId(), context);

        return DoctorModeSessionResponse.builder()
                .queueId(queueState.getQueueId())
                .consultationId(consultation.getConsultationId())
                .appointmentId(queueState.getAppointmentId())
                .patientId(queueState.getPatientId())
                .status(normalizeConsultationStatus(consultation.getStatus()))
                .build();
    }

    public DoctorModeQueueResponse getQueue(AuthenticatedUser user) {
        DoctorContext context = resolveDoctorContext(user);
        List<DoctorQueueItemResponse> queue = doctorDashboardService.getTodayQueue(context.doctorId(), context.hospitalId());
        int averageWait = (int) Math.round(queue.stream()
                .map(DoctorQueueItemResponse::getEstimatedWaitMinutes)
                .filter(value -> value != null && value >= 0)
                .mapToInt(Integer::intValue)
                .average()
                .orElse(0));

        return DoctorModeQueueResponse.builder()
                .patients(queue.stream().map(this::mapQueueItem).toList())
                .count(queue.size())
                .averageWaitMinutes(averageWait)
                .build();
    }

    public DoctorModePatientContextResponse getPatient(AuthenticatedUser user, Long patientId) {
        DoctorContext context = resolveDoctorContext(user);
        return getPatientContext(context, patientId);
    }

    private DoctorModePatientContextResponse getPatientContext(DoctorContext context, Long patientId) {
        DoctorPatientProfileResponse profile = doctorDashboardService.getPatientProfile(context.doctorId(), context.hospitalId(), patientId);
        DoctorConsultationResponse consultation = getConsultationIfAvailable(context, patientId);
        Patient patient = patientRepository.findByIdAndHospitalId(patientId, context.hospitalId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Patient not found"));

        String name = formatName(profile.getFirstName(), profile.getLastName());
        String medicalSummary = consultation != null && consultation.getPreviousVisits() != null && !consultation.getPreviousVisits().isEmpty()
                ? consultation.getPreviousVisits().get(0).getSummary()
                : "No previous consultation summary available.";

        return DoctorModePatientContextResponse.builder()
                .id(patient.getId())
                .appointmentId(consultation != null ? consultation.getAppointmentId() : null)
                .consultationId(consultation != null ? consultation.getConsultationId() : null)
                .firstName(profile.getFirstName())
                .lastName(profile.getLastName())
                .name(name)
                .age(profile.getAge())
                .gender(profile.getGender())
                .bloodGroup(profile.getBloodGroup())
                .allergies(profile.getAllergies())
                .chiefComplaint(profile.getChiefComplaint())
                .queueNumber(profile.getQueueNumber())
                .queueStatus(profile.getQueueStatus())
                .vitals(consultation != null ? consultation.getVitals() : null)
                .symptoms(buildSymptoms(profile.getChiefComplaint(), consultation))
                .liveTranscript(defaultText(profile.getChiefComplaint(), medicalSummary))
                .medicalSummary(medicalSummary)
                .build();
    }

    public DoctorMedicalHistoryResponse getHistory(AuthenticatedUser user, Long patientId) {
        DoctorContext context = resolveDoctorContext(user);
        return doctorConsultationService.getMedicalHistory(context.doctorId(), context.hospitalId(), patientId);
    }

    public DoctorModeConsultationResponse createConsultation(AuthenticatedUser user, DoctorModeConsultationRequest request) {
        DoctorContext context = resolveDoctorContext(user);
        if (request == null || request.getPatientId() == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Patient id is required");
        }

        QueueEntry queue = resolveQueueEntry(context, null, request.getPatientId());
        Appointment appointment = resolveAppointment(queue);
        Consultation consultation = getOrCreateConsultation(queue, appointment, request.getPatientId(), context);
        applyConsultationRequest(consultation, request);
        return mapConsultation(consultationRepository.save(consultation));
    }

    public DoctorModeConsultationResponse updateConsultation(AuthenticatedUser user, String consultationId, DoctorModeConsultationRequest request) {
        DoctorContext context = resolveDoctorContext(user);
        Consultation consultation = resolveConsultation(context, consultationId);
        applyConsultationRequest(consultation, request);
        return mapConsultation(consultationRepository.save(consultation));
    }

    public DoctorModePrescriptionResponse createPrescription(AuthenticatedUser user, DoctorModePrescriptionRequest request) {
        DoctorContext context = resolveDoctorContext(user);
        Consultation consultation = resolveConsultation(context, request != null ? request.getConsultationId() : null);

        Prescription prescription = Prescription.builder()
                .consultationId(consultation.getConsultationId())
                .doctorId(context.doctorId())
                .patientId(request.getPatientId() != null ? request.getPatientId() : consultation.getPatientId())
                .status(normalizePrescriptionStatus(request.getStatus()))
                .expiresAt(request.getExpiresAt())
                .medicines(mapMedicineEntities(request.getMedicines()))
                .build();

        return mapPrescription(prescriptionRepository.save(prescription));
    }

    public DoctorModePrescriptionResponse updatePrescription(AuthenticatedUser user, Long prescriptionId, DoctorModePrescriptionRequest request) {
        DoctorContext context = resolveDoctorContext(user);
        Prescription prescription = resolvePrescription(context, prescriptionId);

        if (request != null && request.getConsultationId() != null) {
            resolveConsultation(context, request.getConsultationId());
            prescription.setConsultationId(request.getConsultationId());
        }
        if (request != null && request.getPatientId() != null) {
            prescription.setPatientId(request.getPatientId());
        }
        if (request != null && request.getMedicines() != null) {
            prescription.setMedicines(mapMedicineEntities(request.getMedicines()));
        }
        if (request != null && request.getStatus() != null) {
            prescription.setStatus(normalizePrescriptionStatus(request.getStatus()));
        }
        if (request != null) {
            prescription.setExpiresAt(request.getExpiresAt());
        }

        return mapPrescription(prescriptionRepository.save(prescription));
    }

    public DoctorModePrescriptionResponse confirmPrescription(AuthenticatedUser user, Long prescriptionId) {
        DoctorContext context = resolveDoctorContext(user);
        Prescription prescription = resolvePrescription(context, prescriptionId);
        prescription.setStatus("sent");
        prescription.setIssuedAt(LocalDateTime.now());
        return mapPrescription(prescriptionRepository.save(prescription));
    }

    public DoctorModeConsultationCompletionResponse completeConsultation(AuthenticatedUser user, String consultationId) {
        DoctorContext context = resolveDoctorContext(user);
        Consultation consultation = resolveConsultation(context, consultationId);
        consultation.setStatus("COMPLETED");
        consultation.setCompletedAt(LocalDateTime.now());
        consultationRepository.save(consultation);

        try {
            doctorDashboardService.completeConsultation(context.doctorId(), context.hospitalId(), consultation.getQueueId());
        } catch (Exception ignored) {
            // The consultation is still completed even if queue follow-up fails.
        }

        Patient patient = patientRepository.findByIdAndHospitalId(consultation.getPatientId(), context.hospitalId())
                .orElse(null);

        DoctorModeQueuePatientResponse nextPatient = doctorDashboardService.getUpcomingPatients(context.doctorId(), context.hospitalId())
                .stream()
                .findFirst()
                .map(this::mapQueueItem)
                .orElse(null);

        return DoctorModeConsultationCompletionResponse.builder()
                .consultationId(consultation.getConsultationId())
                .patientName(patient != null ? formatName(patient.getFirstName(), patient.getLastName()) : "Patient")
                .nextPatient(nextPatient)
                .build();
    }

    public DoctorModeAiAnalysisResponse analyzeSymptoms(AuthenticatedUser user, Long patientId, String symptomsText) {
        DoctorContext context = resolveDoctorContext(user);
        if (patientId == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Patient id is required");
        }

        QueueEntry queue = resolveQueueEntry(context, null, patientId);
        Appointment appointment = resolveAppointment(queue);
        Consultation consultation = getOrCreateConsultation(queue, appointment, patientId, context);
        DoctorMedicalHistoryResponse history = doctorConsultationService.getMedicalHistory(context.doctorId(), context.hospitalId(), patientId);
        String historySummary = summarizeHistory(history.getHistory());
        Map<String, Object> analysis = aiAnalysisService.analyzeSymptoms(defaultText(symptomsText, appointment.getChiefComplaint()), historySummary);

        consultation.setSymptomsText(defaultText(symptomsText, appointment.getChiefComplaint()));
        consultation.setDiagnosis(String.valueOf(analysis.get("diagnosis")));
        consultation.setConfidenceScore(parseInteger(analysis.get("confidence")));
        consultation.setAiAnalysisJson(writeJson(analysis));
        consultation.setDoctorNotes(String.valueOf(analysis.get("notes")));
        consultation.setStatus("DRAFT");
        consultation = consultationRepository.save(consultation);
        String consultationId = consultation.getConsultationId();

        Prescription prescription = prescriptionRepository.findTopByConsultationIdOrderByCreatedAtDescIdDesc(consultationId)
                .orElseGet(() -> Prescription.builder()
                        .consultationId(consultationId)
                        .doctorId(context.doctorId())
                        .patientId(patientId)
                        .status("draft")
                        .build());
        prescription.setMedicines(mapMedicineEntities(extractMedicines(analysis.get("prescription"))));
        prescription.setStatus("draft");
        prescription = prescriptionRepository.save(prescription);

        return DoctorModeAiAnalysisResponse.builder()
                .consultationId(consultation.getConsultationId())
                .prescriptionId(prescription.getId())
                .diagnosis(consultation.getDiagnosis())
                .confidence(consultation.getConfidenceScore())
                .symptomsDetected(extractStringList(analysis.get("symptoms_detected")))
                .prescription(mapMedicineDtos(prescription.getMedicines()))
                .notes(consultation.getDoctorNotes())
                .prescriptionStatus(prescription.getStatus())
                .build();
    }

    public DoctorModeAssistantResponse askAssistant(AuthenticatedUser user, DoctorModeAssistantRequest request) {
        DoctorContext context = resolveDoctorContext(user);
        if (request == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Assistant request is required");
        }
        if (request.getMessage() == null || request.getMessage().isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Assistant message is required");
        }

        String patientSummary;
        String historySummary;

        if (request.getPatientId() != null) {
            DoctorModePatientContextResponse patientContext = getPatientContext(context, request.getPatientId());
            DoctorMedicalHistoryResponse history = doctorConsultationService.getMedicalHistory(
                    context.doctorId(),
                    context.hospitalId(),
                    request.getPatientId()
            );
            patientSummary = buildPatientSummary(patientContext);
            historySummary = summarizeHistory(history.getHistory());
        } else {
            patientSummary = "No active patient is selected. Respond in general doctor-assistant mode for clinical workflow, documentation, triage thinking, and operational support.";
            historySummary = "No patient-specific history is available because no patient is currently selected.";
        }

        AiAnalysisService.DoctorAssistantResult result = aiAnalysisService.askDoctorAssistant(
                request.getMessage().trim(),
                patientSummary,
                historySummary,
                request.getConversationHistory()
        );

        return DoctorModeAssistantResponse.builder()
                .reply(result.reply())
                .provider(result.provider())
                .model(result.model())
                .fallback(result.fallback())
                .build();
    }

    private DoctorModeQueuePatientResponse mapQueueItem(DoctorQueueItemResponse item) {
        return DoctorModeQueuePatientResponse.builder()
                .queueId(item.getQueueId())
                .appointmentId(item.getAppointmentId())
                .queueNumber(item.getQueueNumber())
                .status(item.getStatus())
                .patientId(item.getPatientId())
                .patientFirstName(item.getPatientFirstName())
                .patientLastName(item.getPatientLastName())
                .age(item.getAge())
                .gender(item.getGender())
                .bloodGroup(item.getBloodGroup())
                .chiefComplaint(item.getChiefComplaint())
                .estimatedWaitMinutes(item.getEstimatedWaitMinutes())
                .build();
    }

    private DoctorModeConsultationResponse mapConsultation(Consultation consultation) {
        return DoctorModeConsultationResponse.builder()
                .consultationId(consultation.getConsultationId())
                .appointmentId(consultation.getAppointmentId())
                .patientId(consultation.getPatientId())
                .doctorId(consultation.getDoctorId())
                .symptomsText(consultation.getSymptomsText())
                .diagnosis(consultation.getDiagnosis())
                .notes(consultation.getDoctorNotes())
                .confidenceScore(consultation.getConfidenceScore())
                .aiAnalysisJson(consultation.getAiAnalysisJson())
                .audioNoteUrl(consultation.getAudioNoteUrl())
                .status(normalizeConsultationStatus(consultation.getStatus()))
                .createdAt(consultation.getStartedAt())
                .updatedAt(consultation.getUpdatedAt())
                .build();
    }

    private DoctorModePrescriptionResponse mapPrescription(Prescription prescription) {
        return DoctorModePrescriptionResponse.builder()
                .id(prescription.getId())
                .consultationId(prescription.getConsultationId())
                .doctorId(prescription.getDoctorId())
                .patientId(prescription.getPatientId())
                .medicines(mapMedicineDtos(prescription.getMedicines()))
                .status(prescription.getStatus())
                .issuedAt(prescription.getIssuedAt())
                .expiresAt(prescription.getExpiresAt())
                .createdAt(prescription.getCreatedAt())
                .build();
    }

    private void applyConsultationRequest(Consultation consultation, DoctorModeConsultationRequest request) {
        if (request == null) {
            return;
        }
        if (request.getAppointmentId() != null && !request.getAppointmentId().isBlank()) {
            consultation.setAppointmentId(request.getAppointmentId());
        }
        if (request.getSymptomsText() != null) {
            consultation.setSymptomsText(trimToNull(request.getSymptomsText()));
        }
        if (request.getDiagnosis() != null) {
            consultation.setDiagnosis(trimToNull(request.getDiagnosis()));
        }
        if (request.getNotes() != null) {
            consultation.setDoctorNotes(trimToNull(request.getNotes()));
        }
        if (request.getConfidenceScore() != null) {
            consultation.setConfidenceScore(request.getConfidenceScore());
        }
        if (request.getAiAnalysisJson() != null) {
            consultation.setAiAnalysisJson(writeJson(request.getAiAnalysisJson()));
        }
        if (request.getAudioNoteUrl() != null) {
            consultation.setAudioNoteUrl(trimToNull(request.getAudioNoteUrl()));
        }
        if (request.getStatus() != null) {
            consultation.setStatus("completed".equalsIgnoreCase(request.getStatus()) ? "COMPLETED" : "DRAFT");
            if ("completed".equalsIgnoreCase(request.getStatus())) {
                consultation.setCompletedAt(LocalDateTime.now());
            }
        }
    }

    private Consultation getOrCreateConsultation(QueueEntry queue, Appointment appointment, Long patientId, DoctorContext context) {
        return consultationRepository.findByQueueId(queue.getQueueId())
                .orElseGet(() -> consultationRepository.save(Consultation.builder()
                        .hospitalId(context.hospitalId())
                        .queueId(queue.getQueueId())
                        .appointmentId(appointment.getAppointmentId())
                        .patientId(patientId)
                        .doctorId(context.doctorId())
                        .status("DRAFT")
                        .startedAt(LocalDateTime.now())
                        .build()));
    }

    private Consultation resolveConsultation(DoctorContext context, String consultationId) {
        if (consultationId == null || consultationId.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Consultation id is required");
        }
        Consultation consultation = consultationRepository.findById(consultationId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Consultation not found"));
        if (!context.hospitalId().equals(consultation.getHospitalId()) || !context.doctorId().equals(consultation.getDoctorId())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Consultation does not belong to this doctor");
        }
        return consultation;
    }

    private Prescription resolvePrescription(DoctorContext context, Long prescriptionId) {
        Prescription prescription = prescriptionRepository.findById(prescriptionId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Prescription not found"));
        if (!context.doctorId().equals(prescription.getDoctorId())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Prescription does not belong to this doctor");
        }
        resolveConsultation(context, prescription.getConsultationId());
        return prescription;
    }

    private QueueEntry resolveQueueEntry(DoctorContext context, String queueId, Long patientId) {
        if (queueId != null && !queueId.isBlank()) {
            QueueEntry queue = queueEntryRepository.findById(queueId)
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Queue entry not found"));
            validateQueueOwnership(context, queue);
            return queue;
        }
        if (patientId == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Patient or queue information is required");
        }
        return queueEntryRepository.findTopByPatientIdAndDoctorIdAndHospitalIdOrderByJoinedAtDesc(patientId, context.doctorId(), context.hospitalId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "No queue entry found for this patient"));
    }

    private void validateQueueOwnership(DoctorContext context, QueueEntry queue) {
        if (!context.hospitalId().equals(queue.getHospitalId()) || !context.doctorId().equals(queue.getDoctorId())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Queue entry does not belong to this doctor");
        }
    }

    private Appointment resolveAppointment(QueueEntry queue) {
        return appointmentRepository.findByQueueId(queue.getQueueId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Appointment not found"));
    }

    private DoctorConsultationResponse getConsultationIfAvailable(DoctorContext context, Long patientId) {
        try {
            return doctorConsultationService.getConsultation(context.doctorId(), context.hospitalId(), patientId);
        } catch (Exception ignored) {
            return null;
        }
    }

    private DoctorContext resolveDoctorContext(AuthenticatedUser user) {
        if (user == null || user.getDoctorId() == null || user.getDoctorId().isBlank()) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Invalid doctor session");
        }
        if (user.getPortal() == null || !"doctor".equalsIgnoreCase(user.getPortal())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Doctor access required");
        }
        String hospitalId = user.getHospitalId() != null && !user.getHospitalId().isBlank() ? user.getHospitalId() : "org-001";
        doctorService.resolveDoctor(hospitalId, user.getDoctorId());
        return new DoctorContext(user.getDoctorId(), hospitalId);
    }

    private List<String> buildSymptoms(String chiefComplaint, DoctorConsultationResponse consultation) {
        List<String> symptoms = new ArrayList<>();
        if (consultation != null && consultation.getDiagnoses() != null) {
            symptoms.addAll(consultation.getDiagnoses());
        }
        if (chiefComplaint != null && !chiefComplaint.isBlank()) {
            for (String part : chiefComplaint.split("[,/]")) {
                String clean = part.trim();
                if (!clean.isBlank() && !symptoms.contains(clean)) {
                    symptoms.add(clean);
                }
            }
        }
        return symptoms.stream().limit(5).toList();
    }

    private List<PrescriptionMedicine> mapMedicineEntities(List<DoctorModeMedicineDto> medicines) {
        if (medicines == null) {
            return new ArrayList<>();
        }
        return medicines.stream()
                .filter(item -> item != null && item.getName() != null && !item.getName().isBlank())
                .map(item -> PrescriptionMedicine.builder()
                        .name(item.getName().trim())
                        .dosage(trimToNull(item.getDosage()))
                        .frequency(trimToNull(item.getFrequency()))
                        .duration(trimToNull(item.getDuration()))
                        .timing(trimToNull(item.getTiming()))
                        .instructions(trimToNull(item.getInstructions()))
                        .build())
                .toList();
    }

    private List<DoctorModeMedicineDto> mapMedicineDtos(List<PrescriptionMedicine> medicines) {
        if (medicines == null) {
            return List.of();
        }
        return medicines.stream()
                .map(item -> DoctorModeMedicineDto.builder()
                        .name(item.getName())
                        .dosage(item.getDosage())
                        .frequency(item.getFrequency())
                        .duration(item.getDuration())
                        .timing(item.getTiming())
                        .instructions(item.getInstructions())
                        .build())
                .toList();
    }

    private List<DoctorModeMedicineDto> extractMedicines(Object value) {
        if (!(value instanceof List<?> values)) {
            return List.of();
        }
        return values.stream()
                .map(item -> {
                    if (item instanceof DoctorModeMedicineDto dto) {
                        return dto;
                    }
                    if (item instanceof Map<?, ?> map) {
                        return DoctorModeMedicineDto.builder()
                                .name(stringValue(map.get("name")))
                                .dosage(stringValue(optionalValue(map, "dosage", "dose")))
                                .frequency(stringValue(map.get("frequency")))
                                .duration(stringValue(map.get("duration")))
                                .timing(stringValue(map.get("timing")))
                                .instructions(stringValue(map.get("instructions")))
                                .build();
                    }
                    return null;
                })
                .filter(item -> item != null && item.getName() != null && !item.getName().isBlank())
                .toList();
    }

    private List<String> extractStringList(Object value) {
        if (!(value instanceof List<?> values)) {
            return List.of();
        }
        return values.stream().map(this::stringValue).filter(item -> item != null && !item.isBlank()).toList();
    }

    private String summarizeHistory(List<ConsultationHistoryItemResponse> history) {
        if (history == null || history.isEmpty()) {
            return "No prior consultations";
        }
        return history.stream()
                .limit(3)
                .map(item -> {
                    String title = defaultText(item.getTitle(), "Consultation");
                    String medicines = item.getPrescriptions() == null
                            ? ""
                            : item.getPrescriptions().stream()
                                    .map(ConsultationMedicationResponse::getName)
                                    .filter(name -> name != null && !name.isBlank())
                                    .limit(2)
                                    .reduce((a, b) -> a + ", " + b)
                                    .orElse("");
                    return medicines.isBlank() ? title : title + " (" + medicines + ")";
                })
                .reduce((a, b) -> a + " | " + b)
                .orElse("No prior consultations");
    }

    private String buildPatientSummary(DoctorModePatientContextResponse patientContext) {
        StringBuilder summary = new StringBuilder();
        summary.append("Patient: ").append(defaultText(patientContext.getName(), "Patient")).append(". ");
        summary.append("Age/Gender: ")
                .append(patientContext.getAge() != null ? patientContext.getAge() : "--")
                .append(" / ")
                .append(defaultText(patientContext.getGender(), "--"))
                .append(". ");
        summary.append("Chief complaint: ").append(defaultText(patientContext.getChiefComplaint(), "Not provided")).append(". ");
        summary.append("Allergies: ").append(defaultText(patientContext.getAllergies(), "No allergies recorded")).append(". ");
        if (patientContext.getVitals() != null) {
            summary.append("Vitals: BP ")
                    .append(patientContext.getVitals().getSystolicBp() != null ? patientContext.getVitals().getSystolicBp() : "--")
                    .append("/")
                    .append(patientContext.getVitals().getDiastolicBp() != null ? patientContext.getVitals().getDiastolicBp() : "--")
                    .append(", Temp ")
                    .append(patientContext.getVitals().getTemperatureF() != null ? patientContext.getVitals().getTemperatureF() : "--")
                    .append(" F, SpO2 ")
                    .append(patientContext.getVitals().getOxygenSaturation() != null ? patientContext.getVitals().getOxygenSaturation() : "--")
                    .append("%, Pulse ")
                    .append(patientContext.getVitals().getHeartRate() != null ? patientContext.getVitals().getHeartRate() : "--")
                    .append(" bpm. ");
        }
        summary.append("Medical summary: ").append(defaultText(patientContext.getMedicalSummary(), "No recent medical summary."));
        return summary.toString();
    }

    private String writeJson(Object value) {
        try {
            return objectMapper.writeValueAsString(value);
        } catch (JsonProcessingException exception) {
            throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR, "Unable to serialize AI analysis");
        }
    }

    private Integer parseInteger(Object value) {
        if (value == null) {
            return null;
        }
        if (value instanceof Number number) {
            return number.intValue();
        }
        try {
            return Integer.parseInt(String.valueOf(value));
        } catch (NumberFormatException exception) {
            return null;
        }
    }

    private String normalizeConsultationStatus(String status) {
        return "COMPLETED".equalsIgnoreCase(status) ? "completed" : "in_progress";
    }

    private String normalizePrescriptionStatus(String status) {
        return status == null || status.isBlank() ? "draft" : status.toLowerCase();
    }

    private String defaultText(String value, String fallback) {
        return value != null && !value.isBlank() ? value : fallback;
    }

    private String trimToNull(String value) {
        return value != null && !value.isBlank() ? value.trim() : null;
    }

    private String formatName(String firstName, String lastName) {
        String combined = ((firstName != null ? firstName : "") + " " + (lastName != null ? lastName : "")).trim();
        return combined.isBlank() ? "Patient" : combined;
    }

    private String stringValue(Object value) {
        return value == null ? null : String.valueOf(value);
    }

    private Object optionalValue(Map<?, ?> map, String primaryKey, String secondaryKey) {
        Object primary = map.get(primaryKey);
        return primary != null ? primary : map.get(secondaryKey);
    }

    private record DoctorContext(String doctorId, String hospitalId) {
    }
}
