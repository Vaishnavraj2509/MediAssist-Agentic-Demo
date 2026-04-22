package com.ctpl.mediassist.modules.patient.service;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.format.DateTimeFormatter;
import java.time.format.DateTimeParseException;
import java.time.temporal.ChronoUnit;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import java.util.Objects;
import java.util.Optional;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

import com.ctpl.mediassist.modules.doctor.dto.ConsultationMedicationResponse;
import com.ctpl.mediassist.modules.doctor.entity.Doctor;
import com.ctpl.mediassist.modules.doctor.entity.Consultation;
import com.ctpl.mediassist.modules.doctor.entity.ConsultationDiagnosis;
import com.ctpl.mediassist.modules.doctor.entity.ConsultationLabOrder;
import com.ctpl.mediassist.modules.doctor.dto.ConsultationLabOrderResponse;
import com.ctpl.mediassist.modules.doctor.repository.ConsultationDiagnosisRepository;
import com.ctpl.mediassist.modules.doctor.repository.ConsultationLabOrderRepository;
import com.ctpl.mediassist.modules.doctor.repository.ConsultationRepository;
import com.ctpl.mediassist.modules.doctor.repository.DoctorRepository;
import com.ctpl.mediassist.modules.doctorMode.repository.PrescriptionRepository;
import com.ctpl.mediassist.modules.doctor.service.DoctorService;
import com.ctpl.mediassist.modules.patient.dto.AuthResponse;
import com.ctpl.mediassist.modules.patient.dto.PatientAppointmentResponse;
import com.ctpl.mediassist.modules.patient.dto.PatientAppointmentsResponse;
import com.ctpl.mediassist.modules.patient.dto.PatientLabReportsResponse;
import com.ctpl.mediassist.modules.patient.dto.PatientProfileResponse;
import com.ctpl.mediassist.modules.patient.dto.PatientProfileSetupRequest;
import com.ctpl.mediassist.modules.patient.dto.QueueJoinRequest;
import com.ctpl.mediassist.modules.patient.dto.QueueStatusResponse;
import com.ctpl.mediassist.modules.patient.dto.RegisterRequest;
import com.ctpl.mediassist.modules.patient.entity.Appointment;
import com.ctpl.mediassist.modules.patient.entity.Patient;
import com.ctpl.mediassist.modules.patient.entity.QueueEntry;
import com.ctpl.mediassist.modules.patient.repository.AppointmentRepository;
import com.ctpl.mediassist.modules.patient.repository.PatientRepository;
import com.ctpl.mediassist.modules.patient.repository.QueueEntryRepository;

import lombok.RequiredArgsConstructor;

@Service
@RequiredArgsConstructor
public class PatientService {

    private static final String STATUS_JOINED = "JOINED";
    private static final String STATUS_CANCELLED = "CANCELLED";
    private static final String STATUS_COMPLETED = "COMPLETED";
    private static final String STATUS_ASSIGNED = "ASSIGNED";
    private static final String PATIENT_NOT_FOUND_MESSAGE = "Patient not found";

    private final PatientRepository patientRepository;
    private final PasswordEncoder passwordEncoder;
    private final QueueEntryRepository queueEntryRepository;
    private final AppointmentRepository appointmentRepository;
    private final DoctorService doctorService;
    private final ConsultationRepository consultationRepository;
    private final ConsultationDiagnosisRepository consultationDiagnosisRepository;
    private final ConsultationLabOrderRepository consultationLabOrderRepository;
    private final PrescriptionRepository prescriptionRepository;
    private final DoctorRepository doctorRepository;

    @Value("${app.hospital.id:org-001}")
    private String defaultHospitalId;

    @Value("${hospital.slot-minutes:30}")
    private Integer defaultSlotMinutes;

    @Value("${hospital.start-time:10:00}")
    private String hospitalStartTime;

    public AuthResponse register(RegisterRequest request) {
        String hospitalId = resolveHospitalId(request.getHospitalId());

        if (patientRepository.existsByEmail(request.getEmail())) {
            return AuthResponse.builder()
                    .success(false)
                    .message("Email already registered")
                    .build();
        }

        if (patientRepository.existsByPhone(request.getPhone())) {
            return AuthResponse.builder()
                    .success(false)
                    .message("Phone number already registered")
                    .build();
        }

        Patient patient = Patient.builder()
                .hospitalId(hospitalId)
                .firstName(trimToNull(request.getFirstName()))
                .lastName(trimToNull(request.getLastName()))
                .dateOfBirth(trimToNull(request.getDateOfBirth()))
                .gender(trimToNull(request.getGender()))
                .age(request.getAge())
                .address(trimToNull(request.getAddress()))
                .emergencyContact(trimToNull(request.getEmergencyContact()))
                .bloodGroup(trimToNull(request.getBloodGroup()))
                .email(request.getEmail())
                .phone(request.getPhone())
                .passwordHash(passwordEncoder.encode(request.getPassword()))
                .build();
        patient.setProfileCompleted(isPatientProfileComplete(patient));

        Patient savedPatient = patientRepository.save(patient);

        return AuthResponse.builder()
                .patientId(savedPatient.getId().toString())
                .hospitalId(hospitalId)
                .firstName(savedPatient.getFirstName())
                .lastName(savedPatient.getLastName())
                .email(savedPatient.getEmail())
                .phone(savedPatient.getPhone())
                .profileCompleted(Boolean.TRUE.equals(savedPatient.getProfileCompleted()))
                .success(true)
                .message("Registration successful. Please login.")
                .build();
    }

