import { useEffect, useMemo, useRef, useState } from "react";
import { getSpeechRecognitionConstructor } from "../utils/voiceEngine.js";

export default function useContinuousSpeech({
  lang = "en-US",
  autoStart = true,
  onTranscript,
}) {
  const Recognition = useMemo(() => getSpeechRecognitionConstructor(), []);
  const recognitionRef = useRef(null);
  const shouldKeepListeningRef = useRef(autoStart);
  const finalTranscriptRef = useRef("");
  const [isListening, setIsListening] = useState(false);
  const [transcript, setTranscript] = useState("");
  const [lastResult, setLastResult] = useState({ transcript: "", segment: "", isFinal: false });
  const [isSupported] = useState(Boolean(Recognition));

  useEffect(() => {
    shouldKeepListeningRef.current = autoStart;
  }, [autoStart]);

  useEffect(() => {
    if (!Recognition || !autoStart) {
      return undefined;
    }

    let cancelled = false;

    const start = () => {
      if (cancelled) return;
      finalTranscriptRef.current = "";
      const recognition = new Recognition();
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.lang = lang;

      recognition.onstart = () => setIsListening(true);
      recognition.onerror = () => setIsListening(false);
      recognition.onend = () => {
        recognitionRef.current = null;
        setIsListening(false);
        if (shouldKeepListeningRef.current && !cancelled) {
          window.setTimeout(start, 120);
        }
      };
      recognition.onresult = (event) => {
        let finalTranscript = finalTranscriptRef.current;
        let interimTranscript = "";
        let segmentText = "";
        let hasFinalSegment = false;

        for (let index = event.resultIndex; index < event.results.length; index += 1) {
          const result = event.results[index];
          const text = result?.[0]?.transcript?.trim() || "";
          if (!text) {
            continue;
          }
          segmentText = `${segmentText} ${text}`.trim();
          if (result.isFinal) {
            finalTranscript = `${finalTranscript} ${text}`.trim();
            hasFinalSegment = true;
          } else {
            interimTranscript = `${interimTranscript} ${text}`.trim();
          }
        }

        finalTranscriptRef.current = finalTranscript;
        const nextTranscript = `${finalTranscript} ${interimTranscript}`.trim();

        setTranscript(nextTranscript);
        setLastResult({
          transcript: nextTranscript,
          segment: segmentText,
          isFinal: hasFinalSegment,
        });
        if (onTranscript) {
          onTranscript(nextTranscript, event);
        }
      };

      recognitionRef.current = recognition;
      recognition.start();
    };

    start();

    return () => {
      cancelled = true;
      shouldKeepListeningRef.current = false;
      finalTranscriptRef.current = "";
      if (recognitionRef.current) {
        recognitionRef.current.stop();
        recognitionRef.current = null;
      }
    };
  }, [Recognition, autoStart, lang, onTranscript]);

  const stopListening = () => {
    shouldKeepListeningRef.current = false;
    finalTranscriptRef.current = "";
    if (recognitionRef.current) {
      recognitionRef.current.stop();
      recognitionRef.current = null;
    }
    setIsListening(false);
  };

  return {
    isSupported,
    isListening,
    transcript,
    lastResult,
    stopListening,
  };
}
