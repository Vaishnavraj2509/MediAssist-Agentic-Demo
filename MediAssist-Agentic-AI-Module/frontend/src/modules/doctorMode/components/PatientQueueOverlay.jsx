import { X } from "lucide-react";

function statusClass(status) {
  const value = String(status || "").toUpperCase();
  if (value.includes("URGENT")) {
    return "is-urgent";
  }
  if (value.includes("ACTIVE") || value.includes("ASSIGNED") || value.includes("CONSULT")) {
    return "is-active";
  }
  return "is-waiting";
}

export default function PatientQueueOverlay({
  open,
  queue,
  activePatientId,
  count,
  averageWait,
  onClose,
  onSelectPatient,
}) {
  if (!open) {
    return null;
  }

  return (
    <>
      <button type="button" className="dm-drawer-scrim" aria-label="Close patient queue" onClick={onClose} />
      <aside className="dm-drawer">
        <div className="dm-drawer-head">
          <div className="dm-drawer-head-row">
            <div className="dm-drawer-title">Patient Queue</div>
            <button type="button" className="dm-icon-close" onClick={onClose} aria-label="Close queue">
              <X size={16} />
            </button>
          </div>
          <div className="dm-drawer-sub">{count} patients · Avg wait {averageWait} min</div>
        </div>
        <div className="dm-drawer-list">
          {queue?.length ? (
            queue.map((patient) => (
              <button
                key={patient.queueId || patient.id}
                type="button"
                className={`dm-queue-item${String(patient.patientId || patient.id) === String(activePatientId) ? " is-active" : ""}`}
                onClick={() => onSelectPatient?.(patient)}
              >
                <div className="dm-queue-row">
                  <div className="dm-avatar">{patient.initials || "PT"}</div>
                  <div className="dm-queue-copy">
                    <div className="dm-queue-name">{patient.name}</div>
                    <div className="dm-queue-meta">
                      {[patient.age ? `${patient.age} yrs` : null, patient.gender, patient.chiefComplaint].filter(Boolean).join(" · ")}
                    </div>
                  </div>
                  <span className={`dm-mini-badge ${statusClass(patient.status)}`}>{patient.status || "Waiting"}</span>
                </div>
              </button>
            ))
          ) : (
            <div className="dm-empty-state">No patients are waiting in the Doctor Mode queue.</div>
          )}
        </div>
      </aside>
    </>
  );
}
