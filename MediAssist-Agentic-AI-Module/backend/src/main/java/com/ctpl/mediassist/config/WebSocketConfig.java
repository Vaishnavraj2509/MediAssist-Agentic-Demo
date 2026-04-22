package com.ctpl.mediassist.config;

import org.springframework.context.annotation.Configuration;
import org.springframework.web.socket.config.annotation.EnableWebSocket;
import org.springframework.web.socket.config.annotation.WebSocketConfigurer;
import org.springframework.web.socket.config.annotation.WebSocketHandlerRegistry;

import com.ctpl.mediassist.websocket.TTSWebSocketHandler;

@Configuration
@EnableWebSocket
public class WebSocketConfig implements WebSocketConfigurer {

    private final TTSWebSocketHandler ttsWebSocketHandler;

    public WebSocketConfig(TTSWebSocketHandler ttsWebSocketHandler) {
        this.ttsWebSocketHandler = ttsWebSocketHandler;
    }

    @Override
    public void registerWebSocketHandlers(WebSocketHandlerRegistry registry) {
        registry.addHandler(ttsWebSocketHandler, "/tts-stream", "/api/tts-stream")
                .setAllowedOriginPatterns("*");
    }
}
