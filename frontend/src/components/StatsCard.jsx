import React from 'react';

function StatsCard({ icon = 'AI', label, value, change = 0, sparkline = [] }) {
  const positive = Number(change) >= 0;
  const bars = sparkline.length ? sparkline : [2, 5, 3, 7, 4, 8];

  return (
    <section className="stat-card">
      <div className="stat-card-top">
        <span className="stat-icon" aria-hidden="true">{icon}</span>
        <span>{label}</span>
      </div>
      <strong>{value ?? 0}</strong>
      <div className="stat-card-bottom">
        <span className={positive ? 'change-up' : 'change-down'}>
          {positive ? '^' : 'v'} {Math.abs(Number(change) || 0)}%
        </span>
        <div className="sparkline" aria-hidden="true">
          {bars.map((bar, index) => (
            <span key={`${label}-${index}`} style={{ height: `${Math.max(12, bar * 10)}%` }} />
          ))}
        </div>
      </div>
    </section>
  );
}

export default React.memo(StatsCard);
