import { useNavigate } from "react-router-dom";
import { logoutUser } from "../../utils/session.js";
import { getStoredDoctorName, getStoredDoctorOnBreak, getStoredDoctorSpecialization } from "../../utils/doctorSession.js";

const navItems = [
  { label: "Appointments", path: "/doctor/appointments", icon: "grid" },
  { label: "Patient Queue", path: "/doctor/queue", icon: "list" },
  { label: "All Patients", path: "/doctor/patients", icon: "users" },
  { label: "Doctor Agent", path: "/doctor/agent", icon: "sparkles" },
];

const icons = {
  grid: (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="3" width="7" height="7" />
      <rect x="14" y="3" width="7" height="7" />
      <rect x="14" y="14" width="7" height="7" />
      <rect x="3" y="14" width="7" height="7" />
    </svg>
  ),
  list: (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <line x1="8" y1="6" x2="21" y2="6" />
      <line x1="8" y1="12" x2="21" y2="12" />
      <line x1="8" y1="18" x2="21" y2="18" />
      <circle cx="3" cy="6" r="1" fill="currentColor" />
      <circle cx="3" cy="12" r="1" fill="currentColor" />
      <circle cx="3" cy="18" r="1" fill="currentColor" />
    </svg>
  ),
  users: (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
      <path d="M16 3.13a4 4 0 0 1 0 7.75" />
    </svg>
  ),
  sparkles: (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="m12 3 1.9 4.1L18 9l-4.1 1.9L12 15l-1.9-4.1L6 9l4.1-1.9L12 3Z" />
      <path d="M5 16l.9 2.1L8 19l-2.1.9L5 22l-.9-2.1L2 19l2.1-.9L5 16Z" />
      <path d="M19 14l.9 2.1L22 17l-2.1.9L19 20l-.9-2.1L16 17l2.1-.9L19 14Z" />
    </svg>
  ),
};

export default function DoctorSidebar({
  activeItem = "Appointments",
  waitingCount = null,
  onBreak,
  doctorName,
  doctorSpecialization,
  isSidebarCollapsed = false,
  onToggleCollapsed,
  isHorizontal = false,
  onProfileClickPath = "/doctor/profile",
}) {
  const navigate = useNavigate();

  const resolvedDoctorName = doctorName || getStoredDoctorName();
  const resolvedSpecialization = doctorSpecialization || getStoredDoctorSpecialization();
  const resolvedOnBreak = typeof onBreak === "boolean" ? onBreak : getStoredDoctorOnBreak();
  const initials = resolvedDoctorName
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("") || "DR";

  const handleNav = (path) => {
    navigate(path);
  };

  return (
    <aside className={`sidebar${isHorizontal ? " sidebar-horizontal" : ""}`}>
      <div className="sb-brand">
        <div className="sb-brand-icon">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M22 12h-4l-3 9L9 3l-3 9H2" />
          </svg>
        </div>
        <div>
          <div className="sb-brand-name">MediAssist</div>
          <div className="sb-brand-sub">Doctor Portal</div>
        </div>
      </div>

      {!isHorizontal ? (
        <div className="sb-collapse-row">
          <button
            type="button"
            className="sb-collapse-icon"
            onClick={onToggleCollapsed}
            aria-label={isSidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
            title={isSidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              {isSidebarCollapsed ? (
                <polyline points="9 18 15 12 9 6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
              ) : (
                <polyline points="15 18 9 12 15 6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
              )}
            </svg>
          </button>
        </div>
      ) : null}

      <nav className="sb-nav">
        {navItems.map((item) => (
          <div
            key={item.label}
            className={`sb-item ${activeItem === item.label ? "active" : ""}`}
            onClick={() => handleNav(item.path)}
          >
            {icons[item.icon]}
            {item.label}
            {item.label === "Patient Queue" && waitingCount != null ? (
              <span className="badge badge-blue">{waitingCount}</span>
            ) : null}
          </div>
        ))}
      </nav>

      <button
        type="button"
        className="sb-doctor"
        aria-label="Doctor profile"
        onClick={() => navigate(onProfileClickPath)}
      >
        <div className="sb-avatar">{initials}</div>
        <div>
          <div className="sb-doctor-name">{resolvedDoctorName}</div>
          <div className="sb-doctor-role">{resolvedSpecialization}</div>
          <div className="sb-status">
            <div className={`dot ${resolvedOnBreak ? "dot-amber" : "dot-green"}`} />
            <span>{resolvedOnBreak ? "On Break" : "Available"}</span>
          </div>
        </div>
      </button>

      <div className="sb-foot">
        <div className="sb-item" onClick={() => logoutUser("doctor")}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
            <polyline points="16 17 21 12 16 7" />
            <line x1="21" y1="12" x2="9" y2="12" />
          </svg>
          Sign Out
        </div>
      </div>
    </aside>
  );
}
