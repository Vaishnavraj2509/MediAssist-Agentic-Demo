import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import PatientLayout from "../components/layout/PatientLayout.jsx";
import "../styles/dashboard.css";
import "../styles/visit-history.css";
import { formatDate, formatTimeRange } from "../utils/queueFormat.js";
import { logoutUser } from "../utils/session.js";
import { getLabel, getLanguageFromStorage, normalizeLanguage, translate } from "../utils/patientI18n.js";
import { getPatientNavItems, PATIENT_NAV_ROUTES, PATIENT_SIDEBAR_ICONS } from "../utils/patientSidebar.jsx";

const DEFAULT_VISITS = [
  {
    id: "v1",
    date: "2026-03-21T09:30:00.000Z",
    doctorName: "Dr. Prasad Chede",
    department: "General Medicine",
    room: "Room 101",
    diagnosis: "Seasonal allergic rhinitis",
    prescription: "Cetirizine 5mg",
    status: "Completed",
    followUpDate: "2026-04-05",
  },
  {
    id: "v2",
    date: "2026-02-10T11:00:00.000Z",
    doctorName: "Dr. Meena Sharma",
    department: "Pulmonology",
    room: "Room 204",
    diagnosis: "Mild asthma follow-up",
    prescription: "Montelukast 10mg",
    status: "Completed",
    followUpDate: "",
  },
  {
    id: "v3",
    date: "2025-11-05T16:15:00.000Z",
    doctorName: "Dr. Ankit Joshi",
    department: "Dental",
    room: "Room D-12",
    diagnosis: "Routine dental cleaning",
    prescription: "Mouthwash twice daily",
    status: "Completed",
    followUpDate: "",
  },
];

function readJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

export default function VisitHistoryPage({ theme, onToggleTheme, language }) {
  const navigate = useNavigate();
  const [activeItem, setActiveItem] = useState("Visit History");
  const [patientName] = useState(() => localStorage.getItem("patientName") || getLabel(getLanguageFromStorage(), "common", "patientFallback"));
  const [patientId] = useState(() => localStorage.getItem("patientId") || "");
  const currentLanguage = normalizeLanguage(language || getLanguageFromStorage());
  const tn = (key) => getLabel(currentLanguage, "nav", key);
  const tc = (key) => getLabel(currentLanguage, "common", key);
  const th = (key) => getLabel(currentLanguage, "history", key);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [visits] = useState(() => readJson("patientVisitHistory", DEFAULT_VISITS));
  const patientIdLabel = patientId ? `Patient #${patientId}` : tc("patientIdUnavailable");

  const navItems = getPatientNavItems(currentLanguage);

  const handleNavClick = (item) => {
    setActiveItem(item.label);
    const route = PATIENT_NAV_ROUTES[item.label];
    if (route) navigate(route);
  };
  const icons = PATIENT_SIDEBAR_ICONS;

  const filteredVisits = useMemo(() => {
    return visits
      .filter((visit) => (statusFilter === "All" ? true : visit.status === statusFilter))
      .filter((visit) => {
        const text = `${visit.doctorName} ${visit.department} ${visit.diagnosis} ${visit.prescription}`.toLowerCase();
        return text.includes(query.toLowerCase());
      })
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  }, [query, statusFilter, visits]);

  const completedCount = visits.filter((visit) => visit.status === "Completed").length;
  const nextFollowUp = filteredVisits.find((visit) => visit.followUpDate)?.followUpDate || "";

  return (
    <PatientLayout
      patientName={patientName}
      patientIdLabel={patientIdLabel}
      navItems={navItems}
      activeItem={activeItem}
      onNavClick={handleNavClick}
      onSignOut={() => logoutUser("patient")}
      icons={icons}
      mainLabel={tc("main")}
      notificationLabel={tc("notifications")}
      signOutLabel={tc("signOut")}
      className="visit-history-page"
    >
      {onToggleTheme ? (
        <button type="button" className="theme-toggle" onClick={onToggleTheme} aria-label={tc("toggleTheme")}>
          {theme === "light" ? (
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v2M12 19v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M3 12h2M19 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /><circle cx="12" cy="12" r="4" fill="none" stroke="currentColor" strokeWidth="1.6" /></svg>
          ) : (
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a7 7 0 1 0 10.5 10.5z" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /></svg>
          )}
        </button>
      ) : null}

      <main className="dash-main vh-main">
        <div className="dash-topbar">
          <div>
            <div className="confirmed-pill">
              <div className="conf-icon"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12" /></svg></div>
              <span className="conf-text">{th("pill")}</span>
            </div>
            <h1 className="dash-greeting">{th("heading")}</h1>
            <p className="dash-sub">{th("sub")}</p>
          </div>
          <div className="time-chip"><span>{translate(currentLanguage, "history", "totalVisits", { count: visits.length })}</span></div>
        </div>

        <div className="vh-stat-grid">
          <div className="card card-sm"><div className="vh-stat-label">{th("completed")}</div><div className="vh-stat-value">{completedCount}</div></div>
          <div className="card card-sm"><div className="vh-stat-label">{th("followUp")}</div><div className="vh-stat-value">{nextFollowUp ? formatDate(nextFollowUp) : tc("none")}</div></div>
        </div>

        <div className="card vh-card">
          <div className="vh-toolbar">
            <input
              className="vh-search"
              type="text"
              placeholder={th("searchPlaceholder")}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            <select className="vh-filter" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
              <option value="All">{th("all")}</option>
              <option value="Completed">{th("completed")}</option>
              <option value="Cancelled">{th("cancelled")}</option>
            </select>
          </div>

          <div className="vh-table-wrap">
            <table className="vh-table">
              <thead>
                <tr>
                  <th>{th("date")}</th>
                  <th>{th("doctor")}</th>
                  <th>{th("department")}</th>
                  <th>{th("diagnosis")}</th>
                  <th>{th("prescription")}</th>
                  <th>{th("status")}</th>
                  <th>{th("followUpTitle")}</th>
                </tr>
              </thead>
              <tbody>
                {filteredVisits.length === 0 ? (
                  <tr><td colSpan="7" className="vh-empty">{th("empty")}</td></tr>
                ) : (
                  filteredVisits.map((visit) => (
                    <tr key={visit.id}>
                      <td>{formatDate(visit.date)}</td>
                      <td>{visit.doctorName}</td>
                      <td>{visit.department}</td>
                      <td>{visit.diagnosis}</td>
                      <td>{visit.prescription}</td>
                      <td>
                        <span className={`badge ${visit.status === "Completed" ? "badge-green" : "badge-orange"}`}>
                          {visit.status === "Completed" ? th("completed") : th("cancelled")}
                        </span>
                      </td>
                      <td>{visit.followUpDate ? formatDate(visit.followUpDate) : "-"}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </main>
    </PatientLayout>
  );
}

