package com.ctpl.mediassist.modules.doctor.service;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.Period;
import java.time.format.DateTimeParseException;
import java.util.Comparator;
import java.util.List;
import java.util.Optional;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;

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

import lombok.RequiredArgsConstructor;

@Service
@RequiredArgsConstructor
public class DoctorDashboardService {

    private static final String STATUS_CANCELLED = "CANCELLED";
    private static final String STATUS_COMPLETED = "COMPLETED";
    private static final String STATUS_JOINED = "JOINED";
    private static final String STATUS_ASSIGNED = "ASSIGNED";

    private final DoctorService doctorService;
    private final QueueEntryRepository queueEntryRepository;
    private final AppointmentRepository appointmentRepository;
    private final PatientRepository patientRepository;

    @Value("${hospital.slot-minutes:30}")
    private Integer defaultSlotMinutes;

    @Value("${hospital.start-time:10:00}")
    private String hospitalStartTime;

    public DoctorDashboardSummaryResponse getSummary(String doctorId, String hospitalId) {
        Doctor doctor = doctorService.resolveDoctor(hospitalId, doctorId);
        List<QueueEntry> todaysQueue = getTodaysQueueEntries(doctorId, hospitalId);

        int todayQueueCount = (int) todaysQueue.stream()
                .filter(queue -> !STATUS_CANCELLED.equalsIgnoreCase(queue.getStatus()))
                .count();
        int waitingNowCount = (int) todaysQueue.stream()
                .filter(queue -> STATUS_JOINED.equalsIgnoreCase(queue.getStatus()))
                .count();
        int completedTodayCount = (int) todaysQueue.stream()
                .filter(queue -> STATUS_COMPLETED.equalsIgnoreCase(queue.getStatus()))
                .count();

        return DoctorDashboardSummaryResponse.builder()
                .doctorId(doctor.getDoctorId())
                .doctorName(formatName(doctor.getFirstName(), doctor.getLastName()))
                .specialization(doctor.getSpecialization())
                .todayQueueCount(todayQueueCount)
                .waitingNowCount(waitingNowCount)
                .completedTodayCount(completedTodayCount)
                .profileCompleted(Boolean.TRUE.equals(doctor.getProfileCompleted()))
                .build();
    }

    public List<DoctorQueueItemResponse> getTodayQueue(String doctorId, String hospitalId) {
        List<QueueEntry> todaysQueue = getTodaysQueueEntries(doctorId, hospitalId);
        return todaysQueue.stream()
                .filter(queue -> !STATUS_CANCELLED.equalsIgnoreCase(queue.getStatus()))
                .map(queue -> mapQueueItem(queue, todaysQueue))
                .toList();
    }

    public List<DoctorQueueItemResponse> getQueueByDate(String doctorId, String hospitalId, LocalDate date) {
        LocalDate targetDate = date != null ? date : LocalDate.now();
        List<QueueEntry> queueEntries = getQueueEntriesByDate(doctorId, hospitalId, targetDate);
        return queueEntries.stream()
                .filter(queue -> !STATUS_CANCELLED.equalsIgnoreCase(queue.getStatus()))
                .map(queue -> mapQueueItem(queue, queueEntries))
                .toList();
    }

    public Optional<DoctorQueueItemResponse> getCurrentPatient(String doctorId, String hospitalId) {
        List<QueueEntry> todaysQueue = getTodaysQueueEntries(doctorId, hospitalId);
        return todaysQueue.stream()
                .filter(queue -> STATUS_ASSIGNED.equalsIgnoreCase(queue.getStatus()))
                .findFirst()
                .map(queue -> mapQueueItem(queue, todaysQueue));
    }

    public List<DoctorQueueItemResponse> getUpcomingPatients(String doctorId, String hospitalId) {
        List<QueueEntry> todaysQueue = getTodaysQueueEntries(doctorId, hospitalId);
        return todaysQueue.stream()
                .filter(queue -> STATUS_JOINED.equalsIgnoreCase(queue.getStatus()))
                .map(queue -> mapQueueItem(queue, todaysQueue))
                .toList();
    }

