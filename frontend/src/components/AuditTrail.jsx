import React from 'react';

const formatDate = (value) => {
  if (!value) return 'Unknown date';
  return new Date(value).toLocaleString();
};

const summarizePreviousData = (record) => {
  if (!record?.previous_data) return { oldValue: 'No previous data', newValue: record?.change_type || 'Updated' };
  const entries = Object.entries(record.previous_data)
    .map(([key, value]) => `${key}: ${Array.isArray(value) ? value.join(', ') : value || 'empty'}`);
  return {
    oldValue: entries.join(' | '),
    newValue: record.change_type || 'Updated'
  };
};

function AuditTrail({ records = [] }) {
  return (
    <div className="audit-trail" role="log" aria-label="Change history">
      {records.length === 0 ? (
        <p className="muted">No changes recorded.</p>
      ) : (
        records.map((record) => {
          const diff = summarizePreviousData(record);
          return (
            <div key={record.id || record.changed_at} className="audit-entry">
              <span className="audit-date">{formatDate(record.changed_at)}</span>
              <span className="audit-author">{record.changed_by || 'system'}</span>
              <div className="audit-diff">
                <span className="diff-old">- {diff.oldValue}</span>
                <span className="diff-new">+ {diff.newValue}</span>
              </div>
            </div>
          );
        })
      )}
    </div>
  );
}

export default React.memo(AuditTrail);
