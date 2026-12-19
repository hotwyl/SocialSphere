import React, { useState } from 'react';
import { HelpButton } from './HelpButton';

interface PageGuideProps {
  title: string;
  description: string;
  example?: string;
  tips?: string[];
  asH1?: boolean;
}

export const PageGuide: React.FC<PageGuideProps> = ({ title, description, example, tips, asH1 = false }) => {
  const Heading = asH1 ? 'h1' : 'h2';
  const [expanded, setExpanded] = useState(false);

  return (
    <section
      aria-label={title}
      className="glass-surface rounded-2xl p-4 text-sm transition-colors"
    >
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="w-7 h-7 rounded-lg bg-blue-600/10 dark:bg-blue-500/20 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
              <i className="fas fa-compass text-xs"></i>
            </span>
            <Heading className="font-display font-bold text-slate-900 dark:text-slate-100 text-sm">
              {title}
            </Heading>
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-400 mt-1.5 leading-relaxed">
            {description}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {(example || (tips && tips.length > 0)) && (
            <button
              type="button"
              onClick={() => setExpanded((prev) => !prev)}
              className="px-2.5 py-1.5 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap transition-colors"
              aria-expanded={expanded}
            >
              {expanded ? 'Ocultar dicas' : 'Dicas rápidas'}
            </button>
          )}
          <HelpButton
            topic={{
              title,
              summary: description,
              example: example || 'Explore os controles interativos disponíveis nesta tela.',
              tips: tips && tips.length > 0 ? tips : ['Use o menu superior ou inferior para alternar entre as áreas da rede.'],
            }}
            label="Ajuda"
          />
        </div>
      </div>

      {expanded && (
        <div className="mt-3 pt-3 border-t border-slate-200/70 dark:border-slate-800 space-y-2.5 animate-fade-in">
          {example && (
            <div className="bg-slate-50/90 dark:bg-slate-800/70 neu-inset rounded-xl p-3 text-xs text-slate-700 dark:text-slate-300">
              <span className="font-semibold text-slate-900 dark:text-slate-100">Exemplo de uso: </span>
              {example}
            </div>
          )}
          {tips && tips.length > 0 && (
            <ul className="space-y-1 text-xs text-slate-600 dark:text-slate-400 list-disc pl-4">
              {tips.map((tip, idx) => (
                <li key={idx}>{tip}</li>
              ))}
            </ul>
          )}
        </div>
      )}
    </section>
  );
};
