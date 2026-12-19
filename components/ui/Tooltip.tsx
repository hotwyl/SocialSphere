import React, { useState } from 'react';

interface TooltipProps {
  content: string;
  position?: 'top' | 'bottom' | 'left' | 'right';
  children: React.ReactNode;
}

export const Tooltip: React.FC<TooltipProps> = ({
  content,
  position = 'bottom',
  children,
}) => {
  const [visible, setVisible] = useState(false);

  const posClasses: Record<NonNullable<TooltipProps['position']>, string> = {
    top: 'bottom-full left-1/2 -translate-x-1/2 mb-2',
    bottom: 'top-full left-1/2 -translate-x-1/2 mt-2',
    left: 'right-full top-1/2 -translate-y-1/2 mr-2',
    right: 'left-full top-1/2 -translate-y-1/2 ml-2',
  };

  return (
    <span
      className="relative inline-flex items-center"
      onMouseEnter={() => setVisible(true)}
      onMouseLeave={() => setVisible(false)}
      onFocus={() => setVisible(true)}
      onBlur={() => setVisible(false)}
    >
      {children}
      {visible && content && (
        <span
          role="tooltip"
          className={`pointer-events-none hidden sm:block absolute z-50 px-2.5 py-1.5 rounded-lg text-[11px] font-medium whitespace-nowrap bg-slate-900/95 dark:bg-slate-800/95 text-white shadow-lg border border-slate-700/80 backdrop-blur-md animate-fade-in ${posClasses[position]}`}
        >
          {content}
        </span>
      )}
    </span>
  );
};
