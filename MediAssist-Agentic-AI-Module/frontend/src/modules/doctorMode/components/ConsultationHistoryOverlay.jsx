import { X } from "lucide-react";

function outcomeClass(historyItem) {
  const title = String(historyItem?.title || "").toLowerCase();
  const notes = String(historyItem?.doctorNotes || "").toLowerCase();
  if (notes.includes("follow") || notes.includes("monitor")) {
    return "is-ongoing";
  }
  if (title.includes("stable") || notes.includes("stable")) {
    return "is-stable";
  }
  return "is-resolved";
}

function outcomeLabel(historyItem) {
  const className = outcomeClass(historyItem);
  if (className === "is-ongoing") return "Ongoing";
  if (className === "is-stable") return "Stable";
  return "Resolved";
}

function formatDate(value) {
  if (!value) {
    return "Date unavailable";
  }
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime())
    ? "Date unavailable"
    : parsed.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
}

export default function ConsultationHistoryOverlay({
  open,
  patientName,
  history,
  loading,
  onClose,
}) {
  if (!open) {
    return null;
  }

  return (
    <>
      <button type="button" className="dm-drawer-scrim" aria-label="Close consultation history" onClick={onClose} />
      <aside className="dm-drawer">
        <div className="dm-drawer-head">
          <div className="dm-drawer-head-row">
            <div className="dm-drawer-title">Consultation History — {patientName || "Patient"}</div>
            <button type="button" className="dm-icon-close" onClick={onClose} aria-label="Close history">
              <X size={16} />
            </button>
          </div>
          <div className="dm-drawer-sub">Last 5 visits</div>
        </div>
        <div className="dm-drawer-list">
          {loading ? <div className="dm-empty-state">Loading consultation history...</div> : null}
          {!loading && history?.length
            ? history.slice(0, 5).map((item) => (
                <article key={item.consultationId || item.id} className="dm-history-item">
                  <div className="dm-history-title-row">
                    <div className="dm-history-title">{item.title || "Consultation"}</div>
                    <span className={`dm-mini-badge ${outcomeClass(item)}`}>{outcomeLabel(item)}</span>
                  </div>
                  <div className="dm-history-copy">
                    {(item.prescriptions || []).length
                      ? `Medications: ${item.prescriptions.map((medicine) => medicine.name).filter(Boolean).join(", ")}`
                      : item.doctorNotes || "No prescriptions recorded."}
                  </div>
                  <div className="dm-history-date">{formatDate(item.consultationDate)}</div>
                </article>
              ))
            : null}
          {!loading && !history?.length ? (
            <div className="dm-empty-state">No recent consultation history is available for this patient.</div>
          ) : null}
        </div>
      </aside>
    </>
  );
}