    public AuthResponse getPatientInfo(Long patientId) {
        Optional<Patient> patientOpt = patientRepository.findById(patientId);

        if (patientOpt.isEmpty()) {
            return AuthResponse.builder()
                    .success(false)
                    .message(PATIENT_NOT_FOUND_MESSAGE)
                    .build();
        }

        Patient patient = patientOpt.get();
        return AuthResponse.builder()
                .patientId(patient.getId().toString())
                .hospitalId(patient.getHospitalId())
                .firstName(patient.getFirstName())
                .lastName(patient.getLastName())
                .email(patient.getEmail())
                .phone(patient.getPhone())
                .profileCompleted(Boolean.TRUE.equals(patient.getProfileCompleted()))
                .success(true)
                .message("Patient found")
                .build();
    }

    public PatientProfileResponse getProfile(Long patientId) {
        Patient patient = patientRepository.findById(patientId)
                .orElseThrow(() -> new IllegalStateException(PATIENT_NOT_FOUND_MESSAGE));
        return mapProfile(patient);
    }

    public PatientLabReportsResponse getLabReports(Long patientId, String hospitalId) {
        Patient patient = patientRepository.findById(patientId)
                .orElseThrow(() -> new IllegalStateException(PATIENT_NOT_FOUND_MESSAGE));

        List<ConsultationLabOrderResponse> labReports = consultationRepository
                .findByPatientIdAndHospitalIdOrderByStartedAtDesc(patientId, hospitalId)
                .stream()
                .flatMap(consultation -> consultationLabOrderRepository
                        .findByConsultationIdOrderByOrderedAtDescIdDesc(consultation.getConsultationId())
                        .stream()
                        .map(order -> mapPatientLabOrder(order, consultation)))
                .sorted(Comparator.comparing(ConsultationLabOrderResponse::getOrderedAt, Comparator.nullsLast(Comparator.reverseOrder())))
                .toList();

        return PatientLabReportsResponse.builder()
                .patientId(String.valueOf(patient.getId()))
                .patientName(formatPatientName(patient))
                .labReports(labReports)
                .build();
    }

    public PatientProfileResponse setupProfile(Long patientId, PatientProfileSetupRequest request) {
        Patient patient = patientRepository.findById(patientId)
                .orElseThrow(() -> new IllegalStateException(PATIENT_NOT_FOUND_MESSAGE));

        patient.setFirstName(normalize(request.getFirstName(), patient.getFirstName()));
        patient.setLastName(normalize(request.getLastName(), patient.getLastName()));
        patient.setDateOfBirth(normalize(request.getDateOfBirth(), patient.getDateOfBirth()));
        patient.setGender(normalize(request.getGender(), patient.getGender()));
        patient.setAddress(normalize(request.getAddress(), patient.getAddress()));
        patient.setEmergencyContact(normalize(request.getEmergencyContact(), patient.getEmergencyContact()));
        patient.setBloodGroup(normalize(request.getBloodGroup(), patient.getBloodGroup()));
        patient.setAllergies(normalize(request.getAllergies(), patient.getAllergies()));
        patient.setProfileCompleted(isPatientProfileComplete(patient));

        Patient savedPatient = patientRepository.save(patient);
        return mapProfile(savedPatient);
    }

