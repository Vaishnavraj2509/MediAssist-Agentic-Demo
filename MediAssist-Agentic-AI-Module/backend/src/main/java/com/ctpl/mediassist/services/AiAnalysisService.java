package com.ctpl.mediassist.services;

import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.List;
import java.util.Map;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;
import org.springframework.web.server.ResponseStatusException;

import com.ctpl.mediassist.modules.doctorMode.dto.DoctorModeMedicineDto;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;

import lombok.RequiredArgsConstructor;

@Service
@RequiredArgsConstructor
public class AiAnalysisService {

    private static final Logger log = LoggerFactory.getLogger(AiAnalysisService.class);

    private final ObjectMapper objectMapper;
    private final HttpClient httpClient = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(10))
            .build();

    // ✅ GROQ CONFIG
    @Value("${app.ai.groq.api-key:}")
    private String groqApiKey;

    @Value("${app.ai.groq.model:llama3-8b-8192}")
    private String groqModel;

    public Map<String, Object> analyzeSymptoms(String symptomsText, String patientHistory) {
        return Map.of(
                "diagnosis", "Viral Fever - Influenza A",
                "confidence", 95,
                "symptoms_detected", List.of(
                        "High temperature 101.4 F",
                        "Mild throat congestion",
                        "Body ache"
                ),
                "prescription", List.of(
                        DoctorModeMedicineDto.builder()
                                .name("Paracetamol 650mg")
                                .dosage("1 tab")
                                .frequency("3x/day")
                                .duration("5 days")
                                .timing("After meals")
                                .instructions("Hydrate well during recovery")
                                .build(),
                        DoctorModeMedicineDto.builder()
                                .name("Cetirizine 10mg")
                                .dosage("1 tab")
                                .frequency("At night")
                                .duration("3 days")
                                .timing("Before sleep")
                                .instructions("Avoid driving if drowsy")
                                .build()
                ),
                "notes", "Rest, adequate hydration, avoid cold exposure, and follow up if fever persists beyond 5 days.",
                "sourceSymptoms", symptomsText,
                "historySummary", patientHistory
        );
    }

    public DoctorAssistantResult askDoctorAssistant(
            String question,
            String patientSummary,
            String patientHistory,
            List<String> conversationHistory
    ) {
        // ✅ Check API key
        if (!StringUtils.hasText(groqApiKey)) {
            return buildFallbackAssistant(question, patientSummary, patientHistory, conversationHistory);
        }

        try {
            String conversationSummary = summarizeConversation(conversationHistory);

            String prompt = """
                    You are MediAssist Doctor AI Assistant.
                    Support a licensed doctor during a live consultation like a calm, fast, highly competent clinical copilot.
                    Respond in concise plain text.
                    Sound polished, direct, and professional.

                    Patient context:
                    %s

                    Recent history:
                    %s

                    Conversation so far:
                    %s

                    Doctor question:
                    %s
                    """.formatted(patientSummary, patientHistory, conversationSummary, question);

            // ✅ GROQ REQUEST
            String payload = objectMapper.writeValueAsString(Map.of(
                    "model", groqModel,
                    "messages", List.of(
                            Map.of("role", "system", "content", "You are a professional doctor AI assistant."),
                            Map.of("role", "user", "content", prompt)
                    ),
                    "temperature", 0.4
            ));

            HttpRequest request = HttpRequest.newBuilder()
                    .uri(URI.create("https://api.groq.com/openai/v1/chat/completions"))
                    .timeout(Duration.ofSeconds(25))
                    .header("Authorization", "Bearer " + groqApiKey.trim())
                    .header("Content-Type", MediaType.APPLICATION_JSON_VALUE)
                    .POST(HttpRequest.BodyPublishers.ofString(payload))
                    .build();

            HttpResponse<String> response = httpClient
                    .send(request, HttpResponse.BodyHandlers.ofString());

            if (response.statusCode() < 200 || response.statusCode() >= 300) {
                log.warn("Groq request failed: {}", response.body());
                throw new ResponseStatusException(
                        HttpStatus.BAD_GATEWAY,
                        "Groq API failed. Check API key or model."
                );
            }

            String reply = extractGroqReply(response.body());

            if (!StringUtils.hasText(reply)) {
                throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "Empty AI response.");
            }

            return new DoctorAssistantResult(reply.trim(), "groq", groqModel, false);

        } catch (Exception e) {
            log.error("Groq request failed", e);
            throw new ResponseStatusException(
                    HttpStatus.BAD_GATEWAY,
                    "Unable to reach Groq API."
            );
        }
    }

    // ✅ GROQ RESPONSE PARSER
    private String extractGroqReply(String rawResponse) throws IOException {
        JsonNode root = objectMapper.readTree(rawResponse);
        JsonNode choices = root.path("choices");

        if (!choices.isArray() || choices.isEmpty()) {
            return null;
        }

        return choices.get(0)
                .path("message")
                .path("content")
                .asText(null);
    }

    private DoctorAssistantResult buildFallbackAssistant(
            String question,
            String patientSummary,
            String patientHistory,
            List<String> conversationHistory
    ) {
        String reply = """
                AI is not configured properly.
                Your question: "%s"
                Please check Groq API key configuration.
                """.formatted(question);

        return new DoctorAssistantResult(reply, "fallback", "none", true);
    }

    private String summarizeConversation(List<String> conversationHistory) {
        if (conversationHistory == null || conversationHistory.isEmpty()) {
            return "No earlier conversation.";
        }
        return String.join(" | ", conversationHistory);
    }

    public record DoctorAssistantResult(String reply, String provider, String model, boolean fallback) {
    }
}