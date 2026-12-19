import React from 'react';
import type { User } from '../../domain/types';
import { UserStatus } from '../../domain/types';
import { Avatar } from '../../shared/components/Avatar';
import { Card } from '../../shared/components/Card';
import { Tooltip } from '../../shared/components/Tooltip';
import type { View } from '../../domain/navigation';

interface RightSidebarProps {
  users: User[];
  currentUser: User;
  founderSlots?: number;
  onClaimFounder?: () => void;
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
  founderSlots = 100,
  onClaimFounder,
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
      <Card className="p-4 border border-amber-300/70 dark:border-amber-700/60 bg-gradient-to-br from-amber-50/80 via-white to-orange-50/40 dark:from-amber-950/30 dark:via-slate-900 dark:to-slate-900 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-display font-extrabold text-amber-800 dark:text-amber-300">
            <i className="fas fa-crown text-amber-500"></i>
            <span>Criador Fundador</span>
          </span>
          {currentUser.isFounder ? (
            <span className="px-2 py-0.5 rounded-full bg-emerald-600 text-white text-[10px] font-bold">
              Ativo
            </span>
          ) : (
            <span className="badge-pulse px-2 py-0.5 rounded-full bg-rose-600 text-white text-[10px] font-extrabold uppercase">
              URGENTE
            </span>
          )}
        </div>
        {currentUser.isFounder ? (
          <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
            Selo vitalício garantido! Restam <strong className="font-mono">{founderSlots}</strong> vagas para novos criadores fundadores.
          </p>
        ) : (
          <>
            <p className="text-xs text-slate-700 dark:text-slate-200 leading-relaxed">
              Apenas <strong className="font-mono text-rose-600 dark:text-rose-400">{founderSlots}</strong> vagas restantes para o selo vitalício. Do seu primeiro post à sua própria comunidade monetizada!
            </p>
            {onClaimFounder && (
              <button
                type="button"
                onClick={onClaimFounder}
                className="w-full btn-brand py-2 px-3 text-xs flex items-center justify-center gap-1.5"
              >
                <i className="fas fa-award"></i>
                <span>Garantir Meu Selo</span>
              </button>
            )}
          </>
        )}
      </Card>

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