    public QueueStatusResponse previewQueue(QueueJoinRequest request) {
        String hospitalId = resolveHospitalId(request.getHospitalId());
        Long patientId = Long.parseLong(request.getPatientId());

        if (patientRepository.findById(patientId).isEmpty()) {
            return QueueStatusResponse.builder()
                    .success(false)
                    .message(PATIENT_NOT_FOUND_MESSAGE)
                    .build();
        }

        if (!hasText(request.getDoctorId())) {
            return QueueStatusResponse.builder()
                    .success(false)
                    .message("Please select a doctor before continuing")
                    .build();
        }

        Optional<QueueEntry> existingQueue = findActiveQueueForDoctor(patientId, hospitalId, request.getDoctorId());
        if (existingQueue.isPresent()) {
            syncAppointmentMedicalCause(existingQueue.get().getQueueId(), request.getMedicalCause());
            return buildQueueStatus(existingQueue.get(), hospitalId, "You already have an active appointment with this doctor.");
        }

        DoctorResolution doctorResolution = resolveDoctorForQueue(hospitalId, request.getDoctorId());
        if (!doctorResolution.success()) {
            return QueueStatusResponse.builder()
                    .success(false)
                    .message(doctorResolution.errorMessage())
                    .build();
        }
        Doctor doctor = doctorResolution.doctor();
        QueuePlan queuePlan = calculateQueuePlan(hospitalId, doctor);
        return buildPreviewResponse(request.getPatientId(), hospitalId, doctor, queuePlan);
    }

    private ConsultationLabOrderResponse mapPatientLabOrder(ConsultationLabOrder order, Consultation consultation) {
        return ConsultationLabOrderResponse.builder()
                .labOrderId(order.getId())
                .testName(order.getTestName())
                .status(order.getStatus())
                .labName(order.getLabName())
                .resultSummary(order.getResultSummary())
                .orderedAt(order.getOrderedAt())
                .requestedBy(resolveDoctorName(consultation.getDoctorId(), consultation.getHospitalId()))
                .build();
    }

    private String resolveDoctorName(String doctorId, String hospitalId) {
        if (!hasText(doctorId) || !hasText(hospitalId)) {
            return "Doctor";
        }
        return doctorRepository.findByDoctorIdAndHospitalId(doctorId, hospitalId)
                .map(doctor -> {
                    String name = (safeText(doctor.getFirstName()) + " " + safeText(doctor.getLastName())).trim();
                    return name.isBlank() ? "Doctor" : "Dr. " + name;
                })
                .orElse("Doctor");
    }

    private String formatPatientName(Patient patient) {
        String name = (safeText(patient.getFirstName()) + " " + safeText(patient.getLastName())).trim();
        return name.isBlank() ? "Patient" : name;
    }

    private String safeText(String value) {
        return value == null ? "" : value.trim();
    }

    public QueueStatusResponse joinQueue(QueueJoinRequest request) {
        String hospitalId = resolveHospitalId(request.getHospitalId());
        Long patientId = Long.parseLong(request.getPatientId());

        Optional<Patient> patientOpt = patientRepository.findById(patientId);
        if (patientOpt.isEmpty()) {
            return QueueStatusResponse.builder()
                    .success(false)
                    .message(PATIENT_NOT_FOUND_MESSAGE)
                    .build();
        }
        Patient patient = patientOpt.get();
        syncPatientIntakeFields(patient, request);

        if (!hasText(request.getDoctorId())) {
            return QueueStatusResponse.builder()
                    .success(false)
                    .message("Please select a doctor before confirming the appointment")
                    .build();
        }

        Optional<QueueEntry> existingQueue = findActiveQueueForDoctor(patientId, hospitalId, request.getDoctorId());
        if (existingQueue.isPresent()) {
            syncAppointmentMedicalCause(existingQueue.get().getQueueId(), request.getMedicalCause());
            return buildQueueStatus(existingQueue.get(), hospitalId, "You already have an active appointment with this doctor.");
        }

        DoctorResolution doctorResolution = resolveDoctorForQueue(hospitalId, request.getDoctorId());
        if (!doctorResolution.success()) {
            return QueueStatusResponse.builder()
                    .success(false)
                    .message(doctorResolution.errorMessage())
                    .build();
        }
        Doctor doctor = doctorResolution.doctor();
        QueuePlan queuePlan = calculateQueuePlan(hospitalId, doctor);

        QueueEntry savedQueue = queueEntryRepository.save(buildQueueEntry(hospitalId, patientId, doctor.getDoctorId(), queuePlan));
        Appointment savedAppointment = appointmentRepository.save(
                buildAppointment(hospitalId, patientId, doctor.getDoctorId(), savedQueue.getQueueId(), queuePlan, request.getMedicalCause()));

        savedQueue.setAppointmentId(savedAppointment.getAppointmentId());
        queueEntryRepository.save(savedQueue);

        return buildJoinResponse(request.getPatientId(), hospitalId, doctor, queuePlan, savedQueue, savedAppointment);
    }

    public QueueStatusResponse getQueueStatus(String patientIdStr, String hospitalId) {
        Long patientId = Long.parseLong(patientIdStr);

        Optional<QueueEntry> queueOpt = queueEntryRepository
                .findTopByPatientIdAndHospitalIdOrderByJoinedAtDesc(patientId, hospitalId)
                .filter(this::isActiveQueueStatus);
        if (queueOpt.isEmpty()) {
            return QueueStatusResponse.builder()
                    .success(false)
                    .message("No active queue entry found")
                    .build();
        }

        return buildQueueStatus(queueOpt.get(), hospitalId, "Queue status retrieved");
    }

