import React from 'react';
import type { OrkutRatings as OrkutRatingsType } from '../../../domain/types';
import { Card } from '../../../shared/components/Card';

interface OrkutRatingsProps {
  ratings: OrkutRatingsType;
  canVote: boolean;
  userVotes?: Partial<Record<keyof OrkutRatingsType, number>>;
  onVote?: (category: keyof OrkutRatingsType, stars: number) => void;
}

const categories: {
  key: keyof OrkutRatingsType;
  label: string;
  icon: string;
  barColor: string;
  textColor: string;
}[] = [
  { key: 'trustworthy', label: 'Confiável', icon: 'fas fa-smile', barColor: 'bg-blue-600', textColor: 'text-blue-600 dark:text-blue-400' },
  { key: 'cool', label: 'Legal', icon: 'fas fa-cube', barColor: 'bg-emerald-600', textColor: 'text-emerald-600 dark:text-emerald-400' },
  { key: 'sexy', label: 'Sexy', icon: 'fas fa-heart', barColor: 'bg-rose-500', textColor: 'text-rose-500 dark:text-rose-400' },
];

export const OrkutRatings: React.FC<OrkutRatingsProps> = ({ ratings, canVote, userVotes, onVote }) => {
  return (
    <Card>
      <div className="flex items-baseline justify-between mb-1">
        <h3 className="text-base font-display font-bold text-slate-900 dark:text-slate-100">Avaliações</h3>
        {canVote && <span className="text-xs text-slate-400">Clique nos ícones</span>}
      </div>
      <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
        {canVote ? 'Dê de 1 a 3 pontos em cada atributo do perfil.' : 'Média das avaliações recebidas de amigos.'}
      </p>

      <div className="space-y-4">
        {categories.map((cat) => {
          const val = ratings[cat.key] ?? 0;
          const myVote = userVotes?.[cat.key] ?? 0;
          return (
            <div key={cat.key}>
              <div className="flex justify-between items-center mb-1.5">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">{cat.label}</span>
                <div className="flex items-center gap-2">
                  {canVote && onVote && (
                    <div className="flex items-center gap-1" role="group" aria-label={`Avaliar ${cat.label}`}>
                      {[1, 2, 3].map((level) => (
                        <button
                          type="button"
                          key={level}
                          onClick={() => onVote(cat.key, level)}
                          className={`text-xs transition-transform hover:scale-110 ${
                            level <= myVote
                              ? cat.textColor
                              : 'text-slate-300 dark:text-slate-600 hover:text-slate-400 dark:hover:text-slate-400'
                          }`}
                          title={`Dar nota ${level} em ${cat.label}`}
                          aria-label={`Nota ${level} em ${cat.label}`}
                        >
                          <i className={cat.icon}></i>
                        </button>
                      ))}
                    </div>
                  )}
                  <span className={`text-xs font-mono tabular-nums font-bold ${cat.textColor}`}>{val}%</span>
                </div>
              </div>
              <div className="w-full bg-slate-100 dark:bg-slate-800 rounded-full h-2 overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${cat.barColor}`}
                  style={{ width: `${Math.min(100, Math.max(0, val))}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </Card>
  );
};
