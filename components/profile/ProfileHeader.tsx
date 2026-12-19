import React from 'react';
import type { User } from '../../types';
import { UserStatus } from '../../types';
import { Avatar } from '../ui/Avatar';

interface ProfileHeaderProps {
  user: User;
  isCurrentUser: boolean;
  isFriend: boolean;
  onEdit: () => void;
  onToggleFriend: () => void;
  onMessage: () => void;
}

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
  onToggleFriend,
  onMessage,
}) => {
  const st = statusStyles[user.status];

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl overflow-hidden transition-colors">
      <div className="h-44 sm:h-56 relative bg-gradient-to-br from-slate-800 to-blue-900">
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
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {isCurrentUser ? (
              <button
                type="button"
                onClick={onEdit}
                className="bg-slate-900 dark:bg-blue-600 text-white text-sm font-semibold px-4 py-2 rounded-xl hover:bg-slate-800 dark:hover:bg-blue-700 flex items-center gap-2 whitespace-nowrap transition-colors"
              >
                <i className="fas fa-pen text-xs"></i>
                <span>Editar Perfil</span>
              </button>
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

        <div className="mt-5 pt-5 border-t border-slate-100 dark:border-slate-800 flex items-center gap-8">
          <Stat value={user.friends.length} label="Amigos" />
          <Stat value={user.followers} label="Seguidores" />
          <Stat value={user.following} label="Seguindo" />
        </div>
      </div>
    </div>
  );
};
