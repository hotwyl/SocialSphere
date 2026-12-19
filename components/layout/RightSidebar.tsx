import React from 'react';
import type { User } from '../../types';
import { UserStatus } from '../../types';
import { Avatar } from '../ui/Avatar';
import { Card } from '../ui/Card';
import { Tooltip } from '../ui/Tooltip';
import type { View } from '../../navigation';

interface RightSidebarProps {
  users: User[];
  currentUser: User;
  onNavigate: (view: View) => void;
  onStartChat: (userId: string) => void;
  onToggleFriend: (userId: string) => void;
}

const statusOrder: Record<UserStatus, number> = {
  [UserStatus.Online]: 0,
  [UserStatus.Away]: 1,
  [UserStatus.Offline]: 2,
};

export const RightSidebar: React.FC<RightSidebarProps> = ({
  users,
  currentUser,
  onNavigate,
  onStartChat,
  onToggleFriend,
}) => {
  const friends = users
    .filter((u) => currentUser.friends.includes(u.id))
    .sort((a, b) => statusOrder[a.status] - statusOrder[b.status]);

  const suggestions = users
    .filter((u) => u.id !== currentUser.id && !currentUser.friends.includes(u.id))
    .slice(0, 3);

  const onlineCount = friends.filter((f) => f.status === UserStatus.Online).length;

  return (
    <aside className="space-y-4 sticky top-20">
      <Card className="p-4">
        <div className="flex items-baseline justify-between mb-1">
          <h3 className="text-sm font-display font-bold text-slate-900 dark:text-slate-100">Contatos</h3>
          <span className="text-xs text-emerald-600 dark:text-emerald-400 font-mono tabular-nums font-semibold">
            {onlineCount} online
          </span>
        </div>
        <p className="text-xs text-slate-500 dark:text-slate-400 mb-3">
          Clique em um amigo para abrir o chat direto.
        </p>

        {friends.length === 0 ? (
          <p className="text-xs text-slate-500 dark:text-slate-400 py-2">
            Adicione amigos para conversar por aqui.
          </p>
        ) : (
          <ul className="space-y-1">
            {friends.map((user) => (
              <li key={user.id}>
                <Tooltip content={`Conversar com ${user.name.split(' ')[0]}`} position="left">
                  <button
                    type="button"
                    onClick={() => onStartChat(user.id)}
                    className="w-full flex items-center justify-between gap-2 p-2 rounded-xl hover:bg-slate-100/80 dark:hover:bg-slate-800/80 text-left transition-colors group"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Avatar
                        src={user.avatar}
                        alt={user.name}
                        size="sm"
                        status={user.status}
                        bgClass={user.avatarBg}
                      />
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-800 dark:text-slate-200 truncate">{user.name}</p>
                        <p className="text-xs text-slate-400 truncate">{user.status}</p>
                      </div>
                    </div>
                    <i className="fas fa-comment-dots text-slate-300 dark:text-slate-600 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors text-sm shrink-0"></i>
                  </button>
                </Tooltip>
              </li>
            ))}
          </ul>
        )}
      </Card>

      {suggestions.length > 0 && (
        <Card className="p-4">
          <div className="flex items-baseline justify-between mb-3">
            <h3 className="text-sm font-display font-bold text-slate-900 dark:text-slate-100">Sugestões</h3>
            <button
              type="button"
              onClick={() => onNavigate({ type: 'friends' })}
              className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline"
            >
              Ver todas
            </button>
          </div>
          <ul className="space-y-3">
            {suggestions.map((user) => (
              <li key={user.id} className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => onNavigate({ type: 'profile', userId: user.id })}
                  className="flex items-center gap-2.5 min-w-0 text-left"
                >
                  <Avatar src={user.avatar} alt={user.name} size="sm" bgClass={user.avatarBg} />
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-800 dark:text-slate-200 hover:underline truncate">
                      {user.name}
                    </p>
                    <p className="text-xs text-slate-400 truncate">{user.role}</p>
                  </div>
                </button>
                <Tooltip content={`Adicionar ${user.name.split(' ')[0]} como amigo`} position="left">
                  <button
                    type="button"
                    onClick={() => onToggleFriend(user.id)}
                    className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-blue-600 dark:hover:bg-blue-600 hover:text-white text-slate-700 dark:text-slate-200 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors"
                  >
                    Adicionar
                  </button>
                </Tooltip>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </aside>
  );
};
