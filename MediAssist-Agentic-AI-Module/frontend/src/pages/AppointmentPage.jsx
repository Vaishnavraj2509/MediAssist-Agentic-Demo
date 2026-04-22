import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import "../styles/appointment.css";
import { cancelQueue, confirmQueue } from "../api/queueApi.js";
import { formatDate, formatTimeRange } from "../utils/queueFormat.js";
import { getLabel, getLanguageFromStorage, normalizeLanguage } from "../utils/patientI18n.js";

function readJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

export default function AppointmentPage({ theme, onToggleTheme, language }) {
  const navigate = useNavigate();
  const [queueData, setQueueData] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const currentLanguage = normalizeLanguage(language || getLanguageFromStorage());
  const tc = (key) => getLabel(currentLanguage, "common", key);
  const ta = (key) => getLabel(currentLanguage, "appointment", key);

  useEffect(() => {
    const data = localStorage.getItem("queueData");
    if (data) {
      setQueueData(JSON.parse(data));
    }
  }, []);

  const handleCancel = async () => {
    const hospitalId = localStorage.getItem("hospitalId") || queueData.hospitalId || "org-001";

    try {
      if (queueData.queueId) {
        await cancelQueue(queueData.queueId, hospitalId);
      }
    } catch (error) {
      console.error(error);
    } finally {
      localStorage.removeItem("queueData");
      navigate("/scan");
    }
  };

  const handleConfirm = async () => {
    setSubmitting(true);
    try {
      const mediInfoData = readJson("mediInfoData", {});
      const patientProfileData = readJson("patientProfileData", {});
      const selectedDoctorId = localStorage.getItem("selectedDoctorId");
      const confirmed = await confirmQueue({
        patientId: queueData.patientId || localStorage.getItem("patientId"),
        hospitalId: queueData.hospitalId || localStorage.getItem("hospitalId") || "org-001",
        doctorId: (queueData.preview ? selectedDoctorId : null) || queueData.doctorId || selectedDoctorId || null,
        medicalCause: mediInfoData.medicalCause || patientProfileData.medicalCause || null,
        gender: mediInfoData.gender || patientProfileData.gender || null,
        bloodGroup: mediInfoData.bloodGroup || patientProfileData.bloodGroup || null,
        allergies: mediInfoData.allergies || patientProfileData.allergies || null,
        age: mediInfoData.age ? Number(mediInfoData.age) : patientProfileData.age ? Number(patientProfileData.age) : null,
      });
      localStorage.setItem("queueData", JSON.stringify(confirmed));
      navigate("/patient/appointments");
    } catch (error) {
      alert(error.message || ta("errorConfirm"));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="appointment-page">
      {onToggleTheme ? (
        <button
          type="button"
          className="theme-toggle"
          onClick={onToggleTheme}
          aria-label={tc("toggleTheme")}
        >
          {theme === "light" ? (
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path
                d="M12 3v2M12 19v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M3 12h2M19 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
              />
              <circle
                cx="12"
                cy="12"
                r="4"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.6"
              />
            </svg>
          ) : (
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path
                d="M20 14.5A8.5 8.5 0 0 1 9.5 4a7 7 0 1 0 10.5 10.5z"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
              />
            </svg>
          )}
        </button>
      ) : null}
      <div className="modal-bg-layer" />
      <div className="card modal-card">
        <div className="modal-icon-wrap">
          <svg
            width="32"
            height="32"
            viewBox="0 0 24 24"
            fill="none"
            stroke="white"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
            <line x1="16" y1="2" x2="16" y2="6" />
            <line x1="8" y1="2" x2="8" y2="6" />
            <line x1="3" y1="10" x2="21" y2="10" />
          </svg>
        </div>
        <h2 className="modal-title">
          {ta("titleMain")}
          <br />
          {queueData.preview ? ta("titlePreview") : ta("titleConfirmed")}
        </h2>
        <p className="modal-desc">
          {ta("desc")}
        </p>

        <div className="slot-detail-box">
          <div className="slot-row">
            <span className="slot-lbl">{ta("time")}</span>
            <span className="slot-val">
              <svg
                className="icon-sm"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <circle cx="12" cy="12" r="10" />
                <polyline points="12 6 12 12 16 14" />
              </svg>
              {formatTimeRange(queueData.estimatedStartTime, queueData.estimatedEndTime)}
            </span>
          </div>
          <div className="slot-row">
            <span className="slot-lbl">{ta("date")}</span>
            <span className="slot-val dark">{formatDate(queueData.estimatedStartTime)}</span>
          </div>
          <div className="slot-row">
            <span className="slot-lbl">{ta("doctor")}</span>
            <span className="slot-val dark">{queueData.doctorName || ta("doctorNotAssigned")}</span>
          </div>
          <div className="slot-row">
            <span className="slot-lbl">{ta("department")}</span>
            <span className="slot-val dark">{queueData.department || ta("generalMedicine")}</span>
          </div>
          <div className="slot-row">
            <span className="slot-lbl">{ta("queueNo")}</span>
            <span className="slot-val dark">#{queueData.queueNumber || ta("calculating")}</span>
          </div>
        </div>

        <div className="notice-box">
          <p>
            {ta("notice")}
          </p>
        </div>

        <div className="modal-btns">
          <button className="btn btn-secondary" type="button" onClick={handleCancel} disabled={submitting}>
            {ta("cancel")}
          </button>
          <button className="btn btn-primary" type="button" onClick={handleConfirm} disabled={submitting}>
            <svg
              className="icon-sm"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <polyline points="20 6 9 17 4 12" />
            </svg>
            {submitting ? ta("confirming") : ta("confirm")}
          </button>
        </div>
      </div>
    </section>
  );
}