    public DoctorQueueItemResponse startConsultation(String doctorId, String hospitalId, String queueId) {
        QueueEntry queue = getDoctorQueueEntry(queueId, doctorId, hospitalId);
        if (STATUS_COMPLETED.equalsIgnoreCase(queue.getStatus()) || STATUS_CANCELLED.equalsIgnoreCase(queue.getStatus())) {
            throw new IllegalStateException("Only waiting queue entries can be started");
        }

        queueEntryRepository.findByHospitalIdAndDoctorIdAndStatusAndJoinedAtBetweenOrderByJoinedAtAsc(
                        hospitalId,
                        doctorId,
                        STATUS_ASSIGNED,
                        LocalDate.now().atStartOfDay(),
                        LocalDate.now().plusDays(1).atStartOfDay())
                .stream()
                .filter(existing -> !existing.getQueueId().equals(queueId))
                .forEach(existing -> {
                    existing.setStatus(STATUS_JOINED);
                    queueEntryRepository.save(existing);
                    appointmentRepository.findByQueueId(existing.getQueueId()).ifPresent(appointment -> {
                        appointment.setStatus("CONFIRMED");
                        appointmentRepository.save(appointment);
                    });
                });

        queue.setStatus(STATUS_ASSIGNED);
        QueueEntry savedQueue = queueEntryRepository.save(queue);
        appointmentRepository.findByQueueId(queueId).ifPresent(appointment -> {
            appointment.setStatus("IN_PROGRESS");
            appointmentRepository.save(appointment);
        });
        return mapQueueItem(savedQueue, getTodaysQueueEntries(doctorId, hospitalId));
    }

    public DoctorQueueItemResponse completeConsultation(String doctorId, String hospitalId, String queueId) {
        QueueEntry queue = getDoctorQueueEntry(queueId, doctorId, hospitalId);
        if (STATUS_CANCELLED.equalsIgnoreCase(queue.getStatus())) {
            throw new IllegalStateException("Cancelled queue entries cannot be completed");
        }

        queue.setStatus(STATUS_COMPLETED);
        QueueEntry savedQueue = queueEntryRepository.save(queue);
        appointmentRepository.findByQueueId(queueId).ifPresent(appointment -> {
            appointment.setStatus(STATUS_COMPLETED);
            appointmentRepository.save(appointment);
        });
        return mapQueueItem(savedQueue, getTodaysQueueEntries(doctorId, hospitalId));
    }

    public DoctorPatientProfileResponse getPatientProfile(String doctorId, String hospitalId, Long patientId) {
        doctorService.resolveDoctor(hospitalId, doctorId);
        Patient patient = patientRepository.findById(patientId)
                .orElseThrow(() -> new IllegalStateException("Patient not found"));

        QueueEntry latestQueue = queueEntryRepository
                .findTopByPatientIdAndDoctorIdAndHospitalIdOrderByJoinedAtDesc(patientId, doctorId, hospitalId)
                .orElse(null);
        Appointment latestAppointment = appointmentRepository
                .findTopByPatientIdAndDoctorIdAndHospitalIdOrderByScheduledTimeDesc(patientId, doctorId, hospitalId)
                .orElse(null);

        Integer age = resolvePatientAge(patient);
        QueuePositionSnapshot livePosition = latestQueue != null
                ? buildQueuePositionSnapshot(latestQueue, getTodaysQueueEntries(doctorId, hospitalId))
                : null;
        LocalDateTime scheduledTime = null;
        if (latestAppointment != null) {
            scheduledTime = latestAppointment.getScheduledTime();
        } else if (latestQueue != null) {
            scheduledTime = latestQueue.getEstimatedStartTime();
        }
        Integer estimatedWaitMinutes = scheduledTime == null
                ? null
                : Math.max(0, (int) java.time.Duration.between(LocalDateTime.now(), scheduledTime).toMinutes());

        return DoctorPatientProfileResponse.builder()
                .patientId(String.valueOf(patient.getId()))
                .hospitalId(patient.getHospitalId())
                .firstName(patient.getFirstName())
                .lastName(patient.getLastName())
                .email(patient.getEmail())
                .phone(patient.getPhone())
                .dateOfBirth(patient.getDateOfBirth())
                .age(age)
                .gender(patient.getGender())
                .address(patient.getAddress())
                .emergencyContact(patient.getEmergencyContact())
                .bloodGroup(patient.getBloodGroup())
                .allergies(patient.getAllergies())
                .chiefComplaint(latestAppointment != null ? latestAppointment.getChiefComplaint() : null)
                .queueId(latestQueue != null ? latestQueue.getQueueId() : null)
                .queueNumber(resolveLiveQueueNumber(latestQueue, livePosition))
                .queueStatus(latestQueue != null ? latestQueue.getStatus() : null)
                .scheduledTime(scheduledTime)
                .estimatedWaitMinutes(estimatedWaitMinutes)
                .profileCompleted(Boolean.TRUE.equals(patient.getProfileCompleted()))
                .build();
    }

