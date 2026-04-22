import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { getSpeechRecognitionConstructor } from "../utils/voiceEngine.js";

export default function useVoiceCommand({
  commands,
  onCommandNotRecognized,
  onError,
  lang = "en-US",
}) {
  const recognitionRef = useRef(null);
  const [isListening, setIsListening] = useState(false);
  const [lastTranscript, setLastTranscript] = useState("");
  const Recognition = useMemo(() => getSpeechRecognitionConstructor(), []);
  const isSupported = Boolean(Recognition);

  const stopListening = useCallback(() => {
    if (recognitionRef.current) {
      recognitionRef.current.stop();
      recognitionRef.current = null;
    }
    setIsListening(false);
  }, []);

  const startListening = useCallback(() => {
    if (!Recognition) {
      return false;
    }

    if (recognitionRef.current) {
      recognitionRef.current.stop();
      recognitionRef.current = null;
    }

    const recognition = new Recognition();
    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;
    recognition.lang = lang;

    recognition.onstart = () => setIsListening(true);
    recognition.onend = () => {
      recognitionRef.current = null;
      setIsListening(false);
    };
    recognition.onerror = (event) => {
      setIsListening(false);
      if (onError) {
        onError(event.error || "voice-error");
      }
    };
    recognition.onresult = (event) => {
      const transcript = event?.results?.[0]?.[0]?.transcript?.trim().toLowerCase() || "";
      setLastTranscript(transcript);

      const matched = commands.find((command) => command.phrases.some((phrase) => transcript.includes(phrase)));
      if (matched) {
        matched.handler(transcript);
        return;
      }

      if (onCommandNotRecognized) {
        onCommandNotRecognized(transcript);
      }
    };

    recognitionRef.current = recognition;
    recognition.start();
    return true;
  }, [Recognition, commands, lang, onCommandNotRecognized, onError]);

  useEffect(() => () => stopListening(), [stopListening]);

  return {
    isSupported,
    isListening,
    lastTranscript,
    startListening,
    stopListening,
  };
}
