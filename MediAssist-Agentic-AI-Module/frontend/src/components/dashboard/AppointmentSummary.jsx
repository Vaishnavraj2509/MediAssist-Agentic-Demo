export default function AppointmentSummary({
  patientName,
  timeRange = "Calculating...",
  department = "General Medicine",
  statusBadge,
  timerLabel = "Minutes until consultation",
  timerMins = "00",
  timerSecs = "00 sec",
  labels = {},
}) {
  const l = {
    title: "Appointment Details",
    patient: "Patient",
    time: "Time",
    department: "Department",
    status: "Status",
    startsIn: "Appointment Starts In",
    ...labels,
  };

  return (
    <div className="right-col">
      <div className="card">
        <div className="card-title">{l.title}</div>
        <div className="detail-row">
          <div className="det-icon">
            <svg className="icon-sm" viewBox="0 0 24 24" fill="none" stroke="var(--blue-500)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
              <circle cx="12" cy="7" r="4" />
            </svg>
          </div>
          <div>
            <div className="det-lbl">{l.patient}</div>
            <div className="det-val">{patientName}</div>
          </div>
        </div>
        <div className="detail-row">
          <div className="det-icon">
            <svg className="icon-sm" viewBox="0 0 24 24" fill="none" stroke="var(--blue-500)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="10" />
              <polyline points="12 6 12 12 16 14" />
            </svg>
          </div>
          <div>
            <div className="det-lbl">{l.time}</div>
            <div className="det-val">{timeRange}</div>
          </div>
        </div>
        <div className="detail-row">
          <div className="det-icon">
            <svg className="icon-sm" viewBox="0 0 24 24" fill="none" stroke="var(--blue-500)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
              <polyline points="9 22 9 12 15 12 15 22" />
            </svg>
          </div>
          <div>
            <div className="det-lbl">{l.department}</div>
            <div className="det-val">{department}</div>
          </div>
        </div>
        <div className="detail-row">
          <div className="det-icon">
            <svg className="icon-sm" viewBox="0 0 24 24" fill="none" stroke="var(--blue-500)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
            </svg>
          </div>
          <div>
            <div className="det-lbl">{l.status}</div>
            <div className="det-val">{statusBadge}</div>
          </div>
        </div>
      </div>

      <div className="card countdown-card card-sm">
        <div className="card-title with-icon">
          <svg className="icon-sm" viewBox="0 0 24 24" fill="none" stroke="var(--blue-400)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="10" />
            <polyline points="12 6 12 12 16 14" />
          </svg>
          {l.startsIn}
        </div>
        <div className="timer-circle-wrap">
          <svg width="120" height="120" viewBox="0 0 120 120">
            <circle className="timer-circle-bg" cx="60" cy="60" r="45" />
            <circle className="timer-circle-fg" cx="60" cy="60" r="45" />
          </svg>
          <div className="timer-display">
            <div className="timer-mins">{timerMins}</div>
            <div className="timer-secs">{timerSecs}</div>
          </div>
        </div>
        <div className="timer-label">{timerLabel}</div>
      </div>
    </div>
  );
}
