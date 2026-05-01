import React from 'react';

function Skeleton({ variant = 'line', count = 1, className = '' }) {
  return (
    <>
      {Array.from({ length: count }).map((_, index) => (
        <span
          aria-hidden="true"
          className={`skeleton skeleton-${variant} ${className}`}
          key={`${variant}-${index}`}
          role="presentation"
        />
      ))}
    </>
  );
}

export default React.memo(Skeleton);
