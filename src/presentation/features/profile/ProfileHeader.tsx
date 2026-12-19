import React, { useState } from 'react';
import type { User } from '../../../domain/types';
import { UserStatus } from '../../../domain/types';
import { Avatar } from '../../../shared/components/Avatar';
import { Tooltip } from '../../../shared/components/Tooltip';
import { PROFILE_THEMES } from '../../../domain/rules/profile';
import { getBadgeById } from '../../../domain/rules/badges';
import { sanitizeUrl } from '../../../infrastructure/security/security';
import { Icon } from '@iconify/react';
import type { ExternalLinkPlatform, ProfileBadge } from '../../../domain/types';

interface ProfileHeaderProps {
  user: User;
  isCurrentUser: boolean;
  isFriend: boolean;
  onEdit: () => void;
  onOpenSettings?: () => void;
  onToggleFriend: () => void;
  onMessage: () => void;
}

const LINK_ICONS: Record<ExternalLinkPlatform, string> = {
  Portfólio: 'lucide:briefcase',
  GitHub: 'lucide:github',
  LinkedIn: 'lucide:linkedin',
  Instagram: 'lucide:instagram',
  YouTube: 'lucide:youtube',
  'Site Pessoal': 'lucide:globe',
  Outro: 'lucide:external-link',
};

const statusStyles: Record<UserStatus, { dot: string; text: string }> = {
  [UserStatus.Online]: { dot: 'bg-emerald-500', text: 'text-emerald-700 dark:text-emerald-400' },
  [UserStatus.Away]: { dot: 'bg-amber-400', text: 'text-amber-700 dark:text-amber-400' },
  [UserStatus.Offline]: { dot: 'bg-slate-400', text: 'text-slate-500 dark:text-slate-400' },
};

const Stat: React.FC<{ value: number; label: string }> = ({ value, label }) => (
  <div>
    <p className="text-xl font-display font-bold text-slate-900 dark:text-slate-100 font-mono tabular-nums">
      {value.toLocaleString('pt-BR')}
    </p>
    <p className="text-xs text-slate-500 dark:text-slate-400">{label}</p>
  </div>
);

