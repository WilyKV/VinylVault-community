import { useCallback, useEffect, useState } from 'react';
import { Toast } from './Toast';
import { subscribeToToasts, type ToastEventDetail } from './globalToast';

/**
 * Listens for global toast events (dispatched via `notify()`, including from
 * non-React modules like the axios client) and renders them. Mount once high
 * in the component tree.
 */
export function GlobalToastHost() {
  const [toasts, setToasts] = useState<ToastEventDetail[]>([]);

  useEffect(() => subscribeToToasts((detail) => {
    setToasts((prev) => [...prev, detail]);
  }), []);

  const removeToast = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  if (toasts.length === 0) return null;

  return (
    <div className="fixed top-4 right-4 z-50 flex flex-col gap-2">
      {toasts.map((toast) => (
        <Toast
          key={toast.id}
          message={toast.message}
          type={toast.type}
          onClose={() => removeToast(toast.id)}
        />
      ))}
    </div>
  );
}

export default GlobalToastHost;
