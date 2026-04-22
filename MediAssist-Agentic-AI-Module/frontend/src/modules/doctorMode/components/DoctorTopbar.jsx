import { History, PanelRightOpen, RefreshCcw, UsersRound, Waves } from "lucide-react";
import { useState } from "react";
import ConsultationHistoryOverlay from "./ConsultationHistoryOverlay.jsx";
import PatientQueueOverlay from "./PatientQueueOverlay.jsx";

function buildStatus(patient) {
  const value = String(patient?.queueStatus || patient?.status || "").toUpperCase();
  if (value.includes("URGENT")) {
    return { label: "Urgent", className: "is-urgent" };
  }
  if (value.includes("WAIT")) {
    return { label: "Waiting", className: "is-ok" };
  }
  return { label: "In Consultation", className: "is-warning" };
}

export default function DoctorTopbar({
  patient,
  queue,
  queueMeta,
  history,
  historyLoading,
  isVoiceListening,
  contextVisible,
  onToggleContext,
  onToggleVoice,
  onRegenerate,
  onSelectPatient,
}) {
  const [queueOpen, setQueueOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const status = buildStatus(patient);
  const meta = [patient?.age ? `${patient.age} yrs` : null, patient?.gender, patient?.chiefComplaint]
    .filter(Boolean)
    .join(" - ");

  return (
    <>
      <div className="dm-topbar">
        <div className="dm-topbar-patient">
          <div className="dm-topbar-avatar">{patient?.initials || "PT"}</div>
          <div style={{ minWidth: 0 }}>
            <div className="dm-topbar-name">{patient?.name || "Patient not selected"}</div>
            <div className="dm-topbar-meta">{meta || "Select a patient from the queue to begin."}</div>
          </div>
          <span className={`dm-status-badge ${status.className}`}>{status.label}</span>
        </div>

        <div className="dm-topbar-actions">
          <button type="button" className={`dm-tb-btn${queueOpen ? " is-active" : ""}`} onClick={() => setQueueOpen(true)}>
            <UsersRound size={16} />
            Patient Queue
          </button>
          <button type="button" className={`dm-tb-btn${contextVisible ? " is-active" : ""}`} onClick={onToggleContext}>
            <PanelRightOpen size={16} />
            Context
          </button>
          <button type="button" className={`dm-tb-btn${historyOpen ? " is-active" : ""}`} onClick={() => setHistoryOpen(true)}>
            <History size={16} />
            History
          </button>
          <button type="button" className={`dm-tb-btn${isVoiceListening ? " is-active" : ""}`} onClick={onToggleVoice}>
            <Waves size={16} />
            Voice
          </button>
          <button type="button" className="dm-tb-btn" onClick={onRegenerate}>
            <RefreshCcw size={16} />
            Regen
          </button>
        </div>
      </div>

      <PatientQueueOverlay
        open={queueOpen}
        queue={queue}
        activePatientId={patient?.id}
        count={queueMeta?.total || 0}
        averageWait={queueMeta?.averageWait || 0}
        onClose={() => setQueueOpen(false)}
        onSelectPatient={(selectedPatient) => {
          onSelectPatient?.(selectedPatient);
          setQueueOpen(false);
        }}
      />

      <ConsultationHistoryOverlay
        open={historyOpen}
        patientName={patient?.name}
        history={history}
        loading={historyLoading}
        onClose={() => setHistoryOpen(false)}
      />
    </>
  );
}
