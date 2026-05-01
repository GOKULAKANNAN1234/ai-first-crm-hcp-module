import React, { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { removeToast } from '../redux/slices/uiSlice.js';

const icons = {
  success: 'OK',
  error: '!',
  info: 'i',
  warning: '*'
};

function ToastItem({ toast }) {
  const dispatch = useDispatch();

  useEffect(() => {
    const timer = setTimeout(() => dispatch(removeToast(toast.id)), 3000);
    return () => clearTimeout(timer);
  }, [dispatch, toast.id]);

  return (
    <div className={`toast toast-${toast.type}`} role="alert" aria-live="polite">
      <span className="toast-icon" aria-hidden="true">{icons[toast.type] || icons.info}</span>
      <span>{toast.message}</span>
      <button
        aria-label="Dismiss notification"
        className="icon-button"
        onClick={() => dispatch(removeToast(toast.id))}
        type="button"
      >
        x
      </button>
    </div>
  );
}

function ToastStack() {
  const notifications = useSelector((state) => state.ui.notifications);

  return (
    <div className="toast-stack">
      {notifications.map((toast) => (
        <ToastItem key={toast.id} toast={toast} />
      ))}
    </div>
  );
}

export default React.memo(ToastStack);
