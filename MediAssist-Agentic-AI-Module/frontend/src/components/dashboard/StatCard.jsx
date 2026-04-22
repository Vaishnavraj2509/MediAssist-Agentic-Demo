export default function StatCard({
  label,
  value,
  subtext,
  icon,
  iconBg,
  valueStyle,
}) {
  return (
    <div className="card stat-card">
      <div className="sc-header">
        <span className="sc-label">{label}</span>
        <div className="sc-icon-wrap" style={{ background: iconBg }}>
          {icon}
        </div>
      </div>
      <div className="sc-value" style={valueStyle}>{value}</div>
      <div className="sc-sub">{subtext}</div>
    </div>
  );
}
