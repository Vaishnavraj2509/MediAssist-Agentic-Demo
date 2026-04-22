export default function NotificationBanner({
  className,
  iconWrapClassName,
  icon,
  title,
  titleStyle,
  children,
  onClose,
}) {
  return (
    <div className={`notif-banner ${className}`}>
      <div className={`notif-icon-wrap ${iconWrapClassName || ""}`.trim()}>
        {icon}
      </div>
      <div style={{ flex: 1 }}>
        <div className="notif-body-title" style={titleStyle}>{title}</div>
        {children}
      </div>
      <button className="notif-close" onClick={onClose}>
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
          <line x1="18" y1="6" x2="6" y2="18" />
          <line x1="6" y1="6" x2="18" y2="18" />
        </svg>
      </button>
    </div>
  );
}
