package com.ctpl.mediassist.websocket;

import java.net.URI;
import java.net.http.HttpClient;
import java.nio.ByteBuffer;
import java.time.Duration;
import java.util.Map;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.ConcurrentHashMap;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import org.springframework.web.socket.BinaryMessage;
import org.springframework.web.socket.CloseStatus;
import org.springframework.web.socket.TextMessage;
import org.springframework.web.socket.WebSocketSession;
import org.springframework.web.socket.handler.TextWebSocketHandler;

import lombok.extern.slf4j.Slf4j;

@Slf4j
@Component
public class TTSWebSocketHandler extends TextWebSocketHandler {

    @Value("${app.tts.piper.url}")
    private String ttsUrl;

    private final HttpClient httpClient = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(2))
            .build();

    private final Map<String, java.net.http.WebSocket> piperSockets = new ConcurrentHashMap<>();
    private final Map<String, CompletableFuture<java.net.http.WebSocket>> pendingConnections = new ConcurrentHashMap<>();

    @Override
    public void afterConnectionEstablished(WebSocketSession clientSession) {
        ensurePiperSocket(clientSession)
                .exceptionally(error -> {
                    log.warn("Piper preconnect failed for session {}", clientSession.getId(), error);
                    return null;
                });
    }

    @Override
    public void afterConnectionClosed(WebSocketSession clientSession, CloseStatus status) {
        closePiperSocket(clientSession.getId());
    }

    @Override
    public void handleTransportError(WebSocketSession clientSession, Throwable exception) {
        log.warn("Client WebSocket transport error for session {}", clientSession.getId(), exception);
        closePiperSocket(clientSession.getId());
    }

    @Override
    protected void handleTextMessage(WebSocketSession clientSession, TextMessage message) {
        String sessionId = clientSession.getId();
        String payload = message.getPayload();

        try {
            ensurePiperSocket(clientSession)
                    .thenAccept(piperSocket -> piperSocket.sendText(payload, true))
                    .exceptionally(error -> {
                        log.error("Failed to send payload to Piper for session {}", sessionId, error);
                        closeClientQuietly(clientSession);
                        return null;
                    });
        } catch (Exception e) {
            log.error("TTS streaming failed for session {}", sessionId, e);
            closeClientQuietly(clientSession);
        }
    }

    private CompletableFuture<java.net.http.WebSocket> ensurePiperSocket(WebSocketSession clientSession) {
        String sessionId = clientSession.getId();
        java.net.http.WebSocket existing = piperSockets.get(sessionId);
        if (existing != null && !existing.isOutputClosed()) {
            return CompletableFuture.completedFuture(existing);
        }

        return pendingConnections.computeIfAbsent(sessionId, ignored -> connectToPiper(clientSession));
    }

    private CompletableFuture<java.net.http.WebSocket> connectToPiper(WebSocketSession clientSession) {
        String sessionId = clientSession.getId();
        String wsUrl = ttsUrl.replace("http", "ws") + "/tts-stream";

        log.info("Connecting to Piper WebSocket for client session {}: {}", sessionId, wsUrl);

        return httpClient
                .newWebSocketBuilder()
                .connectTimeout(Duration.ofSeconds(2))
                .buildAsync(URI.create(wsUrl), new java.net.http.WebSocket.Listener() {

                    @Override
                    public void onOpen(java.net.http.WebSocket webSocket) {
                        log.info("Connected to Piper for client session {}", sessionId);
                        piperSockets.put(sessionId, webSocket);
                        pendingConnections.remove(sessionId);
                        webSocket.request(1);
                    }

                    @Override
                    public java.util.concurrent.CompletionStage<?> onBinary(
                            java.net.http.WebSocket webSocket,
                            ByteBuffer data,
                            boolean last) {

                        try {
                            byte[] bytes = new byte[data.remaining()];
                            data.get(bytes);

                            synchronized (clientSession) {
                                if (clientSession.isOpen()) {
                                    clientSession.sendMessage(new BinaryMessage(bytes));
                                }
                            }
                        } catch (Exception e) {
                            log.error("Error forwarding binary data for session {}", sessionId, e);
                        }

                        webSocket.request(1);
                        return CompletableFuture.completedFuture(null);
                    }

                    @Override
                    public java.util.concurrent.CompletionStage<?> onText(
                            java.net.http.WebSocket webSocket,
                            CharSequence data,
                            boolean last) {

                        try {
                            synchronized (clientSession) {
                                if (clientSession.isOpen()) {
                                    clientSession.sendMessage(new TextMessage(data.toString()));
                                }
                            }
                        } catch (Exception e) {
                            log.error("Error forwarding text for session {}", sessionId, e);
                        }

                        webSocket.request(1);
                        return CompletableFuture.completedFuture(null);
                    }

                    @Override
                    public java.util.concurrent.CompletionStage<?> onClose(
                            java.net.http.WebSocket webSocket,
                            int statusCode,
                            String reason) {
                        log.info("Piper WebSocket closed for session {} ({}: {})", sessionId, statusCode, reason);
                        closePiperSocket(sessionId);
                        return CompletableFuture.completedFuture(null);
                    }

                    @Override
                    public void onError(java.net.http.WebSocket webSocket, Throwable error) {
                        log.error("Piper WebSocket error for session {}", sessionId, error);
                        closePiperSocket(sessionId);
                        closeClientQuietly(clientSession);
                    }
                })
                .whenComplete((socket, error) -> {
                    if (error != null) {
                        pendingConnections.remove(sessionId);
                    }
                });
    }

    private void closePiperSocket(String sessionId) {
        pendingConnections.remove(sessionId);

        java.net.http.WebSocket socket = piperSockets.remove(sessionId);
        if (socket != null && !socket.isOutputClosed()) {
            try {
                socket.sendClose(java.net.http.WebSocket.NORMAL_CLOSURE, "Client session closed");
            } catch (Exception e) {
                log.debug("Failed to close Piper socket for session {}", sessionId, e);
            }
        }
    }

    private void closeClientQuietly(WebSocketSession clientSession) {
        try {
            if (clientSession.isOpen()) {
                clientSession.close(CloseStatus.SERVER_ERROR);
            }
        } catch (Exception ignored) {
        }
    }
}