    public PatientAppointmentsResponse getAppointments(String patientIdStr, String hospitalId) {
        Long patientId = Long.parseLong(patientIdStr);
        List<Appointment> appointments = appointmentRepository.findByPatientIdAndHospitalIdOrderByScheduledTimeDesc(patientId, hospitalId);
        List<PatientAppointmentResponse> items = appointments.stream()
                .map(appointment -> mapPatientAppointment(appointment, hospitalId))
                .toList();

        return PatientAppointmentsResponse.builder()
                .success(true)
                .message(items.isEmpty() ? "No appointments found" : "Appointments retrieved")
                .appointments(items)
                .build();
    }

    public QueueStatusResponse cancelQueue(String queueId, String hospitalId, Long patientId) {
        Optional<QueueEntry> queueOpt = queueEntryRepository.findById(queueId);
        if (queueOpt.isEmpty() || !queueOpt.get().getHospitalId().equals(hospitalId)) {
            return QueueStatusResponse.builder()
                    .success(false)
                    .message("Queue entry not found")
                    .build();
        }

        QueueEntry queue = queueOpt.get();
        if (patientId != null && !patientId.equals(queue.getPatientId())) {
            return QueueStatusResponse.builder()
                    .success(false)
                    .message("Queue entry not found")
                    .build();
        }

        if (!isActiveQueueStatus(queue)) {
            return QueueStatusResponse.builder()
                    .success(false)
                    .message("Cannot cancel inactive queue")
                    .build();
        }

        queue.setStatus(STATUS_CANCELLED);
        queueEntryRepository.save(queue);

        appointmentRepository.findByQueueId(queueId).ifPresent(appointment -> {
            appointment.setStatus(STATUS_CANCELLED);
            appointmentRepository.save(appointment);
        });

        return QueueStatusResponse.builder()
                .success(true)
                .queueId(queueId)
                .message("Queue entry cancelled")
                .build();
    }

    private String resolveHospitalId(String requestedHospitalId) {
        return requestedHospitalId != null ? requestedHospitalId : defaultHospitalId;
    }

    private Optional<QueueEntry> findActiveQueue(Long patientId, String hospitalId) {
        return queueEntryRepository.findTopByPatientIdAndHospitalIdAndStatusOrderByJoinedAtDesc(patientId, hospitalId, STATUS_JOINED);
    }

    private Optional<QueueEntry> findActiveQueueForDoctor(Long patientId, String hospitalId, String doctorId) {
        if (!hasText(doctorId)) {
            return Optional.empty();
        }

        return queueEntryRepository.findTopByPatientIdAndDoctorIdAndHospitalIdOrderByJoinedAtDesc(patientId, doctorId, hospitalId)
                .filter(this::isActiveQueueStatus);
    }

    private DoctorResolution resolveDoctorForQueue(String hospitalId, String doctorId) {
        try {
            return new DoctorResolution(doctorService.resolveDoctor(hospitalId, doctorId), null);
        } catch (IllegalStateException ex) {
            return new DoctorResolution(null, ex.getMessage());
        }
    }

    private QueueStatusResponse buildQueueStatus(QueueEntry queue, String hospitalId, String message) {
        Doctor doctor = doctorService.resolveDoctor(hospitalId, queue.getDoctorId());
        LocalDate today = resolveQueueDate(queue);
        List<QueueEntry> queueEntriesForDay = getQueueEntriesForDay(hospitalId, queue.getDoctorId(), today);
        Optional<Appointment> appointmentOpt = appointmentRepository.findByQueueId(queue.getQueueId());
        Appointment appointment = appointmentOpt.orElse(null);
        QueuePositionSnapshot livePosition = buildQueuePositionSnapshot(queue, queueEntriesForDay);

        int slotMinutes = resolveSlotMinutes();
        LocalDateTime scheduledStart = appointment != null && appointment.getScheduledTime() != null
                ? appointment.getScheduledTime()
                : queue.getEstimatedStartTime();
        LocalDateTime scheduledEnd = queue.getEstimatedEndTime();
        if (scheduledEnd == null && scheduledStart != null) {
            scheduledEnd = scheduledStart.plusMinutes(slotMinutes);
        }
        Integer resolvedQueueNumber = resolveQueueNumber(queue, livePosition);
        int liveQueueNumber = resolvedQueueNumber != null ? resolvedQueueNumber : 1;
        int liveEstimatedWaitMinutes = scheduledStart == null
                ? 0
                : Math.max(0, (int) java.time.Duration.between(LocalDateTime.now(), scheduledStart).toMinutes());

        return QueueStatusResponse.builder()
                .success(true)
                .queueId(queue.getQueueId())
                .appointmentId(appointmentOpt.map(Appointment::getAppointmentId).orElse(queue.getAppointmentId()))
                .patientId(String.valueOf(queue.getPatientId()))
                .hospitalId(hospitalId)
                .doctorId(doctor.getDoctorId())
                .doctorName(formatName(doctor.getFirstName(), doctor.getLastName()))
                .department(doctor.getSpecialization())
                .doctorActive(Boolean.TRUE.equals(doctor.getIsActive()))
                .slotMinutes(slotMinutes)
                .queueNumber(liveQueueNumber)
                .position(liveQueueNumber)
                .patientsAhead(Math.max(0, liveQueueNumber - 1))
                .estimatedWaitMinutes(liveEstimatedWaitMinutes)
                .status(queue.getStatus())
                .joinedAt(queue.getJoinedAt())
                .estimatedStartTime(scheduledStart)
                .estimatedEndTime(scheduledEnd)
                .appointmentNumber(appointmentOpt.map(Appointment::getAppointmentNumber).orElse(null))
                .preview(false)
                .message(message)
                .build();
    }

