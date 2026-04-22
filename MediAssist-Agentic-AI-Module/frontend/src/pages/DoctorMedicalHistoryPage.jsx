import { useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import DoctorLayout from "../components/layout/DoctorLayout.jsx";
import "../styles/doctor-dashboard.css";
import { getDoctorMedicalHistory } from "../api/doctorApi.js";

function BackIcon() {
  return (
    <svg className="icon-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="15 18 9 12 15 6" />
    </svg>
  );
}

function CalendarIcon() {
  return (
    <svg className="mh-calendar-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="4" width="18" height="18" rx="2" />
      <line x1="16" y1="2" x2="16" y2="6" />
      <line x1="8" y1="2" x2="8" y2="6" />
      <line x1="3" y1="10" x2="21" y2="10" />
    </svg>
  );
}

function StethoscopeIcon() {
  return (
    <svg className="mh-action-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M6 3v4a4 4 0 0 0 8 0V3" />
      <path d="M10 3v4" />
      <path d="M18 10v3a4 4 0 1 1-8 0V7" />
      <circle cx="20" cy="15" r="2" />
    </svg>
  );
}

function PillIcon() {
  return (
    <svg className="mh-action-icon pill" viewBox="0 0 24 24" aria-hidden="true">
      <defs>
        <linearGradient id="pillGradHistory" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#ff6b6b" />
          <stop offset="100%" stopColor="#ef4444" />
        </linearGradient>
      </defs>
      <rect x="3" y="7" width="18" height="10" rx="5" fill="#fde68a" />
      <path d="M12 7h4a5 5 0 0 1 0 10h-4z" fill="url(#pillGradHistory)" />
      <line x1="12" y1="7" x2="12" y2="17" stroke="#f59e0b" strokeWidth="1.5" />
    </svg>
  );
}

function formatDate(value) {
  if (!value) return "-";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleDateString("en-GB", { day: "2-digit", month: "long", year: "numeric" });
}

function buildPatientState(routePatient, historyData, patientId) {
  const parts = (historyData?.patientName || routePatient?.name || "Patient").trim().split(/\s+/);
  return {
    id: patientId,
    name: historyData?.patientName || routePatient?.name || "Patient",
    firstName: parts[0] || routePatient?.firstName || "",
    lastName: parts.slice(1).join(" ") || routePatient?.lastName || "",
  };
}

export default function DoctorMedicalHistoryPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { patientId } = useParams();
  const routePatient = location.state?.patient || null;
  const [activeTab, setActiveTab] = useState("history");
  const [prescriptionModal, setPrescriptionModal] = useState(null);
  const [historyData, setHistoryData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;

    async function loadHistory() {
      setLoading(true);
      try {
        const data = await getDoctorMedicalHistory(patientId);
        if (!cancelled) {
          setHistoryData(data);
          setError("");
        }
      } catch (loadError) {
        if (!cancelled) {
          setError(loadError.message || "Unable to load medical history");
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    loadHistory();
    return () => {
      cancelled = true;
    };
  }, [patientId]);

  const patient = useMemo(
    () => buildPatientState(routePatient, historyData, patientId),
    [historyData, patientId, routePatient]
  );

  const historyItems = historyData?.history || [];
  const labReports = historyData?.labReports || [];

  return (
    <DoctorLayout activeItem="All Patients" className="doctor-medical-history-page">
      <main className="dash-main">
        <button type="button" className="profile-back-link" onClick={() => navigate(`/doctor/patients/${patient.id}`, { state: { patient } })}>
          <BackIcon />
          Back to Profile
        </button>

        {error ? <div className="form-error">{error}</div> : null}

        <div className="mh-top-row">
          <div>
            <h1 className="mh-title">Medical History</h1>
            <div className="mh-subtitle">
              {patient.name}{" · "}Patient ID: {patient.id}{" · "}
              {loading ? "Loading visits..." : `${historyData?.totalVisits || 0} visits on record`}
            </div>
          </div>
          <button type="button" className="mh-start-btn" onClick={() => navigate(`/doctor/patients/${patient.id}/consultation`, { state: { patient } })}>
            <StethoscopeIcon />Start Consultation
          </button>
        </div>

        <div className="mh-tab-strip">
          <button type="button" className={`mh-tab ${activeTab === "history" ? "active" : ""}`} onClick={() => setActiveTab("history")}><span className="mh-tab-emoji">📋</span>History</button>
          <button type="button" className={`mh-tab ${activeTab === "labs" ? "active" : ""}`} onClick={() => setActiveTab("labs")}><span className="mh-tab-emoji">🧪</span>Lab Reports</button>
        </div>

        {activeTab === "history" ? (
          <div className="mh-list">
            {loading ? <div className="card">Loading medical history...</div> : null}
            {!loading && !historyItems.length ? <div className="card">No completed consultations found for this patient yet.</div> : null}
            {!loading && historyItems.map((entry, index) => (
              <article key={entry.consultationId || `${entry.consultationDate}-${index}`} className={`mh-card ${index === historyItems.length - 1 ? "accent" : ""}`}>
                <div className="mh-card-head">
                  <div className="mh-date"><CalendarIcon />{formatDate(entry.consultationDate)}</div>
                  <span className="mh-status">Completed</span>
                </div>
                <h2 className="mh-condition">{entry.title || "Consultation"}</h2>
                <div className="mh-meta">
                  {entry.doctorName || "Doctor"}{" · "}{entry.specialty || "General Medicine"}{" · "}Visit Duration: {entry.visitDurationMinutes ?? 0} mins
                </div>
                <div className="mh-note">{entry.doctorNotes || "No doctor notes recorded."}</div>
                <div className="mh-tags">
                  <button
                    type="button"
                    className="mh-prescriptions-btn"
                    onClick={() => setPrescriptionModal({
                      title: entry.title || "Consultation",
                      date: formatDate(entry.consultationDate),
                      prescriptions: entry.prescriptions || [],
                    })}
                  >
                    <PillIcon />
                    View Prescriptions
                  </button>
                </div>
              </article>
            ))}
          </div>
        ) : null}

        {activeTab === "labs" ? (
          <div className="mh-lab-list">
            {loading ? <div className="card">Loading lab reports...</div> : null}
            {!loading && !labReports.length ? <div className="card">No lab orders have been recorded yet.</div> : null}
            {!loading && labReports.map((report) => (
              <article key={report.labOrderId || `${report.testName}-${report.orderedAt}`} className="mh-lab-card">
                <div className="mh-lab-left">
                  <div className="mh-lab-icon blue">🧪</div>
                  <div>
                    <h3 className="mh-lab-title">{report.testName}</h3>
                    <div className="mh-lab-sub">
                      Requested: {formatDate(report.orderedAt)}{" · "}{report.requestedBy || "Doctor"}{" · "}{report.labName || "Lab not assigned"}
                    </div>
                  </div>
                </div>
                <div className="mh-lab-right">
                  <span className={`mh-lab-status ${String(report.status || "").toLowerCase() === "normal" ? "green" : "amber"}`}>
                    {report.resultSummary || report.status || "Ordered"}
                  </span>
                  <button type="button" className="mh-lab-view-btn" onClick={() => setPrescriptionModal({
                    title: report.testName,
                    date: formatDate(report.orderedAt),
                    prescriptions: [{ name: "Status", dosage: report.status || "Ordered", frequency: report.resultSummary || "-", duration: report.labName || "-" }],
                  })}>
                    View
                  </button>
                </div>
              </article>
            ))}
          </div>
        ) : null}

        {prescriptionModal ? (
          <div className="mh-modal-backdrop" onClick={() => setPrescriptionModal(null)}>
            <div className="mh-modal" onClick={(event) => event.stopPropagation()}>
              <div className="mh-modal-head">
                <div>
                  <div className="mh-modal-title">Details</div>
                  <div className="mh-modal-sub">{prescriptionModal.title}{" · "}{prescriptionModal.date}</div>
                </div>
                <button type="button" className="mh-modal-close" onClick={() => setPrescriptionModal(null)}>Close</button>
              </div>
              <div className="mh-modal-list">
                {prescriptionModal.prescriptions.length ? prescriptionModal.prescriptions.map((item, index) => (
                  <div key={`${item.name}-${index}`} className="mh-modal-row">
                    <div><span className="mh-modal-label">Name:</span> {item.name || "-"}</div>
                    <div><span className="mh-modal-label">Dosage:</span> {item.dosage || "-"}</div>
                    <div><span className="mh-modal-label">Frequency:</span> {item.frequency || "-"}</div>
                    {"duration" in item ? <div><span className="mh-modal-label">Duration:</span> {item.duration || "-"}</div> : null}
                  </div>
                )) : <div className="mh-modal-row">No prescription details available.</div>}
              </div>
            </div>
          </div>
        ) : null}
      </main>
    </DoctorLayout>
  );
}