    public Page<DoctorPatientSummaryResponse> getDoctorPatients(
            String doctorId,
            String hospitalId,
            String search,
            Pageable pageable) {
        doctorService.resolveDoctor(hospitalId, doctorId);
        Page<Patient> patients = patientRepository.findDoctorPatients(hospitalId, doctorId, search, pageable);

        return patients.map(patient -> {
            Appointment latestAppointment = appointmentRepository
                    .findTopByPatientIdAndDoctorIdAndHospitalIdOrderByScheduledTimeDesc(patient.getId(), doctorId, hospitalId)
                    .orElse(null);
            QueueEntry latestQueue = queueEntryRepository
                    .findTopByPatientIdAndDoctorIdAndHospitalIdOrderByJoinedAtDesc(patient.getId(), doctorId, hospitalId)
                    .orElse(null);

            LocalDateTime lastVisit = null;
            if (latestQueue != null) {
                lastVisit = latestQueue.getJoinedAt();
            } else if (latestAppointment != null) {
                lastVisit = latestAppointment.getScheduledTime();
            }

            return DoctorPatientSummaryResponse.builder()
                    .patientId(patient.getId())
                    .firstName(patient.getFirstName())
                    .lastName(patient.getLastName())
                    .age(resolvePatientAge(patient))
                    .gender(patient.getGender())
                    .phone(patient.getPhone())
                    .lastVisit(lastVisit)
                    .build();
        });
    }

    private List<QueueEntry> getTodaysQueueEntries(String doctorId, String hospitalId) {
        LocalDateTime dayStart = LocalDate.now().atStartOfDay();
        LocalDateTime dayEnd = dayStart.plusDays(1);
        return queueEntryRepository.findByHospitalIdAndDoctorIdAndJoinedAtBetweenOrderByQueueNumberAsc(
                hospitalId,
                doctorId,
                dayStart,
                dayEnd);
    }

    private List<QueueEntry> getQueueEntriesByDate(String doctorId, String hospitalId, LocalDate date) {
        LocalDateTime dayStart = date.atStartOfDay();
        LocalDateTime dayEnd = dayStart.plusDays(1);
        return queueEntryRepository.findByHospitalIdAndDoctorIdAndJoinedAtBetweenOrderByQueueNumberAsc(
                hospitalId,
                doctorId,
                dayStart,
                dayEnd);
    }

    private QueueEntry getDoctorQueueEntry(String queueId, String doctorId, String hospitalId) {
        QueueEntry queue = queueEntryRepository.findById(queueId)
                .orElseThrow(() -> new IllegalStateException("Queue entry not found"));
        if (!hospitalId.equals(queue.getHospitalId()) || !doctorId.equals(queue.getDoctorId())) {
            throw new IllegalStateException("Queue entry does not belong to this doctor");
        }
        return queue;
    }

