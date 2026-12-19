import React from 'react';

interface LoadingOverlayProps {
  isLoading: boolean;
  message?: string;
}

export const LoadingOverlay: React.FC<LoadingOverlayProps> = ({
  isLoading,
  message = 'Processando sua solicitação...',
}) => {
  if (!isLoading) return null;

  return (
    <div
      className="fixed inset-0 z-[90] bg-slate-950/50 dark:bg-slate-950/75 backdrop-blur-md flex items-center justify-center p-4 animate-fade-in"
      role="status"
      aria-live="assertive"
      aria-busy="true"
    >
      <div className="glass-surface rounded-3xl px-8 py-7 shadow-2xl flex flex-col items-center gap-4 max-w-xs w-full text-center">
        <div className="relative w-14 h-14 flex items-center justify-center">
          <div className="absolute inset-0 rounded-full bg-gradient-to-tr from-blue-600 via-sky-400 to-indigo-500 opacity-20 blur-md animate-pulse" />
          <div className="w-12 h-12 rounded-full border-[3px] border-slate-200/80 dark:border-slate-700 border-t-blue-600 dark:border-t-sky-400 animate-spin" />
          <i className="fas fa-shield-halved text-blue-600 dark:text-sky-400 text-sm absolute" aria-hidden="true"></i>
        </div>
        <div>
          <p className="font-display font-bold text-slate-900 dark:text-white text-sm">
            {message}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Aguarde um instante, não recarregue a página.
          </p>
        </div>
      </div>
    </div>
  );
};
