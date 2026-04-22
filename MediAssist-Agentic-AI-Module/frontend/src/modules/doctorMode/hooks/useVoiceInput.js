import { useEffect, useMemo, useRef, useState } from "react";

const STATUS_MESSAGES = {
  inactive: "Voice assistant is off",
  listening: "Listening for doctor command...",
  processing: "Processing doctor command...",
  unsupported: "Voice assistant is not supported in this browser",
  blocked: "Microphone access blocked. Allow mic permission and try again.",
};

function splitSpeechChunks(text) {
  const clean = String(text || "").replace(/\s+/g, " ").trim();
  if (!clean) {
    return [];
  }

  const sentenceChunks = clean
    .split(/(?<=[.!?])/u)
    .map((part) => part.trim())
    .filter(Boolean);

  const source = sentenceChunks.length ? sentenceChunks : [clean];
  const maxLen = 160;
  const compact = source.flatMap((chunk) => {
    if (chunk.length <= maxLen) {
      return [chunk];
    }
    const words = chunk.split(/\s+/).filter(Boolean);
    const out = [];
    let current = "";
    for (const word of words) {
      const next = current ? `${current} ${word}` : word;
      if (next.length > maxLen && current) {
        out.push(current);
        current = word;
      } else {
        current = next;
      }
    }
    if (current) {
      out.push(current);
    }
    return out;
  });

  const firstMaxLen = 72;
  if (!compact.length || compact[0].length <= firstMaxLen) {
    return compact;
  }

  const head = compact[0].slice(0, firstMaxLen).trim();
  const tail = compact[0].slice(firstMaxLen).trim();
  return [head, tail, ...compact.slice(1)].filter(Boolean);
}

