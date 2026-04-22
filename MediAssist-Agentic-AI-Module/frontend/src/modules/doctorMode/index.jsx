import { useState } from "react";
import DoctorModeOverlay from "./components/DoctorModeOverlay.jsx";

export function DoctorModeButton({ onClick }) {
  const [hovered, setHovered] = useState(false);

  return (
    <button
      type="button"
      onClick={onClick}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{
        background: hovered ? "rgba(124, 111, 239, 0.22)" : "rgba(124, 111, 239, 0.12)",
        border: "1px solid rgba(124, 111, 239, 0.35)",
        color: "#7c6fef",
        padding: "7px 14px",
        borderRadius: "8px",
        fontSize: "13px",
        fontWeight: 600,
        cursor: "pointer",
        display: "flex",
        alignItems: "center",
        gap: "6px",
        transition: "background 0.15s",
        whiteSpace: "nowrap",
      }}
    >
      <span aria-hidden="true">⚕</span>
      Doctor Mode
    </button>
  );
}

export { DoctorModeOverlay };
