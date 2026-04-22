import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import DoctorLayout from "../components/layout/DoctorLayout.jsx";
import "../styles/doctor-dashboard.css";
import { getDoctorQueueByDate, getDoctorTodayQueue } from "../api/doctorApi.js";
import { formatDoctorAge, formatDoctorAppointmentTime, formatDoctorPersonName } from "../utils/doctorFormat.js";

function formatDisplayDate(date) {
  return date.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
}

function formatDateInput(date) {
  return date.toISOString().slice(0, 10);
}

function shiftDate(baseDate, dayOffset) {
  const next = new Date(baseDate);
  next.setDate(next.getDate() + dayOffset);
  return next;
}

function isSameDay(a, b) {
  return a.getFullYear() === b.getFullYear()
    && a.getMonth() === b.getMonth()
    && a.getDate() === b.getDate();
}

function isFutureDay(date) {
  const today = new Date();
  const normalized = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const current = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  return normalized > current;
}

function mapQueuePatient(item) {
  if (!item) return null;
  return {
    id: item.patientId,
    queueId: item.queueId,
    queueNumber: item.queueNumber,
    name: formatDoctorPersonName(item.patientFirstName, item.patientLastName),
    firstName: item.patientFirstName,
    lastName: item.patientLastName,
    age: item.age,
    gender: item.gender || "-",
    complaint: item.chiefComplaint || "Medical cause not recorded yet.",
    time: formatDoctorAppointmentTime(item.scheduledTime),
    status: item.status || "-",
  };
}

function isActiveStatus(status) {
  if (!status) return false;
  const normalized = String(status).toUpperCase();
  return normalized === "ASSIGNED" || normalized === "IN_PROGRESS" || normalized === "CONSULTING";
}

function isWaitingStatus(status) {
  if (!status) return false;
  const normalized = String(status).toUpperCase();
  return normalized === "JOINED" || normalized === "WAITING";
}

function isCompletedStatus(status) {
  if (!status) return false;
  return String(status).toUpperCase() === "COMPLETED";
}

function getStatusLabel(status) {
  if (!status) return "Waiting";
  if (isActiveStatus(status)) return "In Progress";
  if (isWaitingStatus(status)) return "Waiting";
  return status;
}

