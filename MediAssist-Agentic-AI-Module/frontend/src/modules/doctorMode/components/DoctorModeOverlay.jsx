import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import DoctorModeDashboard from "../pages/DoctorModeDashboard.jsx";
import "../styles/doctorMode.tokens.css";

export default function DoctorModeOverlay({ initialPatientId, initialPatient, onClose }) {
  const [closing, setClosing] = useState(false);

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, []);

  function handleClose() {
    setClosing(true);
    window.setTimeout(() => {
      onClose?.();
    }, 180);
  }

  if (typeof document === "undefined") {
    return null;
  }

  return createPortal(
    <div className="doctor-mode-shell">
      <div className="dm-overlay" role="dialog" aria-modal="true" aria-label="Doctor Mode overlay">
        <div className={`dm-overlay-panel${closing ? " is-closing" : ""}`}>
          <DoctorModeDashboard
            initialPatientId={initialPatientId}
            initialPatient={initialPatient}
            onClose={handleClose}
          />
        </div>
      </div>
    </div>,
    document.body
  );
}
