import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import PatientLayout from "../components/layout/PatientLayout.jsx";
import StatCard from "../components/dashboard/StatCard.jsx";
import NotificationBanner from "../components/dashboard/NotificationBanner.jsx";
import AppointmentSummary from "../components/dashboard/AppointmentSummary.jsx";
import QueueProgress from "../components/queue/QueueProgress.jsx";
import "../styles/dashboard.css";
import useQueueStatus from "../hooks/useQueueStatus.js";
import { formatCountdown, formatDate, formatTime, formatTimeRange } from "../utils/queueFormat.js";
import { logoutUser } from "../utils/session.js";
import { getLabel, getLanguageFromStorage, normalizeLanguage, translate } from "../utils/patientI18n.js";
import { getPatientNavItems, PATIENT_NAV_ROUTES, PATIENT_SIDEBAR_ICONS } from "../utils/patientSidebar.jsx";

export default function DashboardPage({ theme, onToggleTheme, language }) {
  const navigate = useNavigate();
  const [activeItem, setActiveItem] = useState("Appointments");
  const [showReminder, setShowReminder] = useState(true);
  const [showBreak, setShowBreak] = useState(false);
  const [breakNotice, setBreakNotice] = useState({ title: "", message: "" });
  const [patientName] = useState(() => localStorage.getItem("patientName") || getLabel(getLanguageFromStorage(), "common", "patientFallback"));
  const [patientId] = useState(() => localStorage.getItem("patientId") || "");
  const previousDoctorActiveRef = useRef(null);
  const currentLanguage = normalizeLanguage(language || getLanguageFromStorage());
  const tn = (key) => getLabel(currentLanguage, "nav", key);
  const tc = (key) => getLabel(currentLanguage, "common", key);
  const td = (key) => getLabel(currentLanguage, "dashboard", key);
  const { queueData, error } = useQueueStatus();
  const patientIdLabel = patientId ? `Patient #${patientId}` : tc("patientIdUnavailable");
  const hasActiveAppointment = Boolean(
    queueData?.queueId
    && !["CANCELLED", "COMPLETED", "NO_SHOW"].includes(String(queueData?.status || "").toUpperCase())
  );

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
  const slotMinutes = queueData?.slotMinutes ?? 30;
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
    { value: String(patientsAhead), label: td("aheadShort") },
    { value: `${slotMinutes}m`, label: td("slotShort") },
    { value: queueData?.status || tc("pending"), label: td("queueStatus"), valueClassName: "amber" }
  ];
  const doctorOnBreak = queueData?.doctorActive === false;
  const dashboardHighlights = [
    {
      title: "Assigned Doctor",
      value: queueData?.doctorName || td("doctorPending"),
      meta: queueData?.department || td("departmentPending"),
    },
    {
      title: "Consultation Window",
      value: formatTimeRange(queueData?.estimatedStartTime, queueData?.estimatedEndTime),
      meta: doctorOnBreak ? "Timing may shift while the doctor is on break." : "Live timing updates will continue automatically.",
    },
    {
      title: "Room Details",
      value: queueData?.doctorRoom || td("roomPending"),
      meta: "Arrive a few minutes early for a smoother check-in.",
    },
  ];
  const progressPercent = totalInQueue > 0 ? (seenPatients / totalInQueue) * 100 : 0;

  useEffect(() => {
    const doctorActive = queueData?.doctorActive;
    if (typeof doctorActive !== "boolean") {
      return;
    }

    const nextNotice = doctorActive
      ? {
          title: "Doctor Back Available",
          message: "Your doctor is back from break. Queue updates and consultation timing are active again.",
        }
      : {
          title: "Doctor Break Update",
          message: "Your doctor is currently on break. We will keep refreshing your queue timing automatically.",
        };

    if (previousDoctorActiveRef.current == null) {
      previousDoctorActiveRef.current = doctorActive;
      if (!doctorActive) {
        setBreakNotice(nextNotice);
        setShowBreak(true);
      }
      return;
    }

    if (previousDoctorActiveRef.current !== doctorActive) {
      previousDoctorActiveRef.current = doctorActive;
      setBreakNotice(nextNotice);
      setShowBreak(true);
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
        {!hasActiveAppointment ? (
          <section className="card dash-empty-card">
            <div className="dash-empty-hero">
              <div className="dash-empty-copy">
                <span className="confirmed-pill">
                  <span className="conf-text">Appointment Dashboard</span>
                </span>
                <h1 className="dash-greeting">No active appointment at the moment</h1>
                <p className="dash-sub">
                  Your live queue and consultation tracker will appear here once a booking becomes active. Until then, you can schedule a fresh consultation or review your appointment history.
                </p>
              </div>
              <div className="dash-empty-panel">
                <div className="dash-empty-icon" aria-hidden="true">
                  <svg viewBox="0 0 24 24">
                    <rect x="3" y="4" width="18" height="18" rx="2" fill="none" stroke="currentColor" strokeWidth="1.8" />
                    <line x1="16" y1="2" x2="16" y2="6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
                    <line x1="8" y1="2" x2="8" y2="6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
                    <line x1="3" y1="10" x2="21" y2="10" fill="none" stroke="currentColor" strokeWidth="1.8" />
                    <path d="M9 14h6M9 17h4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
                  </svg>
                </div>
                <div className="dash-empty-panel-title">Status</div>
                <div className="dash-empty-panel-value">Ready For New Booking</div>
                <div className="dash-empty-panel-meta">
                  Patient ID: {patientId || "Not available"}
                </div>
              </div>
            </div>

            <div className="dash-empty-actions">
              <button type="button" className="btn btn-primary" onClick={() => navigate("/scan")}>
                Book New Appointment
              </button>
              <button type="button" className="btn btn-secondary" onClick={() => navigate("/patient/manage-appointments")}>
                View All Appointments
              </button>
            </div>
            <div className="dash-empty-grid">
              <article className="dash-empty-detail">
                <span className="dash-empty-label">What appears here</span>
                <strong>Live queue tracking</strong>
                <p>Once an appointment is active, this page shows queue number, doctor details, room, timing, and live wait updates.</p>
              </article>
              <article className="dash-empty-detail">
                <span className="dash-empty-label">Recommended next step</span>
                <strong>Start a new booking</strong>
                <p>Use Book New Appointment to begin consultation flow and activate your real-time appointment dashboard.</p>
              </article>
              <article className="dash-empty-detail">
                <span className="dash-empty-label">Need past details?</span>
                <strong>Review previous bookings</strong>
                <p>Open All Appointments to see completed, cancelled, and upcoming bookings along with available actions.</p>
              </article>
            </div>
          </section>
        ) : null}

        {hasActiveAppointment && showReminder ? (
          <NotificationBanner
            className="reminder-banner"
            iconWrapClassName="reminder-icon-wrap"
            icon={(
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#15803d" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="10" />
                <polyline points="12 6 12 12 16 14" />
              </svg>
            )}
            title={td("reminderTitle")}
            titleStyle={{ color: "#14532d" }}
            onClose={() => setShowReminder(false)}
          >
            <div className="notif-body-text">
              {td("reminderBodyPrefix")} <span className="notif-green">{queueData?.estimatedWaitMinutes ?? countdown.totalMinutes} {td("minUnit")}</span>. {queueData?.doctorRoom || td("roomPending")}.
            </div>
          </NotificationBanner>
        ) : null}

        {hasActiveAppointment && showBreak ? (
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
            title={breakNotice.title || (doctorOnBreak ? "Doctor Break Update" : td("liveQueueUpdate"))}
            titleStyle={{ color: "#92400e" }}
            onClose={() => setShowBreak(false)}
          >
            <div className="notif-body-text">
              {breakNotice.message || (
                doctorOnBreak
                  ? "Your doctor is currently on break. We will keep refreshing your queue timing automatically."
                  : <>{td("latestStart")} <span className="notif-highlight">{formatTime(queueData?.estimatedStartTime)}</span>.</>
              )}
            </div>
          </NotificationBanner>
        ) : null}

        {hasActiveAppointment ? (
        <section className="card dash-hero-card">
          <div className="dash-topbar">
            <div>
              <div className="confirmed-pill">
                <div className="conf-icon">
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                    <polyline points="20 6 9 17 4 12" />
                  </svg>
                </div>
                <span className="conf-text">{td("pill")}</span>
              </div>
              <h1 className="dash-greeting">{td("heading")}</h1>
              <p className="dash-sub">{translate(currentLanguage, "dashboard", "sub", { date: formatDate(queueData?.estimatedStartTime) })}</p>
            </div>
            <div className="time-chip">
              <svg className="icon-sm" viewBox="0 0 24 24" fill="none" stroke="var(--blue-400)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="10" />
                <polyline points="12 6 12 12 16 14" />
              </svg>
              <span>{formatTime(queueData?.estimatedStartTime)}</span>
            </div>
          </div>

          <div className="dash-hero-grid">
            {dashboardHighlights.map((item) => (
              <article key={item.title} className="dash-hero-detail">
                <span className="dash-hero-label">{item.title}</span>
                <strong>{item.value}</strong>
                <p>{item.meta}</p>
              </article>
            ))}
          </div>
        </section>
        ) : null}

        {hasActiveAppointment && error ? <p className="dash-sub">{error}</p> : null}

        {hasActiveAppointment ? (
        <div className="stat-grid">
          <StatCard
            label={td("queueNumber")}
            value={queueData?.queueNumber ? String(queueData.queueNumber) : "--"}
            subtext={td("queuePosition")}
            icon={icons.list}
            iconBg="var(--blue-50)"
          />

          <StatCard
            label={td("doctor")}
            value={queueData?.doctorName || td("doctorPending")}
            subtext={queueData?.department || td("departmentPending")}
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
            label={td("appointment")}
            value={formatTime(queueData?.estimatedStartTime)}
            subtext={formatTimeRange(queueData?.estimatedStartTime, queueData?.estimatedEndTime)}
            icon={(
              <svg className="icon-md" viewBox="0 0 24 24" fill="none" stroke="#0891b2" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="10" />
                <polyline points="12 6 12 12 16 14" />
              </svg>
            )}
            iconBg="#e0f2fe"
            valueStyle={{ fontSize: "20px" }}
          />

          <StatCard
            label={td("estWait")}
            value={`${queueData?.estimatedWaitMinutes ?? countdown.totalMinutes} ${td("minUnit")}`}
            subtext={td("estWaitSub")}
            icon={(
              <svg className="icon-md" viewBox="0 0 24 24" fill="none" stroke="#15803d" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
              </svg>
            )}
            iconBg="var(--green-bg)"
          />
        </div>
        ) : null}

        {hasActiveAppointment ? (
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
                <div className="break-title">{doctorOnBreak ? "Doctor Break Update" : td("snapshotTitle")}</div>
                <div className="break-sub">{doctorOnBreak ? "Break status is synced from the doctor dashboard" : td("snapshotSub")}</div>
              </div>
            </div>
            <span className={`badge ${doctorOnBreak ? "badge-break" : "badge-orange"}`}>{doctorOnBreak ? "On Break" : tc("live")}</span>
          </div>
          <div className="break-rows">
            <div className="break-row-item">
              <div className="bri-label">{td("queueNumber")}</div>
              <div className="bri-value">{queueData?.queueNumber ?? "--"}</div>
            </div>
            <div className="break-row-item">
              <div className="bri-label">{td("status")}</div>
              <div className="bri-value bri-amber">{queueData?.status || tc("pending")}</div>
            </div>
            <div className="break-row-item">
              <div className="bri-label">{td("patientsAhead")}</div>
              <div className="bri-value">{patientsAhead}</div>
            </div>
            <div className="break-row-item">
              <div className="bri-label">Doctor Status</div>
              <div className={`bri-value ${doctorOnBreak ? "bri-break" : ""}`}>{doctorOnBreak ? "On Break" : "Available"}</div>
            </div>
            <div className="break-row-item">
              <div className="bri-label">{td("updatedTime")}</div>
              <div className="bri-value updated">{formatTime(queueData?.estimatedStartTime)}</div>
            </div>
          </div>
        </div>
        ) : null}

        {hasActiveAppointment ? (
        <div className="bottom-row">
          <QueueProgress
            title={td("liveQueueStatus")}
            badgeLabel={tc("live")}
            subtitle={translate(currentLanguage, "dashboard", "queueSubtitle", {
              count: patientsAhead,
              doctor: queueData?.doctorName || td("doctorPending"),
              department: queueData?.department || td("departmentPending"),
            })}
            progressLabel={td("queueProgress")}
            dots={queueDots}
            progressValue={translate(currentLanguage, "dashboard", "queueProgressValue", {
              seen: seenPatients,
              total: Math.max(totalInQueue, 1),
            })}
            miniStats={queueMiniStats}
            progressPercent={progressPercent}
          />

          <AppointmentSummary
            patientName={patientName}
            timeRange={formatTimeRange(queueData?.estimatedStartTime, queueData?.estimatedEndTime)}
            department={queueData?.department || td("departmentPending")}
            statusBadge={<span className="badge badge-green">{td("confirmed")}</span>}
            timerLabel={translate(currentLanguage, "dashboard", "timerUntil", { doctor: queueData?.doctorName || td("consultation") })}
            timerMins={countdown.mins}
            timerSecs={countdown.secs}
            labels={{
              title: td("appointmentDetails"),
              patient: td("patient"),
              time: td("time"),
              department: td("department"),
              status: td("status"),
              startsIn: td("appointmentStartsIn"),
            }}
          />
        </div>
        ) : null}

        {hasActiveAppointment ? (
        <div className="grid-two">
          <div className="card">
            <div className="card-title">{td("locationTitle")}</div>
            <div className="room-info-row">
              <div className="rir-icon">
                <svg className="icon-sm" viewBox="0 0 24 24" fill="none" stroke="var(--blue-500)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M4.8 2.3A.3.3 0 1 0 5 2H4a2 2 0 0 0-2 2v5a6 6 0 0 0 6 6 6 6 0 0 0 6-6V4a2 2 0 0 0-2-2h-1" />
                  <path d="M8 15v1a6 6 0 0 0 6 6 6 6 0 0 0 6-6v-4" />
                  <circle cx="20" cy="10" r="2" />
                </svg>
              </div>
              <div><div className="rir-lbl">{td("doctor")}</div><div className="rir-val">{queueData?.doctorName || td("doctorPending")}</div></div>
            </div>
            <div className="room-info-row">
              <div className="rir-icon">
                <svg className="icon-sm" viewBox="0 0 24 24" fill="none" stroke="var(--blue-500)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
                  <polyline points="9 22 9 12 15 12 15 22" />
                </svg>
              </div>
              <div><div className="rir-lbl">{td("roomNumber")}</div><div className="rir-val">{queueData?.doctorRoom || td("roomPending")}</div></div>
            </div>
            <div className="room-info-row">
              <div className="rir-icon">
                <svg className="icon-sm" viewBox="0 0 24 24" fill="none" stroke="var(--blue-500)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="2" y="3" width="20" height="14" rx="2" ry="2" />
                  <line x1="8" y1="21" x2="16" y2="21" />
                  <line x1="12" y1="17" x2="12" y2="21" />
                </svg>
              </div>
              <div><div className="rir-lbl">{td("department")}</div><div className="rir-val">{queueData?.department || td("departmentPending")}</div></div>
            </div>
            <div className="room-info-row">
              <div className="rir-icon">
                <svg className="icon-sm" viewBox="0 0 24 24" fill="none" stroke="var(--blue-500)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="12" cy="12" r="10" />
                  <polyline points="12 6 12 12 16 14" />
                </svg>
              </div>
              <div><div className="rir-lbl">{td("appointmentTime")}</div><div className="rir-val">{formatTimeRange(queueData?.estimatedStartTime, queueData?.estimatedEndTime)}</div></div>
            </div>
          </div>

          <div className="card reminder-card">
            <div className="reminder-head">
              <div className="reminder-icon">
                <svg className="icon-lg" viewBox="0 0 24 24" fill="none" stroke="#15803d" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
                  <path d="M13.73 21a2 2 0 0 1-3.46 0" />
                </svg>
              </div>
              <div>
                <div className="reminder-title">{td("reminderCardTitle")}</div>
                <div className="reminder-text">{translate(currentLanguage, "dashboard", "reminderCardText", { minutes: queueData?.estimatedWaitMinutes ?? countdown.totalMinutes, room: queueData?.doctorRoom || td("yourConsultationRoom") })}</div>
              </div>
            </div>
            <div className="reminder-box">
              <div className="reminder-label">{td("notifChannels")}</div>
              <div className="reminder-row">
                <span className="emoji">{td("sms")}</span>
                <span className="reminder-item">{td("smsReminderQueued")}</span>
                <span className="badge badge-green">{tc("live")}</span>
              </div>
              <div className="reminder-row">
                <span className="emoji">{td("email")}</span>
                <span className="reminder-item">{td("emailReminderQueued")}</span>
                <span className="badge badge-green">{tc("live")}</span>
              </div>
              <div className="reminder-row">
                <span className="emoji">{td("app")}</span>
                <span className="reminder-item">{td("appReminderActive")}</span>
                <span className="badge badge-green">{td("shown")}</span>
              </div>
            </div>
          </div>
        </div>
        ) : null}
      </main>
    </PatientLayout>
  );
}
