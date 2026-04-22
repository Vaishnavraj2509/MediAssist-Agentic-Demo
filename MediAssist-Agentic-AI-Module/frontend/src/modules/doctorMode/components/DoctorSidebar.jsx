import {
  ActivitySquare,
  BarChart3,
  CalendarDays,
  FileText,
  LayoutDashboard,
  Settings,
} from "lucide-react";
import { useState } from "react";
import { getStoredDoctorName, getStoredDoctorSpecialization } from "../../../utils/doctorSession.js";

const NAV_ITEMS = [
  { key: "dashboard", label: "Dashboard", icon: LayoutDashboard },
  { key: "patients", label: "Patients", icon: ActivitySquare },
  { key: "schedule", label: "Schedule", icon: CalendarDays },
  { key: "analytics", label: "Analytics", icon: BarChart3 },
  { key: "reports", label: "Reports", icon: FileText },
  { key: "settings", label: "Settings", icon: Settings },
];

export default function DoctorSidebar() {
  const [expanded, setExpanded] = useState(false);
  const doctorName = getStoredDoctorName("Doctor");
  const specialization = getStoredDoctorSpecialization("General Medicine");
  const initials = doctorName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");

  return (
    <aside className={`dm-sidebar${expanded ? " is-expanded" : ""}`}>
      <button type="button" className="dm-sidebar-brand" onClick={() => setExpanded((current) => !current)}>
        <span className="dm-brand-mark">M</span>
        <div className="dm-brand-copy">
          <div className="dm-brand-name">MEDIASSIST</div>
          <div className="dm-brand-sub">Doctor mode</div>
        </div>
      </button>

      <nav className="dm-sidebar-nav">
        {NAV_ITEMS.map((item, index) => {
          const Icon = item.icon;
          return (
            <button
              key={item.key}
              type="button"
              className={`dm-sidebar-item${index === 1 ? " is-active" : ""}`}
              aria-label={item.label}
            >
              <Icon size={18} />
              <span className="dm-nav-label">{item.label}</span>
            </button>
          );
        })}
      </nav>

      <div className="dm-sidebar-footer">
        <button type="button" className="dm-sidebar-footer-btn">
          <span className="dm-avatar">{initials || "DR"}</span>
          <div className="dm-sidebar-footer-copy">
            <div className="dm-sidebar-footer-name">{doctorName}</div>
            <div className="dm-sidebar-footer-role">{specialization}</div>
          </div>
        </button>
      </div>
    </aside>
  );
}
