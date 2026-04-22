package com.ctpl.mediassist.modules.agent.service;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.HashMap;
import java.util.Map;

/**
 * Text-To-Speech Service Integration with Piper
 * Supports multiple languages: English, Hindi, Marathi
 */
@Service
@Slf4j
@RequiredArgsConstructor
public class TTSService {

    @Value("${app.tts.enabled:false}")
    private boolean ttsEnabled;

    @Value("${app.tts.provider:piper}")
    private String ttsProvider;

    @Value("${app.tts.piper.url:http://localhost:5555}")
    private String piperBaseUrl;

    @Value("${app.tts.piper.timeout:10}")
    private int ttsTimeout;

    private final HttpClient httpClient = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(10))
            .build();

    /**
     * Supported languages for TTS
     */
    public enum Language {
        ENGLISH("en", "English"),
        HINDI("hi", "हिंदी"),
        MARATHI("mr", "मराठी");

        private final String code;
        private final String name;

        Language(String code, String name) {
            this.code = code;
            this.name = name;
        }

        public String getCode() {
            return code;
        }

        public String getName() {
            return name;
        }

        public static Language fromCode(String code) {
            for (Language lang : Language.values()) {
                if (lang.code.equalsIgnoreCase(code)) {
                    return lang;
                }
            }
            return ENGLISH;
        }
    }

    /**
     * Check if TTS service is available
     */
    public boolean isAvailable() {
        if (!ttsEnabled) {
            log.debug("TTS service is disabled");
            return false;
        }

        try {
            HttpRequest request = HttpRequest.newBuilder()
                    .uri(URI.create(piperBaseUrl + "/health"))
                    .timeout(Duration.ofSeconds(5))
                    .GET()
                    .build();

            HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString());
            return response.statusCode() == 200;
        } catch (Exception e) {
            log.warn("TTS service health check failed: {}", e.getMessage());
            return false;
        }
    }

    /**
     * Get supported languages
     */
    public Map<String, String> getSupportedLanguages() {
        Map<String, String> languages = new HashMap<>();
        for (Language lang : Language.values()) {
            languages.put(lang.getCode(), lang.getName());
        }
        return languages;
    }

    /**
     * Convert text to speech
     * 
     * @param text The text to convert
     * @param languageCode The language code (en, hi, mr)
     * @return Base64 encoded audio data or null if TTS is unavailable
     */
    public byte[] textToSpeech(String text, String languageCode) {
        if (!ttsEnabled) {
            log.debug("TTS is disabled");
            return null;
        }

        if (text == null || text.trim().isEmpty()) {
            log.warn("Empty text provided for TTS");
            return null;
        }

        Language language = Language.fromCode(languageCode);
        String trimmedText = text.trim();
        
        try {
            log.info("Converting text to speech: language={}, textLength={}", language.getCode(), trimmedText.length());

            // Create request payload
            String payload = String.format(
                    "{\"text\":\"%s\",\"language\":\"%s\"}",
                    escapeJson(trimmedText.substring(0, Math.min(trimmedText.length(), 5000))),
                    language.getCode()
            );

            HttpRequest request = HttpRequest.newBuilder()
                    .uri(URI.create(piperBaseUrl + "/api/tts/synthesize"))
                    .timeout(Duration.ofSeconds(ttsTimeout))
                    .header("Content-Type", "application/json")
                    .POST(HttpRequest.BodyPublishers.ofString(payload))
                    .build();

            HttpResponse<byte[]> response = httpClient.send(request, HttpResponse.BodyHandlers.ofByteArray());

            if (response.statusCode() == 200) {
                log.info("Successfully generated speech for language: {}", language.getCode());
                return response.body();
            } else {
                log.warn("TTS service returned status: {}", response.statusCode());
                return null;
            }

        } catch (Exception e) {
            log.error("Error converting text to speech: {}", e.getMessage(), e);
            return null;
        }
    }

    /**
     * Get TTS service status
     */
    public Map<String, Object> getStatus() {
        Map<String, Object> status = new HashMap<>();
        status.put("enabled", ttsEnabled);
        status.put("provider", ttsProvider);
        status.put("available", isAvailable());
        
        if (ttsEnabled) {
            status.put("languages", getSupportedLanguages());
        }
        
        return status;
    }

    /**
     * Escape JSON string
     */
    private String escapeJson(String text) {
        if (text == null) {
            return "";
        }
        return text
                .replace("\\", "\\\\")
                .replace("\"", "\\\"")
                .replace("\b", "\\b")
                .replace("\f", "\\f")
                .replace("\n", "\\n")
                .replace("\r", "\\r")
                .replace("\t", "\\t");
    }

    /**
     * Validate language code
     */
    public boolean isLanguageSupported(String languageCode) {
        if (languageCode == null || languageCode.trim().isEmpty()) {
            return true;
        }
        String normalized = languageCode.trim().toLowerCase();
        return normalized.equals("en")
                || normalized.equals("hi")
                || normalized.equals("mr");
    }
}
