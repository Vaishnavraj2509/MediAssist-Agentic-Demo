package com.ctpl.mediassist.modules.agent.dto;

/**
 * DTO for TTS (Text-To-Speech) request
 */
public class TTSRequest {
    
    /**
     * Text to convert to speech
     */
    private String text;
    
    /**
     * Language code (en, hi, mr)
     * Defaults to English if not specified
     */
    private String language;
    
    /**
     * Output format (wav, mp3)
     * Defaults to wav
     */
    private String format;

    public TTSRequest() {
    }

    public TTSRequest(String text, String language, String format) {
        this.text = text;
        this.language = language;
        this.format = format;
    }

    public static Builder builder() {
        return new Builder();
    }

    public String getText() {
        return text;
    }

    public void setText(String text) {
        this.text = text;
    }

    public String getLanguage() {
        return language;
    }

    public void setLanguage(String language) {
        this.language = language;
    }

    public String getFormat() {
        return format;
    }

    public void setFormat(String format) {
        this.format = format;
    }

    public static final class Builder {
        private String text;
        private String language;
        private String format;

        private Builder() {
        }

        public Builder text(String text) {
            this.text = text;
            return this;
        }

        public Builder language(String language) {
            this.language = language;
            return this;
        }

        public Builder format(String format) {
            this.format = format;
            return this;
        }

        public TTSRequest build() {
            return new TTSRequest(text, language, format);
        }
    }
}
