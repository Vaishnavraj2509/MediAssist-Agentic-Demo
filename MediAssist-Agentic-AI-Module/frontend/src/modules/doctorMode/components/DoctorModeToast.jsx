import { useEffect } from "react";

export default function DoctorModeToast({ message, onClose }) {
  useEffect(() => {
    if (!message) {
      return undefined;
    }
    const timeoutId = window.setTimeout(() => {
      onClose?.();
    }, 2500);
    return () => window.clearTimeout(timeoutId);
  }, [message, onClose]);

  if (!message) {
    return null;
  }

  return <div className="dm-toast">{message}</div>;
}
