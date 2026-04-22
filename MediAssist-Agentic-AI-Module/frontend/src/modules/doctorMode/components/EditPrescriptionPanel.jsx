import { Plus, X } from "lucide-react";
import { useEffect, useState } from "react";

function toDraft(value) {
  return {
    diagnosis: value?.diagnosis || "",
    notes: value?.notes || "",
    prescription: Array.isArray(value?.prescription) && value.prescription.length
      ? value.prescription.map((item) => ({
          name: item?.name || "",
          dosage: item?.dosage || "",
          frequency: item?.frequency || "As directed",
          duration: item?.duration || "",
          timing: item?.timing || "",
          instructions: item?.instructions || "",
        }))
      : [{ name: "", dosage: "", frequency: "As directed", duration: "", timing: "", instructions: "" }],
  };
}

export default function EditPrescriptionPanel({ open, value, onClose, onSave }) {
  const [draft, setDraft] = useState(() => toDraft(value));

  useEffect(() => {
    if (open) {
      setDraft(toDraft(value));
    }
  }, [open, value]);

  if (!open) {
    return null;
  }

  return (
    <div className="dm-edit-panel">
      <div className="dm-edit-head">
        <div className="dm-edit-title">Edit Prescription</div>
        <button type="button" className="dm-icon-close" onClick={onClose} aria-label="Close edit panel">
          <X size={16} />
        </button>
      </div>

      <div className="dm-edit-fields">
        <label className="dm-field-label">
          <span>Diagnosis</span>
          <textarea
            className="dm-field-textarea"
            value={draft.diagnosis}
            onChange={(event) => setDraft((current) => ({ ...current, diagnosis: event.target.value }))}
          />
        </label>

        {draft.prescription.map((medicine, index) => (
          <div key={`medicine-${index}`} className="dm-med-edit-row">
            <input
              className="dm-field-input"
              value={medicine.name}
              placeholder="Medicine name"
              onChange={(event) =>
                setDraft((current) => ({
                  ...current,
                  prescription: current.prescription.map((item, itemIndex) => (
                    itemIndex === index ? { ...item, name: event.target.value } : item
                  )),
                }))
              }
            />
            <input
              className="dm-field-input"
              value={medicine.dosage}
              placeholder="Dosage"
              onChange={(event) =>
                setDraft((current) => ({
                  ...current,
                  prescription: current.prescription.map((item, itemIndex) => (
                    itemIndex === index ? { ...item, dosage: event.target.value } : item
                  )),
                }))
              }
            />
            <input
              className="dm-field-input"
              value={medicine.duration}
              placeholder="Duration"
              onChange={(event) =>
                setDraft((current) => ({
                  ...current,
                  prescription: current.prescription.map((item, itemIndex) => (
                    itemIndex === index ? { ...item, duration: event.target.value } : item
                  )),
                }))
              }
            />
          </div>
        ))}

        <button
          type="button"
          className="dm-add-med-btn"
          onClick={() =>
            setDraft((current) => ({
              ...current,
              prescription: [
                ...current.prescription,
                { name: "", dosage: "", frequency: "As directed", duration: "", timing: "", instructions: "" },
              ],
            }))
          }
        >
          <Plus size={14} style={{ verticalAlign: "middle", marginRight: 4 }} />
          Add medicine
        </button>

        <label className="dm-field-label">
          <span>Notes</span>
          <textarea
            className="dm-field-textarea"
            value={draft.notes}
            onChange={(event) => setDraft((current) => ({ ...current, notes: event.target.value }))}
          />
        </label>
      </div>

      <div className="dm-edit-actions" style={{ marginTop: 14 }}>
        <button type="button" className="dm-action-btn is-filled" onClick={() => onSave?.(draft)}>
          Send Updated Rx
        </button>
        <button type="button" className="dm-action-btn" onClick={onClose}>
          Cancel
        </button>
      </div>
    </div>
  );
}
