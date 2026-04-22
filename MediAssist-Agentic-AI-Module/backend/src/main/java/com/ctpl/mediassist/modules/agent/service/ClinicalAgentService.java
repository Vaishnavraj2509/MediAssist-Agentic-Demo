package com.ctpl.mediassist.modules.agent.service;

import com.ctpl.mediassist.auth.AuthenticatedUser;
import com.ctpl.mediassist.modules.agent.dto.AgentChatRequest;
import com.ctpl.mediassist.modules.agent.dto.AgentMedicationSuggestion;
import com.ctpl.mediassist.modules.agent.dto.DoctorAgentResponse;
import com.ctpl.mediassist.modules.agent.dto.PatientAgentResponse;
import com.ctpl.mediassist.modules.doctor.dto.ConsultationHistoryItemResponse;
import com.ctpl.mediassist.modules.doctor.dto.ConsultationMedicationResponse;
import com.ctpl.mediassist.modules.doctor.dto.DoctorConsultationResponse;
import com.ctpl.mediassist.modules.doctor.dto.DoctorMedicalHistoryResponse;
import com.ctpl.mediassist.modules.doctor.service.DoctorConsultationService;
import com.ctpl.mediassist.modules.patient.entity.Patient;
import com.ctpl.mediassist.modules.patient.repository.PatientRepository;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.stream.Collectors;

@Service
@Slf4j
@RequiredArgsConstructor
public class ClinicalAgentService {

    private static final String DEFAULT_DISCLAIMER =
            "AI suggestions are advisory only. Final diagnosis and prescription must be verified by the doctor.";