export default function useVoiceInput(onTranscript) {
  const [mode, setMode] = useState("inactive");
  const [transcript, setTranscript] = useState("");
  const [errorState, setErrorState] = useState("");
  const recognitionRef = useRef(null);
  const modeRef = useRef("inactive");
  const speechResumeRef = useRef(false);
  const startRetryRef = useRef(null);
  const shouldKeepAliveRef = useRef(false);
  const supportedRef = useRef(false);
  const speechTokenRef = useRef(0);

  useEffect(() => {
    modeRef.current = mode;
  }, [mode]);

  function clearPendingTimers() {
    window.clearTimeout(startRetryRef.current);
  }

  function stopRecognition() {
    clearPendingTimers();
    shouldKeepAliveRef.current = false;
    try {
      recognitionRef.current?.stop();
    } catch {
      // safe no-op when browser rejects duplicate stop
    }
  }

  function scheduleRecognitionStart(delay = 0) {
    const recognition = recognitionRef.current;
    if (!recognition || !supportedRef.current || !shouldKeepAliveRef.current) {
      return;
    }

    window.clearTimeout(startRetryRef.current);
    startRetryRef.current = window.setTimeout(() => {
      if (!shouldKeepAliveRef.current) {
        return;
      }
      try {
        recognition.start();
        setErrorState("");
      } catch {
        startRetryRef.current = window.setTimeout(() => {
          if (shouldKeepAliveRef.current) {
            try {
              recognition.start();
              setErrorState("");
            } catch {
              // next lifecycle retry will handle it
            }
          }
        }, 350);
      }
    }, delay);
  }

  function startRecognitionNow() {
    const recognition = recognitionRef.current;
    if (!recognition || !supportedRef.current) {
      return false;
    }
    try {
      recognition.start();
      setErrorState("");
      return true;
    } catch {
      return false;
    }
  }

  function activateListening() {
    if (!supportedRef.current) {
      setErrorState("unsupported");
      return;
    }
    setTranscript("");
    setErrorState("");
    setMode("listening");
    shouldKeepAliveRef.current = true;
    if (!startRecognitionNow()) {
      scheduleRecognitionStart(120);
    }
  }

  useEffect(() => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      supportedRef.current = false;
      setErrorState("unsupported");
      return undefined;
    }

    supportedRef.current = true;
    const recognition = new SpeechRecognition();
    recognition.continuous = false;
    recognition.interimResults = true;
    recognition.lang = "en-US";
    recognition.maxAlternatives = 1;

    recognition.onresult = (event) => {
      let interimText = "";
      let finalText = "";

      for (let index = event.resultIndex; index < event.results.length; index += 1) {
        const result = event.results[index];
        const text = result[0]?.transcript?.trim() || "";
        if (!text) {
          continue;
        }
        if (result.isFinal) {
          finalText += `${text} `;
        } else {
          interimText += `${text} `;
        }
      }

      const combined = (finalText || interimText).trim();
      if (combined) {
        setTranscript(combined);
      }

      const spoken = finalText.trim();
      if (!spoken || modeRef.current !== "listening") {
        return;
      }

      setMode("processing");
      shouldKeepAliveRef.current = false;
      stopRecognition();
      onTranscript?.(spoken);
    };

    recognition.onend = () => {
      if (shouldKeepAliveRef.current && modeRef.current === "listening") {
        scheduleRecognitionStart(180);
      }
    };

    recognition.onerror = (event) => {
      const code = event?.error || "";
      if (code === "not-allowed" || code === "service-not-allowed") {
        setErrorState("blocked");
        setMode("inactive");
        shouldKeepAliveRef.current = false;
        return;
      }

      if (code === "aborted") {
        return;
      }

      if (modeRef.current === "listening") {
        scheduleRecognitionStart(280);
      }
    };

    recognitionRef.current = recognition;
    return () => {
      clearPendingTimers();
      shouldKeepAliveRef.current = false;
      try {
        recognition.stop();
      } catch {
        // no-op during teardown
      }
      recognitionRef.current = null;
    };
  }, [onTranscript]);

  const statusText = useMemo(() => {
    if (errorState && STATUS_MESSAGES[errorState]) {
      return STATUS_MESSAGES[errorState];
    }
    return STATUS_MESSAGES[mode] || STATUS_MESSAGES.inactive;
  }, [errorState, mode]);

  useEffect(() => {
    if (!("speechSynthesis" in window)) {
      return undefined;
    }
    const loadVoices = () => {
      try {
        window.speechSynthesis.getVoices();
      } catch {
        // no-op
      }
    };
    loadVoices();
    window.speechSynthesis.onvoiceschanged = loadVoices;
    return () => {
      if (window.speechSynthesis.onvoiceschanged === loadVoices) {
        window.speechSynthesis.onvoiceschanged = null;
      }
    };
  }, []);

  function toggleListening() {
    if (modeRef.current === "inactive") {
      activateListening();
      return;
    }
    stopListening();
  }

  function speakText(text) {
    const clean = text?.trim();
    if (!clean || !window.speechSynthesis) {
      return;
    }
    const chunks = splitSpeechChunks(clean);
    if (!chunks.length) {
      return;
    }

    const shouldResume = modeRef.current !== "inactive";
    speechResumeRef.current = shouldResume;
    if (shouldResume) {
      shouldKeepAliveRef.current = false;
      setMode("inactive");
      stopRecognition();
    }

    window.speechSynthesis.cancel();
    const voices = window.speechSynthesis.getVoices?.() || [];
    const preferredVoice =
      voices.find((voice) => /Google UK English Male|Google US English/i.test(voice.name))
      || voices.find((voice) => /Microsoft David|Microsoft Mark|Microsoft Guy/i.test(voice.name))
      || voices.find((voice) => /English/i.test(`${voice.lang} ${voice.name}`))
      || null;
    const speechToken = speechTokenRef.current + 1;
    speechTokenRef.current = speechToken;

    const speakChunk = (index = 0) => {
      if (speechTokenRef.current !== speechToken) {
        return;
      }
      if (index >= chunks.length) {
        if (speechResumeRef.current) {
          speechResumeRef.current = false;
          activateListening();
        }
        return;
      }

      const utterance = new window.SpeechSynthesisUtterance(chunks[index]);
      utterance.lang = "en-US";
      utterance.rate = 1.12;
      utterance.pitch = 0.92;
      utterance.volume = 1;
      if (preferredVoice) {
        utterance.voice = preferredVoice;
      }
      utterance.onend = () => speakChunk(index + 1);
      utterance.onerror = () => {
        if (speechResumeRef.current) {
          speechResumeRef.current = false;
          activateListening();
        }
      };
      window.speechSynthesis.speak(utterance);
    };

    speakChunk(0);
  }

  function stopListening() {
    clearPendingTimers();
    setTranscript("");
    setErrorState("");
    setMode("inactive");
    shouldKeepAliveRef.current = false;
    try {
      recognitionRef.current?.stop();
    } catch {
      // no-op if browser rejects duplicate stop
    }
  }

  return {
    isListening: mode !== "inactive",
    isCapturingCommand: mode === "listening" || mode === "processing",
    statusText,
    transcript,
    toggleListening,
    stopListening,
    speakText,
  };
}
