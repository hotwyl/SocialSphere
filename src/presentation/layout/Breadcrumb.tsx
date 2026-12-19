import React from 'react';
import type { View } from '../../domain/navigation';

export interface BreadcrumbItem {
  label: string;
  view?: View;
}

interface BreadcrumbProps {
  items: BreadcrumbItem[];
  onNavigate: (view: View) => void;
}

export const Breadcrumb: React.FC<BreadcrumbProps> = ({ items, onNavigate }) => {
  if (items.length === 0) return null;

  return (
    <nav
      aria-label="Navegação estrutural"
      className="mb-4 px-3.5 py-2 rounded-xl glass-surface flex items-center flex-wrap gap-1.5 text-xs text-slate-500 dark:text-slate-400"
    >
      <i className="fas fa-compass text-[11px] text-blue-600 dark:text-blue-400 mr-0.5" aria-hidden="true"></i>
      {items.map((item, idx) => {
        const isLast = idx === items.length - 1;
        return (
          <React.Fragment key={`${item.label}-${idx}`}>
            {idx > 0 && (
              <i
                className="fas fa-chevron-right text-[9px] text-slate-300 dark:text-slate-600"
                aria-hidden="true"
              ></i>
            )}
            {item.view && !isLast ? (
              <button
                type="button"
                onClick={() => onNavigate(item.view!)}
                className="hover:text-blue-600 dark:hover:text-blue-400 hover:underline font-medium transition-colors"
              >
                {item.label}
              </button>
            ) : (
              <span
                className={
                  isLast
                    ? 'font-semibold text-slate-900 dark:text-slate-100'
                    : 'font-medium'
                }
                aria-current={isLast ? 'page' : undefined}
              >
                {item.label}
              </span>
            )}
          </React.Fragment>
        );
      })}
    </nav>
  );
};