    private DoctorQueueItemResponse mapQueueItem(QueueEntry queue, List<QueueEntry> queueEntriesForDay) {
        Optional<Appointment> appointmentOpt = appointmentRepository.findByQueueId(queue.getQueueId());
        Optional<Patient> patientOpt = patientRepository.findById(queue.getPatientId());
        QueuePositionSnapshot livePosition = buildQueuePositionSnapshot(queue, queueEntriesForDay);

        Patient patient = patientOpt.orElse(null);
        Appointment appointment = appointmentOpt.orElse(null);
        LocalDateTime scheduledTime = resolveScheduledTime(queue, appointment);
        Integer queueNumber = livePosition != null ? livePosition.queueNumber() : queue.getQueueNumber();
        Integer estimatedWaitMinutes = scheduledTime == null
                ? null
                : Math.max(0, (int) java.time.Duration.between(LocalDateTime.now(), scheduledTime).toMinutes());

        return DoctorQueueItemResponse.builder()
                .queueId(queue.getQueueId())
                .appointmentId(appointment != null ? appointment.getAppointmentId() : queue.getAppointmentId())
                .queueNumber(queueNumber)
                .status(queue.getStatus())
                .scheduledTime(scheduledTime)
                .joinedAt(queue.getJoinedAt())
                .patientId(queue.getPatientId())
                .patientFirstName(patient != null ? patient.getFirstName() : null)
                .patientLastName(patient != null ? patient.getLastName() : null)
                .age(resolvePatientAge(patient))
                .gender(patient != null ? patient.getGender() : null)
                .bloodGroup(patient != null ? patient.getBloodGroup() : null)
                .chiefComplaint(appointment != null ? appointment.getChiefComplaint() : null)
                .estimatedWaitMinutes(estimatedWaitMinutes)
                .build();
    }

    private QueuePositionSnapshot buildQueuePositionSnapshot(QueueEntry targetQueue, List<QueueEntry> queueEntriesForDay) {
        if (targetQueue == null || queueEntriesForDay == null) {
            return null;
        }

        List<QueueEntry> activeQueue = queueEntriesForDay.stream()
                .filter(queue -> !STATUS_CANCELLED.equalsIgnoreCase(queue.getStatus()))
                .filter(queue -> !STATUS_COMPLETED.equalsIgnoreCase(queue.getStatus()))
                .sorted(Comparator
                        .comparing((QueueEntry queue) -> !STATUS_ASSIGNED.equalsIgnoreCase(queue.getStatus()))
                        .thenComparing(QueueEntry::getJoinedAt, Comparator.nullsLast(Comparator.naturalOrder())))
                .toList();

        for (int index = 0; index < activeQueue.size(); index++) {
            QueueEntry queue = activeQueue.get(index);
            if (!queue.getQueueId().equals(targetQueue.getQueueId())) {
                continue;
            }
            return new QueuePositionSnapshot(index + 1);
        }

        return null;
    }

    private record QueuePositionSnapshot(int queueNumber) {
    }

    private Integer calculateAge(String dateOfBirth) {
        if (dateOfBirth == null || dateOfBirth.isBlank()) {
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

    private String formatName(String firstName, String lastName) {
        String combined = ((firstName != null ? firstName : "") + " " + (lastName != null ? lastName : "")).trim();
        return combined.isBlank() ? null : combined;
    }

    private Integer resolveLiveQueueNumber(QueueEntry latestQueue, QueuePositionSnapshot livePosition) {
        if (livePosition != null) {
            return livePosition.queueNumber();
        }
        return latestQueue != null ? latestQueue.getQueueNumber() : null;
    }

    private LocalDateTime resolveScheduledTime(QueueEntry queue, Appointment appointment) {
        if (appointment != null && appointment.getScheduledTime() != null) {
            return appointment.getScheduledTime();
        }
        return queue.getEstimatedStartTime();
    }
}