export const ProfileHeader: React.FC<ProfileHeaderProps> = ({
  user,
  isCurrentUser,
  isFriend,
  onEdit,
  onOpenSettings,
  onToggleFriend,
  onMessage,
}) => {
  const st = statusStyles[user.status];
  const theme = PROFILE_THEMES[user.profileTheme || 'aurora'];
  const [isPlayingSong, setIsPlayingSong] = useState(false);
  const equippedBadges = (user.equippedBadges || [])
    .map((id) => getBadgeById(id))
    .filter((b): b is ProfileBadge => Boolean(b));

  return (
    <div className={`bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl overflow-hidden transition-colors ${theme.borderClass}`}>
      <div className={`h-44 sm:h-56 relative bg-gradient-to-br ${theme.bannerClass}`}>
        {user.coverPhoto && (
          <img
            src={user.coverPhoto}
            alt={`Capa de ${user.name}`}
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/35 via-transparent to-transparent" />
        <div className="absolute -bottom-14 left-6">
          <Avatar
            src={user.avatar}
            alt={user.name}
            size="xl"
            status={user.status}
            hasStory={user.hasStory}
            bgClass={user.avatarBg}
          />
        </div>
      </div>

      <div className="pt-16 pb-6 px-6">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <h1 className="text-2xl sm:text-3xl font-display font-bold text-slate-900 dark:text-slate-100">
                {user.name}
              </h1>
              {user.isFounder && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-gradient-to-r from-amber-500 to-orange-500 text-white text-[11px] font-bold shadow-xs">
                  <i className="fas fa-crown text-[10px]"></i>
                  <span>Criador Fundador</span>
                </span>
              )}
              <span className={`inline-flex items-center gap-1.5 text-xs font-semibold ${st.text}`}>
                <span className={`w-2 h-2 rounded-full ${st.dot}`}></span>
                <span>{user.status}</span>
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400 mt-1">
              <span>{user.handle}</span>
              {user.role && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{user.role}</span>
                </>
              )}
              {user.location && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{user.location}</span>
                </>
              )}
              {user.education && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1 text-slate-600 dark:text-slate-300">
                    <i className="fas fa-graduation-cap text-[11px] text-blue-600 dark:text-blue-400"></i>
                    <span>{user.education}</span>
                  </span>
                </>
              )}
            </div>

            {equippedBadges.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 mt-2.5">
                {equippedBadges.map((b) => (
                  <Tooltip key={b.id} content={`${b.name} (${b.rarity}): ${b.description}`}>
                    <span
                      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-gradient-to-r ${b.colorClass} text-white text-[11px] font-bold shadow-xs`}
                    >
                      <i className={`${b.icon} text-[10px]`}></i>
                      <span>{b.name}</span>
                    </span>
                  </Tooltip>
                ))}
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {isCurrentUser ? (
              <>
                <button
                  type="button"
                  onClick={onEdit}
                  className="bg-slate-900 dark:bg-blue-600 text-white text-sm font-semibold px-4 py-2 rounded-xl hover:bg-slate-800 dark:hover:bg-blue-700 flex items-center gap-2 whitespace-nowrap transition-colors"
                >
                  <i className="fas fa-pen text-xs"></i>
                  <span>Editar Perfil</span>
                </button>
                {onOpenSettings && (
                  <button
                    type="button"
                    onClick={onOpenSettings}
                    className="bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 text-xs font-semibold px-3.5 py-2.5 rounded-xl hover:bg-slate-200 dark:hover:bg-slate-700 flex items-center gap-1.5 whitespace-nowrap transition-colors"
                  >
                    <Icon icon="lucide:link" className="w-3.5 h-3.5 text-brand-500" />
                    <span>Bios e Links</span>
                  </button>
                )}
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={onToggleFriend}
                  className={`text-sm font-semibold px-4 py-2 rounded-xl flex items-center gap-2 whitespace-nowrap transition-colors ${
                    isFriend
                      ? 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-rose-50 dark:hover:bg-rose-950/50 hover:text-rose-600'
                      : 'bg-blue-600 text-white hover:bg-blue-700'
                  }`}
                >
                  <i className={isFriend ? 'fas fa-user-check text-xs' : 'fas fa-user-plus text-xs'}></i>
                  <span>{isFriend ? 'Amigos' : 'Adicionar'}</span>
                </button>
                <button
                  type="button"
                  onClick={onMessage}
                  className="bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 text-sm font-semibold px-4 py-2 rounded-xl hover:bg-slate-200 dark:hover:bg-slate-700 flex items-center gap-2 whitespace-nowrap transition-colors"
                >
                  <i className="fas fa-comment-dots text-xs"></i>
                  <span>Mensagem</span>
                </button>
              </>
            )}
          </div>
        </div>

        {user.bio && (
          <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed mt-4 max-w-2xl">
            {user.bio}
          </p>
        )}

        {user.extendedBio && (
          <div className="mt-3 p-3.5 rounded-xl bg-slate-50/90 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/70 max-w-2xl">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-1">
              Sobre &amp; Trajetória
            </p>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-line">
              {user.extendedBio}
            </p>
            {user.contactPhone && (
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-2 inline-flex items-center gap-1.5">
                <Icon icon="lucide:phone" className="w-3.5 h-3.5 text-emerald-500" />
                <span>Contato profissional: {user.contactPhone}</span>
              </p>
            )}
          </div>
        )}

        {user.externalLinks && user.externalLinks.length > 0 && (
          <div className="mt-3.5 flex flex-wrap items-center gap-2" aria-label="Links externos do perfil">
            {user.externalLinks.map((lnk) => {
              const safeHref = sanitizeUrl(lnk.url);
              if (!safeHref) return null;
              return (
                <a
                  key={lnk.id}
                  href={safeHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-brand-50 dark:hover:bg-brand-950/60 border border-slate-200/80 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:text-brand-600 dark:hover:text-brand-400 transition-colors"
                >
                  <Icon icon={LINK_ICONS[lnk.platform] || 'lucide:external-link'} className="w-3.5 h-3.5 text-brand-500" />
                  <span>{lnk.label}</span>
                  <span className="text-[10px] text-slate-400">({lnk.platform})</span>
                </a>
              );
            })}
          </div>
        )}

        {user.profileSong?.title && (
          <div className="mt-3.5 inline-flex items-center gap-2.5 px-3 py-1.5 rounded-full bg-slate-100/90 dark:bg-slate-800/90 border border-slate-200/80 dark:border-slate-700 text-xs">
            <button
              type="button"
              onClick={() => setIsPlayingSong((prev) => !prev)}
              aria-pressed={isPlayingSong}
              aria-label={isPlayingSong ? 'Pausar música do perfil' : 'Ouvir música do perfil'}
              className={`w-6 h-6 rounded-full flex items-center justify-center transition-colors ${
                isPlayingSong
                  ? 'bg-blue-600 text-white animate-pulse'
                  : 'bg-white dark:bg-slate-700 text-slate-700 dark:text-slate-200'
              }`}
            >
              <i className={`fas ${isPlayingSong ? 'fa-pause' : 'fa-play ml-0.5'} text-[10px]`}></i>
            </button>
            <div className="min-w-0">
              <span className="font-semibold text-slate-800 dark:text-slate-100">
                <i className="fas fa-music text-blue-600 dark:text-blue-400 mr-1.5"></i>
                {user.profileSong.title}
              </span>
              {user.profileSong.artist && (
                <span className="text-slate-500 dark:text-slate-400"> · {user.profileSong.artist}</span>
              )}
            </div>
            <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${theme.badgeClass}`}>
              {theme.label}
            </span>
          </div>
        )}

        <div className="mt-5 pt-5 border-t border-slate-100 dark:border-slate-800 flex items-center gap-8">
          <Stat value={user.friends.length} label="Amigos" />
          <Stat value={user.followers} label="Seguidores" />
          <Stat value={user.following} label="Seguindo" />
        </div>
      </div>
    </div>
  );
};