    private final DoctorConsultationService doctorConsultationService;
    private final PatientRepository patientRepository;
    private final ObjectMapper objectMapper = new ObjectMapper();
    private final HttpClient httpClient = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(10))
            .build();

    @Value("${app.ai.groq.api-key:}")
    private String groqApiKey;

    @Value("${app.ai.groq.model:llama-3.3-70b-versatile}")
    private String groqModel;

    public DoctorAgentResponse runDoctorAgent(String doctorId, String hospitalId, Long patientId, AgentChatRequest request) {
        AgentChatRequest resolvedRequest = request != null ? request : new AgentChatRequest();
        DoctorConsultationResponse consultation = doctorConsultationService.getConsultation(doctorId, hospitalId, patientId);
        DoctorMedicalHistoryResponse history = doctorConsultationService.getMedicalHistory(doctorId, hospitalId, patientId);

        String latestDoctorUtterance = coalesce(resolvedRequest.getMessage(), resolvedRequest.getTranscript(), consultation.getChiefComplaint());
        String transcript = coalesce(resolvedRequest.getTranscript(), latestDoctorUtterance, consultation.getChiefComplaint());
        boolean analysisRequested = isAnalysisIntent(latestDoctorUtterance);
        DoctorAgentResponse fallback = buildDoctorFallback(consultation, history, latestDoctorUtterance, transcript);
        String deterministicReply = buildDoctorAssistantReply(
                consultation,
                latestDoctorUtterance,
                fallback.getDiagnosisSuggestions(),
                fallback.getPrescriptionSuggestions(),
                fallback.getSuggestedTests(),
                fallback.getHistoryHighlights()
        );
        boolean patientDataQuery = isDirectPatientDataIntent(latestDoctorUtterance);

        if (patientDataQuery && hasText(deterministicReply)) {
            fallback.setAgentReply(deterministicReply);
            return fallback;
        }

        if (groqApiKey == null || groqApiKey.isBlank()) {
            fallback.setAgentReply(hasText(deterministicReply)
                    ? deterministicReply
                    : "Live AI replies are unavailable because the Groq API key is missing. I can still answer direct patient details from the database.");
            return fallback;
        }

        try {
            if (!analysisRequested) {
                String prompt = buildDoctorConversationPrompt(consultation, history, latestDoctorUtterance, transcript, resolvedRequest.getLanguage());
                String responseText = callGroqText(prompt);
                return DoctorAgentResponse.builder()
                        .patientBrief(fallback.getPatientBrief())
                        .symptomSummary("")
                        .diagnosisSuggestions(List.of())
                        .prescriptionSuggestions(List.of())
                        .suggestedTests(List.of())
                        .historyHighlights(fallback.getHistoryHighlights())
                        .aiSuggestions(List.of())
                        .agentReply(salvageAgentReply(responseText, fallback, latestDoctorUtterance))
                        .liveModelUsed(true)
                        .disclaimer(DEFAULT_DISCLAIMER)
                        .build();
            }

            String prompt = buildDoctorAnalysisPrompt(consultation, history, latestDoctorUtterance, transcript, resolvedRequest.getLanguage());
            String responseText = callGroqText(prompt);
            return DoctorAgentResponse.builder()
                    .patientBrief(fallback.getPatientBrief())
                    .symptomSummary(fallback.getSymptomSummary())
                    .diagnosisSuggestions(fallback.getDiagnosisSuggestions())
                    .prescriptionSuggestions(fallback.getPrescriptionSuggestions())
                    .suggestedTests(fallback.getSuggestedTests())
                    .historyHighlights(fallback.getHistoryHighlights())
                    .aiSuggestions(fallback.getAiSuggestions())
                    .agentReply(salvageAgentReply(responseText, fallback, latestDoctorUtterance))
                    .liveModelUsed(true)
                    .disclaimer(DEFAULT_DISCLAIMER)
                    .build();
        } catch (Exception exception) {
            log.warn("Groq doctor-agent call failed for patient {}: {}", patientId, exception.getMessage());
            fallback.setAgentReply(hasText(deterministicReply)
                    ? deterministicReply
                    : "Live AI reply is unavailable right now. I can still answer direct patient details from the database, but general questions need the Groq API call to succeed.");
            return fallback;
        }
    }

    public PatientAgentResponse runPatientAgent(AuthenticatedUser user, AgentChatRequest request) {
        AgentChatRequest resolvedRequest = request != null ? request : new AgentChatRequest();
        Long patientId = user != null ? user.getPatientId() : null;
        Patient patient = patientId == null
                ? null
                : patientRepository.findById(patientId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Patient not found"));

        PatientAgentResponse fallback = buildPatientFallback(patient, resolvedRequest);
        if (groqApiKey == null || groqApiKey.isBlank()) {
            return fallback;
        }

        try {
            String prompt = buildPatientPrompt(patient, resolvedRequest);
            String responseText = callGroqJson(prompt);
            PatientAgentResponse live = parsePatientAgentResponse(responseText);
            live.setLiveModelUsed(true);
            if (isBlank(live.getReply())) {
                live.setReply(fallback.getReply());
            }
            if (live.getQuickActions() == null || live.getQuickActions().isEmpty()) {
                live.setQuickActions(fallback.getQuickActions());
            }
            if (isBlank(live.getTranslatedLanguage())) {
                live.setTranslatedLanguage(resolveLanguage(resolvedRequest.getLanguage()));
            }
            if (isBlank(live.getDisclaimer())) {
                live.setDisclaimer("This assistant helps with communication and preparation. It is not a confirmed diagnosis.");
            }
            return live;
        } catch (Exception ignored) {
            return fallback;
        }
    }

    private DoctorAgentResponse buildDoctorFallback(
            DoctorConsultationResponse consultation,
            DoctorMedicalHistoryResponse history,
            String latestDoctorUtterance,
            String transcript) {
        List<String> diagnoses = consultation.getDiagnoses() != null && !consultation.getDiagnoses().isEmpty()
                ? consultation.getDiagnoses()
                : guessDiagnoses(transcript, consultation.getChiefComplaint());
        List<AgentMedicationSuggestion> medications = consultation.getMedicines() != null && !consultation.getMedicines().isEmpty()
                ? consultation.getMedicines().stream()
                .map(this::mapMedicationSuggestion)
                .toList()
                : guessMedicines(transcript, consultation.getChiefComplaint());

        List<String> historyHighlights = history == null || history.getHistory() == null
                ? List.of()
                : history.getHistory().stream()
                .limit(3)
                .map(item -> summarizeHistory(item))
                .toList();

        List<String> tests = guessTests(transcript, consultation.getChiefComplaint());
        List<String> agentSuggestions = new ArrayList<>();
        agentSuggestions.add("Review allergy history before confirming medication.");
        agentSuggestions.add("Verify red-flag symptoms and duration with the patient.");
        if (!tests.isEmpty()) {
            agentSuggestions.add("Consider labs only if the examination supports them.");
        }

        String agentReply = buildDoctorAssistantReply(
                consultation,
                latestDoctorUtterance,
                diagnoses,
                medications,
                tests,
                historyHighlights
        );

        return DoctorAgentResponse.builder()
                .patientBrief("Patient: " + consultation.getPatientName() + " | Age " + consultation.getAge() + " | Complaint: " + safeText(consultation.getChiefComplaint(), "Not captured"))
                .symptomSummary(buildSymptomSummary(transcript, consultation.getChiefComplaint()))
                .diagnosisSuggestions(diagnoses)
                .prescriptionSuggestions(medications)
                .suggestedTests(tests)
                .historyHighlights(historyHighlights)
                .aiSuggestions(agentSuggestions)
                .agentReply(agentReply)
                .liveModelUsed(false)
                .disclaimer(DEFAULT_DISCLAIMER)
                .build();
    }

    private PatientAgentResponse buildPatientFallback(Patient patient, AgentChatRequest request) {
        String language = resolveLanguage(request.getLanguage());
        String name = patient != null ? safeText(patient.getFirstName(), "Patient") : "Patient";
        String message = coalesce(request.getMessage(), request.getTranscript(), "");
        String reply = "Hello " + name + ". I can help you explain symptoms in simple " + language
                + ", prepare questions for the doctor, and summarize what you said. "
                + (message.isBlank() ? "Tell me how you are feeling today." : "I understood: " + message + ".");

        return PatientAgentResponse.builder()
                .reply(reply)
                .quickActions(List.of("Explain my symptoms", "Translate for doctor", "Summarize my concern"))
                .translatedLanguage(language)
                .liveModelUsed(false)
                .disclaimer("This assistant helps with communication and preparation. It is not a confirmed diagnosis.")
                .build();
    }

    private String buildDoctorAnalysisPrompt(
            DoctorConsultationResponse consultation,
            DoctorMedicalHistoryResponse history,
            String latestDoctorUtterance,
            String transcript,
            String language) {
        return """
                You are a doctor-side clinical copilot sitting next to the doctor during a live consultation.
                Reply in plain text only, not JSON.
                Sound like a sharp resident or bedside assistant: direct, practical, calm, and specific.
                Answer the doctor's latest utterance first, then add only the most useful clinical next steps.
                Include concise diagnostic reasoning, medicine logic, test suggestions, precautions, and immediate next actions when relevant.
                Keep the response fast to read and easy to say aloud.
                Present all medicines and diagnoses as draft guidance for doctor review, never as certainty.
                Never invent unavailable data.
                Prefer 4 to 7 short lines. Avoid boilerplate and avoid repeating the full case unless asked.
                """
                + "\nLanguage preference: " + safeText(language, "English")
                + "\nDoctor wants bedside-style support with fast actionable answers."
                + "\nPatient: " + consultation.getPatientName()
                + "\nAge: " + consultation.getAge()
                + "\nGender: " + safeText(consultation.getGender(), "Unknown")
                + "\nChief complaint: " + safeText(consultation.getChiefComplaint(), "Not available")
                + "\nAllergies: " + safeText(consultation.getAllergies(), "None recorded")
                + "\nVitals: " + buildVitalsSummary(consultation)
                + "\nDoctor notes: " + safeText(consultation.getDoctorNotes(), "None")
                + "\nCurrent diagnoses: " + join(consultation.getDiagnoses())
                + "\nCurrent medicines: " + joinMedicationNames(consultation.getMedicines())
                + "\nPrevious visits: " + joinHistory(history.getHistory())
                + "\nLatest doctor utterance: " + safeText(latestDoctorUtterance, "No utterance supplied")
                + "\nLive transcript context: " + safeText(transcript, "No transcript supplied");
    }

    private String buildDoctorConversationPrompt(
            DoctorConsultationResponse consultation,
            DoctorMedicalHistoryResponse history,
            String latestDoctorUtterance,
            String transcript,
            String language) {
        return """
                You are a highly capable doctor-side personal assistant in a live consultation.
                Speak like a real clinical copilot sitting beside the doctor in real time.
                Reply in plain text only, not JSON.
                Answer the doctor's latest utterance directly.
                Be proactive, concise, and useful.
                You can handle normal conversation as well as patient-related questions.
                If the doctor speaks casually, reply casually and naturally.
                If the doctor asks a general question, answer it directly unless it needs patient context.
                If the doctor asks for history, summarize history.
                If the doctor asks about the current issue, answer that directly.
                If the doctor asks for medicines, suggestions, or prescriptions, suggest them carefully as draft guidance, not certainty.
                If the doctor asks to repeat, recap, or tell the patient info again, restate it clearly from the current case context.
                Use a spoken style that feels immediate, like a bedside assistant.
                If useful, end with one short helpful follow-up question.
                Do not repeat boilerplate or say that you prepared a reply.
                Do not restate the full patient summary unless needed.
                Prefer 1 to 3 short sentences for normal chat.
                """
                + "\nLanguage preference: " + safeText(language, "English")
                + "\nPatient: " + consultation.getPatientName()
                + "\nAge: " + consultation.getAge()
                + "\nGender: " + safeText(consultation.getGender(), "Unknown")
                + "\nChief complaint: " + safeText(consultation.getChiefComplaint(), "Not available")
                + "\nAllergies: " + safeText(consultation.getAllergies(), "None recorded")
                + "\nCurrent vitals: " + buildVitalsSummary(consultation)
                + "\nCurrent diagnoses: " + join(consultation.getDiagnoses())
                + "\nCurrent medicines: " + joinMedicationNames(consultation.getMedicines())
                + "\nPrevious visits: " + joinHistory(history.getHistory())
                + "\nLive transcript context: " + safeText(transcript, "No transcript supplied")
                + "\nLatest doctor utterance: " + safeText(latestDoctorUtterance, "No utterance supplied");
    }

    private String buildPatientPrompt(Patient patient, AgentChatRequest request) {
        return """
                You are a multilingual patient assistant in a hospital mobile app.
                Return only valid JSON with this exact shape:
                {
                  "reply": "string",
                  "quickActions": ["string"],
                  "translatedLanguage": "string",
                  "disclaimer": "string"
                }
                Keep language simple, warm, and short. Never claim a confirmed diagnosis.
                """
                + "\nPreferred language: " + resolveLanguage(request.getLanguage())
                + "\nPatient name: " + (patient != null ? safeText(patient.getFirstName(), "Patient") : "Patient")
                + "\nKnown allergies: " + (patient != null ? safeText(patient.getAllergies(), "Not available") : "Not available")
                + "\nPatient message: " + safeText(coalesce(request.getMessage(), request.getTranscript(), ""), "No message");
    }

    private String callGroqJson(String prompt) throws Exception {
        var body = objectMapper.createObjectNode();
        body.put("model", groqModel);
        body.set("messages", objectMapper.createArrayNode().add(
                objectMapper.createObjectNode()
                        .put("role", "user")
                        .put("content", prompt)
        ));
        body.set("response_format", objectMapper.createObjectNode().put("type", "json_object"));
        body.put("temperature", 0.35);
        body.put("top_p", 0.9);
        body.put("max_completion_tokens", 1024);
        return callGroq(body);
    }

    private String callGroqText(String prompt) throws Exception {
        var body = objectMapper.createObjectNode();
        body.put("model", groqModel);
        body.set("messages", objectMapper.createArrayNode().add(
                objectMapper.createObjectNode()
                        .put("role", "user")
                        .put("content", prompt)
        ));
        body.put("temperature", 0.65);
        body.put("top_p", 0.95);
        body.put("max_completion_tokens", 768);
        return callGroq(body);
    }

    private String callGroq(JsonNode body) throws Exception {
        HttpRequest request = HttpRequest.newBuilder()
                .uri(URI.create("https://api.groq.com/openai/v1/chat/completions"))
                .timeout(Duration.ofSeconds(20))
                .header("Content-Type", "application/json")
                .header("Authorization", "Bearer " + groqApiKey)
                .POST(HttpRequest.BodyPublishers.ofString(objectMapper.writeValueAsString(body)))
                .build();

        HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString());
        if (response.statusCode() < 200 || response.statusCode() >= 300) {
            String bodySnippet = response.body() == null ? "" : response.body().substring(0, Math.min(response.body().length(), 240));
            throw new IllegalStateException("Groq call failed with HTTP " + response.statusCode() + ": " + bodySnippet);
        }

        JsonNode root = objectMapper.readTree(response.body());
        JsonNode choices = root.path("choices");
        if (!choices.isArray() || choices.isEmpty()) {
            throw new IllegalStateException("Groq response was empty");
        }
        JsonNode message = choices.get(0).path("message");
        if (message.isMissingNode()) {
            throw new IllegalStateException("Groq response message missing");
        }
        String content = message.path("content").asText("");
        if (content.isBlank()) {
            throw new IllegalStateException("Groq response content missing");
        }
        return content;
    }

    private String buildDoctorAssistantReply(
            DoctorConsultationResponse consultation,
            String latestDoctorUtterance,
            List<String> diagnoses,
            List<AgentMedicationSuggestion> medications,
            List<String> tests,
            List<String> historyHighlights) {
        String normalizedLatest = safeText(latestDoctorUtterance, "").toLowerCase(Locale.ROOT);
        String patientName = safeText(consultation.getPatientName(), "the patient");
        String age = safeText(consultation.getAge() != null ? String.valueOf(consultation.getAge()) : null, "not recorded");
        String gender = safeText(consultation.getGender(), "not recorded");
        String complaint = safeText(consultation.getChiefComplaint(), "not recorded");
        String allergies = safeText(consultation.getAllergies(), "none recorded");
        String queueStatus = safeText(consultation.getQueueStatus(), "not recorded");
        String queueNumber = safeText(consultation.getQueueNumber() != null ? String.valueOf(consultation.getQueueNumber()) : null, "not recorded");
        String registration = safeText(consultation.getPatientId(), "not recorded");

        if (normalizedLatest.matches(".*\\b(hi|hello|hey|good morning|good afternoon|good evening)\\b.*")) {
            return "Hello doctor. I am here and ready. Ask me about the patient or anything else you need during the consultation.";
        }
        if (normalizedLatest.contains("again") || normalizedLatest.contains("repeat") || normalizedLatest.contains("recap") || normalizedLatest.contains("once more")) {
            if (normalizedLatest.contains("history")) {
                return historyHighlights.isEmpty()
                        ? "There are no previous completed visits recorded for this patient."
                        : "Repeating the history: " + String.join(" | ", historyHighlights) + ".";
            }
            return "Repeating the patient summary: " + patientName + ", " + age + " year old, " + gender + ". Current complaint: " + complaint + ". Allergies: " + allergies + ". Vitals: " + buildVitalsSummary(consultation) + ".";
        }
        if (normalizedLatest.contains("wrong") || normalizedLatest.contains("not working") || normalizedLatest.contains("bad reply") || normalizedLatest.contains("fix this")) {
            return "You are right, that response was not specific enough. Ask me the exact patient detail or decision you want, and I will answer it directly from the consultation context.";
        }
        if (normalizedLatest.matches(".*\\b(how are you|how are you doing|how's it going)\\b.*")) {
            return "I am ready and focused. We can go through the patient, history, medicines, tests, or next steps whenever you want.";
        }
        if (normalizedLatest.matches(".*\\b(thanks|thank you)\\b.*")) {
            return "You are welcome. I am here if you want to continue with the case.";
        }
        if ((normalizedLatest.contains("your name") || normalizedLatest.contains("who are you")) && !normalizedLatest.contains("patient")) {
            return "I am your consultation copilot. I can talk normally, summarize the patient, recall history, and suggest draft clinical next steps.";
        }
        if (normalizedLatest.contains("help") || normalizedLatest.contains("what can you do")) {
            return "I can talk normally with you, summarize the patient, explain history, review vitals, suggest draft medicines or tests, and help you think through next steps.";
        }
        if (normalizedLatest.contains("today's date") || normalizedLatest.contains("todays date") || normalizedLatest.contains("what is today's date") || normalizedLatest.contains("what's today's date")) {
            return "Today's date is " + LocalDate.now().format(DateTimeFormatter.ofPattern("MMMM d, yyyy")) + ".";
        }
        if (normalizedLatest.contains("time right now") || normalizedLatest.contains("current time") || normalizedLatest.contains("what time is it") || normalizedLatest.contains("what's the time")) {
            return "The current time is " + LocalTime.now().format(DateTimeFormatter.ofPattern("h:mm a")) + ".";
        }
        if (normalizedLatest.contains("patient name") || normalizedLatest.matches(".*\\bwho is the patient\\b.*")) {
            return "The patient is " + patientName + ".";
        }
        if ((normalizedLatest.contains("name") && normalizedLatest.contains("age")) || normalizedLatest.contains("give me the name and age")) {
            return "The patient is " + patientName + " and the age is " + age + ".";
        }
        if (normalizedLatest.contains("age")) {
            return "The patient's age is " + age + ".";
        }
        if (normalizedLatest.contains("gender") || normalizedLatest.contains("sex")) {
            return "The patient's gender is " + gender + ".";
        }
        if (normalizedLatest.contains("status")) {
            return "The patient is currently in consultation. Queue status is " + queueStatus + ", and the chief complaint is " + complaint + ".";
        }
        if (normalizedLatest.contains("queue")) {
            return "The patient is in queue position " + queueNumber + " with queue status " + queueStatus + ".";
        }
        if (normalizedLatest.contains("reg") || normalizedLatest.contains("registration")) {
            return "The registration reference is " + registration + ".";
        }
        if (normalizedLatest.matches(".*\\btell me about the patient\\b.*") || normalizedLatest.contains("patient summary") || normalizedLatest.contains("summarize patient")) {
            return "The patient is " + patientName + ", " + age + " year old, " + gender + ". Current complaint: " + complaint + ". Allergies: " + allergies + ".";
        }
        if (normalizedLatest.contains("history") || normalizedLatest.contains("previous") || normalizedLatest.contains("past")) {
            return historyHighlights.isEmpty()
                    ? "There are no previous completed visits recorded for this patient."
                    : "Patient history summary: " + String.join(" | ", historyHighlights) + ".";
        }
        if (normalizedLatest.contains("allerg")) {
            return "Recorded allergies: " + allergies + ".";
        }
        if (normalizedLatest.contains("vital") || normalizedLatest.contains("bp") || normalizedLatest.contains("blood pressure") || normalizedLatest.contains("pulse") || normalizedLatest.contains("oxygen") || normalizedLatest.contains("spo2") || normalizedLatest.contains("temperature")) {
            return "Current vitals summary: " + buildVitalsSummary(consultation) + ".";
        }
        if (normalizedLatest.contains("full summary") || normalizedLatest.contains("overall summary") || normalizedLatest.contains("case summary")) {
            String diagnosisLine = diagnoses.isEmpty() ? "No diagnosis direction is drafted yet." : "Current diagnosis direction: " + String.join(", ", diagnoses) + ".";
            String medicineLine = medications.isEmpty()
                    ? "No medicines are drafted yet."
                    : "Draft medicines: " + medications.stream().map(item -> safeText(item.getName(), "Medicine")).collect(Collectors.joining(", ")) + ".";
            return "Summary: " + patientName + ", " + age + " year old, " + gender + ", currently in consultation for " + complaint + ". Allergies: " + allergies + ". " + diagnosisLine + " " + medicineLine;
        }
        if (normalizedLatest.contains("medicine") || normalizedLatest.contains("medication") || normalizedLatest.contains("drug") || normalizedLatest.contains("prescription")) {
            return medications.isEmpty()
                    ? "There are no medicines drafted yet for this consultation."
                    : "Current draft medicines: " + medications.stream()
                    .map(item -> {
                        String details = joinMedicationDetails(item.getDosage(), item.getFrequency(), item.getDuration());
                        return safeText(item.getName(), "Medicine") + (details.isBlank() ? "" : " (" + details + ")");
                    })
                    .collect(Collectors.joining(", ")) + ".";
        }
        if (normalizedLatest.contains("paracetamol")
                || normalizedLatest.contains("acetaminophen")
                || normalizedLatest.contains("is it okay")
                || normalizedLatest.contains("is that okay")
                || normalizedLatest.contains("is it safe")
                || normalizedLatest.contains("can i give")
                || normalizedLatest.contains("can we give")) {
            String complaintLower = safeText(consultation.getChiefComplaint(), "the current illness").toLowerCase(Locale.ROOT);
            if (complaintLower.contains("malaria")) {
                return "Paracetamol can be reasonable for fever or body ache relief in malaria if there is no contraindication, but it is only supportive care. The main treatment should still be the appropriate antimalarial regimen after confirming type and severity.";
            }
            if (complaintLower.contains("fever")) {
                return "Paracetamol is usually reasonable for symptomatic fever relief if there is no allergy, liver concern, overdose risk, or other contraindication. It helps the symptom, not the underlying cause.";
            }
            return "That medicine may be reasonable depending on the diagnosis, allergies, comorbidities, and current vitals. I would confirm the indication and contraindications before using it.";
        }
        if (normalizedLatest.contains("test") || normalizedLatest.contains("lab") || normalizedLatest.contains("investigation")) {
            return tests.isEmpty()
                    ? "No lab or test suggestions are currently drafted."
                    : "Suggested tests: " + String.join(", ", tests) + ".";
        }
        if (normalizedLatest.contains("issue") || normalizedLatest.contains("problem") || normalizedLatest.contains("complaint")) {
            return "The current patient issue is " + safeText(consultation.getChiefComplaint(), "not recorded")
                    + ". Working diagnosis direction: " + String.join(", ", diagnoses) + ".";
        }
        if (normalizedLatest.contains("diagnosis") || normalizedLatest.contains("what do you think")) {
            return diagnoses.isEmpty()
                    ? "I do not have a confident diagnosis direction yet. A closer clinical assessment is needed."
                    : "My current diagnosis direction is: " + String.join(", ", diagnoses) + ".";
        }
        if (normalizedLatest.contains("why") && normalizedLatest.contains("patient")) {
            return "Based on the current consultation context, the key concern is " + complaint + ". If you want, I can break down likely causes, red flags, or immediate next steps.";
        }
        if (normalizedLatest.contains("should i") || normalizedLatest.contains("do you suggest") || normalizedLatest.contains("would you recommend")) {
            String medicineLine = medications.isEmpty() ? "No medicine draft is ready yet." : "There is already a draft medicine plan available.";
            return "My suggestion is to first confirm the current complaint severity, allergies, and vitals, then decide on supportive care versus condition-specific treatment. " + medicineLine;
        }
        if (normalizedLatest.contains("next") || normalizedLatest.contains("what should we do") || normalizedLatest.contains("what now") || normalizedLatest.contains("plan")) {
            String medicineLine = medications.isEmpty()
                    ? "No medicines are drafted yet."
                    : "Draft medicines are ready.";
            String testLine = tests.isEmpty()
                    ? "No specific tests are drafted."
                    : "Possible tests: " + String.join(", ", tests) + ".";
            return "Next step: confirm the complaint timeline, review vitals and allergies, then decide whether supportive treatment is enough or whether further workup is needed. "
                    + medicineLine + " " + testLine;
        }
        return null;
    }

    private boolean isDirectPatientDataIntent(String text) {
        String normalized = safeText(text, "").toLowerCase(Locale.ROOT);
        return normalized.contains("patient")
                || normalized.contains("again")
                || normalized.contains("repeat")
                || normalized.contains("recap")
                || normalized.contains("once more")
                || normalized.contains("brief")
                || normalized.contains("tell me again")
                || normalized.contains("history")
                || normalized.contains("allerg")
                || normalized.contains("vital")
                || normalized.contains("bp")
                || normalized.contains("blood pressure")
                || normalized.contains("pulse")
                || normalized.contains("oxygen")
                || normalized.contains("spo2")
                || normalized.contains("temperature")
                || normalized.contains("queue")
                || normalized.contains("registration")
                || normalized.contains("reg ")
                || normalized.contains("complaint")
                || normalized.contains("issue")
                || normalized.contains("problem")
                || normalized.contains("medicine")
                || normalized.contains("medication")
                || normalized.contains("prescription")
                || normalized.contains("drug")
                || normalized.contains("paracetamol")
                || normalized.contains("acetaminophen")
                || normalized.contains("diagnosis")
                || normalized.contains("summary")
                || normalized.contains("name")
                || normalized.contains("age")
                || normalized.contains("gender")
                || normalized.contains("sex")
                || normalized.contains("status");
    }

    private String joinMedicationDetails(String... values) {
        return java.util.Arrays.stream(values)
                .filter(this::hasText)
                .collect(Collectors.joining(" · "));
    }

    private DoctorAgentResponse parseDoctorAgentResponse(String rawText, DoctorAgentResponse fallback, String latestDoctorUtterance) throws Exception {
        JsonNode json = objectMapper.readTree(extractJson(rawText));
        String agentReply = json.path("agentReply").asText("").trim();
        DoctorAgentResponse safeFallback = fallback != null ? fallback : DoctorAgentResponse.builder()
                .patientBrief("")
                .symptomSummary("")
                .diagnosisSuggestions(List.of())
                .prescriptionSuggestions(List.of())
                .suggestedTests(List.of())
                .historyHighlights(List.of())
                .aiSuggestions(List.of())
                .agentReply("")
                .disclaimer(DEFAULT_DISCLAIMER)
                .build();
        if (agentReply.isBlank()) {
            agentReply = salvageAgentReply(rawText, safeFallback, latestDoctorUtterance);
        }
        return DoctorAgentResponse.builder()
                .patientBrief(coalesce(json.path("patientBrief").asText(""), safeFallback.getPatientBrief(), ""))
                .symptomSummary(coalesce(json.path("symptomSummary").asText(""), safeFallback.getSymptomSummary(), ""))
                .diagnosisSuggestions(preferList(readStringList(json.path("diagnosisSuggestions")), safeFallback.getDiagnosisSuggestions()))
                .prescriptionSuggestions(preferMedicationList(readMedicationList(json.path("prescriptionSuggestions")), safeFallback.getPrescriptionSuggestions()))
                .suggestedTests(preferList(readStringList(json.path("suggestedTests")), safeFallback.getSuggestedTests()))
                .historyHighlights(preferList(readStringList(json.path("historyHighlights")), safeFallback.getHistoryHighlights()))
                .aiSuggestions(preferList(readStringList(json.path("aiSuggestions")), safeFallback.getAiSuggestions()))
                .agentReply(agentReply)
                .disclaimer(coalesce(json.path("disclaimer").asText(""), safeFallback.getDisclaimer(), DEFAULT_DISCLAIMER))
                .build();
    }

    private PatientAgentResponse parsePatientAgentResponse(String rawText) throws Exception {
        JsonNode json = objectMapper.readTree(extractJson(rawText));
        return PatientAgentResponse.builder()
                .reply(json.path("reply").asText(""))
                .quickActions(readStringList(json.path("quickActions")))
                .translatedLanguage(json.path("translatedLanguage").asText(""))
                .disclaimer(json.path("disclaimer").asText(""))
                .build();
    }

    private List<String> readStringList(JsonNode node) {
        if (!node.isArray()) {
            return List.of();
        }
        List<String> values = new ArrayList<>();
        node.forEach(item -> {
            String value = item.asText("").trim();
            if (!value.isBlank()) {
                values.add(value);
            }
        });
        return values;
    }

    private List<AgentMedicationSuggestion> readMedicationList(JsonNode node) {
        if (!node.isArray()) {
            return List.of();
        }
        List<AgentMedicationSuggestion> items = new ArrayList<>();
        node.forEach(item -> items.add(AgentMedicationSuggestion.builder()
                .name(item.path("name").asText(""))
                .dosage(item.path("dosage").asText(""))
                .frequency(item.path("frequency").asText(""))
                .duration(item.path("duration").asText(""))
                .instructions(item.path("instructions").asText(""))
                .build()));
        return items;
    }

    private String extractJson(String rawText) {
        int start = rawText.indexOf('{');
        int end = rawText.lastIndexOf('}');
        if (start < 0 || end <= start) {
            throw new IllegalArgumentException("JSON payload not found");
        }
        return rawText.substring(start, end + 1);
    }

    private List<String> guessDiagnoses(String transcript, String complaint) {
        String source = (safeText(transcript, "") + " " + safeText(complaint, "")).toLowerCase(Locale.ROOT);
        List<String> guesses = new ArrayList<>();
        if (source.contains("cough") || source.contains("fever") || source.contains("cold")) {
            guesses.add("Upper respiratory tract infection");
        }
        if (source.contains("headache") || source.contains("migraine")) {
            guesses.add("Acute headache evaluation");
        }
        if (source.contains("stomach") || source.contains("gas") || source.contains("vomit")) {
            guesses.add("Gastritis or gastroenteritis");
        }
        if (source.contains("sugar") || source.contains("diabetes")) {
            guesses.add("Diabetes follow-up");
        }
        if (guesses.isEmpty()) {
            guesses.add("General clinical assessment required");
        }
        return guesses;
    }

    private List<AgentMedicationSuggestion> guessMedicines(String transcript, String complaint) {
        String source = (safeText(transcript, "") + " " + safeText(complaint, "")).toLowerCase(Locale.ROOT);
        List<AgentMedicationSuggestion> suggestions = new ArrayList<>();
        if (source.contains("malaria")) {
            suggestions.add(AgentMedicationSuggestion.builder()
                    .name("Antimalarial therapy")
                    .dosage("Per guideline")
                    .frequency("As advised")
                    .duration("Full course")
                    .instructions("Choose exact regimen only after confirming malaria type, severity, and local protocol.")
                    .build());
            suggestions.add(AgentMedicationSuggestion.builder()
                    .name("Paracetamol")
                    .dosage("500 mg")
                    .frequency("SOS for fever")
                    .duration("Short course")
                    .instructions("Useful for symptomatic fever relief if no contraindication; not a substitute for antimalarial therapy.")
                    .build());
        }
        if (source.contains("fever") || source.contains("body pain")) {
            suggestions.add(AgentMedicationSuggestion.builder()
                    .name("Paracetamol")
                    .dosage("500 mg")
                    .frequency("SOS / as advised")
                    .duration("3 days")
                    .instructions("Use only if no contraindication and doctor confirms.")
                    .build());
        }
        if (source.contains("cough") || source.contains("cold")) {
            suggestions.add(AgentMedicationSuggestion.builder()
                    .name("Symptomatic cough relief")
                    .dosage("As advised")
                    .frequency("Twice daily")
                    .duration("5 days")
                    .instructions("Select exact formulation after examination and allergy review.")
                    .build());
        }
        if (suggestions.isEmpty()) {
            suggestions.add(AgentMedicationSuggestion.builder()
                    .name("Supportive care")
                    .dosage("As advised")
                    .frequency("Per doctor review")
                    .duration("Short course")
                    .instructions("Medication draft pending doctor confirmation.")
                    .build());
        }
        return suggestions;
    }

    private List<String> guessTests(String transcript, String complaint) {
        String source = (safeText(transcript, "") + " " + safeText(complaint, "")).toLowerCase(Locale.ROOT);
        List<String> tests = new ArrayList<>();
        if (source.contains("fever")) {
            tests.add("CBC if clinically indicated");
        }
        if (source.contains("sugar") || source.contains("diabetes")) {
            tests.add("Blood glucose review");
        }
        if (source.contains("pressure") || source.contains("hypertension")) {
            tests.add("Blood pressure trend review");
        }
        return tests;
    }

    private boolean isAnalysisIntent(String text) {
        String normalized = safeText(text, "").toLowerCase(Locale.ROOT);
        return normalized.contains("analysis")
                || normalized.contains("diagnosis")
                || normalized.contains("assess")
                || normalized.contains("prescription")
                || normalized.contains("medicine")
                || normalized.contains("medication")
                || normalized.contains("treatment")
                || normalized.contains("test")
                || normalized.contains("lab")
                || normalized.contains("report")
                || normalized.contains("plan")
                || normalized.contains("clinical summary");
    }

    private String summarizeHistory(ConsultationHistoryItemResponse item) {
        String title = safeText(item.getTitle(), "Consultation");
        String date = item.getConsultationDate() != null ? item.getConsultationDate().toLocalDate().toString() : "Recent";
        return date + ": " + title;
    }

    private String buildSymptomSummary(String transcript, String complaint) {
        String source = coalesce(transcript, complaint, "No spoken symptoms recorded yet.");
        return source.length() > 260 ? source.substring(0, 260).trim() + "..." : source;
    }

    private AgentMedicationSuggestion mapMedicationSuggestion(ConsultationMedicationResponse item) {
        return AgentMedicationSuggestion.builder()
                .name(item.getName())
                .dosage(item.getDosage())
                .frequency(item.getFrequency())
                .duration(item.getDuration())
                .instructions("")
                .build();
    }

    private String join(List<String> values) {
        if (values == null || values.isEmpty()) {
            return "None";
        }
        return values.stream().filter(this::hasText).collect(Collectors.joining(", "));
    }

    private String joinMedicationNames(List<ConsultationMedicationResponse> items) {
        if (items == null || items.isEmpty()) {
            return "None";
        }
        return items.stream()
                .map(ConsultationMedicationResponse::getName)
                .filter(this::hasText)
                .collect(Collectors.joining(", "));
    }

    private String joinHistory(List<ConsultationHistoryItemResponse> items) {
        if (items == null || items.isEmpty()) {
            return "None";
        }
        return items.stream().limit(5).map(this::summarizeHistory).collect(Collectors.joining(" | "));
    }

    private String buildVitalsSummary(DoctorConsultationResponse consultation) {
        if (consultation.getVitals() == null) {
            return "Not recorded";
        }
        return "pulse " + safeText(consultation.getVitals().getHeartRate() != null ? String.valueOf(consultation.getVitals().getHeartRate()) : null, "not recorded")
                + ", blood pressure "
                + safeText(consultation.getVitals().getSystolicBp() != null ? String.valueOf(consultation.getVitals().getSystolicBp()) : null, "not recorded")
                + " over "
                + safeText(consultation.getVitals().getDiastolicBp() != null ? String.valueOf(consultation.getVitals().getDiastolicBp()) : null, "not recorded")
                + ", temperature "
                + safeText(consultation.getVitals().getTemperatureF() != null ? String.valueOf(consultation.getVitals().getTemperatureF()) : null, "not recorded")
                + ", oxygen saturation "
                + safeText(consultation.getVitals().getOxygenSaturation() != null ? String.valueOf(consultation.getVitals().getOxygenSaturation()) : null, "not recorded");
    }

    private String salvageAgentReply(String rawText, DoctorAgentResponse fallback, String latestDoctorUtterance) {
        String trimmed = safeText(rawText, "").trim();
        if (!trimmed.isBlank()) {
            String withoutJsonFence = trimmed
                    .replace("```json", "")
                    .replace("```", "")
                    .trim();
            if (!withoutJsonFence.startsWith("{")) {
                return withoutJsonFence.length() > 420 ? withoutJsonFence.substring(0, 420).trim() : withoutJsonFence;
            }
        }
        String normalizedLatest = safeText(latestDoctorUtterance, "").toLowerCase(Locale.ROOT);
        if (normalizedLatest.matches(".*\\b(hi|hello|hey|good morning|good afternoon|good evening)\\b.*")) {
            return "Hello doctor. I am listening. Ask me anything about the patient, history, symptoms, medicines, or next steps.";
        }
        return fallback != null ? fallback.getAgentReply() : "I am ready to help. Ask me about the case or your general query.";
    }

    private List<String> preferList(List<String> primary, List<String> fallback) {
        return primary == null || primary.isEmpty() ? (fallback == null ? List.of() : fallback) : primary;
    }

    private List<AgentMedicationSuggestion> preferMedicationList(List<AgentMedicationSuggestion> primary, List<AgentMedicationSuggestion> fallback) {
        return primary == null || primary.isEmpty() ? (fallback == null ? List.of() : fallback) : primary;
    }

    private boolean hasText(String value) {
        return value != null && !value.isBlank();
    }

    private boolean isBlank(String value) {
        return !hasText(value);
    }

    private String safeText(String value, String fallback) {
        return hasText(value) ? value.trim() : fallback;
    }

    private String coalesce(String first, String second, String fallback) {
        if (hasText(first)) return first.trim();
        if (hasText(second)) return second.trim();
        return fallback == null ? "" : fallback;
    }

    private String resolveLanguage(String language) {
        if (language == null || language.isBlank()) {
            return "English";
        }
        return switch (language.trim().toLowerCase(Locale.ROOT)) {
            case "hi", "hindi" -> "Hindi";
            case "mr", "marathi" -> "Marathi";
            case "ta", "tamil" -> "Tamil";
            case "te", "telugu" -> "Telugu";
            default -> language;
        };
    }

    /**
     * General agent endpoint - works without patient context
     * Answers general medical and non-medical questions
     */
    public DoctorAgentResponse runGeneralAgent(String doctorId, String hospitalId, AgentChatRequest request) {
        AgentChatRequest resolvedRequest = request != null ? request : new AgentChatRequest();
        String latestUtterance = coalesce(resolvedRequest.getMessage(), resolvedRequest.getTranscript(), "");
        
        if (groqApiKey == null || groqApiKey.isBlank()) {
            return DoctorAgentResponse.builder()
                    .patientBrief("General Query Mode")
                    .symptomSummary("")
                    .diagnosisSuggestions(List.of())
                    .prescriptionSuggestions(List.of())
                    .suggestedTests(List.of())
                    .historyHighlights(List.of())
                    .aiSuggestions(List.of())
                    .agentReply("Live AI replies are unavailable. Please check your Groq API configuration.")
                    .liveModelUsed(false)
                    .build();
        }

        try {
            // Build a general query prompt without patient context
            String prompt = buildGeneralQueryPrompt(latestUtterance, resolvedRequest.getLanguage());
            String responseText = callGroqText(prompt);
            
            return DoctorAgentResponse.builder()
                    .patientBrief("General Query Mode")
                    .symptomSummary("")
                    .diagnosisSuggestions(List.of())
                    .prescriptionSuggestions(List.of())
                    .suggestedTests(List.of())
                    .historyHighlights(List.of())
                    .aiSuggestions(List.of())
                    .agentReply(salvageAgentReply(responseText, null, latestUtterance))
                    .liveModelUsed(true)
                    .build();
        } catch (Exception e) {
            log.error("Error running general agent: {}", e.getMessage(), e);
            return DoctorAgentResponse.builder()
                    .patientBrief("General Query Mode")
                    .symptomSummary("")
                    .diagnosisSuggestions(List.of())
                    .prescriptionSuggestions(List.of())
                    .suggestedTests(List.of())
                    .historyHighlights(List.of())
                    .aiSuggestions(List.of())
                    .agentReply("I encountered an error processing your query: " + e.getMessage())
                    .liveModelUsed(false)
                    .build();
        }
    }

    private String buildGeneralQueryPrompt(String userQuery, String language) {
        String lang = resolveLanguage(language);
        return String.format("""
                You are a helpful medical AI assistant. Answer the following question clearly and concisely.
                The question may be about medical topics OR general non-medical topics.
                Respond in %s.
                
                Question: %s
                
                Provide a helpful, accurate answer. If it's a medical question, include a disclaimer that professional consultation is advised.
                """, lang, userQuery);
    }
}