    private PatientAppointmentResponse mapPatientAppointment(Appointment appointment, String hospitalId) {
        Doctor doctor = doctorService.resolveDoctor(hospitalId, appointment.getDoctorId());
        Optional<QueueEntry> queueOpt = hasText(appointment.getQueueId())
                ? queueEntryRepository.findById(appointment.getQueueId())
                : Optional.empty();
        QueueEntry queue = queueOpt.orElse(null);
        Optional<Consultation> consultationOpt = hasText(appointment.getQueueId())
                ? consultationRepository.findByQueueId(appointment.getQueueId())
                : Optional.empty();
        Consultation consultation = consultationOpt.orElse(null);
        boolean active = queue != null && isActiveQueueStatus(queue);

        Integer position = queue != null ? queue.getPosition() : null;
        LocalDateTime estimatedStart = appointment.getScheduledTime() != null
                ? appointment.getScheduledTime()
                : queue != null ? queue.getEstimatedStartTime() : null;
        LocalDateTime estimatedEnd = queue != null ? queue.getEstimatedEndTime() : null;
        Integer estimatedWaitMinutes = estimatedStart == null
                ? null
                : Math.max(0, (int) java.time.Duration.between(LocalDateTime.now(), estimatedStart).toMinutes());
        List<String> diagnoses = consultation != null ? loadConsultationDiagnoses(consultation.getConsultationId()) : List.of();
        List<ConsultationMedicationResponse> prescriptions = consultation != null
                ? loadConsultationMedicines(consultation.getConsultationId())
                : List.of();

        return PatientAppointmentResponse.builder()
                .appointmentId(appointment.getAppointmentId())
                .appointmentNumber(appointment.getAppointmentNumber())
                .queueId(appointment.getQueueId())
                .patientId(String.valueOf(appointment.getPatientId()))
                .hospitalId(appointment.getHospitalId())
                .doctorId(doctor.getDoctorId())
                .doctorName(formatName(doctor.getFirstName(), doctor.getLastName()))
                .department(doctor.getSpecialization())
                .status(appointment.getStatus())
                .queueStatus(queue != null ? queue.getStatus() : null)
                .queueNumber(queue != null ? queue.getQueueNumber() : null)
                .position(position)
                .patientsAhead(position != null ? Math.max(0, position - 1) : null)
                .estimatedWaitMinutes(estimatedWaitMinutes)
                .scheduledTime(appointment.getScheduledTime())
                .estimatedStartTime(estimatedStart)
                .estimatedEndTime(estimatedEnd)
                .chiefComplaint(appointment.getChiefComplaint())
                .consultationId(consultation != null ? consultation.getConsultationId() : null)
                .diagnosis(diagnoses.isEmpty() ? null : String.join(", ", diagnoses))
                .prescriptions(prescriptions)
                .followUpInstructions(consultation != null ? consultation.getFollowUpInstructions() : null)
                .active(active)
                .canCancel(active)
                .build();
    }

    private List<String> loadConsultationDiagnoses(String consultationId) {
        return consultationDiagnosisRepository.findByConsultationIdOrderByIdAsc(consultationId).stream()
                .map(ConsultationDiagnosis::getDiagnosis)
                .filter(this::hasText)
                .toList();
    }

    private List<ConsultationMedicationResponse> loadConsultationMedicines(String consultationId) {
        return prescriptionRepository.findTopByConsultationIdOrderByCreatedAtDescIdDesc(consultationId)
                .map(prescription -> prescription.getMedicines().stream()
                        .map(item -> ConsultationMedicationResponse.builder()
                                .name(item.getName())
                                .dosage(item.getDosage())
                                .frequency(item.getFrequency())
                                .duration(item.getDuration())
                                .build())
                        .toList())
                .orElse(List.of());
    }

