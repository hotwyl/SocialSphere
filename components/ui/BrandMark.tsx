import React from 'react';

interface BrandMarkProps {
  compact?: boolean;
}

export const BrandMark: React.FC<BrandMarkProps> = ({ compact = false }) => {
  return (
    <span className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 select-none">
      <span
        className="w-9 h-9 rounded-xl bg-gradient-to-br from-blue-600 via-indigo-600 to-sky-500 text-white flex items-center justify-center clay-tile shrink-0"
        aria-hidden="true"
      >
        <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none">
          <circle cx="12" cy="12" r="8.25" stroke="currentColor" strokeWidth="1.8" strokeOpacity="0.45" />
          <circle cx="8.5" cy="9.5" r="2.2" fill="currentColor" />
          <circle cx="15.8" cy="9" r="1.9" fill="currentColor" fillOpacity="0.9" />
          <circle cx="12.2" cy="15.6" r="2.1" fill="currentColor" />
          <path
            d="M10.2 10.6L14 9.5M9.5 11.4L11.2 14M14.7 10.6L13.2 13.8"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
        </svg>
      </span>
      {!compact && (
        <span className="text-lg sm:text-xl font-display font-extrabold tracking-tight text-slate-900 dark:text-white">
          Social<span className="text-blue-600 dark:text-blue-400">Sphere</span>
        </span>
      )}
    </span>
  );
};
