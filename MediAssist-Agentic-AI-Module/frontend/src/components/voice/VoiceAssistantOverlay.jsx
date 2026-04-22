import { useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import "../../styles/voice-assistant.css";

function getRecognitionConstructor() {
  if (typeof window === "undefined") {
    return null;
  }
  return window.SpeechRecognition || window.webkitSpeechRecognition || null;
}

const doctorDashboardNavCommands = [
  { label: "Appointments", phrases: ["appointments", "appointment", "dashboard"] },
  { label: "Doctor Agent", phrases: ["agent", "doctor agent", "assistant", "doctor assistant", "ai assistant", "open agent"] },
  { label: "Patient Queue", phrases: ["patient queue", "queue", "q", "cue"] },
  { label: "Schedule", phrases: ["schedule"] },
  { label: "Reports", phrases: ["reports", "report"] },
  { label: "All Patients", phrases: ["all patients", "patients"] },
  { label: "Prescriptions", phrases: ["prescriptions", "prescription"] },
];

const FILLER_WORDS = new Set([
  "open",
  "go",
  "to",
  "please",
  "now",
  "right",
  "away",
  "immediately",
  "the",
  "a",
  "an",
  "screen",
  "page",
  "portal",
]);

const routeIntents = [
  { route: "/doctor/appointments", label: "Doctor Appointments", keywords: [["doctor", "appointments"], ["doctor", "appointment"], ["doctor", "dashboard"], ["doctor", "dash", "board"]] },
  { route: "/doctor/login", label: "Doctor Login", keywords: [["doctor", "login"], ["doctor", "sign", "in"]] },
  { route: "/doctor/register", label: "Doctor Register", keywords: [["doctor", "register"], ["doctor", "signup"], ["doctor", "sign", "up"]] },
  { route: "/patient/appointments", label: "Patient Appointments", keywords: [["patient", "appointments"], ["patient", "appointment"], ["patient", "dashboard"]] },
  { route: "/login", label: "Patient Login", keywords: [["patient", "login"], ["patient", "sign", "in"], ["login"], ["sign", "in"]] },
  { route: "/register", label: "Register", keywords: [["register"], ["create", "account"], ["sign", "up"], ["signup"]] },
  { route: "/scan", label: "Face Scan", keywords: [["face", "scan"], ["scan"]] },
  { route: "/processing", label: "Processing", keywords: [["processing"]] },
  { route: "/appointment", label: "Appointment", keywords: [["appointment"], ["book", "appointment"]] },
  { route: "/queue-status", label: "Queue Status", keywords: [["queue", "status"]] },
  { route: "/", label: "Home", keywords: [["home"], ["landing"]] },
];

function buildDoctorDashboardRoute(section) {
  if (!section) {
    return "/doctor/appointments";
  }
  if (section === "Doctor Agent") {
    return "/doctor/agent";
  }
  return `/doctor/appointments?section=${encodeURIComponent(section)}`;
}

function normalizeCommand(text) {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\bdr\b/g, "doctor")
    .replace(/\bdoc\b/g, "doctor")
    .replace(/\s+/g, " ")
    .trim();
}

function canonicalizeASRMistakes(normalized) {
  return normalized
    .replace(/\b(q|cue)\b/g, "queue")
    .replace(/\b(clair|clare|claree)\b/g, "clear")
    .replace(/\b(safe|same)\s+vitals\b/g, "save vitals")
    .replace(/\b(safe|same)\s+prescription\b/g, "save prescription")
    .replace(/\b(safe|same)\s+record\b/g, "save record");
}

function tokenizeCommand(text) {
  return text
    .split(" ")
    .filter(Boolean)
    .flatMap((word) => (word === "dashboard" ? ["dash", "board", "dashboard"] : [word]))
    .filter((word) => !FILLER_WORDS.has(word));
}

function tokensMatch(tokens, keywordSet) {
  return keywordSet.every((keyword) => tokens.includes(keyword));
}

function getElementLabel(element) {
  const ariaLabel = element.getAttribute("aria-label") || "";
  const title = element.getAttribute("title") || "";
  const value = element instanceof HTMLInputElement ? element.value || "" : "";
  const text = element.textContent || "";
  return normalizeCommand(`${ariaLabel} ${title} ${value} ${text}`);
}

