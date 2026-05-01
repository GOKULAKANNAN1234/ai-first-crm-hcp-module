import React from 'react';

function ErrorBanner({ message = 'Something went wrong.', onRetry }) {
  return (
    <div className="error-banner" role="alert">
      <div>
        <strong>Unable to load this section</strong>
        <span>{message}</span>
      </div>
      {onRetry && (
        <button className="btn btn-secondary" onClick={onRetry} type="button">
          Retry
        </button>
      )}
    </div>
  );
}

export default React.memo(ErrorBanner);
