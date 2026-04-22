export default function Sidebar({
  patientName,
  patientIdLabel,
  navItems,
  activeItem,
  onNavClick,
  onCancelAppointment,
  onSignOut,
  icons,
  mainLabel = "Main",
  notificationLabel = "Notifications",
  cancelAppointmentLabel = "Cancel Appointment",
  canCancelAppointment = false,
  cancellingAppointment = false,
  signOutLabel = "Sign Out",
  isSidebarCollapsed = false,
  onToggleCollapsed,
  isHorizontal = false,
}) {
  return (
    <aside className={`sidebar${isSidebarCollapsed ? " sidebar-collapsed" : ""}${isHorizontal ? " sidebar-horizontal" : ""}`}>
      <div className="sb-brand">
        <div className="sb-brand-icon">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
            <polyline points="9 22 9 12 15 12 15 22" />
          </svg>
        </div>
        <div>
          <div className="sb-brand-name">MediAssist</div>
          <div className="sb-brand-sub">Hospital System</div>
        </div>
      </div>

      {!isHorizontal && onToggleCollapsed ? (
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

      <div className="sb-patient">
        <div className="sb-avatar">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
            <circle cx="12" cy="7" r="4" />
          </svg>
        </div>
        <div>
          <div className="sb-name">{patientName}</div>
          <div className="sb-id">
            <div className="dot dot-green" />
            {patientIdLabel}
          </div>
        </div>
      </div>

      <nav className="sb-nav">
        <div className="sb-section-label">{mainLabel}</div>
        {navItems.slice(0, 4).map((item) => (
          <div
            key={item.label}
            className={`sb-item ${activeItem === item.label ? "active" : ""}`}
            onClick={() => onNavClick(item)}
          >
            {icons[item.icon]}
            {item.displayLabel || item.label}
            {item.badge ? (
              <span className={`badge ${item.badgeClass || "badge-blue"}`}>{item.badge}</span>
            ) : null}
          </div>
        ))}

        <div className="sb-section-label" style={{ marginTop: "8px" }}>{notificationLabel}</div>
        {navItems.slice(4).map((item) => (
          <div
            key={item.label}
            className={`sb-item ${activeItem === item.label ? "active" : ""}`}
            onClick={() => onNavClick(item)}
          >
            {icons[item.icon]}
            {item.displayLabel || item.label}
            {item.badge ? (
              <span className={`badge ${item.badgeClass || "badge-blue"}`}>{item.badge}</span>
            ) : null}
          </div>
        ))}
      </nav>

      <div className="sb-foot">
        {onCancelAppointment ? (
          <button
            type="button"
            className="sb-item sb-button sb-button-danger"
            onClick={onCancelAppointment}
            disabled={!canCancelAppointment || cancellingAppointment}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="10" />
              <line x1="15" y1="9" x2="9" y2="15" />
              <line x1="9" y1="9" x2="15" y2="15" />
            </svg>
            {cancellingAppointment ? "Cancelling..." : cancelAppointmentLabel}
          </button>
        ) : null}
        <button type="button" className="sb-item sb-button" onClick={onSignOut}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
            <polyline points="16 17 21 12 16 7" />
            <line x1="21" y1="12" x2="9" y2="12" />
          </svg>
          {signOutLabel}
        </button>
      </div>
    </aside>
  );
}
