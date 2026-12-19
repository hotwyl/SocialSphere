import React, { useMemo } from 'react';
import type { User, Post } from '../../domain/types';
import type { View } from '../../domain/navigation';
import { Card } from '../../shared/components/Card';
import { Avatar } from '../../shared/components/Avatar';
import { Tooltip } from '../../shared/components/Tooltip';

interface LeftSidebarProps {
  currentUser: User;
  currentView: View;
  posts: Post[];
  pendingRequestsCount: number;
  pendingGameChallengesCount?: number;
  communitiesCount: number;
  jobsCount?: number;
  eventsCount?: number;
  onNavigate: (view: View) => void;
}

const HASHTAG_EXTRACT_REGEX = /#([\p{L}\p{N}_]+)/gu;

export const LeftSidebar: React.FC<LeftSidebarProps> = ({
  currentUser,
  currentView,
  posts,
  pendingRequestsCount,
  pendingGameChallengesCount = 0,
  communitiesCount,
  jobsCount,
  eventsCount,
  onNavigate,
}) => {
  const trendingTags = useMemo(() => {
    const counts = new Map<string, number>();
    posts.forEach((post) => {
      const matches = post.content.matchAll(HASHTAG_EXTRACT_REGEX);
      for (const m of matches) {
        const tag = m[1].toLowerCase();
        counts.set(tag, (counts.get(tag) || 0) + 1);
      }
    });
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6);
  }, [posts]);

  const links: {
    id: View['type'];
    icon: string;
    label: string;
    meta?: string;
    onClick: () => void;
  }[] = [
    { id: 'feed', icon: 'fas fa-house', label: 'Feed Inicial', onClick: () => onNavigate({ type: 'feed' }) },
    {
      id: 'friends',
      icon: 'fas fa-user-group',
      label: 'Amigos',
      meta: pendingRequestsCount > 0 ? `${pendingRequestsCount} nova${pendingRequestsCount > 1 ? 's' : ''}` : undefined,
      onClick: () => onNavigate({ type: 'friends' }),
    },
    {
      id: 'communities',
      icon: 'fas fa-users',
      label: 'Comunidades',
      meta: `${communitiesCount}`,
      onClick: () => onNavigate({ type: 'communities' }),
    },
    { id: 'forum', icon: 'fas fa-comments', label: 'Fórum', onClick: () => onNavigate({ type: 'forum' }) },
    { id: 'messages', icon: 'fas fa-comment-dots', label: 'Mensagens', onClick: () => onNavigate({ type: 'messages' }) },
    { id: 'marketplace', icon: 'fas fa-store', label: 'Marketplace', onClick: () => onNavigate({ type: 'marketplace' }) },
    {
      id: 'jobs',
      icon: 'fas fa-briefcase',
      label: 'Empregos & Freelances',
      meta: typeof jobsCount === 'number' && jobsCount > 0 ? `${jobsCount}` : undefined,
      onClick: () => onNavigate({ type: 'jobs' }),
    },
    { id: 'analytics', icon: 'fas fa-chart-line', label: 'Analytics & Em Alta', onClick: () => onNavigate({ type: 'analytics' }) },
    {
      id: 'games',
      icon: 'fas fa-gamepad',
      label: 'Jogos & Desafios',
      meta: pendingGameChallengesCount > 0 ? `${pendingGameChallengesCount} desafio${pendingGameChallengesCount > 1 ? 's' : ''}` : '6 jogos',
      onClick: () => onNavigate({ type: 'games' }),
    },
    {
      id: 'events',
      icon: 'fas fa-calendar-days',
      label: 'Eventos & Local',
      meta: typeof eventsCount === 'number' && eventsCount > 0 ? `${eventsCount}` : undefined,
      onClick: () => onNavigate({ type: 'events' }),
    },
    { id: 'videos', icon: 'fas fa-circle-play', label: 'Vídeos & Lives', onClick: () => onNavigate({ type: 'videos' }) },
    { id: 'settings', icon: 'fas fa-gear', label: 'Configurações', onClick: () => onNavigate({ type: 'settings' }) },
  ];

  const isOwnProfile = currentView.type === 'profile' && currentView.userId === currentUser.id;

  return (
    <aside className="space-y-4 sticky top-20">
      <Card className="p-3">
        <Tooltip content="Abrir seu perfil completo" position="right">
          <button
            type="button"
            onClick={() => onNavigate({ type: 'profile', userId: currentUser.id })}
            className={`w-full flex items-center gap-3 p-2.5 rounded-xl text-left transition-colors mb-2 ${
              isOwnProfile
                ? 'bg-blue-50 dark:bg-blue-950/60'
                : 'hover:bg-slate-100/80 dark:hover:bg-slate-800/80'
            }`}
          >
            <Avatar
              src={currentUser.avatar}
              alt={currentUser.name}
              size="sm"
              status={currentUser.status}
              bgClass={currentUser.avatarBg}
            />
            <div className="min-w-0">
              <p className="font-bold text-slate-900 dark:text-slate-100 text-sm truncate">{currentUser.name}</p>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                {currentUser.handle} · {currentUser.status}
              </p>
            </div>
          </button>
        </Tooltip>

        {/* Compact Profile Metrics */}
        <div className="grid grid-cols-3 gap-1 px-2 py-2 mb-2 rounded-xl bg-slate-50/90 dark:bg-slate-800/60 neu-inset text-center">
          <div>
            <p className="text-xs font-mono font-bold tabular-nums text-slate-900 dark:text-slate-100">
              {currentUser.friends.length}
            </p>
            <p className="text-[10px] text-slate-500 dark:text-slate-400">Amigos</p>
          </div>
          <div>
            <p className="text-xs font-mono font-bold tabular-nums text-slate-900 dark:text-slate-100">
              {currentUser.followers}
            </p>
            <p className="text-[10px] text-slate-500 dark:text-slate-400">Seguidores</p>
          </div>
          <div>
            <p className="text-xs font-mono font-bold tabular-nums text-slate-900 dark:text-slate-100">
              {communitiesCount}
            </p>
            <p className="text-[10px] text-slate-500 dark:text-slate-400">Grupos</p>
          </div>
        </div>

        <nav aria-label="Menu lateral">
          <ul className="space-y-0.5">
            {links.map((item) => {
              const isActive = currentView.type === item.id;
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={item.onClick}
                    className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-sm font-semibold transition-all ${
                      isActive
                        ? 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white clay-tile'
                        : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100/80 dark:hover:bg-slate-800/80'
                    }`}
                  >
                    <span className="flex items-center gap-3">
                      <i
                        className={`${item.icon} w-5 text-center ${
                          isActive ? 'text-white' : 'text-slate-400 dark:text-slate-500'
                        }`}
                      ></i>
                      <span>{item.label}</span>
                    </span>
                    {item.meta && (
                      <span
                        className={`text-xs font-mono tabular-nums ${
                          isActive ? 'text-blue-100' : 'text-slate-400 dark:text-slate-500'
                        }`}
                      >
                        {item.meta}
                      </span>
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        </nav>
      </Card>

      {trendingTags.length > 0 && (
        <Card className="p-4">
          <div className="flex items-center justify-between mb-1">
            <h3 className="text-sm font-display font-bold text-slate-900 dark:text-slate-100">
              Assuntos do momento
            </h3>
            <i className="fas fa-arrow-trend-up text-xs text-blue-600 dark:text-blue-400" aria-hidden="true"></i>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-3">
            Clique em uma tag para filtrar publicações relacionadas.
          </p>
          <ul className="space-y-1">
            {trendingTags.map(([tag, count]) => {
              const isSelected = currentView.type === 'hashtag' && currentView.tag.toLowerCase() === tag;
              return (
                <li key={tag}>
                  <button
                    type="button"
                    onClick={() => onNavigate({ type: 'hashtag', tag })}
                    className={`w-full flex items-center justify-between px-2.5 py-2 rounded-xl text-left transition-colors ${
                      isSelected
                        ? 'bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300'
                        : 'hover:bg-slate-100/80 dark:hover:bg-slate-800/80'
                    }`}
                  >
                    <span className="text-sm font-semibold text-blue-600 dark:text-blue-400 truncate">#{tag}</span>
                    <span className="text-xs text-slate-400 font-mono tabular-nums shrink-0 ml-2">
                      {count} {count === 1 ? 'post' : 'posts'}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </Card>
      )}
    </aside>
  );
};
