import { useEffect } from 'react';
import { CheckCircle, XCircle, AlertTriangle, X } from 'lucide-react';

export type ToastType = 'success' | 'error' | 'warning';

interface ToastProps {
  message: string;
  type: ToastType;
  onClose: () => void;
  duration?: number;
}

const TOAST_STYLES: Record<ToastType, string> = {
  success: 'bg-emerald-600 text-white',
  error: 'bg-red-600 text-white',
  warning: 'bg-amber-500 text-white',
};

function ToastIcon({ type }: { type: ToastType }) {
  if (type === 'success') return <CheckCircle className="w-5 h-5 flex-shrink-0" />;
  if (type === 'warning') return <AlertTriangle className="w-5 h-5 flex-shrink-0" />;
  return <XCircle className="w-5 h-5 flex-shrink-0" />;
}

export function Toast({ message, type, onClose, duration = 5000 }: ToastProps) {
  useEffect(() => {
    const timer = setTimeout(() => {
      onClose();
    }, duration);

    return () => clearTimeout(timer);
  }, [duration, onClose]);

  return (
    <div className="transition-all duration-300 ease-out transform">
      <div
        className={`flex items-center gap-3 px-4 py-3 rounded-lg shadow-lg ${TOAST_STYLES[type]}`}
      >
        <ToastIcon type={type} />
        <p className="text-sm font-medium">{message}</p>
        <button
          onClick={onClose}
          className="ml-2 p-1 hover:bg-white/20 rounded transition-colors"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
