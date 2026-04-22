import { useState } from "react";
import EditPrescriptionPanel from "./EditPrescriptionPanel.jsx";

function medicineMeta(medicine) {
  return [medicine?.dosage, medicine?.frequency, medicine?.duration].filter(Boolean).join(" · ");
}

export default function AiDiagnosisCard({
  analysis,
  onConfirm,
  onEditSave,
  onRegenerate,
}) {
  const [editing, setEditing] = useState(false);

  return (
    <div>
      <div className="dm-ai-card">
        <div className="dm-card-head">
          <div className="dm-card-title">AI Analysis</div>
          <div className="dm-confidence">{analysis?.confidence || 0}% Confidence</div>
        </div>

        <div className="dm-card-section">
          <div className="dm-card-label">Diagnosis</div>
          <div className="dm-card-value">{analysis?.diagnosis || "Further evaluation recommended."}</div>
        </div>

        <div className="dm-card-section">
          <div className="dm-card-label">Symptoms Detected</div>
          <div className="dm-card-value">
            {(analysis?.symptomsDetected || []).length
              ? analysis.symptomsDetected.join(", ")
              : "No symptom markers captured yet."}
          </div>
        </div>

        <div className="dm-card-section">
          <div className="dm-card-label">Prescription</div>
          <div className="dm-med-list">
            {(analysis?.prescription || []).map((medicine, index) => (
              <div key={`${medicine.name || "medicine"}-${index}`} className="dm-med-row">
                <span className="dm-med-dot" />
                <div>
                  <span className="dm-med-name">{medicine.name || "Medication"}</span>
                  <span className="dm-med-meta">{medicineMeta(medicine)}</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {analysis?.notes ? (
          <div className="dm-card-section">
            <div className="dm-card-label">Advice</div>
            <div className="dm-card-value">{analysis.notes}</div>
          </div>
        ) : null}

        <div className="dm-card-actions">
          <button type="button" className="dm-action-btn is-teal" onClick={onConfirm}>
            ✓ Confirm &amp; Send Rx
          </button>
          <button type="button" className="dm-action-btn is-accent" onClick={() => setEditing((current) => !current)}>
            ✏ Edit Prescription
          </button>
          <button type="button" className="dm-action-btn" onClick={onRegenerate}>
            ↺ Regenerate
          </button>
        </div>
      </div>

      <EditPrescriptionPanel
        open={editing}
        value={analysis}
        onClose={() => setEditing(false)}
        onSave={(draft) => {
          onEditSave?.({
            ...analysis,
            diagnosis: draft.diagnosis,
            notes: draft.notes,
            prescription: draft.prescription,
          });
          setEditing(false);
        }}
      />
    </div>
  );
}
