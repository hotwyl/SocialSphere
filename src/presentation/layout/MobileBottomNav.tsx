import React from 'react';
import type { View } from '../../domain/navigation';

interface MobileBottomNavProps {
  currentView: View;
  unreadMessagesCount: number;
  pendingRequestsCount: number;
  pendingGameChallengesCount?: number;
  onNavigate: (view: View) => void;
}

export const MobileBottomNav: React.FC<MobileBottomNavProps> = ({
  currentView,
  unreadMessagesCount,
  pendingRequestsCount,
  pendingGameChallengesCount = 0,
  onNavigate,
}) => {
  const items: {
    type: View['type'];
    label: string;
    icon: string;
    badge?: number;
  }[] = [
    { type: 'feed', label: 'Início', icon: 'fas fa-house' },
    { type: 'friends', label: 'Amigos', icon: 'fas fa-user-group', badge: pendingRequestsCount },
    { type: 'communities', label: 'Grupos', icon: 'fas fa-users' },
    { type: 'games', label: 'Jogos', icon: 'fas fa-gamepad', badge: pendingGameChallengesCount },
    { type: 'messages', label: 'Chat', icon: 'fas fa-comment-dots', badge: unreadMessagesCount },
    { type: 'marketplace', label: 'Mercado', icon: 'fas fa-store' },
  ];

  return (
    <nav
      aria-label="Navegação inferior móvel"
      className="lg:hidden fixed bottom-0 left-0 right-0 z-40 glass-surface border-t border-slate-200/80 dark:border-slate-800 pb-safe"
    >
      <div className="grid grid-cols-6 h-14 max-w-lg mx-auto px-1">
        {items.map((item) => {
          const isActive = currentView.type === item.type;
          return (
            <button
              key={item.type}
              type="button"
              onClick={() => onNavigate({ type: item.type } as View)}
              aria-current={isActive ? 'page' : undefined}
              className={`relative min-h-[44px] flex flex-col items-center justify-center gap-0.5 rounded-xl transition-colors ${
                isActive
                  ? 'text-blue-600 dark:text-blue-400'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              <span className="relative">
                <i className={`${item.icon} text-lg`}></i>
                {item.badge && item.badge > 0 ? (
                  <span className="absolute -top-1.5 -right-2.5 min-w-4 h-4 px-1 bg-rose-600 text-white text-[10px] font-mono tabular-nums font-bold rounded-full flex items-center justify-center">
                    {item.badge}
                  </span>
                ) : null}
              </span>
              <span className="text-[10px] font-semibold leading-none tracking-tight">
                {item.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
