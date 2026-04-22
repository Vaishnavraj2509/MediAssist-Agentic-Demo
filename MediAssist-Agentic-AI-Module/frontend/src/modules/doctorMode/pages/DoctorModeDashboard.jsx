import { useEffect, useMemo, useRef, useState } from "react";
import ChatArea from "../components/ChatArea.jsx";
import ChatInputBar from "../components/ChatInputBar.jsx";
import DoctorModeToast from "../components/DoctorModeToast.jsx";
import DoctorTopbar from "../components/DoctorTopbar.jsx";
import VoiceBar from "../components/VoiceBar.jsx";
import useDoctorChat from "../hooks/useDoctorChat.js";
import usePatientQueue from "../hooks/usePatientQueue.js";
import useVoiceInput from "../hooks/useVoiceInput.js";
import { getDoctorModeHistory } from "../services/doctorModeApi.js";

const MIN_CONTEXT_WIDTH = 280;
const MAX_CONTEXT_WIDTH = 520;
const CONTEXT_WIDTH_STEP = 32;

function clampContextWidth(value) {
  return Math.min(MAX_CONTEXT_WIDTH, Math.max(MIN_CONTEXT_WIDTH, value));
}

function formatHistoryDate(value) {
  if (!value) {
    return "Recent";
  }
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime())
    ? "Recent"
    : parsed.toLocaleDateString(undefined, { month: "short", year: "numeric" });
}

function buildVitals(patient) {
  const vitals = patient?.vitals || {};
  return [
    { label: "Name", value: patient?.name || "Patient" },
    { label: "Age / Sex", value: [patient?.age, patient?.gender].filter(Boolean).join(" ") || "--" },
    {
      label: "BP",
      value: vitals?.bloodPressure || [vitals?.systolicBp, vitals?.diastolicBp].filter((item) => item != null).join(" / ") || "--",
    },
    { label: "Temp", value: vitals?.temperatureF != null ? `${vitals.temperatureF} deg F` : "--" },
    { label: "SpO2", value: vitals?.oxygenSaturation != null ? `${vitals.oxygenSaturation}%` : "--" },
    { label: "Pulse", value: vitals?.heartRate != null ? `${vitals.heartRate} bpm` : "--" },
  ];
}

