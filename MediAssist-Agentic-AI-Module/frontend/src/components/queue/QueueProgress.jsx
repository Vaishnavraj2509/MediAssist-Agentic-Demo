export default function QueueProgress({
  title = "Live Queue Status",
  badgeLabel = "Live",
  subtitle = "Waiting for queue data",
  dots = [],
  progressLabel = "Queue progress",
  progressValue = "0 of 0 patients seen",
  miniStats = [],
  progressPercent = 0,
}) {
  return (
    <div className="card queue-card">
      <div className="queue-header">
        <div className="queue-title">{title}</div>
        <div className="badge badge-green"><div className="dot dot-green" /> {badgeLabel}</div>
      </div>
      <p className="queue-sub">{subtitle}</p>
      <div className="queue-dots-wrap">
        {dots.map((dot) => (
          <div key={dot.label} className={`q-dot ${dot.className}`}>{dot.label}</div>
        ))}
      </div>
      <div className="queue-prog-label">
        <span>{progressLabel}</span>
        <b>{progressValue}</b>
      </div>
      <div className="prog-track-lg"><div className="prog-bar-lg" style={{ width: `${Math.max(0, Math.min(progressPercent, 100))}%` }} /></div>
      <div className="mini-stats">
        {miniStats.map((stat) => (
          <div key={stat.label} className="mini-stat">
            <div className={`ms-val ${stat.valueClassName || ""}`.trim()}>{stat.value}</div>
            <div className="ms-label">{stat.label}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
