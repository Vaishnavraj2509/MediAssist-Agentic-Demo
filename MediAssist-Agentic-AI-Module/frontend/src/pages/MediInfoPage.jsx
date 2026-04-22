import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { getAvailableDoctors } from "../api/authApi.js";
import { getPatientAppointments, previewQueue } from "../api/queueApi.js";
import "../styles/mediinfo.css";

const yesNoOptions = ["Yes", "No"];
function readJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function normalizeYesNo(value, fallback = "No") {
  return String(value || fallback).toLowerCase() === "yes" ? "Yes" : "No";
}

export default function MediInfoPage({ theme, onToggleTheme }) {
  const navigate = useNavigate();
  const activePatientId = localStorage.getItem("patientId") || "";
  const storedProfileOwnerId = localStorage.getItem("patientProfileDataOwnerId") || "";
  const patientProfileData = storedProfileOwnerId && storedProfileOwnerId === activePatientId
    ? readJson("patientProfileData", {})
    : {};
  const mediInfoData = readJson("mediInfoData", {});
  const [availableDoctors, setAvailableDoctors] = useState([]);
  const [bookedDoctorIds, setBookedDoctorIds] = useState([]);
  const [loadingDoctors, setLoadingDoctors] = useState(true);
  const [doctorLoadError, setDoctorLoadError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});

  const [form, setForm] = useState(() => ({
    doctorId: localStorage.getItem("selectedDoctorId") || "",
    medicalCause: mediInfoData.medicalCause || patientProfileData.medicalCause || "",
    allergies: normalizeYesNo(mediInfoData.allergies || patientProfileData.allergies),
    diabetes: normalizeYesNo(mediInfoData.diabetes || patientProfileData.diabetes),
    bloodPressure: normalizeYesNo(mediInfoData.bloodPressure || patientProfileData.bloodPressure),
    weight: String(mediInfoData.weight || patientProfileData.weight || ""),
    priorMedications: normalizeYesNo(mediInfoData.priorMedications || patientProfileData.priorMedications),
  }));

  useEffect(() => {
    const hospitalId = localStorage.getItem("hospitalId") || "org-001";
    let cancelled = false;

    async function loadDoctors() {
      setLoadingDoctors(true);
      try {
        const [doctors, appointmentsResponse] = await Promise.all([
          getAvailableDoctors(hospitalId),
          getPatientAppointments(hospitalId),
        ]);
        if (cancelled) return;

        const activeDoctorIds = Array.from(
          new Set(
            (appointmentsResponse?.appointments || [])
              .filter((appointment) => appointment.active)
              .map((appointment) => appointment.doctorId)
              .filter(Boolean)
          )
        );

        setAvailableDoctors(doctors);
        setBookedDoctorIds(activeDoctorIds);
        setDoctorLoadError("");

        const existingDoctorId = localStorage.getItem("selectedDoctorId") || "";
        const availableDoctorOptions = doctors.filter((doctor) => !activeDoctorIds.includes(doctor.doctorId));
        const fallbackDoctorId =
          availableDoctorOptions.find((doctor) => doctor.doctorId === existingDoctorId)?.doctorId ||
          availableDoctorOptions[0]?.doctorId ||
          "";

        setForm((prev) => ({ ...prev, doctorId: fallbackDoctorId }));
        if (fallbackDoctorId) {
          localStorage.setItem("selectedDoctorId", fallbackDoctorId);
          const selectedDoctor = doctors.find((doctor) => doctor.doctorId === fallbackDoctorId);
          if (selectedDoctor?.room) {
            localStorage.setItem("selectedDoctorRoom", selectedDoctor.room);
          } else {
            localStorage.removeItem("selectedDoctorRoom");
          }
        } else {
          localStorage.removeItem("selectedDoctorId");
          localStorage.removeItem("selectedDoctorRoom");
        }
      } catch (loadError) {
        if (!cancelled) {
          setAvailableDoctors([]);
          setBookedDoctorIds([]);
          setDoctorLoadError(loadError.message || "Unable to load doctors");
        }
      } finally {
        if (!cancelled) {
          setLoadingDoctors(false);
        }
      }
    }

    loadDoctors();

    return () => {
      cancelled = true;
    };
  }, []);

  const updateField = (key) => (event) => {
    const value = event.target.value;
    setForm((prev) => ({ ...prev, [key]: value }));
    if (error) setError("");
    if (fieldErrors[key]) {
      setFieldErrors((prev) => ({ ...prev, [key]: "" }));
    }

    if (key === "doctorId") {
      if (value) {
        localStorage.setItem("selectedDoctorId", value);
        const selectedDoctor = availableDoctors.find((doctor) => doctor.doctorId === value);
        if (selectedDoctor?.room) {
          localStorage.setItem("selectedDoctorRoom", selectedDoctor.room);
        } else {
          localStorage.removeItem("selectedDoctorRoom");
        }
      } else {
        localStorage.removeItem("selectedDoctorId");
        localStorage.removeItem("selectedDoctorRoom");
      }
      localStorage.removeItem("queueData");
    }
  };

  const validateForm = () => {
    const nextErrors = {};

    if (!form.doctorId) {
      nextErrors.doctorId = availableDoctors.length > 0 && bookedDoctorIds.length >= availableDoctors.length
        ? "You already have active appointments with all listed doctors."
        : "Please select a doctor.";
    }

    if (!String(form.medicalCause || "").trim()) {
      nextErrors.medicalCause = "Please describe your primary concern.";
    }

    setFieldErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (!validateForm()) {
      setError("Please review the highlighted fields before continuing.");
      return;
    }

    const patientId = localStorage.getItem("patientId");
    if (!patientId) {
      alert("Please login first");
      navigate("/login");
      return;
    }

    const hospitalId = localStorage.getItem("hospitalId") || "org-001";

    try {
      setSubmitting(true);
      const queueData = await previewQueue({ patientId, hospitalId, doctorId: form.doctorId });

      const normalizedMediInfo = {
        medicalCause: form.medicalCause || null,
        allergies: normalizeYesNo(form.allergies),
        diabetes: normalizeYesNo(form.diabetes),
        bloodPressure: normalizeYesNo(form.bloodPressure),
        weight: form.weight || null,
        priorMedications: normalizeYesNo(form.priorMedications),
      };
      localStorage.setItem("mediInfoData", JSON.stringify(normalizedMediInfo));

      const existingProfile = storedProfileOwnerId && storedProfileOwnerId === patientId
        ? readJson("patientProfileData", {})
        : {};
      localStorage.setItem(
        "patientProfileData",
        JSON.stringify({
          ...existingProfile,
          medicalCause: normalizedMediInfo.medicalCause || existingProfile.medicalCause || "",
          allergies: normalizedMediInfo.allergies,
          diabetes: normalizedMediInfo.diabetes,
          bloodPressure: normalizedMediInfo.bloodPressure,
          weight: normalizedMediInfo.weight || existingProfile.weight || "",
          priorMedications: normalizedMediInfo.priorMedications,
        })
      );
      localStorage.setItem("patientProfileDataOwnerId", patientId);

      localStorage.setItem("queueData", JSON.stringify(queueData));

      navigate("/processing");
    } catch (submitError) {
      setError(submitError.message || "Unable to continue. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="screen auth-screen medi-info-page">
      {onToggleTheme ? (
        <button
          type="button"
          className="theme-toggle"
          onClick={onToggleTheme}
          aria-label="Toggle theme"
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
              <circle cx="12" cy="12" r="4" fill="none" stroke="currentColor" strokeWidth="1.6" />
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

      <div className="card auth-card medi-info-card">
        <div className="medi-info-header">
          <div className="medi-info-badge">Patient Intake Form</div>
          <h2 className="medi-title">MediInfo</h2>
          <p className="medi-subtitle">Share your essential health details so we can assign the right consultation quickly.</p>
        </div>

        <div className="medi-info-overview" aria-label="Appointment preparation highlights">
          <article className="medi-overview-card">
            <span className="medi-overview-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24">
                <path d="M12 21s-6.5-4.35-8.5-8A5.5 5.5 0 0 1 12 6.13 5.5 5.5 0 0 1 20.5 13c-2 3.65-8.5 8-8.5 8Z" />
              </svg>
            </span>
            <div>
              <strong>Health Snapshot</strong>
              <p>Record a few essentials before queue assignment.</p>
            </div>
          </article>
          <article className="medi-overview-card">
            <span className="medi-overview-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24">
                <path d="M4 19h16M7 19V9m5 10V5m5 14v-7" />
              </svg>
            </span>
            <div>
              <strong>Priority Ready</strong>
              <p>Better intake details help the team prepare sooner.</p>
            </div>
          </article>
        </div>

        {error ? <div className="form-error">{error}</div> : null}

        <form onSubmit={handleSubmit} className="medi-form-grid">
          <div className="medi-form-section full-width">
            <div className="medi-section-heading">
              <h3>Appointment Details</h3>
              <p>Choose the doctor and share the concern for this visit.</p>
            </div>
          </div>

          <div className="medi-field full-width">
            <label htmlFor="doctor-select">Select Doctor</label>
            <select
              id="doctor-select"
              value={form.doctorId}
              onChange={updateField("doctorId")}
              disabled={loadingDoctors || submitting || availableDoctors.length === 0}
              aria-invalid={fieldErrors.doctorId ? "true" : "false"}
              className={fieldErrors.doctorId ? "is-invalid" : ""}
            >
              <option value="">{loadingDoctors ? "Loading doctors..." : "Choose a doctor"}</option>
              {availableDoctors.map((doctor) => {
                const isBooked = bookedDoctorIds.includes(doctor.doctorId);
                return (
                <option key={doctor.doctorId} value={doctor.doctorId} disabled={isBooked}>
                  {[doctor.firstName, doctor.lastName].filter(Boolean).join(" ") || "Doctor"} - {doctor.specialization}
                  {isBooked ? " (Already booked)" : ""}
                </option>
              )})}
            </select>
            <small className="medi-help-text">Select the doctor you want to consult today. Doctors with active appointments are unavailable here.</small>
            {fieldErrors.doctorId ? <small className="field-error">{fieldErrors.doctorId}</small> : null}
            {doctorLoadError ? <small className="field-error">{doctorLoadError}</small> : null}
          </div>

          <div className="medi-form-section full-width">
            <div className="medi-section-heading">
              <h3>Clinical Details</h3>
              <p>Provide a few medical basics so the consultation starts with the right context.</p>
            </div>
          </div>

          <div className="medi-field full-width">
            <label htmlFor="medical-cause">Medical Cause</label>
            <textarea
              id="medical-cause"
              rows="3"
              value={form.medicalCause}
              onChange={updateField("medicalCause")}
              placeholder="Describe your primary concern, symptoms, or reason for the visit"
              aria-invalid={fieldErrors.medicalCause ? "true" : "false"}
              className={fieldErrors.medicalCause ? "is-invalid" : ""}
            />
            <small className="medi-help-text">A short summary helps the doctor prepare before your appointment.</small>
            {fieldErrors.medicalCause ? <small className="field-error">{fieldErrors.medicalCause}</small> : null}
          </div>

          <div className="medi-field">
            <label htmlFor="allergies">Any Allergies</label>
            <select id="allergies" value={form.allergies} onChange={updateField("allergies")}>
              {yesNoOptions.map((option) => (
                <option key={option} value={option}>{option}</option>
              ))}
            </select>
            <small className="medi-help-text">Select "Yes" if you have known drug or food allergies.</small>
          </div>

          <div className="medi-field">
            <label htmlFor="diabetes">Diabetes</label>
            <select id="diabetes" value={form.diabetes} onChange={updateField("diabetes")}>
              {yesNoOptions.map((option) => (
                <option key={option} value={option}>{option}</option>
              ))}
            </select>
            <small className="medi-help-text">Share if you are currently diagnosed with diabetes.</small>
          </div>

          <div className="medi-field">
            <label htmlFor="blood-pressure">Blood Pressure</label>
            <select id="blood-pressure" value={form.bloodPressure} onChange={updateField("bloodPressure")}>
              {yesNoOptions.map((option) => (
                <option key={option} value={option}>{option}</option>
              ))}
            </select>
            <small className="medi-help-text">Select "Yes" if you have a blood pressure condition.</small>
          </div>

          <div className="medi-field">
            <label htmlFor="weight">Weight (kg)</label>
            <input id="weight" type="number" min="0" step="0.1" value={form.weight} onChange={updateField("weight")} placeholder="e.g. 64.5" />
            <small className="medi-help-text">Optional. Enter your current approximate weight.</small>
          </div>

          <div className="medi-field full-width">
            <label htmlFor="medications">Any Prior Medications</label>
            <select id="medications" value={form.priorMedications} onChange={updateField("priorMedications")}>
              {yesNoOptions.map((option) => (
                <option key={option} value={option}>{option}</option>
              ))}
            </select>
            <small className="medi-help-text">Let the care team know if you are already taking medication for this condition.</small>
          </div>

          <button className="btn primary full-width" type="submit" disabled={submitting || loadingDoctors}>
            {submitting ? "Saving and continuing..." : "Continue to Processing"}
          </button>
        </form>
      </div>
    </section>
  );
}
