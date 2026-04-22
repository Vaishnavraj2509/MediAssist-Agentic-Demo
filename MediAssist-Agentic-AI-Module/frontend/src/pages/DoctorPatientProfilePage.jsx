import { useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import DoctorLayout from "../components/layout/DoctorLayout.jsx";
import "../styles/doctor-dashboard.css";
import {
  getDoctorConsultation,
  getDoctorMedicalHistory,
  getDoctorPatientProfile,
  getDoctorTodayQueue,
  saveDoctorConsultationVitals,
} from "../api/doctorApi.js";
import { formatDoctorPersonName } from "../utils/doctorFormat.js";

function formatDateLabel(value) {
  if (!value) {
    return "-";
  }
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleDateString("en-GB", { day: "2-digit", month: "long", year: "numeric" });
}

function formatQueueTime(value) {
  if (!value) {
    return "-";
  }
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "-"
    : date.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
}

function formatLabOrderDate(value) {
  if (!value) {
    return "-";
  }
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "-"
    : date.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
}

function BackIcon() {
  return (
    <svg className="icon-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="15 18 9 12 15 6" />
    </svg>
  );
}

function ClockIcon() {
  return (
    <svg className="meta-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </svg>
  );
}

function UserIcon() {
  return (
    <svg className="meta-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M20 21a8 8 0 0 0-16 0" />
      <circle cx="12" cy="8" r="4" />
    </svg>
  );
}

function PhoneIcon() {
  return (
    <svg className="meta-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.8 19.8 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.8 19.8 0 0 1-3.07-8.67A2 2 0 0 1 4.08 2h3a2 2 0 0 1 2 1.72c.12.9.33 1.8.62 2.65a2 2 0 0 1-.45 2.11L8 9.94a16 16 0 0 0 6 6l1.46-1.25a2 2 0 0 1 2.11-.45 12.9 12.9 0 0 0 2.65.62A2 2 0 0 1 22 16.92z" />
    </svg>
  );
}

function MailIcon() {
  return (
    <svg className="meta-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <path d="m4 7 8 6 8-6" />
    </svg>
  );
}

function BookIcon() {
  return (
    <svg className="action-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M2 7a2 2 0 0 1 2-2h6v14H4a2 2 0 0 0-2 2z" />
      <path d="M22 7a2 2 0 0 0-2-2h-6v14h6a2 2 0 0 1 2 2z" />
    </svg>
  );
}

function StethoscopeIcon() {
  return (
    <svg className="action-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M6 3v4a4 4 0 0 0 8 0V3" />
      <path d="M10 3v4" />
      <path d="M18 10v3a4 4 0 1 1-8 0V7" />
      <circle cx="20" cy="15" r="2" />
    </svg>
  );
}

function VitalsEmptyIcon() {
  return (
    <svg className="vitals-empty-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M6 3v4a4 4 0 0 0 8 0V3" />
      <path d="M10 3v4" />
      <path d="M18 10v3a4 4 0 1 1-8 0V7" />
      <circle cx="20" cy="15" r="2" />
    </svg>
  );
}

function HeartIcon() {
  return (
    <svg className="vital-icon vital-icon-heart" viewBox="0 0 24 24" fill="currentColor" stroke="none">
      <path d="M12 21s-7.7-5.1-9.8-9.4C.4 7.9 3 4 6.9 4c2.2 0 3.7 1.3 5.1 3 1.4-1.7 2.9-3 5.1-3C21 4 23.6 7.9 21.8 11.6 19.7 15.9 12 21 12 21z" />
    </svg>
  );
}

function BPVitalIcon() {
  return (
    <svg className="vital-icon vital-icon-bp" viewBox="0 0 24 24">
      <rect x="2" y="2" width="20" height="20" rx="6" fill="currentColor" />
      <path d="M6 13h3l1.2-3 2.1 6 1.7-4H18" fill="none" stroke="#ffffff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function ThermometerIcon() {
  return (
    <svg className="vital-icon vital-icon-temp" viewBox="0 0 24 24">
      <rect x="10" y="3" width="4" height="12" rx="2" fill="currentColor" />
      <circle cx="12" cy="18" r="4" fill="currentColor" />
    </svg>
  );
}

function DropletIcon() {
  return (
    <svg className="vital-icon vital-icon-oxy" viewBox="0 0 24 24" fill="currentColor" stroke="none">
      <path d="M12 2s6 7 6 11a6 6 0 1 1-12 0c0-4 6-11 6-11z" />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg className="action-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="20 6 9 17 4 12" />
    </svg>
  );
}

export default function DoctorPatientProfilePage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { patientId } = useParams();
  const emptyVitals = {
    heartRate: "",
    systolic: "",
    diastolic: "",
    temperature: "",
    oxygen: "",
  };

  const [vitalsMode, setVitalsMode] = useState("empty");
  const [vitals, setVitals] = useState(emptyVitals);
  const [patientProfile, setPatientProfile] = useState(null);
  const [consultationData, setConsultationData] = useState(null);
  const [historyData, setHistoryData] = useState(null);
  const [liveQueuePosition, setLiveQueuePosition] = useState(null);
  const [loading, setLoading] = useState(true);
  const [savingVitals, setSavingVitals] = useState(false);
  const [error, setError] = useState("");
  const [savedVitals, setSavedVitals] = useState(emptyVitals);
  const [activeTab, setActiveTab] = useState("overview");
  const lastQueuePositionRef = useRef(null);

  const routePatient = location.state?.patient || null;
  const origin = location.state?.origin === "queue" ? "queue" : "patients";
  const hasVitalsValue = Object.values(vitals).some((value) => String(value).trim() !== "");

  useEffect(() => {
    let cancelled = false;

    async function loadProfile() {
      setLoading(true);
      try {
        const [profileData, consultation, history] = await Promise.all([
          getDoctorPatientProfile(patientId),
          getDoctorConsultation(patientId).catch(() => null),
          getDoctorMedicalHistory(patientId).catch(() => ({ labReports: [] })),
        ]);
        if (cancelled) {
          return;
        }
        setPatientProfile(profileData);
        setConsultationData(consultation);
        setHistoryData(history);
        const loadedVitals = {
          heartRate: consultation?.vitals?.heartRate != null ? String(consultation.vitals.heartRate) : "",
          systolic: consultation?.vitals?.systolicBp != null ? String(consultation.vitals.systolicBp) : "",
          diastolic: consultation?.vitals?.diastolicBp != null ? String(consultation.vitals.diastolicBp) : "",
          temperature: consultation?.vitals?.temperatureF != null ? String(consultation.vitals.temperatureF) : "",
          oxygen: consultation?.vitals?.oxygenSaturation != null ? String(consultation.vitals.oxygenSaturation) : "",
        };
        setVitals(loadedVitals);
        setSavedVitals(loadedVitals);
        setVitalsMode(Object.values(loadedVitals).some((value) => String(value).trim() !== "") ? "form" : "empty");
        setError("");
      } catch (loadError) {
        if (!cancelled) {
          setError(loadError.message || "Unable to load patient profile");
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    loadProfile();
    return () => {
      cancelled = true;
    };
  }, [patientId]);

  useEffect(() => {
    let cancelled = false;
    async function loadQueuePosition() {
      try {
        const data = await getDoctorTodayQueue();
        if (cancelled) return;
        const list = Array.isArray(data) ? data : [];
        const activeQueue = list.filter((item) => {
          const status = String(item?.status || "").toUpperCase();
          return status !== "COMPLETED" && status !== "CANCELLED" && status !== "NO_SHOW";
        });
        const index = activeQueue.findIndex(
          (item) => String(item?.patientId || "") === String(patientId || "")
        );
        const nextPosition = index >= 0 ? index + 1 : null;
        if (lastQueuePositionRef.current !== nextPosition) {
          lastQueuePositionRef.current = nextPosition;
          setLiveQueuePosition(nextPosition);
        }
      } catch {
        if (!cancelled) {
          if (lastQueuePositionRef.current !== null) {
            lastQueuePositionRef.current = null;
            setLiveQueuePosition(null);
          }
        }
      }
    }
    loadQueuePosition();
    const timer = window.setInterval(loadQueuePosition, 15000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [patientId]);

  const patient = useMemo(() => {
    const firstName = patientProfile?.firstName || routePatient?.firstName || "";
    const lastName = patientProfile?.lastName || routePatient?.lastName || "";
    return {
      id: patientProfile?.patientId || routePatient?.id || patientId,
      name: formatDoctorPersonName(firstName, lastName, routePatient?.name || "Patient"),
      age: patientProfile?.age ?? routePatient?.age ?? "-",
      gender: patientProfile?.gender || routePatient?.gender || "-",
      blood: patientProfile?.bloodGroup || routePatient?.blood || "-",
      complaint: patientProfile?.chiefComplaint || routePatient?.complaint || "Medical cause not recorded yet.",
      queueNumber: (liveQueuePosition ?? patientProfile?.queueNumber) || routePatient?.queueNumber || routePatient?.id || "-",
      phone: patientProfile?.phone || "-",
      email: patientProfile?.email || "-",
      dob: patientProfile?.dateOfBirth ? formatDateLabel(patientProfile.dateOfBirth) : "-",
      address: patientProfile?.address || "-",
      emergencyContact: patientProfile?.emergencyContact || "-",
      allergies: patientProfile?.allergies || "-",
      queueStatus: patientProfile?.queueStatus || routePatient?.status || "Waiting",
      scheduledTime: patientProfile?.scheduledTime ? formatQueueTime(patientProfile.scheduledTime) : routePatient?.time || "-",
      estimatedWait: patientProfile?.estimatedWaitMinutes == null ? routePatient?.estWait || "-" : `${patientProfile.estimatedWaitMinutes} min`,
    };
  }, [patientId, patientProfile, routePatient]);

  const patientAgeLabel = patient.age === "-" || patient.age == null ? "-" : `${patient.age} Years`;
  const patientYearsOldLabel = patient.age === "-" || patient.age == null ? "-" : `${patient.age} Years Old`;
  const hasUnsavedVitalsChanges = JSON.stringify(vitals) !== JSON.stringify(savedVitals);
  const labReports = historyData?.labReports || [];

  const handleClearVitals = () => {
    setVitals(emptyVitals);
  };

  const handleSaveVitals = async () => {
    if (!hasVitalsValue) return;
    try {
      setSavingVitals(true);
      const saved = await saveDoctorConsultationVitals(patientId, {
        heartRate: vitals.heartRate ? Number(vitals.heartRate) : null,
        systolicBp: vitals.systolic ? Number(vitals.systolic) : null,
        diastolicBp: vitals.diastolic ? Number(vitals.diastolic) : null,
        temperatureF: vitals.temperature ? Number(vitals.temperature) : null,
        oxygenSaturation: vitals.oxygen ? Number(vitals.oxygen) : null,
      });
      setConsultationData((prev) => ({ ...prev, vitals: saved }));
      setVitals({
        heartRate: saved?.heartRate != null ? String(saved.heartRate) : "",
        systolic: saved?.systolicBp != null ? String(saved.systolicBp) : "",
        diastolic: saved?.diastolicBp != null ? String(saved.diastolicBp) : "",
        temperature: saved?.temperatureF != null ? String(saved.temperatureF) : "",
        oxygen: saved?.oxygenSaturation != null ? String(saved.oxygenSaturation) : "",
      });
      setSavedVitals({
        heartRate: saved?.heartRate != null ? String(saved.heartRate) : "",
        systolic: saved?.systolicBp != null ? String(saved.systolicBp) : "",
        diastolic: saved?.diastolicBp != null ? String(saved.diastolicBp) : "",
        temperature: saved?.temperatureF != null ? String(saved.temperatureF) : "",
        oxygen: saved?.oxygenSaturation != null ? String(saved.oxygenSaturation) : "",
      });
      setVitalsMode("form");
      setError("");
    } catch (saveError) {
      setError(saveError.message || "Unable to save vitals");
    } finally {
      setSavingVitals(false);
    }
  };

  return (
    <DoctorLayout activeItem={origin === "queue" ? "Patient Queue" : "All Patients"} className="doctor-patient-profile-page">
      <main className="dash-main">
        <button
          type="button"
          className="profile-back-link"
          onClick={() => navigate(origin === "queue" ? "/doctor/queue" : "/doctor/patients")}
        >
          <BackIcon />
          {origin === "queue" ? "Back to Queue" : "Back to Patients"}
        </button>

        {error ? <div className="form-error">{error}</div> : null}

        <div className="card profile-top-card">
          <div className="patient-header">
            <div className="pt-avatar">{patient.name.split(" ").map((p) => p[0]).slice(0, 2).join("").toUpperCase()}</div>
            <div className="pt-info">
              <div className="pt-name">{patient.name}</div>
              <div className="pt-meta-row">
                <div className="pt-meta-item"><ClockIcon />{patientYearsOldLabel}</div>
                <div className="pt-meta-item"><UserIcon />{patient.gender}</div>
                <span className="badge badge-blood">{patient.blood} Blood</span>
                <span className="badge badge-blue">Queue #{patient.queueNumber}</span>
                <span className="badge badge-green">{patient.queueStatus}</span>
              </div>
              <div className="pt-meta-row">
                <div className="pt-meta-item"><PhoneIcon />{patient.phone}</div>
                <div className="pt-meta-item"><MailIcon /><a className="profile-email-link" href={patient.email === "-" ? undefined : `mailto:${patient.email}`}>{patient.email}</a></div>
              </div>
              <div className="profile-action-row">
                <button
                  type="button"
                  className="profile-btn profile-btn-blue"
                  onClick={() => navigate(`/doctor/patients/${patient.id}/history`, { state: { patient } })}
                >
                  <BookIcon />View Medical History
                </button>
                <button
                  type="button"
                  className="profile-btn profile-btn-green"
                  onClick={() => navigate(`/doctor/patients/${patient.id}/consultation`, { state: { patient } })}
                >
                  <StethoscopeIcon />Enter Consult Mode
                </button>
              </div>
            </div>
          </div>
        </div>

        <div className="card complaint-card">
          <div className="info-section-title">Current Medical Cause</div>
          <div className="complaint-text">{loading ? "Loading..." : patient.complaint}</div>
        </div>

        <div className="profile-lab-tab-strip queue-filter-tabs" role="tablist" aria-label="Patient profile sections">
          <button type="button" className={`queue-filter-tab ${activeTab === "overview" ? "is-active" : ""}`} onClick={() => setActiveTab("overview")}>
            Overview
          </button>
          <button type="button" className={`queue-filter-tab ${activeTab === "labs" ? "is-active" : ""}`} onClick={() => setActiveTab("labs")}>
            Lab Reports
          </button>
        </div>

        {activeTab === "labs" ? (
          <div className="card profile-lab-card">
            <div className="profile-lab-card-head">
              <div>
                <div className="info-section-title" style={{ marginBottom: "2px" }}>Lab Reports</div>
                <div className="profile-vitals-sub">Shared consultation lab orders for this patient</div>
              </div>
              <span className="badge badge-blue">{labReports.length} tests</span>
            </div>
            {!labReports.length ? (
              <div className="profile-lab-empty">No lab tests have been ordered for this patient yet.</div>
            ) : (
              <div className="profile-lab-table-wrap">
                <table className="profile-lab-table">
                  <thead>
                    <tr>
                      <th>Test Name</th>
                      <th>Status</th>
                      <th>Requested By</th>
                      <th>Ordered On</th>
                    </tr>
                  </thead>
                  <tbody>
                    {labReports.map((report) => (
                      <tr key={report.labOrderId || `${report.testName}-${report.orderedAt || ""}`}>
                        <td>{report.testName || "-"}</td>
                        <td>{report.status || "ORDERED"}</td>
                        <td>{report.requestedBy || "-"}</td>
                        <td>{formatLabOrderDate(report.orderedAt)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        ) : null}

        {activeTab === "overview" ? (
          <>
            <div className="card profile-vitals-card">
          <div className="profile-vitals-head">
            <div>
              <div className="info-section-title" style={{ marginBottom: "2px" }}>Vital Signs</div>
              <div className="profile-vitals-sub">Doctor records vitals during examination</div>
            </div>
            <span className={`badge ${hasVitalsValue ? "badge-green" : "badge-amber"}`}>
              {hasVitalsValue ? "Saved to Consultation" : "Pending Recording"}
            </span>
          </div>
          {vitalsMode === "empty" ? (
            <div className="profile-vitals-empty">
              <VitalsEmptyIcon />
              <div className="profile-vitals-empty-title">No vitals recorded yet</div>
              <div className="profile-vitals-empty-copy">Measure the patient and enter readings below to record vitals for this visit</div>
              <button type="button" className="profile-record-btn" onClick={() => setVitalsMode("form")}>+ Record Vitals</button>
            </div>
          ) : (
            <>
              <div className="profile-vitals-grid">
                <div className="profile-vital-input-card active">
                  <div className="profile-vital-label"><HeartIcon />Heart Rate</div>
                  <div className="profile-vital-value-row">
                    <span className="profile-vital-dash">-</span>
                    <input className="profile-vital-input" type="number" value={vitals.heartRate} onChange={(e) => setVitals((prev) => ({ ...prev, heartRate: e.target.value }))} />
                    <span className="profile-vital-unit">bpm</span>
                  </div>
                  <div className="profile-vital-normal">Normal: 60-100 bpm</div>
                </div>

                <div className="profile-vital-input-card">
                  <div className="profile-vital-label"><BPVitalIcon />Blood Pressure</div>
                  <div className="profile-vital-value-row bp">
                    <span className="profile-vital-dash">-</span>
                    <input className="profile-vital-input" type="number" value={vitals.systolic} onChange={(e) => setVitals((prev) => ({ ...prev, systolic: e.target.value }))} />
                    <span className="profile-vital-separator">/</span>
                    <span className="profile-vital-dash">-</span>
                    <input className="profile-vital-input" type="number" value={vitals.diastolic} onChange={(e) => setVitals((prev) => ({ ...prev, diastolic: e.target.value }))} />
                    <span className="profile-vital-unit">mmHg</span>
                  </div>
                  <div className="profile-vital-normal">Normal: 90/60-120/80</div>
                </div>

                <div className="profile-vital-input-card">
                  <div className="profile-vital-label"><ThermometerIcon />Temperature</div>
                  <div className="profile-vital-value-row">
                    <span className="profile-vital-dash">-</span>
                    <input className="profile-vital-input" type="number" value={vitals.temperature} onChange={(e) => setVitals((prev) => ({ ...prev, temperature: e.target.value }))} />
                    <span className="profile-vital-unit">°F</span>
                  </div>
                  <div className="profile-vital-normal">Normal: 97-99°F</div>
                </div>

                <div className="profile-vital-input-card">
                  <div className="profile-vital-label"><DropletIcon />Oxygen Sat.</div>
                  <div className="profile-vital-value-row">
                    <span className="profile-vital-dash">-</span>
                    <input className="profile-vital-input" type="number" value={vitals.oxygen} onChange={(e) => setVitals((prev) => ({ ...prev, oxygen: e.target.value }))} />
                    <span className="profile-vital-unit">SpO<sub>2</sub> %</span>
                  </div>
                  <div className="profile-vital-normal">Normal: &gt;= 95%</div>
                </div>
              </div>

              <div className="profile-vital-actions">
                {hasUnsavedVitalsChanges ? (
                  <button type="button" className="profile-btn profile-btn-blue profile-save-vitals-btn" onClick={handleSaveVitals} disabled={!hasVitalsValue || savingVitals}>
                    <CheckIcon />{savingVitals ? "Saving..." : "Save Vitals"}
                  </button>
                ) : null}
                <button type="button" className="profile-btn profile-btn-outline profile-clear-vitals-btn" onClick={handleClearVitals}>Clear</button>
              </div>
            </>
          )}
        </div>

        <div className="info-grid">
          <div className="card info-card">
            <div className="info-section-title">Personal Information</div>
            <div className="info-row"><span className="ir-label">Full Name</span><span className="ir-val">{patient.name}</span></div>
            <div className="info-row"><span className="ir-label">Date of Birth</span><span className="ir-val">{patient.dob}</span></div>
            <div className="info-row"><span className="ir-label">Age</span><span className="ir-val">{patientAgeLabel}</span></div>
            <div className="info-row"><span className="ir-label">Gender</span><span className="ir-val">{patient.gender}</span></div>
            <div className="info-row"><span className="ir-label">Blood Group</span><span className="ir-val">{patient.blood}</span></div>
            <div className="info-row"><span className="ir-label">Patient ID</span><span className="ir-val">{patient.id}</span></div>
          </div>
          <div className="card info-card">
            <div className="info-section-title">Visit Snapshot</div>
            <div className="info-row"><span className="ir-label">Known Allergies</span><span className="ir-val">{patient.allergies}</span></div>
            <div className="info-row"><span className="ir-label">Address</span><span className="ir-val">{patient.address}</span></div>
            <div className="info-row"><span className="ir-label">Emergency Contact</span><span className="ir-val">{patient.emergencyContact}</span></div>
            <div className="info-row"><span className="ir-label">Scheduled Time</span><span className="ir-val">{patient.scheduledTime}</span></div>
            <div className="info-row"><span className="ir-label">Estimated Wait</span><span className="ir-val">{patient.estimatedWait}</span></div>
            <div className="info-row"><span className="ir-label">Queue Status</span><span className="ir-val">{patient.queueStatus}</span></div>
          </div>
        </div>
          </>
        ) : null}
      </main>
    </DoctorLayout>
  );
}