    private QueueStatusResponse buildPreviewResponse(String patientId, String hospitalId, Doctor doctor, QueuePlan queuePlan) {
        return QueueStatusResponse.builder()
                .success(true)
                .patientId(patientId)
                .hospitalId(hospitalId)
                .doctorId(doctor.getDoctorId())
                .doctorName(formatName(doctor.getFirstName(), doctor.getLastName()))
                .department(doctor.getSpecialization())
                .doctorActive(Boolean.TRUE.equals(doctor.getIsActive()))
                .slotMinutes(resolveSlotMinutes())
                .queueNumber(queuePlan.queueNumber())
                .position(queuePlan.position())
                .patientsAhead(queuePlan.position() - 1)
                .estimatedWaitMinutes(queuePlan.estimatedWaitMinutes())
                .status("PENDING_CONFIRMATION")
                .estimatedStartTime(queuePlan.estimatedStartTime())
                .estimatedEndTime(queuePlan.estimatedEndTime())
                .preview(true)
                .message("Slot preview generated. Confirm to join the queue.")
                .build();
    }

    private QueueEntry buildQueueEntry(String hospitalId, Long patientId, String doctorId, QueuePlan queuePlan) {
        return QueueEntry.builder()
                .hospitalId(hospitalId)
                .patientId(patientId)
                .doctorId(doctorId)
                .queueNumber(queuePlan.queueNumber())
                .position(queuePlan.position())
                .status(STATUS_JOINED)
                .estimatedStartTime(queuePlan.estimatedStartTime())
                .estimatedEndTime(queuePlan.estimatedEndTime())
                .build();
    }

    private Appointment buildAppointment(String hospitalId, Long patientId, String doctorId, String queueId,
                                         QueuePlan queuePlan, String medicalCause) {
        return Appointment.builder()
                .hospitalId(hospitalId)
                .patientId(patientId)
                .doctorId(doctorId)
                .queueId(queueId)
                .scheduledTime(queuePlan.estimatedStartTime())
                .chiefComplaint(trimToNull(medicalCause))
                .status("CONFIRMED")
                .build();
    }

    private QueueStatusResponse buildJoinResponse(String patientId, String hospitalId, Doctor doctor, QueuePlan queuePlan,
                                                  QueueEntry savedQueue, Appointment savedAppointment) {
        return QueueStatusResponse.builder()
                .success(true)
                .queueId(savedQueue.getQueueId())
                .appointmentId(savedAppointment.getAppointmentId())
                .patientId(patientId)
                .hospitalId(hospitalId)
                .doctorId(doctor.getDoctorId())
                .doctorName(formatName(doctor.getFirstName(), doctor.getLastName()))
                .department(doctor.getSpecialization())
                .doctorActive(Boolean.TRUE.equals(doctor.getIsActive()))
                .slotMinutes(resolveSlotMinutes())
                .queueNumber(queuePlan.queueNumber())
                .position(queuePlan.position())
                .patientsAhead(queuePlan.position() - 1)
                .estimatedWaitMinutes(queuePlan.estimatedWaitMinutes())
                .status(savedQueue.getStatus())
                .joinedAt(savedQueue.getJoinedAt())
                .estimatedStartTime(queuePlan.estimatedStartTime())
                .estimatedEndTime(queuePlan.estimatedEndTime())
                .appointmentNumber(savedAppointment.getAppointmentNumber())
                .preview(false)
                .message("Appointment confirmed and queue joined successfully")
                .build();
    }

    private QueuePlan calculateQueuePlan(String hospitalId, Doctor doctor) {
        LocalDate today = LocalDate.now();
        List<QueueEntry> queueEntriesForDay = getQueueEntriesForDay(hospitalId, doctor.getDoctorId(), today);
        int queueNumber = Optional.ofNullable(queueEntryRepository.findMaxQueueNumberForDay(
                hospitalId,
                doctor.getDoctorId(),
                today.atStartOfDay(),
                today.plusDays(1).atStartOfDay())).orElse(0) + 1;
        int position = (int) queueEntriesForDay.stream()
                .filter(this::isActiveQueueStatus)
                .count() + 1;
        int slotMinutes = resolveSlotMinutes();
        LocalDateTime estimatedStart = calculateNextSlotStart(today, doctor, queueEntriesForDay, slotMinutes);
        LocalDateTime estimatedEnd = estimatedStart.plusMinutes(slotMinutes);
        int estimatedWaitMinutes = Math.max(0, (int) java.time.Duration.between(LocalDateTime.now(), estimatedStart).toMinutes());
        return new QueuePlan(queueNumber, position, estimatedStart, estimatedEnd, estimatedWaitMinutes);
    }

