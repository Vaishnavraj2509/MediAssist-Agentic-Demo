import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import PatientLayout from "../components/layout/PatientLayout.jsx";
import StatCard from "../components/dashboard/StatCard.jsx";
import AppointmentSummary from "../components/dashboard/AppointmentSummary.jsx";
import NotificationBanner from "../components/dashboard/NotificationBanner.jsx";
import QueueProgress from "../components/queue/QueueProgress.jsx";
import "../styles/dashboard.css";
import useQueueStatus from "../hooks/useQueueStatus.js";
import { formatCountdown, formatTime, formatTimeRange } from "../utils/queueFormat.js";
import { logoutUser } from "../utils/session.js";
import { getLabel, getLanguageFromStorage, normalizeLanguage, translate } from "../utils/patientI18n.js";
import { getPatientNavItems, PATIENT_NAV_ROUTES, PATIENT_SIDEBAR_ICONS } from "../utils/patientSidebar.jsx";

export default function QueueStatusPage({ theme, onToggleTheme, language }) {
  const navigate = useNavigate();
  const [activeItem, setActiveItem] = useState("Queue Status");
  const [showBreakNotice, setShowBreakNotice] = useState(false);
  const [breakNotice, setBreakNotice] = useState({ title: "", message: "" });
  const [patientName] = useState(() => localStorage.getItem("patientName") || getLabel(getLanguageFromStorage(), "common", "patientFallback"));
  const [patientId] = useState(() => localStorage.getItem("patientId") || "");
  const previousDoctorActiveRef = useRef(null);
  const currentLanguage = normalizeLanguage(language || getLanguageFromStorage());
  const tn = (key) => getLabel(currentLanguage, "nav", key);
  const tc = (key) => getLabel(currentLanguage, "common", key);
  const tq = (key) => getLabel(currentLanguage, "queue", key);
  const { queueData, error } = useQueueStatus();
  const patientIdLabel = patientId ? `Patient #${patientId}` : tc("patientIdUnavailable");

  const navItems = getPatientNavItems(currentLanguage);

  const handleNavClick = (item) => {
    setActiveItem(item.label);
    const route = PATIENT_NAV_ROUTES[item.label];
    if (route) {
      navigate(route);
    }
  };
  const icons = PATIENT_SIDEBAR_ICONS;

  const countdown = useMemo(() => formatCountdown(queueData?.estimatedStartTime), [queueData?.estimatedStartTime]);
  const queueNumber = Number(queueData?.queueNumber || 0);
  const patientsAhead = queueData?.patientsAhead ?? 0;
  const totalInQueue = Math.max(queueNumber, patientsAhead + 1);
  const seenPatients = Math.max(0, queueNumber - patientsAhead - 1);
  const queueDots = Array.from({ length: Math.max(totalInQueue, 1) }, (_, index) => {
    const current = index + 1;
    let className = "qd-future";
    if (current < queueNumber) {
      className = "qd-past";
    } else if (current === queueNumber) {
      className = "qd-active";
    }
    return { label: String(current), className };
  });
  const queueMiniStats = [
    { value: String(patientsAhead), label: getLabel(currentLanguage, "dashboard", "aheadShort") },
    { value: `${queueData?.slotMinutes ?? 30}m`, label: getLabel(currentLanguage, "dashboard", "slotShort") },
    { value: queueData?.status || tc("pending"), label: tq("status"), valueClassName: "amber" }
  ];
  const progressPercent = totalInQueue > 0 ? (seenPatients / totalInQueue) * 100 : 0;
  const doctorOnBreak = queueData?.doctorActive === false;

  useEffect(() => {
    const doctorActive = queueData?.doctorActive;
    if (typeof doctorActive !== "boolean") {
      return;
    }

    const nextNotice = doctorActive
      ? {
          title: "Doctor Back Available",
          message: "Your doctor is back from break. Live queue tracking is running normally again.",
        }
      : {
          title: "Doctor Break Update",
          message: "Your doctor is currently on break. Queue updates will continue automatically.",
        };

    if (previousDoctorActiveRef.current == null) {
      previousDoctorActiveRef.current = doctorActive;
      if (!doctorActive) {
        setBreakNotice(nextNotice);
        setShowBreakNotice(true);
      }
      return;
    }

    if (previousDoctorActiveRef.current !== doctorActive) {
      previousDoctorActiveRef.current = doctorActive;
      setBreakNotice(nextNotice);
      setShowBreakNotice(true);
    }
  }, [queueData?.doctorActive]);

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
    >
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

      <main className="dash-main">
        {showBreakNotice ? (
          <NotificationBanner
            className="break-banner"
            iconWrapClassName="break-icon-wrap"
            icon={(
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#b45309" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
                <line x1="12" y1="9" x2="12" y2="13" />
                <line x1="12" y1="17" x2="12.01" y2="17" />
              </svg>
            )}
            title={breakNotice.title}
            titleStyle={{ color: "#92400e" }}
            onClose={() => setShowBreakNotice(false)}
          >
            <div className="notif-body-text">{breakNotice.message}</div>
          </NotificationBanner>
        ) : null}

        <div className="dash-topbar">
          <div>
            <div className="confirmed-pill">
              <div className="conf-icon">
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="20 6 9 17 4 12" />
                </svg>
              </div>
              <span className="conf-text">{tq("pill")}</span>
            </div>
            <h1 className="dash-greeting">{tq("heading")}</h1>
            <p className="dash-sub">{tq("sub")}</p>
          </div>
          <div className="time-chip">
            <svg className="icon-sm" viewBox="0 0 24 24" fill="none" stroke="var(--blue-400)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="10" />
              <polyline points="12 6 12 12 16 14" />
            </svg>
            <span>{formatTime(queueData?.estimatedStartTime)}</span>
          </div>
        </div>

        {error ? <p className="dash-sub">{error}</p> : null}

        <div className="stat-grid">
          <StatCard
            label={tq("queueNumber")}
            value={queueData?.queueNumber ? String(queueData.queueNumber) : "--"}
            subtext={tq("queuePosition")}
            icon={icons.list}
            iconBg="var(--blue-50)"
          />

          <StatCard
            label={tq("patientsAhead")}
            value={String(patientsAhead)}
            subtext={tq("aheadInQueue")}
            icon={icons.list}
            iconBg="var(--blue-50)"
          />

          <StatCard
            label={tq("doctor")}
            value={queueData?.doctorName || getLabel(currentLanguage, "dashboard", "doctorPending")}
            subtext={queueData?.department || getLabel(currentLanguage, "dashboard", "departmentPending")}
            icon={(
              <svg className="icon-md" viewBox="0 0 24 24" fill="none" stroke="#7c3aed" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M4.8 2.3A.3.3 0 1 0 5 2H4a2 2 0 0 0-2 2v5a6 6 0 0 0 6 6 6 6 0 0 0 6-6V4a2 2 0 0 0-2-2h-1a.2.2 0 1 0 .3.3" />
                <path d="M8 15v1a6 6 0 0 0 6 6 6 6 0 0 0 6-6v-4" />
                <circle cx="20" cy="10" r="2" />
              </svg>
            )}
            iconBg="#ede9fe"
            valueStyle={{ fontSize: "20px" }}
          />

          <StatCard
            label={tq("estWait")}
            value={`${queueData?.estimatedWaitMinutes ?? countdown.totalMinutes} ${tq("minUnit")}`}
            subtext={tq("estWaitSub")}
            icon={(
              <svg className="icon-md" viewBox="0 0 24 24" fill="none" stroke="#15803d" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
              </svg>
            )}
            iconBg="var(--green-bg)"
          />
        </div>

        <div className="break-card" style={{ marginBottom: "22px" }}>
          <div className="break-card-header">
            <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
              <div className="break-icon">
                <svg className="icon-md" viewBox="0 0 24 24" fill="none" stroke="var(--amber)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
                  <line x1="12" y1="9" x2="12" y2="13" />
                  <line x1="12" y1="17" x2="12.01" y2="17" />
                </svg>
              </div>
              <div>
                <div className="break-title">{doctorOnBreak ? "Doctor Break Update" : tq("snapshotTitle")}</div>
                <div className="break-sub">
                  {doctorOnBreak ? "Your doctor is temporarily unavailable. Queue updates will continue automatically." : tq("snapshotSub")}
                </div>
              </div>
            </div>
            <span className={`badge ${doctorOnBreak ? "badge-break" : "badge-orange"}`}>{doctorOnBreak ? "On Break" : tc("live")}</span>
          </div>
          <div className="break-rows">
            <div className="break-row-item">
              <div className="bri-label">{tq("queueNumber")}</div>
              <div className="bri-value">{queueData?.queueNumber ?? "--"}</div>
            </div>
            <div className="break-row-item">
              <div className="bri-label">{tq("status")}</div>
              <div className="bri-value bri-amber">{queueData?.status || tc("pending")}</div>
            </div>
            <div className="break-row-item">
              <div className="bri-label">{tq("patientsAhead")}</div>
              <div className="bri-value">{patientsAhead}</div>
            </div>
            <div className="break-row-item">
              <div className="bri-label">Doctor Status</div>
              <div className={`bri-value ${doctorOnBreak ? "bri-break" : ""}`}>{doctorOnBreak ? "On Break" : "Available"}</div>
            </div>
            <div className="break-row-item">
              <div className="bri-label">{tq("updatedTime")}</div>
              <div className="bri-value updated">{formatTime(queueData?.estimatedStartTime)}</div>
            </div>
          </div>
        </div>

        <div className="bottom-row">
          <QueueProgress
            title={getLabel(currentLanguage, "dashboard", "liveQueueStatus")}
            badgeLabel={tc("live")}
            subtitle={translate(currentLanguage, "queue", "queueSubtitle", {
              count: patientsAhead,
              doctor: queueData?.doctorName || getLabel(currentLanguage, "dashboard", "doctorPending"),
              department: queueData?.department || getLabel(currentLanguage, "dashboard", "departmentPending"),
            })}
            progressLabel={getLabel(currentLanguage, "dashboard", "queueProgress")}
            dots={queueDots}
            progressValue={translate(currentLanguage, "queue", "queueProgressValue", {
              seen: seenPatients,
              total: Math.max(totalInQueue, 1),
            })}
            miniStats={queueMiniStats}
            progressPercent={progressPercent}
          />

          <AppointmentSummary
            patientName={patientName}
            timeRange={formatTimeRange(queueData?.estimatedStartTime, queueData?.estimatedEndTime)}
            department={queueData?.department || getLabel(currentLanguage, "dashboard", "departmentPending")}
            statusBadge={<span className="badge badge-green">{tq("confirmed")}</span>}
            timerLabel={translate(currentLanguage, "queue", "timerUntil", {
              doctor: queueData?.doctorName || getLabel(currentLanguage, "dashboard", "consultation"),
            })}
            timerMins={countdown.mins}
            timerSecs={countdown.secs}
            labels={{
              title: getLabel(currentLanguage, "dashboard", "appointmentDetails"),
              patient: getLabel(currentLanguage, "dashboard", "patient"),
              time: getLabel(currentLanguage, "dashboard", "time"),
              department: getLabel(currentLanguage, "dashboard", "department"),
              status: tq("status"),
              startsIn: getLabel(currentLanguage, "dashboard", "appointmentStartsIn"),
            }}
          />
        </div>
      </main>
    </PatientLayout>
  );
}
