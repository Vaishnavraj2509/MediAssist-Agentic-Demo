import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import PatientLayout from "../components/layout/PatientLayout.jsx";
import useContinuousSpeech from "../hooks/useContinuousSpeech.js";
import { logoutUser } from "../utils/session.js";
import { getLabel, getLanguageFromStorage, normalizeLanguage } from "../utils/patientI18n.js";
import { runPatientAgent } from "../api/agentApi.js";
import { PiperTtsStreamPanel } from "../modules/ttsStreaming/index.js";
import { globalAudioManager } from "../modules/ttsStreaming/services/globalAudioManager.js";
import { playPiperAudioViaHttp } from "../modules/ttsStreaming/services/piperHttpTts.js";
import "../styles/agent-ui.css";

export default function PatientAssistantPage({ language }) {
  const navigate = useNavigate();
  const currentLanguage = normalizeLanguage(language || getLanguageFromStorage());
  const patientName = localStorage.getItem("patientName") || getLabel(currentLanguage, "common", "patientFallback");
  const patientId = localStorage.getItem("patientId") || "";
  const [activeItem, setActiveItem] = useState("Assistant");
  const [manualPrompt, setManualPrompt] = useState("");
  const [response, setResponse] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const navItems = getPatientNavItems(currentLanguage);
  const icons = PATIENT_SIDEBAR_ICONS;

  const { isSupported, isListening, transcript } = useContinuousSpeech({
    lang: currentLanguage === "hi" ? "hi-IN" : currentLanguage === "mr" ? "mr-IN" : currentLanguage === "te" ? "te-IN" : "en-US",
    autoStart: true,
  });

  // Cleanup audio and speech on component unmount
  useEffect(() => {
    return () => {
      globalAudioManager.stopAudio();
      if ("speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  function resolveSpeechLang(langCode) {
    if (langCode === "hi") return "hi-IN";
    if (langCode === "mr") return "mr-IN";
    if (langCode === "te") return "te-IN";
    return "en-US";
  }

  function splitIntoSpeechChunks(text) {
    const sentenceLikeParts = String(text || "").match(/[^.!?]+[.!?]*/g) || [];
    return sentenceLikeParts
      .flatMap((segment) => {
        const trimmed = segment.trim();
        if (!trimmed) return [];
        if (trimmed.length <= 220) return [trimmed];
        const words = trimmed.split(/\s+/);
        const chunks = [];
        let current = "";
        words.forEach((word) => {
          const candidate = current ? `${current} ${word}` : word;
          if (candidate.length > 220) {
            if (current) chunks.push(current);
            current = word;
          } else {
            current = candidate;
          }
        });
        if (current) chunks.push(current);
        return chunks;
      });
  }

  function speakWithBrowserTts(text, langCode) {
    if (typeof window === "undefined" || !("speechSynthesis" in window) || !text?.trim()) {
      return Promise.reject(new Error("Browser TTS is unavailable"));
    }

    const lang = resolveSpeechLang(langCode);
    const chunks = splitIntoSpeechChunks(text);
    if (!chunks.length) {
      return Promise.reject(new Error("No speakable text"));
    }

    return new Promise((resolve, reject) => {
      window.speechSynthesis.cancel();
      let index = 0;

      const speakNext = () => {
        if (index >= chunks.length) {
          resolve();
          return;
        }

        const utterance = new SpeechSynthesisUtterance(chunks[index]);
        utterance.lang = lang;
        utterance.rate = 0.96;
        utterance.pitch = 1;
        utterance.onend = () => {
          index += 1;
          speakNext();
        };
        utterance.onerror = (event) => {
          reject(new Error(event?.error || "Speech synthesis failed"));
        };
        window.speechSynthesis.speak(utterance);
      };

      speakNext();
    });
  }

  async function speakAssistantReply(text, langCode) {
    if (!text?.trim()) {
      return;
    }

    try {
      await speakWithBrowserTts(text, langCode);
      return;
    } catch {
      // Fall through to backend audio fallback.
    }

    try {
      await playPiperAudioViaHttp(text, langCode);
    } catch (audioError) {
      console.error("Both browser and backend TTS failed:", audioError);
    }
  }

  async function handleAsk() {
    setLoading(true);
    try {
      const result = await runPatientAgent({
        transcript,
        message: manualPrompt,
        language: currentLanguage,
      });
      setResponse(result);
      setError("");
      await speakAssistantReply(result?.reply, currentLanguage);
    } catch (requestError) {
      setError(requestError.message || "Unable to start assistant");
    } finally {
      setLoading(false);
    }
  }

  return (
    <PatientLayout
      patientName={patientName}
      patientIdLabel={patientId ? `Patient #${patientId}` : getLabel(currentLanguage, "common", "patientIdUnavailable")}
      navItems={navItems}
      activeItem={activeItem}
      onNavClick={(item) => {
        setActiveItem(item.label);
        const target = PATIENT_NAV_ROUTES[item.label];
        if (target) {
          navigate(target);
        }
      }}
      onSignOut={() => logoutUser("patient")}
      icons={icons}
      mainLabel={getLabel(currentLanguage, "common", "main")}
      notificationLabel={getLabel(currentLanguage, "common", "notifications")}
      signOutLabel={getLabel(currentLanguage, "common", "signOut")}
      className="agent-layout-shell"
    >
      <main className="agent-shell patient-agent-shell">
        <section className="agent-hero patient-agent-hero">
          <div className="agent-hero-copy">
            <span className="agent-kicker">Patient Assistant</span>
            <h1>Speak naturally. The app helps you explain symptoms clearly.</h1>
            <p>Designed for mobile appointments with voice-first support and simple language.</p>
          </div>
          <div className="agent-orb-wrap" aria-hidden="true">
            <div className={`agent-orb patient ${isListening ? "listening" : ""}`}>
              <div className="agent-orb-core" />
              <div className="agent-orb-ring ring-one" />
              <div className="agent-orb-ring ring-two" />
            </div>
          </div>
        </section>

        <section className="agent-mobile-grid single-column">
          <div className="agent-panel agent-chat-panel">
            <div className="agent-panel-head">
              <div>
                <span className="agent-panel-label">Voice First</span>
                <h2>Native language assistant</h2>
              </div>
              <span className={`agent-live-chip ${isListening ? "live" : ""}`}>{isSupported ? (isListening ? "Listening" : "Paused") : "Mic Unsupported"}</span>
            </div>

            <div className="agent-transcript-box">
              <div className="agent-transcript-label">What you said</div>
              <p>{transcript || "Speak in your preferred language. The assistant will listen and prepare a simple summary."}</p>
            </div>

            <label className="agent-field">
              <span>Type if needed</span>
              <textarea
                rows="4"
                value={manualPrompt}
                onChange={(event) => setManualPrompt(event.target.value)}
                placeholder="Describe pain, fever, cough, headache, or ask for translation help."
              />
            </label>

            <div className="agent-actions">
              <button type="button" className="agent-button primary" onClick={handleAsk} disabled={loading}>
                {loading ? "Thinking..." : "Ask Assistant"}
              </button>
            </div>

            {error ? <p className="agent-error">{error}</p> : null}
          </div>

          <div className="agent-panel">
            <div className="agent-panel-head">
              <div>
                <span className="agent-panel-label">Reply</span>
                <h2>Assistant response</h2>
              </div>
            </div>
            <p className="agent-rich-text">{response?.reply || "The assistant reply will appear here."}</p>
            <div className="agent-chip-list">
              {(response?.quickActions || ["Explain my symptoms", "Translate for doctor", "Prepare visit summary"]).map((item) => (
                <span key={item} className="agent-pill">{item}</span>
              ))}
            </div>
          </div>

          <div className="agent-panel">
            <div className="agent-panel-head">
              <div>
                <span className="agent-panel-label">Streaming TTS</span>
                <h2>Piper WebSocket test</h2>
              </div>
            </div>
            <p className="agent-rich-text">
              This test panel streams raw PCM audio from the backend WebSocket and plays it with the Web Audio API.
            </p>
            <PiperTtsStreamPanel />
          </div>
        </section>
      </main>
    </PatientLayout>
  );
}
