import React from 'react';
import type { User } from '../../../domain/types';
import { Card } from '../../../shared/components/Card';
import { HelpButton } from '../../../shared/components/HelpButton';
import { Tooltip } from '../../../shared/components/Tooltip';
import { BADGE_CATALOG } from '../../../domain/rules/badges';

interface BadgesSectionProps {
  profileOwner: User;
  isOwnProfile: boolean;
  onCollectBadge?: (badgeId: string) => void;
  onToggleEquipBadge?: (badgeId: string) => void;
}

export const BadgesSection: React.FC<BadgesSectionProps> = ({
  profileOwner,
  isOwnProfile,
  onCollectBadge,
  onToggleEquipBadge,
}) => {
  const unlocked = profileOwner.unlockedBadges || [];
  const equipped = profileOwner.equippedBadges || [];

  return (
    <Card>
      <div className="flex items-start justify-between gap-2 mb-3">
        <div>
          <h3 className="text-base font-display font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <i className="fas fa-medal text-amber-500"></i>
            <span>Selos &amp; Coleção</span>
            <span className="text-xs font-mono tabular-nums text-slate-400">
              {unlocked.length}/{BADGE_CATALOG.length}
            </span>
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {isOwnProfile
              ? 'Colecione selos e fixe até 3 no destaque do seu perfil.'
              : 'Selos colecionados e exibidos neste perfil.'}
          </p>
        </div>

        <HelpButton
          compact
          topic={{
            title: 'Coleção de Selos do Perfil',
            summary: 'Desbloqueie selos colecionáveis e escolha até 3 favoritos para exibir ao lado do seu nome.',
            example: 'Clique em "Coletar" em qualquer selo e depois em "Exibir no perfil" para fixar no cabeçalho.',
            tips: [
              'Clique em "Coletar" em qualquer selo disponível para adicioná-lo à sua estante.',
              'Clique em "Exibir no perfil" para fixar ou remover o selo do cabeçalho do perfil.',
            ],
          }}
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        {BADGE_CATALOG.map((badge) => {
          const isUnlocked = unlocked.includes(badge.id);
          const isEquipped = equipped.includes(badge.id);

          return (
            <div
              key={badge.id}
              className={`p-3 rounded-xl border transition-all flex flex-col justify-between gap-2 ${
                isUnlocked
                  ? 'bg-white/90 dark:bg-slate-800/80 border-slate-200 dark:border-slate-700'
                  : 'bg-slate-50/70 dark:bg-slate-900/50 border-dashed border-slate-200 dark:border-slate-800 opacity-85'
              }`}
            >
              <div className="flex items-start gap-2.5">
                <Tooltip content={badge.description}>
                  <span
                    className={`w-9 h-9 rounded-xl bg-gradient-to-br ${badge.colorClass} text-white flex items-center justify-center shrink-0 shadow-xs ${
                      !isUnlocked ? 'grayscale opacity-50' : ''
                    }`}
                  >
                    <i className={`${badge.icon} text-sm`}></i>
                  </span>
                </Tooltip>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-1">
                    <p className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                      {badge.name}
                    </p>
                    <span className="text-[10px] font-semibold text-slate-400 shrink-0">
                      {badge.rarity}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug mt-0.5">
                    {badge.description}
                  </p>
                </div>
              </div>

              {isOwnProfile && (
                <div className="flex justify-end pt-1">
                  {!isUnlocked && onCollectBadge ? (
                    <button
                      type="button"
                      onClick={() => onCollectBadge(badge.id)}
                      className="btn-brand px-3 py-1 text-[11px]"
                    >
                      <i className="fas fa-plus mr-1"></i>Coletar Selo
                    </button>
                  ) : isUnlocked && onToggleEquipBadge ? (
                    <button
                      type="button"
                      onClick={() => onToggleEquipBadge(badge.id)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors ${
                        isEquipped
                          ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300'
                          : 'bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-200 hover:bg-blue-50 dark:hover:bg-blue-950/60'
                      }`}
                    >
                      {isEquipped ? '★ No Perfil' : 'Fixar no Perfil'}
                    </button>
                  ) : null}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </Card>
  );
};
