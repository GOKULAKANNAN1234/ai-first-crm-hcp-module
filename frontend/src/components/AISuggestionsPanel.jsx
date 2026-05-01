import React from 'react';

function AISuggestionsPanel({ recommendations }) {
  if (!recommendations) return null;
  return (
    <section className="ai-panel suggestions">
      <div className="section-heading">
        <h2>AI Suggestions</h2>
        <span>{recommendations.priority || 'medium'}</span>
      </div>
      <div className="suggestion-grid">
        <div>
          <small>Next visit</small>
          <strong>{recommendations.next_visit || recommendations.follow_up_timeline || '1 week'}</strong>
        </div>
        <div>
          <small>Focus</small>
          <strong>{recommendations.focus_product || 'Portfolio update'}</strong>
        </div>
      </div>
      <p>{recommendations.strategy || 'Prepare a concise follow-up and confirm open next steps.'}</p>
    </section>
  );
}

export default React.memo(AISuggestionsPanel);
