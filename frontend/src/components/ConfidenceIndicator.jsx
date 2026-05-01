import React from 'react';

function ConfidenceIndicator({ value = 0, label = 'Confidence' }) {
  const normalized = value > 1 ? value / 100 : value;
  const percent = Math.round((normalized || 0) * 100);
  const tone = normalized >= 0.7 ? 'good' : normalized >= 0.4 ? 'warn' : 'bad';

  return (
    <div className={`confidence ${tone}`}>
      <div className="confidence-top">
        <span>{label}</span>
        <strong>{percent}%</strong>
      </div>
      <div
        aria-valuemax="100"
        aria-valuemin="0"
        aria-valuenow={percent}
        className="meter"
        role="progressbar"
      >
        <span style={{ width: `${percent}%` }} />
      </div>
    </div>
  );
}

export default React.memo(ConfidenceIndicator);