    private int resolveSlotMinutes() {
        return defaultSlotMinutes != null && defaultSlotMinutes > 0 ? defaultSlotMinutes : 30;
    }

    private LocalDateTime alignToNextTenMinutes(LocalDateTime value) {
        LocalDateTime minuteStart = value.truncatedTo(ChronoUnit.MINUTES).withSecond(0).withNano(0);
        int minute = minuteStart.getMinute();
        int remainder = minute % 10;
        if (remainder == 0 && value.getSecond() == 0 && value.getNano() == 0) {
            return minuteStart;
        }
        if (remainder == 0) {
            return minuteStart;
        }
        return minuteStart.plusMinutes(10L - remainder);
    }

    private record QueuePlan(
            int queueNumber,
            int position,
            LocalDateTime estimatedStartTime,
            LocalDateTime estimatedEndTime,
            int estimatedWaitMinutes) {
    }

    private PatientProfileResponse mapProfile(Patient patient) {
        return PatientProfileResponse.builder()
                .patientId(String.valueOf(patient.getId()))
                .hospitalId(patient.getHospitalId())
                .firstName(patient.getFirstName())
                .lastName(patient.getLastName())
                .email(patient.getEmail())
                .phone(patient.getPhone())
                .dateOfBirth(patient.getDateOfBirth())
                .gender(patient.getGender())
                .address(patient.getAddress())
                .emergencyContact(patient.getEmergencyContact())
                .bloodGroup(patient.getBloodGroup())
                .allergies(patient.getAllergies())
                .profileCompleted(Boolean.TRUE.equals(patient.getProfileCompleted()))
                .build();
    }

