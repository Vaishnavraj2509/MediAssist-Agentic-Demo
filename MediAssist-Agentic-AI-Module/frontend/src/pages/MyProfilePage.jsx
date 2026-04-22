import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import PatientLayout from "../components/layout/PatientLayout.jsx";
import useQueueStatus from "../hooks/useQueueStatus.js";
import { getPatientLabReports } from "../api/queueApi.js";
import "../styles/dashboard.css";
import "../styles/my-profile.css";
import { logoutUser } from "../utils/session.js";
import { getLabel, getLanguageFromStorage, normalizeLanguage, translate } from "../utils/patientI18n.js";
import { getPatientNavItems, PATIENT_NAV_ROUTES, PATIENT_SIDEBAR_ICONS } from "../utils/patientSidebar.jsx";

const DEFAULT_PREFS = { sms: true, email: true, app: true, call: false, tips: true };

function readJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function buildInitials(name) {
  const parts = String(name || "").trim().split(" ").filter(Boolean);
  return `${parts[0]?.[0] || "P"}${parts[1]?.[0] || ""}`.toUpperCase();
}

function parseName(fullName) {
  const parts = String(fullName || "").trim().split(" ").filter(Boolean);
  return { firstName: parts[0] || "Patient", lastName: parts.slice(1).join(" ") || "" };
}