function isElementActionable(element) {
  const disabled =
    element.hasAttribute("disabled") ||
    element.getAttribute("aria-disabled") === "true";
  if (disabled) {
    return false;
  }
  const style = window.getComputedStyle(element);
  if (style.display === "none" || style.visibility === "hidden" || style.pointerEvents === "none") {
    return false;
  }
  const rect = element.getBoundingClientRect();
  return rect.width > 0 && rect.height > 0;
}

function findActionElementByVoice(normalizedCommand) {
  const command = normalizedCommand
    .replace(/\b(click|press|tap|select|choose|open)\b/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (!command) {
    return null;
  }

  const selectors = [
    "button",
    "a[href]",
    "input[type='button']",
    "input[type='submit']",
    "[role='button']",
    "[onclick]",
  ];

  const candidates = Array.from(document.querySelectorAll(selectors.join(",")))
    .filter((element) => isElementActionable(element))
    .map((element) => ({ element, label: getElementLabel(element) }))
    .filter((item) => item.label.length > 0);

  const exact = candidates.find((item) => item.label === command);
  if (exact) {
    return exact;
  }

  const contains = candidates
    .filter((item) => item.label.includes(command) || command.includes(item.label))
    .sort((a, b) => b.label.length - a.label.length)[0];

  return contains || null;
}

function findPatientSpecificViewButton(normalizedCommand) {
  const command = normalizedCommand.replace(/\b(view|open|profile|patient|details)\b/g, " ").replace(/\s+/g, " ").trim();
  if (!command) {
    return null;
  }

  const queueRows = Array.from(document.querySelectorAll(".up-next-mini-body, .up-next-row, .current-patient-card"));
  for (const row of queueRows) {
    const nameNode = row.querySelector(".up-next-mini-name, .q-name, .cp-name");
    const actionButton = row.querySelector("button");
    if (!(nameNode instanceof HTMLElement) || !(actionButton instanceof HTMLButtonElement)) {
      continue;
    }
    const name = normalizeCommand(nameNode.textContent || "")
      .replace(/^\d+\s+/, "")
      .trim();
    if (!name) {
      continue;
    }
    if (name.includes(command) || command.includes(name)) {
      return actionButton;
    }
  }
  return null;
}

function parseVitalsFromCommand(normalized) {
  const getNumbers = (text) => (text.match(/\d+(?:\.\d+)?/g) || []);

  if (normalized.includes("heart rate") || normalized.includes("pulse")) {
    const nums = getNumbers(normalized);
    if (nums.length >= 1) {
      return { heartRate: nums[0] };
    }
  }

  if (normalized.includes("blood pressure") || normalized.includes("bp")) {
    const nums = getNumbers(normalized);
    if (nums.length >= 2) {
      return { systolic: nums[0], diastolic: nums[1] };
    }
  }

  if (normalized.includes("temperature") || normalized.includes("temp")) {
    const nums = getNumbers(normalized);
    if (nums.length >= 1) {
      if (nums[0].includes(".")) {
        return { temperature: nums[0] };
      }
      if (nums.length >= 2 && nums[0].length >= 2 && nums[0].length <= 3 && nums[1].length <= 2) {
        return { temperature: `${nums[0]}.${nums[1]}` };
      }
      return { temperature: nums[0] };
    }
  }

  if (
    normalized.includes("oxygen") ||
    normalized.includes("saturation") ||
    normalized.includes("spo2") ||
    normalized.includes("spo")
  ) {
    const nums = getNumbers(normalized);
    if (nums.length >= 1) {
      return { oxygen: nums[0] };
    }
  }

  return null;
}

export default function VoiceAssistantOverlay() {
  const navigate = useNavigate();
  const location = useLocation();
  const recognitionRef = useRef(null);
  const recognitionStartingRef = useRef(false);
  const keepListeningRef = useRef(false);
  const lastCommandRef = useRef({ text: "", at: 0 });
  const restartTimerRef = useRef(null);
  const unrecognizedToastTimerRef = useRef(null);
  const isEnabledRef = useRef(false);

  const [isListening, setIsListening] = useState(false);
  const [status, setStatus] = useState("Listening...");
  const [lastHeard, setLastHeard] = useState("");
  const [showUnrecognizedToast, setShowUnrecognizedToast] = useState(false);
  const [isEnabled, setIsEnabled] = useState(() => {
    const saved = localStorage.getItem("voice-assistant-enabled");
    if (saved === null) {
      localStorage.setItem("voice-assistant-enabled", "true");
      return true;
    }
    return saved === "true";
  });

  const Recognition = useMemo(() => getRecognitionConstructor(), []);
  const isSupported = Boolean(Recognition);
  const isLocalMicRoute = location.pathname === "/doctor/agent" || /\/doctor\/patients\/[^/]+\/consultation$/.test(location.pathname);

  useEffect(() => {
    isEnabledRef.current = isEnabled;
  }, [isEnabled]);

  const commandPaletteItems = useMemo(
    () => [
      "doctor login",
      "doctor appointments",
      "patient login",
      "patient appointments",
      "login",
      "sign in",
      "get started",
      "create account",
      "register",
      "home",
      "appointments",
      "patient queue",
      "schedule",
      "reports",
      "all patients",
      "prescriptions",
      "sign out",
      "start voice command",
      "stop voice command",
    ],
    []
  );

  const smartSuggestions = useMemo(
    () => ["say doctor appointments", "say patient queue", "say sign in", "say start voice command"],
    []
  );

  const scheduleRestart = () => {
    if (!keepListeningRef.current || !isEnabledRef.current) {
      return;
    }
    if (restartTimerRef.current) {
      window.clearTimeout(restartTimerRef.current);
    }
    restartTimerRef.current = window.setTimeout(() => {
      if (keepListeningRef.current && !recognitionRef.current && !recognitionStartingRef.current) {
        startRecognition();
      }
    }, 1200);
  };

  const ensureRecognitionActive = () => {
    if (!isSupported || !keepListeningRef.current || !isEnabledRef.current) {
      return;
    }
    if (recognitionRef.current || isListening || recognitionStartingRef.current) {
      return;
    }
    startRecognition();
  };

  const showUnrecognizedMessage = () => {
    setShowUnrecognizedToast(true);
    if (unrecognizedToastTimerRef.current) {
      window.clearTimeout(unrecognizedToastTimerRef.current);
    }
    unrecognizedToastTimerRef.current = window.setTimeout(() => {
      setShowUnrecognizedToast(false);
      unrecognizedToastTimerRef.current = null;
    }, 2200);
  };

  const stopRecognition = () => {
    keepListeningRef.current = false;
    if (restartTimerRef.current) {
      window.clearTimeout(restartTimerRef.current);
      restartTimerRef.current = null;
    }
    if (recognitionRef.current) {
      recognitionRef.current.stop();
      recognitionRef.current = null;
    }
    recognitionStartingRef.current = false;
    setIsListening(false);
  };

  const pauseRecognition = () => {
    keepListeningRef.current = false;
    if (restartTimerRef.current) {
      window.clearTimeout(restartTimerRef.current);
      restartTimerRef.current = null;
    }
    if (recognitionRef.current) {
      recognitionRef.current.stop();
      recognitionRef.current = null;
    }
    recognitionStartingRef.current = false;
    setIsListening(false);
  };

  const runTranscriptAction = (rawTranscript) => {
    const transcript = rawTranscript.toLowerCase().trim();
    const normalized = canonicalizeASRMistakes(normalizeCommand(transcript));
    const tokens = tokenizeCommand(normalized);
    setLastHeard(transcript);
    const isStartVoiceIntent = tokensMatch(tokens, ["start", "voice", "command"]);
    const isStopVoiceIntent = tokensMatch(tokens, ["stop", "voice", "command"]);

    if (!normalized) {
      setStatus("Command not recognised");
      showUnrecognizedMessage();
      return;
    }

    const now = Date.now();
    if (lastCommandRef.current.text === normalized && now - lastCommandRef.current.at < 1200) {
      return;
    }
    lastCommandRef.current = { text: normalized, at: now };

    if (isStopVoiceIntent) {
      stopRecognition();
      setIsEnabled(false);
      localStorage.setItem("voice-assistant-enabled", "false");
      setStatus("Voice assistant stopped. Say 'Start Voice Command'.");
      return;
    }

    if (isStartVoiceIntent) {
      keepListeningRef.current = true;
      setIsEnabled(true);
      isEnabledRef.current = true;
      localStorage.setItem("voice-assistant-enabled", "true");
      setStatus("Listening...");
      startRecognition();
      return;
    }

    if (!isEnabledRef.current || isLocalMicRoute) {
      return;
    }

    const isDoctorLoginRoute = location.pathname.startsWith("/doctor/login");
    const isDoctorDashboardRoute = location.pathname.startsWith("/doctor/appointments");

    const isDoctorLoginIntent =
      tokensMatch(tokens, ["login"]) ||
      tokensMatch(tokens, ["sign", "in"]) ||
      normalized.includes("signin") ||
      normalized.includes("log in");
    const takeBreakIntent =
      tokensMatch(tokens, ["take", "break"]) ||
      tokensMatch(tokens, ["on", "break"]) ||
      normalized.includes("take a break");
    const stopBreakIntent =
      tokensMatch(tokens, ["stop", "break"]) ||
      tokensMatch(tokens, ["stop", "the", "break"]) ||
      tokensMatch(tokens, ["end", "break"]) ||
      tokensMatch(tokens, ["resume", "duty"]) ||
      tokensMatch(tokens, ["back", "available"]);

    const matchedRouteIntent = routeIntents.find((intent) =>
      intent.keywords.some((keywordSet) => tokensMatch(tokens, keywordSet))
    );
    if (matchedRouteIntent) {
      navigate(matchedRouteIntent.route);
      setStatus(`Navigated to ${matchedRouteIntent.label}`);
      return;
    }

    if (tokensMatch(tokens, ["get", "started"])) {
      navigate("/login");
      setStatus("Navigated to Patient Login");
      return;
    }
    if (takeBreakIntent) {
      navigate("/doctor/appointments?break=on");
      if (isDoctorDashboardRoute) {
        window.dispatchEvent(new CustomEvent("doctor-break-toggle", { detail: { onBreak: true } }));
      }
      setStatus("Doctor break mode enabled");
      return;
    }
    if (stopBreakIntent) {
      navigate("/doctor/appointments?break=off");
      if (isDoctorDashboardRoute) {
        window.dispatchEvent(new CustomEvent("doctor-break-toggle", { detail: { onBreak: false } }));
      }
      setStatus("Doctor break mode disabled");
      return;
    }
    if (isDoctorLoginRoute && isDoctorLoginIntent) {
      const signInButton = document.querySelector(".page.auth.doctor-login .dl-btn");
      if (signInButton instanceof HTMLButtonElement && !signInButton.disabled) {
        signInButton.click();
        setStatus("Login command recognised");
        return;
      }
      navigate("/doctor/login");
      setStatus("Doctor login page is ready");
      return;
    }
    if (tokensMatch(tokens, ["sign", "out"]) || normalized.includes("logout")) {
      navigate("/doctor/login");
      setStatus("Signed out to Doctor Login");
      return;
    }

    if (location.pathname.startsWith("/doctor/patients/")) {
      const vitalsUpdate = parseVitalsFromCommand(normalized);
      if (vitalsUpdate) {
        window.dispatchEvent(
          new CustomEvent("voice-vitals-update", {
            detail: vitalsUpdate,
          })
        );
        if (vitalsUpdate.heartRate) {
          setStatus(`Heart rate set to ${vitalsUpdate.heartRate}`);
        } else if (vitalsUpdate.systolic && vitalsUpdate.diastolic) {
          setStatus(`Blood pressure set to ${vitalsUpdate.systolic}/${vitalsUpdate.diastolic}`);
        } else if (vitalsUpdate.temperature) {
          setStatus(`Temperature set to ${vitalsUpdate.temperature}`);
        } else if (vitalsUpdate.oxygen) {
          setStatus(`Oxygen saturation set to ${vitalsUpdate.oxygen}`);
        }
        return;
      }

      const clearVitalsIntent =
        tokensMatch(tokens, ["clear"]) ||
        tokensMatch(tokens, ["clear", "vitals"]) ||
        tokensMatch(tokens, ["reset", "vitals"]);
      if (clearVitalsIntent) {
        const clearButton = document.querySelector(".profile-clear-vitals-btn");
        if (clearButton instanceof HTMLButtonElement && !clearButton.disabled) {
          clearButton.click();
          setStatus("Vitals cleared");
          return;
        }
      }
    }

    const navTarget = doctorDashboardNavCommands.find((item) =>
      item.phrases.some((phrase) => normalized.includes(phrase))
    );
    if (navTarget) {
      navigate(buildDoctorDashboardRoute(navTarget.label));
      if (isDoctorDashboardRoute) {
        window.dispatchEvent(
          new CustomEvent("doctor-dashboard-nav", {
            detail: { item: navTarget.label },
          })
        );
      }
      setStatus(`Switched to ${navTarget.label}`);
      return;
    }

    if (isDoctorDashboardRoute) {
      const patientViewButton = findPatientSpecificViewButton(normalized);
      if (patientViewButton) {
        patientViewButton.click();
        setStatus("Opened selected patient profile");
        return;
      }
    }

    const actionTarget = findActionElementByVoice(normalized);
    if (actionTarget) {
      actionTarget.element.click();
      const spokenLabel = actionTarget.label.length > 48
        ? `${actionTarget.label.slice(0, 48)}...`
        : actionTarget.label;
      setStatus(`Activated: ${spokenLabel}`);
      return;
    }

    setStatus("Command not recognised");
    showUnrecognizedMessage();
  };

  const startRecognition = () => {
    if (!Recognition) {
      setStatus("Voice commands are not supported in this browser.");
      return;
    }

    if (recognitionRef.current) {
      recognitionRef.current.stop();
      recognitionRef.current = null;
    }

    if (recognitionStartingRef.current) {
      return;
    }
    recognitionStartingRef.current = true;

    const recognition = new Recognition();
    recognition.lang = navigator.language || "en-US";
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;

    recognition.onstart = () => {
      recognitionStartingRef.current = false;
      setIsListening(true);
      if (isEnabledRef.current) {
        setStatus("Listening...");
      } else {
        setStatus("Voice assistant is off. Say 'Start Voice Command'.");
      }
    };
    recognition.onerror = (event) => {
      recognitionStartingRef.current = false;
      setIsListening(false);
      recognitionRef.current = null;
      const errorType = event.error || "unknown";
      if (errorType === "no-speech" || errorType === "aborted" || errorType === "audio-capture" || errorType === "network") {
        if (isEnabledRef.current) {
          setStatus("Listening...");
          scheduleRestart();
        } else {
          setStatus("Voice assistant is off. Say 'Start Voice Command'.");
        }
        return;
      }
      if (errorType === "not-allowed" || errorType === "service-not-allowed") {
        keepListeningRef.current = false;
        setIsEnabled(false);
        localStorage.setItem("voice-assistant-enabled", "false");
        setStatus("Microphone permission blocked. Allow mic access and start again.");
        return;
      }
      setStatus(`Voice error: ${errorType}`);
      if (!recognitionRef.current) {
        scheduleRestart();
      }
    };
    recognition.onend = () => {
      recognitionStartingRef.current = false;
      setIsListening(false);
      recognitionRef.current = null;
      if (isEnabledRef.current) {
        setStatus("Listening...");
        scheduleRestart();
      }
    };
    recognition.onresult = (event) => {
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const result = event.results[i];
        const transcript = result?.[0]?.transcript || "";
        if (transcript) {
          setLastHeard(transcript.toLowerCase().trim());
        }
        if (result?.isFinal) {
          runTranscriptAction(transcript);
        }
      }
    };

    recognitionRef.current = recognition;
    try {
      recognition.start();
    } catch (error) {
      recognitionStartingRef.current = false;
      setIsListening(false);
      setStatus("Voice service restarting...");
      scheduleRestart();
    }
  };

  const toggleVoice = () => {
    if (!isSupported) {
      setStatus("Voice commands are not supported in this browser.");
      return;
    }

    if (keepListeningRef.current && isEnabledRef.current) {
      stopRecognition();
      setIsEnabled(false);
      localStorage.setItem("voice-assistant-enabled", "false");
      setStatus("Voice assistant stopped. Say 'Start Voice Command'.");
      return;
    }

    keepListeningRef.current = true;
    setIsEnabled(true);
    isEnabledRef.current = true;
    localStorage.setItem("voice-assistant-enabled", "true");
    startRecognition();
  };

  useEffect(() => {
    if (!isSupported) {
      return () => stopRecognition();
    }

    if (isEnabled && !isLocalMicRoute) {
      keepListeningRef.current = true;
      isEnabledRef.current = true;
      setStatus("Listening...");
      startRecognition();
    } else {
      pauseRecognition();
      setStatus(isEnabled && isLocalMicRoute ? "Agent mic active." : "Voice assistant is off.");
    }

    return () => {
      stopRecognition();
      if (unrecognizedToastTimerRef.current) {
        window.clearTimeout(unrecognizedToastTimerRef.current);
      }
    };
  }, [isSupported, isEnabled, isLocalMicRoute]);

  useEffect(() => {
    if (!isSupported || !isEnabled || isLocalMicRoute) {
      return undefined;
    }

    const intervalId = window.setInterval(() => {
      ensureRecognitionActive();
    }, 1500);

    const handleFocus = () => {
      ensureRecognitionActive();
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        ensureRecognitionActive();
      }
    };

    window.addEventListener("focus", handleFocus);
    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener("focus", handleFocus);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [isEnabled, isListening, isSupported, isLocalMicRoute]);

  useEffect(() => {
    const handleForceOn = () => {
      if (!isSupported || isLocalMicRoute) {
        return;
      }
      keepListeningRef.current = true;
      isEnabledRef.current = true;
      setIsEnabled(true);
      localStorage.setItem("voice-assistant-enabled", "true");
      setStatus("Listening...");
      ensureRecognitionActive();
    };

    window.addEventListener("voice-assistant-force-on", handleForceOn);
    return () => {
      window.removeEventListener("voice-assistant-force-on", handleForceOn);
    };
  }, [ensureRecognitionActive, isLocalMicRoute, isSupported]);

  return (
    <div className="voice-assistant-wrap">
      {showUnrecognizedToast ? (
        <div className="voice-toast" role="status" aria-live="polite">
          Command not recognised, Speak Again..
        </div>
      ) : null}
      <div className="voice-assistant-shell">
        <button
          type="button"
          className={`voice-fab ${isEnabled ? "is-on" : ""}`}
          onClick={toggleVoice}
          aria-label="Toggle voice assistant"
          title={isEnabled ? "Stop voice assistant" : "Start voice assistant"}
        >
          <span className="voice-ring" />
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <rect x="4" y="10" width="3" height="4" rx="1.5" fill="currentColor" />
            <rect x="8.5" y="7" width="3" height="10" rx="1.5" fill="currentColor" />
            <rect x="13" y="5" width="3" height="14" rx="1.5" fill="currentColor" />
            <rect x="17.5" y="8.5" width="3" height="7" rx="1.5" fill="currentColor" />
          </svg>
        </button>

        <div className="voice-palette" role="status" aria-live="polite">
          <div className="voice-head">
            <div>
              <strong>Assistive Voice</strong>
              <div className="voice-subhead">Hands-free navigation</div>
            </div>
          </div>
          <div className="voice-state">{status}</div>
          {lastHeard ? <div className="voice-heard">Heard: "{lastHeard}"</div> : null}
          <div className="voice-list">
            {commandPaletteItems.map((item) => (
              <span key={item} className="voice-chip">
                {item}
              </span>
            ))}
          </div>
          <div className="voice-suggest">
            <div className="voice-suggest-title">Smart Suggestion</div>
            <div className="voice-suggest-list">
              {smartSuggestions.map((item) => (
                <span key={item} className="voice-suggest-chip">
                  {item}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );

}