    private boolean isPatientProfileComplete(Patient patient) {
        return hasText(patient.getFirstName())
                && hasText(patient.getLastName())
                && hasText(patient.getDateOfBirth())
                && hasText(patient.getGender())
                && hasText(patient.getAddress())
                && hasText(patient.getEmergencyContact())
                && hasText(patient.getBloodGroup());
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

    private void syncAppointmentMedicalCause(String queueId, String medicalCause) {
        String normalizedCause = trimToNull(medicalCause);
        if (normalizedCause == null || queueId == null || queueId.isBlank()) {
            return;
        }

        appointmentRepository.findByQueueId(queueId).ifPresent(appointment -> {
            appointment.setChiefComplaint(normalizedCause);
            appointmentRepository.save(appointment);
        });
    }

    private void syncPatientIntakeFields(Patient patient, QueueJoinRequest request) {
        if (patient == null || request == null) {
            return;
        }

        boolean updated = false;

        String normalizedGender = trimToNull(request.getGender());
        if (normalizedGender != null && !normalizedGender.equals(patient.getGender())) {
            patient.setGender(normalizedGender);
            updated = true;
        }

        String normalizedBloodGroup = trimToNull(request.getBloodGroup());
        if (normalizedBloodGroup != null && !normalizedBloodGroup.equals(patient.getBloodGroup())) {
            patient.setBloodGroup(normalizedBloodGroup);
            updated = true;
        }

        String normalizedAllergies = trimToNull(request.getAllergies());
        if (normalizedAllergies != null && !normalizedAllergies.equals(patient.getAllergies())) {
            patient.setAllergies(normalizedAllergies);
            updated = true;
        }

        if (request.getAge() != null && !request.getAge().equals(patient.getAge())) {
            patient.setAge(request.getAge());
            updated = true;
        }

        if (updated) {
            patientRepository.save(patient);
        }
    }

    private List<QueueEntry> getQueueEntriesForDay(String hospitalId, String doctorId, LocalDate date) {
        LocalDateTime dayStart = date.atStartOfDay();
        LocalDateTime dayEnd = dayStart.plusDays(1);
        return queueEntryRepository.findByHospitalIdAndDoctorIdAndJoinedAtBetweenOrderByQueueNumberAsc(
                hospitalId,
                doctorId,
                dayStart,
                dayEnd);
    }

    private LocalDate resolveQueueDate(QueueEntry queue) {
        if (queue.getEstimatedStartTime() != null) {
            return queue.getEstimatedStartTime().toLocalDate();
        }
        if (queue.getJoinedAt() != null) {
            return queue.getJoinedAt().toLocalDate();
        }
        return LocalDate.now();
    }

    private QueuePositionSnapshot buildQueuePositionSnapshot(QueueEntry targetQueue, List<QueueEntry> queueEntriesForDay) {
        if (targetQueue == null || queueEntriesForDay == null) {
            return null;
        }

        List<QueueEntry> activeQueue = queueEntriesForDay.stream()
                .filter(this::isActiveQueueStatus)
                .sorted(Comparator
                        .comparing((QueueEntry queue) -> !STATUS_ASSIGNED.equalsIgnoreCase(queue.getStatus()))
                        .thenComparing(QueueEntry::getQueueNumber, Comparator.nullsLast(Comparator.naturalOrder()))
                        .thenComparing(QueueEntry::getJoinedAt, Comparator.nullsLast(Comparator.naturalOrder())))
                .toList();

        for (int index = 0; index < activeQueue.size(); index++) {
            if (activeQueue.get(index).getQueueId().equals(targetQueue.getQueueId())) {
                return new QueuePositionSnapshot(index + 1);
            }
        }
        return null;
    }

    private boolean isActiveQueueStatus(QueueEntry queue) {
        if (queue == null || queue.getStatus() == null) {
            return false;
        }
        return !STATUS_CANCELLED.equalsIgnoreCase(queue.getStatus())
                && !STATUS_COMPLETED.equalsIgnoreCase(queue.getStatus());
    }

    private LocalDateTime calculateNextSlotStart(LocalDate date, Doctor doctor, List<QueueEntry> queueEntriesForDay, int slotMinutes) {
        LocalDateTime openingDateTime = LocalDateTime.of(date, resolveOpeningTime(doctor));
        LocalDateTime nowAligned = alignToNextTenMinutes(LocalDateTime.now());

        Optional<LocalDateTime> latestScheduledEnd = queueEntriesForDay.stream()
                .filter(queue -> !STATUS_CANCELLED.equalsIgnoreCase(queue.getStatus()))
                .map(queue -> resolveEstimatedQueueEnd(queue, slotMinutes))
                .filter(Objects::nonNull)
                .max(LocalDateTime::compareTo);

        LocalDateTime nextAvailableAfterExisting = latestScheduledEnd
                .orElse(openingDateTime);

        LocalDateTime baseline = openingDateTime.isAfter(nowAligned) ? openingDateTime : nowAligned;
        return nextAvailableAfterExisting.isAfter(baseline) ? nextAvailableAfterExisting : baseline;
    }

    private LocalTime resolveOpeningTime(Doctor doctor) {
        LocalTime fromDoctorSchedule = parseOpeningTime(doctor != null ? doctor.getAvailabilitySchedule() : null);
        if (fromDoctorSchedule != null) {
            return fromDoctorSchedule;
        }
        LocalTime fromHospital = parseOpeningTime(hospitalStartTime);
        return fromHospital != null ? fromHospital : LocalTime.of(10, 0);
    }

    private LocalTime parseOpeningTime(String rawValue) {
        if (!hasText(rawValue)) {
            return null;
        }

        String value = rawValue.trim();
        try {
            return LocalTime.parse(value, DateTimeFormatter.ofPattern("H:mm"));
        } catch (DateTimeParseException ignored) {
            // Fall through to alternative schedule formats accepted by the service.
        }

        Matcher matcher = Pattern.compile("(\\d{1,2}:\\d{2}\\s*[AaPp][Mm])").matcher(value);
        if (matcher.find()) {
            try {
                return LocalTime.parse(
                        matcher.group(1).toUpperCase(Locale.ENGLISH).replaceAll("\\s+", " "),
                        DateTimeFormatter.ofPattern("h:mm a", Locale.ENGLISH));
            } catch (DateTimeParseException ignored) {
                // Fall through to the final 24-hour time extraction strategy.
            }
        }

        matcher = Pattern.compile("(\\d{1,2}:\\d{2})").matcher(value);
        if (matcher.find()) {
            try {
                return LocalTime.parse(matcher.group(1), DateTimeFormatter.ofPattern("H:mm"));
            } catch (DateTimeParseException ignored) {
                // Return null below when the schedule text still cannot be parsed.
            }
        }

        return null;
    }

    private String formatName(String firstName, String lastName) {
        String combined = ((firstName != null ? firstName : "") + " " + (lastName != null ? lastName : "")).trim();
        return combined.isBlank() ? null : combined;
    }

    private Integer resolveQueueNumber(QueueEntry queue, QueuePositionSnapshot livePosition) {
        if (livePosition != null) {
            return livePosition.queueNumber();
        }
        return queue.getQueueNumber();
    }

    private LocalDateTime resolveEstimatedQueueEnd(QueueEntry queue, int slotMinutes) {
        if (queue.getEstimatedEndTime() != null) {
            return queue.getEstimatedEndTime();
        }
        if (queue.getEstimatedStartTime() != null) {
            return queue.getEstimatedStartTime().plusMinutes((long) slotMinutes);
        }
        return null;
    }

    private record QueuePositionSnapshot(int queueNumber) {
    }

    private record DoctorResolution(Doctor doctor, String errorMessage) {
        private boolean success() {
            return doctor != null;
        }
    }
}
