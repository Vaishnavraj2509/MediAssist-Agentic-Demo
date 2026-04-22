package com.ctpl.mediassist.modules.agent.controller;

import java.util.HashMap;
import java.util.Map;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.CrossOrigin;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.ctpl.mediassist.modules.agent.dto.TTSRequest;
import com.ctpl.mediassist.modules.agent.service.TTSService;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;

/**
 * REST Controller for Text-To-Speech Services
 * Provides endpoints for converting text to speech in multiple languages
 */
@RestController
@RequestMapping("/tts")
@RequiredArgsConstructor
@Slf4j
@CrossOrigin(originPatterns = {"http://localhost:*", "http://127.0.0.1:*"})
public class TTSController {

    private final TTSService ttsService;

    /**
     * Get TTS service status and supported languages
     */
    @GetMapping("/status")
    public ResponseEntity<Map<String, Object>> getStatus() {
        try {
            Map<String, Object> status = ttsService.getStatus();
            return ResponseEntity.ok(status);
        } catch (Exception e) {
            log.error("Error getting TTS status: {}", e.getMessage(), e);
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
                    .body(Map.of("error", "Failed to get TTS status"));
        }
    }

    /**
     * Get supported languages
     */
    @GetMapping("/languages")
    public ResponseEntity<Map<String, Object>> getSupportedLanguages() {
        try {
            Map<String, Object> response = new HashMap<>();
            response.put("supported_languages", ttsService.getSupportedLanguages());
            response.put("status", "success");
            return ResponseEntity.ok(response);
        } catch (Exception e) {
            log.error("Error getting supported languages: {}", e.getMessage(), e);
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
                    .body(Map.of("error", "Failed to get supported languages"));
        }
    }

    /**
     * Convert text to speech
     * 
     * Request body:
     * {
     *   "text": "Text to convert",
     *   "language": "en|hi|mr"
     * }
     */
    @PostMapping("/synthesize")
    public ResponseEntity<Map<String, Object>> synthesizeSpeech(@RequestBody TTSRequest request) {
        try {
            // Validate input
            if (request == null || request.getText() == null || request.getText().trim().isEmpty()) {
                return ResponseEntity.badRequest()
                        .body(Map.of("error", "Text is required"));
            }

            String language = normalizeLanguage(request.getLanguage());
            String format = normalizeFormat(request.getFormat());

            // Validate language
            if (!ttsService.isLanguageSupported(language)) {
                return ResponseEntity.badRequest()
                        .body(Map.of(
                                "error", "Unsupported language: " + language,
                                "supported_languages", ttsService.getSupportedLanguages()
                        ));
            }

            // Check if TTS is available
            if (!ttsService.isAvailable()) {
                return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE)
                        .body(Map.of("error", "TTS service is currently unavailable"));
            }

            // Generate speech
            byte[] audioData = ttsService.textToSpeech(request.getText(), language);

            if (audioData == null) {
                return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
                        .body(Map.of("error", "Failed to generate speech"));
            }

            // Encode to base64
            String base64Audio = java.util.Base64.getEncoder().encodeToString(audioData);

            Map<String, Object> response = new HashMap<>();
            response.put("status", "success");
            response.put("language", language);
            response.put("audio", base64Audio);
            response.put("format", format);

            return ResponseEntity.ok(response);

        } catch (Exception e) {
            log.error("Error synthesizing speech: {}", e.getMessage(), e);
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
                    .body(Map.of("error", "Internal server error: " + e.getMessage()));
        }
    }

    /**
     * Health check endpoint for TTS service
     */
    @GetMapping("/health")
    public ResponseEntity<Map<String, Object>> health() {
        try {
            boolean available = ttsService.isAvailable();
            return ResponseEntity.ok(Map.of(
                    "status", available ? "healthy" : "unavailable",
                    "tts_available", available
            ));
        } catch (Exception e) {
            return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE)
                    .body(Map.of("status", "error", "message", e.getMessage()));
        }
    }

    private String normalizeLanguage(String language) {
        if (language == null || language.trim().isEmpty()) {
            return "en";
        }
        return language.trim().toLowerCase();
    }

    private String normalizeFormat(String format) {
        if (format == null || format.trim().isEmpty()) {
            return "wav";
        }
        return format.trim().toLowerCase();
    }
}
