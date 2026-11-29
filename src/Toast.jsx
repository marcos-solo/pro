import { useState, useEffect } from 'react';
import { subscribeToasts } from './toastStore.js';

export function ToastContainer() {
  const [toasts, setToasts] = useState([]);

  useEffect(() => {
    const unsubscribe = subscribeToasts(({ action, toast: newToast, id }) => {
      if (action === 'add') {
        setToasts((prev) => [...prev.slice(-4), newToast]);
        setTimeout(() => {
          setToasts((prev) => prev.filter((t) => t.id !== newToast.id));
        }, 3600);
      } else if (action === 'remove') {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }
    });

    return unsubscribe;
  }, []);

  if (toasts.length === 0) return null;

  return (
    <div className="netwise-toast-container" aria-live="polite">
      {toasts.map((item) => (
        <div key={item.id} className={`netwise-toast-card toast-${item.type}`}>
          <div className="toast-icon">
            {item.type === 'success' && '✓'}
            {item.type === 'error' && '✕'}
            {item.type === 'warning' && '⚠'}
            {item.type === 'info' && 'ℹ'}
          </div>
          <div className="toast-content">
            {item.title && <div className="toast-title">{item.title}</div>}
            <div className="toast-message">{item.message}</div>
          </div>
          <button
            type="button"
            className="toast-close"
            onClick={() => setToasts((prev) => prev.filter((t) => t.id !== item.id))}
            aria-label="Dismiss notification"
          >
            ×
          </button>
        </div>
      ))}
    </div>
  );
}