export default function MyProfilePage({ theme, onToggleTheme, language }) {
  const navigate = useNavigate();
  const uploadInputRef = useRef(null);
  const { queueData } = useQueueStatus();

  const [activeItem, setActiveItem] = useState("My Profile");
  const [prefs, setPrefs] = useState(() => readJson("patientNotificationPrefs", DEFAULT_PREFS));
  const [uploadedReports, setUploadedReports] = useState(() => readJson("patientLabReports", []));
  const [doctorOrderedReports, setDoctorOrderedReports] = useState([]);
  const [scanning, setScanning] = useState(false);
  const [scanMessage, setScanMessage] = useState("");

  const profileData = readJson("patientProfileData", {});
  const currentLanguage = normalizeLanguage(language || getLanguageFromStorage());
  const tn = (key) => getLabel(currentLanguage, "nav", key);
  const tc = (key) => getLabel(currentLanguage, "common", key);
  const tp = (key) => getLabel(currentLanguage, "profile", key);
  const fullName = localStorage.getItem("patientName") || profileData.fullName || getLabel(getLanguageFromStorage(), "common", "patientFallback");
  const patientId = localStorage.getItem("patientId") || profileData.patientId || "--";
  const patientEmail = localStorage.getItem("patientEmail") || profileData.email || tc("notAvailable");
  const patientPhone = localStorage.getItem("patientPhone") || profileData.phone || tc("notAvailable");
  const patientIdLabel = patientId !== "--" ? `Patient #${patientId}` : tc("patientIdUnavailable");

  const queueSnapshot = queueData || readJson("queueData", {});
  const reports = useMemo(() => [...uploadedReports, ...doctorOrderedReports], [doctorOrderedReports, uploadedReports]);

  const personal = useMemo(() => {
    const split = parseName(fullName);
    return {
      firstName: profileData.firstName || split.firstName,
      lastName: profileData.lastName || split.lastName,
      dob: profileData.dob || tc("notSet"),
      age: profileData.age || tc("notSet"),
      gender: profileData.gender || tc("notSet"),
      bloodGroup: profileData.bloodGroup || tc("notSet"),
      medicalCause: profileData.medicalCause || tc("notSet"),
      allergies: profileData.allergies || tc("notSet"),
      diabetes: profileData.diabetes || tc("notSet"),
      bloodPressure: profileData.bloodPressure || tc("notSet"),
      weight: profileData.weight || tc("notSet"),
      priorMedications: profileData.priorMedications || tc("notSet"),
      city: profileData.city || tc("notSet"),
      address: profileData.address || tc("notSet"),
    };
  }, [fullName, profileData]);

  const careTeam = useMemo(() => {
    const fromProfile = Array.isArray(profileData.careTeam) ? profileData.careTeam : [];
    if (fromProfile.length > 0) return fromProfile;
    return [{ name: queueSnapshot?.doctorName || getLabel(currentLanguage, "dashboard", "doctorPending"), specialization: queueSnapshot?.department || getLabel(currentLanguage, "dashboard", "departmentPending"), room: queueSnapshot?.doctorRoom || getLabel(currentLanguage, "dashboard", "roomPending") }];
  }, [currentLanguage, profileData.careTeam, queueSnapshot?.department, queueSnapshot?.doctorName, queueSnapshot?.doctorRoom]);

  useEffect(() => localStorage.setItem("patientNotificationPrefs", JSON.stringify(prefs)), [prefs]);
  useEffect(() => localStorage.setItem("patientLabReports", JSON.stringify(uploadedReports)), [uploadedReports]);

  useEffect(() => {
    let cancelled = false;

    async function loadLabReports() {
      try {
        const response = await getPatientLabReports();
        if (cancelled) {
          return;
        }
        const nextReports = Array.isArray(response?.labReports) ? response.labReports.map((report) => {
          const reportName = report?.testName || "Lab Test";
          const { category, categoryClass } = getCategoryMeta(reportName);
          const orderedAt = report?.orderedAt ? new Date(report.orderedAt) : null;
          return {
            id: `doctor-${report?.labOrderId || reportName}`,
            uploaded: Boolean(report?.resultSummary || report?.labName),
            reportName,
            orderedBy: report?.requestedBy || queueSnapshot?.doctorName || tc("unknown"),
            reportDate: orderedAt && !Number.isNaN(orderedAt.getTime())
              ? orderedAt.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" })
              : tc("notAvailable"),
            category,
            categoryClass,
            status: report?.status || "ORDERED",
            source: "doctor",
          };
        }) : [];
        setDoctorOrderedReports(nextReports);
      } catch {
        if (!cancelled) {
          setDoctorOrderedReports([]);
        }
      }
    }

    loadLabReports();
    return () => {
      cancelled = true;
    };
  }, [currentLanguage, queueSnapshot?.doctorName]);

  const reportCountLabel = useMemo(() => {
    const uploaded = reports.filter((r) => r.uploaded).length;
    return translate(currentLanguage, "profile", "reportsLabel", { total: reports.length, uploaded });
  }, [currentLanguage, reports]);

  const getCategoryMeta = (fileName) => {
    const name = String(fileName || "").toLowerCase();
    if (name.includes("allergy")) return { category: tp("allergy"), categoryClass: "orange" };
    if (name.includes("xray") || name.includes("scan") || name.includes("mri")) return { category: tp("imaging"), categoryClass: "blue" };
    return { category: tp("bloodTest"), categoryClass: "red" };
  };

  const getCategoryLabel = (category) => {
    if (category === "Blood Test" || category === tp("bloodTest")) return tp("bloodTest");
    if (category === "Allergy" || category === tp("allergy")) return tp("allergy");
    if (category === "Imaging" || category === tp("imaging")) return tp("imaging");
    return category;
  };

  const readFileAsBase64 = (file) =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result).split(",")[1]);
      reader.onerror = () => reject(new Error("File read failed"));
      reader.readAsDataURL(file);
    });

  const parseAiJson = (text) => {
    const cleaned = String(text || "").replace(/```json|```/g, "").trim();
    return JSON.parse(cleaned);
  };

  const scanReportWithAi = async (file) => {
    const apiKey = import.meta.env.VITE_ANTHROPIC_API_KEY;
    if (!apiKey) {
      return null;
    }

    const base64 = await readFileAsBase64(file);
    const isImage = file.type.startsWith("image/");
    const isPdf = file.type === "application/pdf";
    const blocks = [];

    if (isImage) {
      blocks.push({
        type: "image",
        source: { type: "base64", media_type: file.type, data: base64 },
      });
    } else if (isPdf) {
      blocks.push({
        type: "document",
        source: { type: "base64", media_type: "application/pdf", data: base64 },
      });
    }

    blocks.push({
      type: "text",
      text: `You are extracting metadata from a medical report file.
Return ONLY valid JSON (no markdown) with:
{
  "reportName": "full report/test name",
  "orderedBy": "doctor/lab/hospital name or Unknown",
  "reportDate": "DD Mon YYYY if found else empty"
}`,
    });

    const response = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-api-key": apiKey,
        "anthropic-version": import.meta.env.VITE_ANTHROPIC_VERSION || "2023-06-01",
        "anthropic-dangerous-direct-browser-access": "true",
      },
      body: JSON.stringify({
        model: import.meta.env.VITE_ANTHROPIC_MODEL || "claude-sonnet-4-20250514",
        max_tokens: 350,
        messages: [{ role: "user", content: blocks }],
      }),
    });

    if (!response.ok) {
      return null;
    }

    const payload = await response.json();
    const rawText = (payload.content || []).map((b) => b.text || "").join("").trim();
    return parseAiJson(rawText);
  };

  const handleReportUpload = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const finalize = (meta) => {
      const { category, categoryClass } = getCategoryMeta(meta.reportName || file.name);
      const todayDate = new Date().toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
      setUploadedReports((prev) => [
        {
          id: `lab-${Date.now()}`,
          uploaded: true,
          reportName: meta.reportName || file.name.replace(/\.[^.]+$/, ""),
          orderedBy: meta.orderedBy || queueSnapshot?.doctorName || tp("selfUpload"),
          reportDate: meta.reportDate || todayDate,
          category,
          categoryClass,
          status: tp("uploaded"),
          source: "upload",
        },
        ...prev,
      ]);
      event.target.value = "";
    };

    setScanning(true);
    setScanMessage(tp("scanInline"));

    scanReportWithAi(file)
      .then((aiMeta) => {
        if (aiMeta && typeof aiMeta === "object") {
          finalize(aiMeta);
          return;
        }
        finalize({});
      })
      .catch(() => finalize({}))
      .finally(() => {
        setScanning(false);
        setScanMessage("");
      });
  };

  const handleRemoveReport = (reportId) => {
    setUploadedReports((prev) => prev.filter((item) => item.id !== reportId));
  };

  const navItems = getPatientNavItems(currentLanguage);

  const handleNavClick = (item) => {
    setActiveItem(item.label);
    const route = PATIENT_NAV_ROUTES[item.label];
    if (route) navigate(route);
  };
  const icons = PATIENT_SIDEBAR_ICONS;

  return (
    <PatientLayout
      patientName={fullName}
      patientIdLabel={patientIdLabel}
      navItems={navItems}
      activeItem={activeItem}
      onNavClick={handleNavClick}
      onSignOut={() => logoutUser("patient")}
      icons={icons}
      mainLabel={tc("main")}
      notificationLabel={tc("notifications")}
      signOutLabel={tc("signOut")}
      className="my-profile-page"
    >
      <main className="profile-main">
        <div className="profile-content">
          {onToggleTheme ? (
            <div className="profile-controls">
              <button type="button" className="theme-toggle" onClick={onToggleTheme} aria-label={tc("toggleTheme")}>
                {theme === "light" ? (
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v2M12 19v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M3 12h2M19 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /><circle cx="12" cy="12" r="4" fill="none" stroke="currentColor" strokeWidth="1.6" /></svg>
                ) : (
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a7 7 0 1 0 10.5 10.5z" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /></svg>
                )}
              </button>
            </div>
          ) : null}

          <div className="profile-header-card">
            <div className="profile-avatar-wrap"><div className="profile-avatar-large">{buildInitials(fullName)}</div><div className="avatar-edit-btn"></div></div>
            <div className="profile-meta">
              <div className="profile-name">{fullName}</div>
              <div className="profile-id">{tp("patientId")}: {patientId} - {tp("organization")}: {localStorage.getItem("organizationId") || "org-001"}</div>
              <div className="profile-tags"><span className="tag tag-green">{tp("activePatient")}</span><span className="tag tag-blue">{tp("queueConnected")}</span><span className="tag tag-gray">{tp("bloodGroup")} {personal.bloodGroup}</span></div>
              <div className="profile-quick-info"><div>{tp("email")} {patientEmail}</div><div>{tp("phone")} {patientPhone}</div><div>{tp("city")} {personal.city}</div></div>
            </div>
            <div className="profile-actions">
              <button className="btn btn-primary btn-sm" type="button" aria-label={tp("editProfile")} title={tp("editProfile")}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M12 20h9" />
                  <path d="M16.5 3.5a2.12 2.12 0 1 1 3 3L7 19l-4 1 1-4 12.5-12.5Z" />
                </svg>
              </button>
            </div>
          </div>

          <div className="section-divider"><span>{tp("labReports")}</span></div>
          <div className="card p-card">
            <div className="card-header">
              <div className="card-title">{tp("labReports")}</div>
              <div className="card-header-actions">
                <span className="muted">{reportCountLabel}</span>
                <button type="button" className="btn btn-primary btn-sm" onClick={() => uploadInputRef.current?.click()} disabled={scanning}>
                  {scanning ? tp("scanning") : tp("uploadReport")}
                </button>
                <input ref={uploadInputRef} type="file" accept=".pdf,.jpg,.jpeg,.png" style={{ display: "none" }} onChange={handleReportUpload} />
              </div>
            </div>
            {scanMessage ? <div className="scan-inline-msg">{scanMessage}</div> : null}
            <div className="card-body table-wrap">
              <table className="lab-table">
                <thead><tr><th></th><th>{tp("reportName")}</th><th>{tp("orderedBy")}</th><th>{tp("date")}</th><th>{tp("category")}</th><th>{tp("status")}</th><th className="row-action-col" /></tr></thead>
                <tbody>
                  {reports.map((report) => (
                    <tr key={report.id} className="report-row">
                      <td>{report.uploaded ? tc("yes") : tc("no")}</td>
                      <td>{report.reportName}</td>
                      <td>{report.orderedBy || queueSnapshot?.doctorName || tc("unknown")}</td>
                      <td>{report.reportDate}</td>
                      <td><span className={`pill ${report.categoryClass || "blue"}`}>{getCategoryLabel(report.category)}</span></td>
                      <td><span className="ok">{report.status === "Uploaded" ? tp("uploaded") : report.status === "Pending" ? tc("pending") : (report.status || (report.uploaded ? tp("uploaded") : tc("pending")))}</span></td>
                      <td className="row-action">
                        {report.source === "upload" ? (
                          <button type="button" className="hover-remove" onClick={() => handleRemoveReport(report.id)} aria-label={`${tp("remove")} ${report.reportName}`}>×</button>
                        ) : null}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="section-divider"><span>{tp("personalMedical")}</span></div>
          <div className="card p-card">
            <div className="card-header"><div className="card-title">{tp("personalInfo")}</div></div>
            <div className="card-body fields">
              <div><label>{tp("firstName")}</label><div>{personal.firstName}</div></div>
              <div><label>{tp("lastName")}</label><div>{personal.lastName || tc("notSet")}</div></div>
              <div><label>{tp("age")}</label><div>{personal.age}</div></div>
              <div><label>{tp("gender")}</label><div>{personal.gender}</div></div>
              <div><label>{tp("bloodGroup")}</label><div>{personal.bloodGroup}</div></div>
              <div><label>Medical Cause</label><div>{personal.medicalCause}</div></div>
              <div><label>{tp("allergies")}</label><div>{personal.allergies}</div></div>
              <div><label>Diabetes</label><div>{personal.diabetes}</div></div>
              <div><label>Blood Pressure</label><div>{personal.bloodPressure}</div></div>
              <div><label>Weight</label><div>{personal.weight === tc("notSet") ? personal.weight : `${personal.weight} kg`}</div></div>
              <div><label>Prior Medications</label><div>{personal.priorMedications}</div></div>
            </div>
          </div>

          <div className="section-divider"><span>{tp("careAndNotif")}</span></div>
          <div className="grid-two">
            <div className="card p-card">
              <div className="card-header"><div className="card-title">{tp("myCareTeam")}</div></div>
              <div className="card-body">{careTeam.map((doctor) => <div className="doc" key={`${doctor.name}-${doctor.room || "na"}`}>{doctor.name} - {doctor.specialization || tp("general")} - {doctor.room || getLabel(currentLanguage, "dashboard", "roomPending")}</div>)}</div>
            </div>
            <div className="card p-card">
              <div className="card-header"><div className="card-title">{tp("notifPrefs")}</div></div>
              <div className="card-body">
                {[["sms", tp("smsReminders")], ["email", tp("emailNotifications")], ["app", tp("inAppAlerts")], ["call", tp("callReminders")], ["tips", tp("healthTips")]].map(([key, label]) => (
                  <div className="toggle-row" key={key}><span>{label}</span><button type="button" className={`toggle ${prefs[key] ? "on" : "off"}`} onClick={() => setPrefs((p) => ({ ...p, [key]: !p[key] }))} /></div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </main>
    </PatientLayout>
  );
}
