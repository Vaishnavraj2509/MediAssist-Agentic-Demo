package com.ctpl.mediassist.config;

import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

import static org.assertj.core.api.Assertions.assertThat;

class GlobalExceptionHandlerTest {

    private final GlobalExceptionHandler handler = new GlobalExceptionHandler();

    @Test
    void handleIllegalStateUsesDefaultMessageWhenExceptionMessageIsNull() {
        var response = handler.handleIllegalState(new IllegalStateException());

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
        assertThat(response.getBody()).containsEntry("message", "Request cannot be processed");
    }

    @Test
    void handleIllegalArgumentReturnsProvidedMessage() {
        var response = handler.handleIllegalArgument(new IllegalArgumentException("Bad input"));

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
        assertThat(response.getBody()).containsEntry("message", "Bad input");
    }

    @Test
    void handleUnexpectedReturnsGenericServerMessage() {
        var response = handler.handleUnexpected(new RuntimeException("boom"));

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.INTERNAL_SERVER_ERROR);
        assertThat(response.getBody()).containsEntry("message", "Unexpected server error");
    }
}
