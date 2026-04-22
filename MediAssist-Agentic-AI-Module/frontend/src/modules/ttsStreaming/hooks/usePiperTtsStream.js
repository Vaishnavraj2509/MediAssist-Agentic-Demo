import { useEffect, useRef, useState } from "react";
import { createPiperTtsStream } from "../services/piperTtsStream";

function isStreamingEnabled(explicitEnabled) {
  if (typeof explicitEnabled === "boolean") {
    return explicitEnabled;
  }

  const configuredValue = import.meta.env.VITE_ENABLE_TTS_STREAM;
  if (configuredValue == null || configuredValue === "") {
    return false;
  }

  return String(configuredValue).trim().toLowerCase() === "true";
}

export function usePiperTtsStream(options = {}) {
  const streamerRef = useRef(null);
  const [status, setStatus] = useState("idle");
  const [error, setError] = useState("");
  const enabled = isStreamingEnabled(options.enabled);

  if (enabled && !streamerRef.current && typeof window !== "undefined") {
    streamerRef.current = createPiperTtsStream({
      ...options,
      onStatus: (nextStatus) => {
        setStatus(nextStatus);
        options.onStatus?.(nextStatus);
      },
      onError: (streamError) => {
        const message = streamError instanceof Error ? streamError.message : String(streamError);
        setError(message);
        options.onError?.(streamError);
      },
    });
  }

  useEffect(() => {
    if (!enabled || !streamerRef.current) {
      return undefined;
    }

    streamerRef.current.prepare?.().catch(() => {
      // Keep silent here; speak() still has fallback path in callers.
    });

    return undefined;
  }, [enabled]);

  useEffect(() => {
    return () => {
      streamerRef.current?.destroy();
      streamerRef.current = null;
    };
  }, []);

  const speak = async (text) => {
    setError("");
    if (!enabled) {
      const disabledError = new Error("WebSocket TTS is disabled. Falling back to HTTP TTS.");
      setError(disabledError.message);
      throw disabledError;
    }
    await streamerRef.current?.speak(text);
  };

  const stop = () => {
    streamerRef.current?.stop();
  };

  return {
    enabled,
    error,
    isStreaming: status === "streaming" || status === "requested" || status === "connecting",
    preferredUrls: streamerRef.current?.getPreferredUrls?.() ?? [],
    speak,
    status,
    stop,
  };
}