export default function DoctorPatientQueuePage({ theme: propTheme, onToggleTheme: propToggle }) {
  const navigate = useNavigate();
  const [selectedDate, setSelectedDate] = useState(() => new Date());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [queueItems, setQueueItems] = useState([]);
  const [isDateFocused, setIsDateFocused] = useState(false);
  const [dateFilter, setDateFilter] = useState("today");
  const listRef = useRef(null);
  const lastScrollTopRef = useRef(0);

  const isToday = useMemo(() => isSameDay(selectedDate, new Date()), [selectedDate]);
  const isFuture = useMemo(() => isFutureDay(selectedDate), [selectedDate]);
  const formattedDate = useMemo(() => formatDisplayDate(selectedDate), [selectedDate]);

  const loadQueue = useCallback(async () => {
    setLoading(true);
    setError("");
    lastScrollTopRef.current = listRef.current?.scrollTop || 0;
    try {
      const data = isToday
        ? await getDoctorTodayQueue()
        : await getDoctorQueueByDate(formatDateInput(selectedDate));
      const mapped = Array.isArray(data) ? data.map(mapQueuePatient).filter(Boolean) : [];
      setQueueItems(mapped);
    } catch (loadError) {
      setError(loadError.message || "Unable to load queue");
      setQueueItems([]);
    } finally {
      setLoading(false);
      if (listRef.current) {
        listRef.current.scrollTop = lastScrollTopRef.current;
      }
    }
  }, [isToday, selectedDate]);

  useEffect(() => {
    loadQueue();
  }, [loadQueue]);

  const handleDateChange = (event) => {
    const nextDate = event.target.value ? new Date(`${event.target.value}T00:00:00`) : new Date();
    setDateFilter("custom");
    setSelectedDate(nextDate);
  };

  const handleDateFilterChange = (filter) => {
    const today = new Date();
    setDateFilter(filter);
    if (filter === "yesterday") {
      setSelectedDate(shiftDate(today, -1));
      return;
    }
    if (filter === "tomorrow") {
      setSelectedDate(shiftDate(today, 1));
      return;
    }
    if (filter === "today") {
      setSelectedDate(today);
    }
  };

  const visibleQueue = queueItems.filter((patient) => patient);
  const hasQueue = visibleQueue.length > 0;
  const showEmptyToday = !loading && !error && !hasQueue && isToday;
  const showEmptySelected = !loading && !error && !hasQueue && !isToday && !isFuture;
  const showFutureEmpty = !loading && !error && !hasQueue && isFuture;

  return (
    <DoctorLayout
      showNavbar
      theme={propTheme}
      onToggleTheme={propToggle}
      activeItem="Patient Queue"
      className="doctor-patient-queue-page"
    >
      <main className="dash-main">
          <section className="card doctor-queue-page-card">
            <div className="queue-page-header">
              <div className="queue-page-heading">
                {isToday ? (
                  <div className="doctor-live-pill queue-page-live-pill"><span className="dot dot-green" />Live Queue</div>
                ) : null}
                <h1 className="queue-page-title">Patient Queue</h1>
                <p className="queue-page-subtitle">Manage and view patient queues</p>
              </div>
              <div className="queue-page-actions">
                <div className="queue-filter-tabs" role="tablist" aria-label="Queue date filters">
                  {[
                    { id: "yesterday", label: "Yesterday" },
                    { id: "today", label: "Today" },
                    { id: "tomorrow", label: "Tomorrow" },
                    { id: "custom", label: "Custom" },
                  ].map((filter) => (
                    <button
                      key={filter.id}
                      type="button"
                      className={`queue-filter-tab ${dateFilter === filter.id ? "is-active" : ""}`}
                      onClick={() => handleDateFilterChange(filter.id)}
                    >
                      {filter.label}
                    </button>
                  ))}
                </div>
                {dateFilter === "custom" ? (
                  <div className={`queue-date-field ${isDateFocused ? "is-active" : ""}`}>
                    <span className="queue-date-label">Custom Date</span>
                    <input
                      type="date"
                      className="queue-date-input"
                      value={formatDateInput(selectedDate)}
                      onChange={handleDateChange}
                      onFocus={() => setIsDateFocused(true)}
                      onBlur={() => setIsDateFocused(false)}
                    />
                  </div>
                ) : null}
              </div>
            </div>

            <div className="queue-page-toolbar">
              <div className="queue-page-meta">
                <span>Showing queue for:</span>
                <strong>{formattedDate}</strong>
              </div>
            </div>

            {error ? (
              <div className="queue-page-error">
                <p>We couldn&apos;t load the queue for this date. Please try again.</p>
                <button type="button" className="btn btn-ghost btn-sm" onClick={loadQueue}>Retry</button>
              </div>
            ) : null}

            <div className={`queue-page-list ${loading ? "is-loading" : ""}`} ref={listRef}>
              {loading
                ? Array.from({ length: 6 }).map((_, index) => (
                    <article key={`queue-skeleton-${index}`} className="doctor-queue-row queue-row-skeleton">
                      <div className="doctor-queue-row-leading">
                        <div className="q-num queue-skeleton-block" />
                        <div className="queue-page-skeleton-mark" />
                      </div>
                      <div className="q-info">
                        <div className="queue-skeleton-line lg" />
                        <div className="queue-skeleton-line md" />
                      </div>
                      <div className="queue-skeleton-pill" />
                    </article>
                  ))
                : visibleQueue.map((patient, index) => (
                    <article key={patient.queueId || patient.id} className="doctor-queue-row queue-row">
                      <div className="doctor-queue-row-leading">
                        <div className={`q-num ${isActiveStatus(patient.status) ? "q-active" : ""}`}>{index + 1}</div>
                        <div className={`doctor-row-status-mark ${
                          isActiveStatus(patient.status)
                            ? "is-active"
                            : isWaitingStatus(patient.status)
                              ? "is-waiting"
                              : "is-passive"
                        }`} />
                      </div>
                      <div className="q-info">
                        <div className="q-name">{patient.name}</div>
                        <div className="q-meta-row">
                          <span>{formatDoctorAge(patient.age)}</span>
                          <span>{patient.gender}</span>
                          <span>{patient.time}</span>
                        </div>
                        <div className="q-detail">
                          {patient.complaint}
                        </div>
                      </div>
                      <div className="q-actions">
                        <span className={`badge ${
                          isCompletedStatus(patient.status)
                            ? "badge-green"
                            : isActiveStatus(patient.status)
                              ? "badge-blue"
                              : "badge-amber"
                        }`}>
                          {getStatusLabel(patient.status)}
                        </span>
                        <button
                          type="button"
                          className="q-btn q-btn-ghost"
                          onClick={() => navigate(`/doctor/patients/${patient.id}`, { state: { patient, origin: "queue" } })}
                          disabled={!patient.id}
                        >
                          View
                        </button>
                      </div>
                    </article>
                  ))}
            </div>

            {showEmptyToday ? (
              <div className="doctor-queue-empty queue-page-empty-panel">
                <div className="doctor-queue-empty-visual" aria-hidden="true">
                  <div className="doctor-queue-empty-orb" />
                  <svg viewBox="0 0 320 220" className="doctor-empty-illustration">
                    <rect x="78" y="36" width="164" height="136" rx="20" fill="rgba(255,255,255,0.94)" stroke="rgba(37,99,235,0.14)" />
                    <rect x="96" y="60" width="128" height="12" rx="6" fill="#c7d7fe" />
                    <rect x="96" y="84" width="92" height="10" rx="5" fill="#dbe6ff" />
                    <rect x="96" y="104" width="118" height="10" rx="5" fill="#e7efff" />
                    <rect x="96" y="132" width="74" height="22" rx="11" fill="#1d4ed8" opacity="0.94" />
                    <circle cx="227" cy="152" r="24" fill="#dce9ff" />
                    <path d="M212 154l9 8 18-21" fill="none" stroke="#2563eb" strokeWidth="8" strokeLinecap="round" strokeLinejoin="round" />
                    <circle cx="88" cy="148" r="30" fill="#eef4ff" />
                    <path d="M73 148h30M88 133v30" stroke="#93b4ff" strokeWidth="6" strokeLinecap="round" />
                  </svg>
                </div>
                <div className="doctor-queue-empty-copy">
                  <div className="doctor-queue-empty-eyebrow">Reception-ready</div>
                  <h3>No patients in queue</h3>
                  <p>Your queue board is clear for now. New arrivals will appear here with live ordering and status updates.</p>
                </div>
              </div>
            ) : null}
            {showEmptySelected ? (
              <div className="queue-page-empty">No data available for {formattedDate}.</div>
            ) : null}
            {showFutureEmpty ? (
              <div className="queue-page-empty">Queue hasn&apos;t been scheduled for this date yet.</div>
            ) : null}
          </section>
      </main>
    </DoctorLayout>
  );
}