export default function DoctorModeDashboard({ initialPatientId, initialPatient, onClose }) {
  const [toastMessage, setToastMessage] = useState("");
  const [historyLoading, setHistoryLoading] = useState(false);
  const [history, setHistory] = useState([]);
  const [contextVisible, setContextVisible] = useState(true);
  const [contextWidth, setContextWidth] = useState(308);
  const isResizingContextRef = useRef(false);
  const {
    queue,
    queueLoading,
    queueError,
    activePatient,
    activePatientId,
    setActivePatientId,
    setActivePatient,
    queueMeta,
    refreshQueue,
  } = usePatientQueue({
    active: true,
    initialPatientId,
    initialPatient,
  });

  const voice = useVoiceInput((transcript) => {
    if (transcript) {
      sendMessage(transcript);
    }
  });

  const {
    messages,
    isAnalyzing,
    sendMessage,
    savePrescription,
    confirmPrescription,
    regenerateAnalysis,
    queuePatientSwitch,
    latestAnalysisMessage,
  } = useDoctorChat({
    activePatient,
    setActivePatientId,
    setActivePatient,
    refreshQueue,
    onToast: setToastMessage,
    onAssistantReply: voice.speakText,
    onExitPatientContext: () => {
      setHistory([]);
      setContextVisible(false);
    },
  });

  useEffect(() => {
    if (!activePatientId) {
      return undefined;
    }
    let cancelled = false;
    async function loadHistory() {
      setHistoryLoading(true);
      try {
        const response = await getDoctorModeHistory(activePatientId);
        if (!cancelled) {
          setHistory(Array.isArray(response?.history) ? response.history : []);
        }
      } catch {
        if (!cancelled) {
          setHistory([]);
        }
      } finally {
        if (!cancelled) {
          setHistoryLoading(false);
        }
      }
    }
    loadHistory();
    return () => {
      cancelled = true;
    };
  }, [activePatientId]);

  useEffect(() => {
    function handleMouseMove(event) {
      if (!isResizingContextRef.current) {
        return;
      }
      const nextWidth = clampContextWidth(window.innerWidth - event.clientX);
      setContextWidth(nextWidth);
    }

    function stopResize() {
      if (!isResizingContextRef.current) {
        return;
      }
      isResizingContextRef.current = false;
      document.body.style.userSelect = "";
      document.body.style.cursor = "";
    }

    window.addEventListener("mousemove", handleMouseMove);
    window.addEventListener("mouseup", stopResize);

    return () => {
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseup", stopResize);
      document.body.style.userSelect = "";
      document.body.style.cursor = "";
    };
  }, []);

  const vitals = useMemo(() => buildVitals(activePatient), [activePatient]);
  const transcriptText = voice.transcript || activePatient?.liveTranscript || "Doctor AI Assistant is ready for live conversation.";
  const miniHistory = history.slice(0, 3);
  const mainStyle = contextVisible
    ? { gridTemplateColumns: `minmax(0, 1fr) ${contextWidth}px` }
    : undefined;

  function startContextResize(event) {
    event.preventDefault();
    isResizingContextRef.current = true;
    document.body.style.userSelect = "none";
    document.body.style.cursor = "col-resize";
  }

  function adjustContextWidth(delta) {
    setContextWidth((current) => clampContextWidth(current + delta));
  }

  return (
    <>
      <div className="dm-dashboard">
        <div className={`dm-main${contextVisible ? "" : " dm-main-wide"}`} style={mainStyle}>
          <section className="dm-primary">
            <div className="dm-workspace-bar">
              <button type="button" className="dm-portal-exit-btn" onClick={() => onClose?.()}>
                Exit Doctor Portal
              </button>
              <div className="dm-workspace-meta">
                <span className="dm-workspace-chip">Queue {queueMeta?.total || 0}</span>
                <span className="dm-workspace-chip">{activePatient?.name || "No patient selected"}</span>
              </div>
            </div>

            <DoctorTopbar
              patient={activePatient}
              queue={queue}
              queueMeta={queueMeta}
              history={history}
              historyLoading={historyLoading}
              isVoiceListening={voice.isListening}
              contextVisible={contextVisible}
              onToggleContext={() => setContextVisible((current) => !current)}
              onToggleVoice={voice.toggleListening}
              onRegenerate={() => {
                if (latestAnalysisMessage) {
                  regenerateAnalysis(latestAnalysisMessage.id, latestAnalysisMessage.analysis);
                } else {
                  sendMessage("Run the analysis again for this patient.");
                }
              }}
              onSelectPatient={(selectedPatient) => {
                queuePatientSwitch(selectedPatient.name);
                setActivePatientId(selectedPatient.patientId || selectedPatient.id);
              }}
            />

            <VoiceBar active={voice.isListening} statusText={voice.statusText} />

            <div className="dm-chat-shell">
              <ChatArea
                messages={messages}
                onConfirmPrescription={confirmPrescription}
                onSavePrescription={savePrescription}
                onRegenerateAnalysis={regenerateAnalysis}
              />

              <ChatInputBar
                isVoiceListening={voice.isListening}
                onToggleVoice={voice.toggleListening}
                onSend={sendMessage}
                onQuickCommand={(action, label) => {
                  if (action === "queue") {
                    setToastMessage("Use Patient Queue to switch consultation context");
                  }
                  if (action === "history") {
                    setToastMessage("History drawer is available in the top bar");
                  }
                  if (action === "confirm" && latestAnalysisMessage) {
                    confirmPrescription(latestAnalysisMessage.id, latestAnalysisMessage.analysis);
                    return;
                  }
                  if (action === "edit") {
                    setToastMessage("Use Edit Prescription on the latest AI analysis card");
                  }
                  sendMessage(label);
                }}
                disabled={isAnalyzing}
              />
            </div>
          </section>

          <aside className={`dm-context${contextVisible ? "" : " is-hidden"}`}>
            <div className="dm-context-resizer" onMouseDown={startContextResize} />

            <div className="dm-context-head">
              <div className="dm-context-title">Patient context</div>
              <div className="dm-context-tools">
                <button type="button" className="dm-context-size-btn" onClick={() => adjustContextWidth(-CONTEXT_WIDTH_STEP)}>
                  -
                </button>
                <button type="button" className="dm-context-size-btn" onClick={() => adjustContextWidth(CONTEXT_WIDTH_STEP)}>
                  +
                </button>
                <button type="button" className="dm-context-hide" onClick={() => setContextVisible(false)}>
                  Hide
                </button>
              </div>
            </div>

            <div className="dm-context-scroll">
              <section className="dm-context-section">
                <div className="dm-context-label">Patient Info</div>
                <div className="dm-info-card">
                  <div className="dm-info-grid">
                    {vitals.map((row) => (
                      <div key={row.label} className="dm-info-row">
                        <span>{row.label}</span>
                        <strong>{row.value}</strong>
                      </div>
                    ))}
                  </div>
                </div>
              </section>

              <section className="dm-context-section">
                <div className="dm-context-label">Symptoms</div>
                <div className="dm-symptom-chips">
                  {(activePatient?.symptoms || []).length
                    ? activePatient.symptoms.map((symptom) => (
                        <span key={symptom} className="dm-symptom-chip">
                          {symptom}
                        </span>
                      ))
                    : <span className="dm-symptom-chip">No symptoms captured</span>}
                </div>
              </section>

              <section className="dm-context-section">
                <div className="dm-context-label">Live Transcript</div>
                <div className="dm-transcript-card">
                  <div className="dm-transcript-kicker">Doctor AI Assistant</div>
                  <div className="dm-transcript-body">"{transcriptText}"</div>
                </div>
              </section>

              <section className="dm-context-section">
                <div className="dm-context-label">Past History</div>
                {miniHistory.length ? (
                  miniHistory.map((item) => (
                    <article key={item.consultationId || item.id} className="dm-history-mini-card">
                      <div className="dm-history-mini-card-title">{item.title || "Consultation"}</div>
                      <div className="dm-history-mini-card-meta">
                        {(item.prescriptions || []).length
                          ? item.prescriptions.map((medicine) => medicine.name).filter(Boolean).join(", ")
                          : item.doctorNotes || "No prescription notes available"}
                      </div>
                      <div className="dm-history-mini-card-date">{formatHistoryDate(item.consultationDate)}</div>
                    </article>
                  ))
                ) : (
                  <div className="dm-empty-state">
                    {historyLoading ? "Loading history..." : queueLoading ? "Loading patient context..." : "No history available yet."}
                  </div>
                )}
              </section>

              {queueError ? <div className="dm-empty-state">{queueError}</div> : null}
            </div>
          </aside>
        </div>
      </div>

      <DoctorModeToast message={toastMessage} onClose={() => setToastMessage("")} />
    </>
  );
}
