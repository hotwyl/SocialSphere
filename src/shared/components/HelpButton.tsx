import React from 'react';
import { Tooltip } from './Tooltip';
import { showSwalHelp, type HelpTopicContent } from '../../infrastructure/web/alerts';

interface HelpButtonProps {
  topic: HelpTopicContent;
  label?: string;
  compact?: boolean;
  tooltipPosition?: 'top' | 'bottom' | 'left' | 'right';
}

export const HelpButton: React.FC<HelpButtonProps> = ({
  topic,
  label = 'Ajuda',
  compact = false,
  tooltipPosition = 'bottom',
}) => {
  return (
    <Tooltip content={`Abrir guia: ${topic.title}`} position={tooltipPosition}>
      <button
        type="button"
        onClick={() => showSwalHelp(topic)}
        aria-label={`Ajuda sobre ${topic.title}`}
        className={
          compact
            ? 'min-w-[40px] min-h-[40px] sm:w-9 sm:h-9 rounded-xl bg-slate-100/90 dark:bg-slate-800/90 hover:bg-blue-50 dark:hover:bg-blue-950/60 text-slate-600 dark:text-slate-300 hover:text-blue-600 dark:hover:text-blue-400 flex items-center justify-center transition-colors shrink-0'
            : 'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-50/90 dark:bg-blue-950/60 hover:bg-blue-100 dark:hover:bg-blue-900/60 text-blue-700 dark:text-blue-300 text-xs font-semibold transition-colors whitespace-nowrap shrink-0'
        }
      >
        <i className="fas fa-circle-question text-sm"></i>
        {!compact && <span>{label}</span>}
      </button>
    </Tooltip>
  );
};
