import React from 'react';

export interface ToastMessage {
  id: string;
  text: string;
  tone?: 'success' | 'info' | 'warning';
}

interface ToastContainerProps {
  toasts: ToastMessage[];
  onDismiss: (id: string) => void;
}

const toneIcons: Record<NonNullable<ToastMessage['tone']>, { icon: string; color: string }> = {
  success: { icon: 'fas fa-check-circle', color: 'text-emerald-400' },
  info: { icon: 'fas fa-info-circle', color: 'text-blue-400' },
  warning: { icon: 'fas fa-exclamation-circle', color: 'text-amber-400' },
};

export const ToastContainer: React.FC<ToastContainerProps> = ({ toasts, onDismiss }) => {
  if (toasts.length === 0) return null;

  return (
    <div
      className="fixed bottom-5 right-5 z-[75] flex flex-col gap-2 max-w-sm w-[calc(100vw-2.5rem)]"
      role="status"
      aria-live="polite"
    >
      {toasts.map((toast) => {
        const style = toneIcons[toast.tone || 'info'];
        return (
          <div
            key={toast.id}
            className="animate-fade-in bg-slate-900 dark:bg-slate-800 border border-slate-700 text-white px-4 py-3 rounded-xl shadow-xl flex items-center justify-between gap-3 text-sm"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <i className={`${style.icon} ${style.color} text-base shrink-0`}></i>
              <span className="break-words leading-snug">{toast.text}</span>
            </div>
            <button
              type="button"
              onClick={() => onDismiss(toast.id)}
              className="text-slate-400 hover:text-white transition-colors shrink-0 p-1"
              aria-label="Fechar aviso"
            >
              <i className="fas fa-times text-xs"></i>
            </button>
          </div>
        );
      })}
    </div>
  );
};
