import React, { useState, useRef, useEffect } from 'react';
import type { User, NotificationItem, Community } from '../../domain/types';
import { UserStatus } from '../../domain/types';
import { Avatar } from '../../shared/components/Avatar';
import { BrandMark } from '../../shared/components/BrandMark';
import { Tooltip } from '../../shared/components/Tooltip';
import { HelpButton } from '../../shared/components/HelpButton';
import { SecurityFields } from '../../shared/components/SecurityFields';
import { getCsrfToken, validateSecureForm, sanitizeText } from '../../infrastructure/security/security';
import { useDebounce } from '../../application/hooks/requestGuard';
import type { View } from '../../domain/navigation';

interface HeaderProps {
  currentUser: User;
  currentView: View;
  users: User[];
  communities: Community[];
  notifications: NotificationItem[];
  unreadMessagesCount: number;
  pendingRequestsCount: number;
  pendingGameChallengesCount?: number;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onNavigate: (view: View) => void;
  onUpdateStatus: (status: UserStatus) => void;
  onMarkNotificationRead: (id: string) => void;
  onMarkAllNotificationsRead: () => void;
  onSecurityAlert: (message: string) => void;
  onLogout: () => void;
}

const statusOptions: { value: UserStatus; label: string; dot: string }[] = [
  { value: UserStatus.Online, label: 'Online', dot: 'bg-emerald-500' },
  { value: UserStatus.Away, label: 'Ausente', dot: 'bg-amber-400' },
  { value: UserStatus.Offline, label: 'Invisível', dot: 'bg-slate-400' },
];

const APP_GLOBAL_HELP = {
  title: 'Central de Ajuda do SocialSphere',
  summary:
    'Navegue facilmente pelo feed, stories, comunidades, vídeos, chat em tempo real e marketplace com tema claro ou escuro.',
  example:
    'Digite #fotografia ou o nome de um amigo na busca no topo, ou use a barra inferior no celular para alternar rapidamente de seção.',
  tips: [
    'Use os botões de ajuda (?) presentes nas telas para ver exemplos práticos de cada funcionalidade.',
    'Passe o mouse sobre os ícones para ver dicas rápidas (tooltips) explicando cada ação.',
    'Em Configurações você controla suas preferências de privacidade LGPD, GDPR, CCPA e POPIA.',
  ],
};

