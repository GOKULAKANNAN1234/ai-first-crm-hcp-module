import React from 'react';
import ConfidenceIndicator from './ConfidenceIndicator.jsx';

function AIPreviewPanel({ data }) {
  if (!data) return null;
  return (
    <section className="ai-panel">
      <div className="section-heading">
        <h2>AI Preview</h2>
        <span>{data.sentiment || 'neutral'}</span>
      </div>
      <p>{data.summary || 'No summary extracted yet.'}</p>
      <ConfidenceIndicator value={data.confidence_score} />
      <div className="pill-row">
        {(data.topics || []).map((topic) => (
          <span key={topic}>{topic}</span>
        ))}
      </div>
    </section>
  );
}

export default React.memo(AIPreviewPanel);