export const Header: React.FC<HeaderProps> = ({
  currentUser,
  currentView,
  users,
  communities,
  notifications,
  unreadMessagesCount,
  pendingRequestsCount,
  pendingGameChallengesCount = 0,
  theme,
  onToggleTheme,
  onNavigate,
  onUpdateStatus,
  onMarkNotificationRead,
  onMarkAllNotificationsRead,
  onSecurityAlert,
  onLogout,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [honeypot, setHoneypot] = useState('');
  const [showSearchDropdown, setShowSearchDropdown] = useState(false);
  const [showMobileSearch, setShowMobileSearch] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [showProfileMenu, setShowProfileMenu] = useState(false);

  const csrfToken = getCsrfToken();
  const debouncedQuery = useDebounce(searchQuery.trim(), 250);

  const searchRef = useRef<HTMLDivElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);

  const unreadNotifs = notifications.filter((n) => !n.read).length;

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Node;
      if (searchRef.current && !searchRef.current.contains(target)) {
        setShowSearchDropdown(false);
      }
      if (notifRef.current && !notifRef.current.contains(target)) {
        setShowNotifications(false);
      }
      if (profileRef.current && !profileRef.current.contains(target)) {
        setShowProfileMenu(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const quickUsers = debouncedQuery
    ? users
        .filter(
          (u) =>
            u.name.toLowerCase().includes(debouncedQuery.toLowerCase()) ||
            u.handle.toLowerCase().includes(debouncedQuery.toLowerCase())
        )
        .slice(0, 4)
    : [];

  const quickCommunities = debouncedQuery
    ? communities
        .filter((c) => c.name.toLowerCase().includes(debouncedQuery.toLowerCase()))
        .slice(0, 3)
    : [];

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const raw = searchQuery.trim();
    if (!raw) return;

    const check = validateSecureForm({
      values: [raw],
      csrfToken,
      honeypotValue: honeypot,
    });
    if (!check.valid) {
      onSecurityAlert(check.reason || 'Busca bloqueada por segurança.');
      return;
    }

    const safeQuery = sanitizeText(raw);
    if (!safeQuery) return;

    setShowSearchDropdown(false);
    setShowMobileSearch(false);
    if (safeQuery.startsWith('#')) {
      const tag = safeQuery.replace(/^#+/, '').trim();
      if (tag) {
        onNavigate({ type: 'hashtag', tag });
      }
    } else {
      onNavigate({ type: 'search', query: safeQuery });
    }
    setSearchQuery('');
  };

  const handleNotificationClick = (notif: NotificationItem) => {
    onMarkNotificationRead(notif.id);
    setShowNotifications(false);
    if (notif.targetView === 'profile' && notif.targetId) {
      onNavigate({ type: 'profile', userId: notif.targetId });
    } else if (notif.targetView === 'communities') {
      onNavigate({ type: 'communities', communityId: notif.targetId });
    } else if (notif.targetView === 'friends') {
      onNavigate({ type: 'friends' });
    } else if (notif.targetView === 'messages') {
      onNavigate({ type: 'messages' });
    } else if (notif.targetView === 'games') {
      onNavigate({ type: 'games' });
    } else if (notif.targetView === 'events') {
      onNavigate({ type: 'events' });
    } else {
      onNavigate({ type: 'feed' });
    }
  };

  const navItems: { type: View['type']; label: string; icon: string; badge?: number; tip: string }[] = [
    { type: 'feed', label: 'Início', icon: 'fas fa-house', tip: 'Feed cronológico e stories' },
    { type: 'friends', label: 'Amigos', icon: 'fas fa-user-group', badge: pendingRequestsCount, tip: 'Solicitações e conexões' },
    { type: 'communities', label: 'Comunidades', icon: 'fas fa-users', tip: 'Grupos temáticos e fóruns' },
    { type: 'games', label: 'Jogos', icon: 'fas fa-gamepad', badge: pendingGameChallengesCount, tip: 'Jogos, ranking e desafios online' },
    { type: 'videos', label: 'Vídeos', icon: 'fas fa-circle-play', tip: 'Vídeos da comunidade' },
    { type: 'marketplace', label: 'Mercado', icon: 'fas fa-store', tip: 'Classificados entre membros' },
  ];

  return (
    <header className="glass-surface border-b border-slate-200/80 dark:border-slate-800 sticky top-0 z-40 transition-colors">
      <div className="max-w-7xl mx-auto px-3 sm:px-4 h-14 sm:h-16 flex items-center justify-between gap-3 sm:gap-4">
        {/* Esquerda: Marca e Busca */}
        <div className="flex items-center gap-3 sm:gap-4 min-w-0">
          <Tooltip content="Ir para o Feed Inicial">
            <button
              type="button"
              className="rounded-xl p-0.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
              onClick={() => onNavigate({ type: 'feed' })}
              aria-label="SocialSphere - Início"
            >
              <BrandMark />
            </button>
          </Tooltip>

          <div className="relative hidden md:block w-44 xl:w-60" ref={searchRef}>
            <form
              onSubmit={handleSearchSubmit}
              autoComplete="off"
              className="flex items-center bg-slate-100/90 dark:bg-slate-800/90 neu-inset focus-within:bg-white dark:focus-within:bg-slate-950 focus-within:ring-2 focus-within:ring-blue-500 rounded-xl px-3.5 py-2 transition-all"
            >
              <SecurityFields csrfToken={csrfToken} honeypot={honeypot} onHoneypotChange={setHoneypot} />
              <button type="submit" className="sr-only" tabIndex={-1}>Buscar</button>
              <i className="fas fa-magnifying-glass text-slate-400 text-sm"></i>
              <input
                type="text"
                autoComplete="off"
                placeholder="Buscar pessoas, #tags..."
                className="bg-transparent ml-2.5 text-sm text-slate-800 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none w-full"
                value={searchQuery}
                onFocus={() => setShowSearchDropdown(true)}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setShowSearchDropdown(true);
                }}
                aria-label="Pesquisar na rede social"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 ml-1"
                  aria-label="Limpar busca"
                >
                  <i className="fas fa-xmark text-xs"></i>
                </button>
              )}
            </form>

            {showSearchDropdown && debouncedQuery.length > 0 && (
              <div className="absolute left-0 right-0 mt-2 glass-surface rounded-2xl shadow-2xl overflow-hidden z-50 animate-fade-in">
                {quickUsers.length > 0 && (
                  <div className="p-2">
                    <p className="px-3 py-1 text-xs font-semibold text-slate-400">Pessoas</p>
                    {quickUsers.map((user) => (
                      <button
                        type="button"
                        key={user.id}
                        onClick={() => {
                          onNavigate({ type: 'profile', userId: user.id });
                          setShowSearchDropdown(false);
                          setSearchQuery('');
                        }}
                        className="w-full flex items-center gap-3 px-3 py-2 rounded-xl hover:bg-slate-100/80 dark:hover:bg-slate-800 text-left transition-colors"
                      >
                        <Avatar src={user.avatar} alt={user.name} size="xs" bgClass={user.avatarBg} status={user.status} />
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-slate-800 dark:text-slate-100 truncate">{user.name}</p>
                          <p className="text-xs text-slate-500 dark:text-slate-400 truncate">{user.handle}</p>
                        </div>
                      </button>
                    ))}
                  </div>
                )}

                {quickCommunities.length > 0 && (
                  <div className="p-2 border-t border-slate-200/70 dark:border-slate-800">
                    <p className="px-3 py-1 text-xs font-semibold text-slate-400">Comunidades</p>
                    {quickCommunities.map((comm) => (
                      <button
                        type="button"
                        key={comm.id}
                        onClick={() => {
                          onNavigate({ type: 'communities', communityId: comm.id });
                          setShowSearchDropdown(false);
                          setSearchQuery('');
                        }}
                        className="w-full flex items-center justify-between px-3 py-2 rounded-xl hover:bg-slate-100/80 dark:hover:bg-slate-800 text-left transition-colors"
                      >
                        <span className="text-sm font-medium text-slate-800 dark:text-slate-100 truncate">{comm.name}</span>
                        <span className="text-xs text-slate-400 shrink-0 ml-2">{comm.memberIds.length} membros</span>
                      </button>
                    ))}
                  </div>
                )}

                <button
                  type="button"
                  onClick={handleSearchSubmit}
                  className="w-full px-4 py-2.5 text-left text-sm font-semibold text-blue-600 dark:text-blue-400 bg-slate-50/90 dark:bg-slate-800/80 hover:bg-blue-50 dark:hover:bg-slate-800 border-t border-slate-200/70 dark:border-slate-800 flex items-center gap-2 transition-colors"
                >
                  <i className="fas fa-magnifying-glass text-xs"></i>
                  <span className="truncate">
                    {debouncedQuery.startsWith('#')
                      ? `Ver publicações com ${debouncedQuery}`
                      : `Buscar tudo por "${debouncedQuery}"`}
                  </span>
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Centro: Navegação Desktop */}
        <nav className="hidden lg:flex items-center gap-1" aria-label="Navegação principal">
          {navItems.map((item) => {
            const isActive = currentView.type === item.type;
            return (
              <Tooltip key={item.type} content={item.tip}>
                <button
                  type="button"
                  onClick={() => onNavigate({ type: item.type } as View)}
                  className={`relative flex items-center gap-1.5 px-2.5 xl:px-3 py-2 rounded-xl text-sm font-semibold whitespace-nowrap shrink-0 transition-all ${
                    isActive
                      ? 'text-white bg-gradient-to-r from-blue-600 to-indigo-600 clay-tile'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100/80 dark:hover:bg-slate-800/80'
                  }`}
                >
                  <i className={`${item.icon} text-sm`}></i>
                  <span>{item.label}</span>
                  {item.badge && item.badge > 0 ? (
                    <span
                      className={`text-xs font-mono tabular-nums font-bold ${
                        isActive ? 'text-blue-100' : 'text-blue-600 dark:text-blue-400'
                      }`}
                    >
                      ({item.badge})
                    </span>
                  ) : null}
                </button>
              </Tooltip>
            );
          })}
        </nav>

        {/* Direita: Busca Mobile, Ajuda, Tema, Mensagens, Notificações e Perfil */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {/* Botão Busca Mobile */}
          <button
            type="button"
            onClick={() => setShowMobileSearch((prev) => !prev)}
            className="md:hidden min-w-[40px] min-h-[40px] rounded-xl bg-slate-100/90 dark:bg-slate-800/90 text-slate-600 dark:text-slate-300 flex items-center justify-center transition-colors"
            aria-label="Abrir busca"
          >
            <i className={`fas ${showMobileSearch ? 'fa-xmark' : 'fa-magnifying-glass'} text-sm`}></i>
          </button>

          {/* Botão de Ajuda Contextual */}
          <HelpButton topic={APP_GLOBAL_HELP} compact />

          {/* Alternar Tema Claro/Escuro */}
          <Tooltip content={theme === 'dark' ? 'Ativar tema claro' : 'Ativar tema escuro'}>
            <button
              type="button"
              onClick={onToggleTheme}
              className="min-w-[40px] min-h-[40px] sm:w-9 sm:h-9 rounded-xl bg-slate-100/90 dark:bg-slate-800/90 text-slate-600 dark:text-amber-300 hover:bg-slate-200 dark:hover:bg-slate-700 flex items-center justify-center transition-colors"
              aria-label={theme === 'dark' ? 'Ativar tema claro' : 'Ativar tema escuro'}
            >
              <i className={`fas ${theme === 'dark' ? 'fa-sun' : 'fa-moon'} text-sm`}></i>
            </button>
          </Tooltip>

          {/* Mensagens (Desktop) */}
          <Tooltip content="Mensagens instantâneas">
            <button
              type="button"
              onClick={() => onNavigate({ type: 'messages' })}
              className={`hidden sm:flex relative w-9 h-9 rounded-xl items-center justify-center transition-colors ${
                currentView.type === 'messages'
                  ? 'bg-blue-600 text-white clay-tile'
                  : 'bg-slate-100/90 dark:bg-slate-800/90 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
              aria-label="Abrir mensagens"
            >
              <i className="fas fa-comment-dots text-base"></i>
              {unreadMessagesCount > 0 && (
                <span className="absolute -top-1 -right-1 min-w-5 h-5 px-1 bg-rose-600 text-white text-[10px] font-mono tabular-nums font-bold rounded-full flex items-center justify-center">
                  {unreadMessagesCount}
                </span>
              )}
            </button>
          </Tooltip>

          {/* Notificações */}
          <div className="relative" ref={notifRef}>
            <Tooltip content="Notificações recentes">
              <button
                type="button"
                onClick={() => {
                  setShowNotifications((prev) => !prev);
                  setShowProfileMenu(false);
                }}
                className={`relative min-w-[40px] min-h-[40px] sm:w-9 sm:h-9 rounded-xl flex items-center justify-center transition-colors ${
                  showNotifications
                    ? 'bg-blue-600 text-white clay-tile'
                    : 'bg-slate-100/90 dark:bg-slate-800/90 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                }`}
                aria-label="Abrir notificações"
              >
                <i className="fas fa-bell text-base"></i>
                {unreadNotifs > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-5 h-5 px-1 bg-blue-600 text-white text-[10px] font-mono tabular-nums font-bold rounded-full flex items-center justify-center">
                    {unreadNotifs}
                  </span>
                )}
              </button>
            </Tooltip>

            {showNotifications && (
              <div className="absolute right-0 mt-2 w-80 sm:w-96 glass-surface rounded-2xl shadow-2xl overflow-hidden z-50 animate-fade-in">
                <div className="px-4 py-3 border-b border-slate-200/70 dark:border-slate-800 flex items-center justify-between">
                  <h3 className="font-display font-bold text-slate-900 dark:text-slate-100 text-base">Notificações</h3>
                  {unreadNotifs > 0 && (
                    <button
                      type="button"
                      onClick={onMarkAllNotificationsRead}
                      className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline"
                    >
                      Marcar todas como lidas
                    </button>
                  )}
                </div>

                <div className="max-h-80 overflow-y-auto divide-y divide-slate-200/60 dark:divide-slate-800">
                  {notifications.length === 0 ? (
                    <p className="p-6 text-center text-sm text-slate-500 dark:text-slate-400">
                      Nenhuma notificação por enquanto.
                    </p>
                  ) : (
                    notifications.map((notif) => {
                      const actor = users.find((u) => u.id === notif.actorId);
                      return (
                        <button
                          type="button"
                          key={notif.id}
                          onClick={() => handleNotificationClick(notif)}
                          className={`w-full flex items-start gap-3 px-4 py-3 text-left hover:bg-slate-100/70 dark:hover:bg-slate-800/70 transition-colors ${
                            !notif.read ? 'bg-blue-50/50 dark:bg-blue-950/30' : ''
                          }`}
                        >
                          <Avatar
                            src={actor?.avatar}
                            alt={actor?.name || 'Usuário'}
                            size="sm"
                            bgClass={actor?.avatarBg}
                          />
                          <div className="flex-1 min-w-0">
                            <p className="text-sm text-slate-700 dark:text-slate-300 leading-snug">
                              <span className="font-semibold text-slate-900 dark:text-slate-100">
                                {actor?.name || 'Alguém'}
                              </span>{' '}
                              {notif.text}
                            </p>
                            <p className="text-xs text-slate-400 mt-1">{notif.timestamp}</p>
                          </div>
                          {!notif.read && (
                            <span className="w-2 h-2 rounded-full bg-blue-600 dark:bg-blue-400 mt-2 shrink-0" aria-label="Não lida" />
                          )}
                        </button>
                      );
                    })
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Menu do Perfil */}
          <div className="relative" ref={profileRef}>
            <Tooltip content="Sua conta e status">
              <button
                type="button"
                onClick={() => {
                  setShowProfileMenu((prev) => !prev);
                  setShowNotifications(false);
                }}
                className="flex items-center gap-1.5 pl-1 pr-1.5 py-1 rounded-xl hover:bg-slate-100/90 dark:hover:bg-slate-800/90 transition-colors"
                aria-label="Menu da conta"
              >
                <Avatar
                  src={currentUser.avatar}
                  alt={currentUser.name}
                  size="sm"
                  status={currentUser.status}
                  bgClass={currentUser.avatarBg}
                />
                <i className="fas fa-chevron-down text-xs text-slate-400 hidden sm:inline"></i>
              </button>
            </Tooltip>

            {showProfileMenu && (
              <div className="absolute right-0 mt-2 w-64 glass-surface rounded-2xl shadow-2xl overflow-hidden z-50 animate-fade-in">
                <button
                  type="button"
                  onClick={() => {
                    onNavigate({ type: 'profile', userId: currentUser.id });
                    setShowProfileMenu(false);
                  }}
                  className="w-full p-4 flex items-center gap-3 hover:bg-slate-100/70 dark:hover:bg-slate-800/70 border-b border-slate-200/70 dark:border-slate-800 text-left transition-colors"
                >
                  <Avatar
                    src={currentUser.avatar}
                    alt={currentUser.name}
                    size="md"
                    status={currentUser.status}
                    bgClass={currentUser.avatarBg}
                  />
                  <div className="min-w-0">
                    <p className="font-bold text-slate-900 dark:text-slate-100 text-sm truncate">{currentUser.name}</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 truncate">{currentUser.handle}</p>
                  </div>
                </button>

                <div className="p-2 border-b border-slate-200/70 dark:border-slate-800">
                  <p className="px-3 py-1 text-xs font-semibold text-slate-400">Status MSN</p>
                  <div className="grid grid-cols-3 gap-1 px-1 pt-1">
                    {statusOptions.map((opt) => (
                      <button
                        type="button"
                        key={opt.value}
                        onClick={() => onUpdateStatus(opt.value)}
                        className={`flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-lg text-xs font-semibold transition-colors ${
                          currentUser.status === opt.value
                            ? 'bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 ring-1 ring-blue-200 dark:ring-blue-800'
                            : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                        }`}
                      >
                        <span className={`w-2 h-2 rounded-full ${opt.dot}`}></span>
                        <span>{opt.label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="p-2 space-y-0.5">
                  <button
                    type="button"
                    onClick={() => {
                      onNavigate({ type: 'forum' });
                      setShowProfileMenu(false);
                    }}
                    className="lg:hidden w-full flex items-center gap-3 px-3 py-2 rounded-xl text-sm text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                  >
                    <i className="fas fa-comments w-4 text-slate-400"></i>
                    <span>Fórum da Comunidade</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onNavigate({ type: 'jobs' });
                      setShowProfileMenu(false);
                    }}
                    className="lg:hidden w-full flex items-center gap-3 px-3 py-2 rounded-xl text-sm text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                  >
                    <i className="fas fa-briefcase w-4 text-slate-400"></i>
                    <span>Empregos &amp; Freelances</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onNavigate({ type: 'analytics' });
                      setShowProfileMenu(false);
                    }}
                    className="lg:hidden w-full flex items-center gap-3 px-3 py-2 rounded-xl text-sm text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                  >
                    <i className="fas fa-chart-line w-4 text-slate-400"></i>
                    <span>Analytics &amp; Em Alta</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onNavigate({ type: 'games' });
                      setShowProfileMenu(false);
                    }}
                    className="lg:hidden w-full flex items-center justify-between gap-3 px-3 py-2 rounded-xl text-sm text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                  >
                    <span className="flex items-center gap-3">
                      <i className="fas fa-gamepad w-4 text-slate-400"></i>
                      <span>Arena de Jogos</span>
                    </span>
                    {pendingGameChallengesCount > 0 && (
                      <span className="px-1.5 py-0.5 rounded-full bg-rose-600 text-white text-[10px] font-bold">
                        {pendingGameChallengesCount}
                      </span>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onNavigate({ type: 'videos' });
                      setShowProfileMenu(false);
                    }}
                    className="lg:hidden w-full flex items-center gap-3 px-3 py-2 rounded-xl text-sm text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                  >
                    <i className="fas fa-circle-play w-4 text-slate-400"></i>
                    <span>Vídeos, Shorts &amp; Lives</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onNavigate({ type: 'events' });
                      setShowProfileMenu(false);
                    }}
                    className="lg:hidden w-full flex items-center gap-3 px-3 py-2 rounded-xl text-sm text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                  >
                    <i className="fas fa-calendar-days w-4 text-slate-400"></i>
                    <span>Eventos &amp; Mural Local</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onNavigate({ type: 'settings' });
                      setShowProfileMenu(false);
                    }}
                    className="w-full flex items-center gap-3 px-3 py-2 rounded-xl text-sm text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                  >
                    <i className="fas fa-gear w-4 text-slate-400"></i>
                    <span>Configurações e Privacidade</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowProfileMenu(false);
                      onLogout();
                    }}
                    className="w-full flex items-center gap-3 px-3 py-2 rounded-xl text-sm text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
                  >
                    <i className="fas fa-right-from-bracket w-4"></i>
                    <span>Sair para Página Inicial</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Campo de Busca Expandível no Mobile */}
      {showMobileSearch && (
        <div className="md:hidden px-3 pb-3 border-t border-slate-200/70 dark:border-slate-800 pt-2 animate-fade-in">
          <form
            onSubmit={handleSearchSubmit}
            autoComplete="off"
            className="flex items-center gap-2 bg-slate-100 dark:bg-slate-800 neu-inset rounded-xl px-3.5 py-2"
          >
            <SecurityFields csrfToken={csrfToken} honeypot={honeypot} onHoneypotChange={setHoneypot} />
            <i className="fas fa-magnifying-glass text-slate-400 text-sm"></i>
            <input
              type="text"
              autoComplete="off"
              placeholder="Buscar pessoas, comunidades ou #tags..."
              className="bg-transparent text-sm text-slate-800 dark:text-slate-100 placeholder-slate-400 focus:outline-none w-full"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
            <button
              type="submit"
              className="px-3 py-1 rounded-lg bg-blue-600 text-white text-xs font-semibold shrink-0"
            >
              Ir
            </button>
          </form>
        </div>
      )}
    </header>
  );
};
