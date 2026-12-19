import React, { lazy, Suspense, useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import type {
  Post,
  PostPoll,
  User,
  Story,
  Conversation,
  PostVisibility,
  Comment,
  Scrap,
  Testimonial,
  NotificationSettings,
  PrivacyPreferences,
  OrkutRatings,
  Community,
  MarketplaceItem,
  VideoPost,
  FriendRequest,
  NotificationItem,
  ReactionType,
  ProfileQuestion,
  JobOpportunity,
  JobOpportunityKind,
  FriendCircle,
  ForumThread,
  UserInvite,
  GameId,
  GameScoreEntry,
  GameChallenge,
  CommunityEvent,
  LocalWhisper,
  Message,
} from '../domain/types';
import { UserStatus } from '../domain/types';
import type { View } from '../domain/navigation';
import type { CreatePostExtra } from './features/feed/CreatePost';
import { ReactionsContext } from './features/feed/ReactionsContext';
import { applyReaction, getUserReaction } from '../domain/rules/reactions';
import {
  answerProfileQuestion,
  createProfileQuestion,
  toggleQuestionLike,
} from '../domain/rules/questions';
import { applyVote, type VoteDirection } from '../domain/rules/communityVoting';
import { toggleTopFriend } from '../domain/rules/profile';
import {
  cancelJobApplication,
  deleteJobOpportunity,
  submitJobProposal,
  submitJobReferral,
  toggleJobApplication,
} from '../domain/rules/collections';
import { acceptUserInvite, createUserInvite } from '../domain/rules/invites';
import {
  acceptGameChallenge,
  createGameChallenge,
  declineGameChallenge,
  getGameById,
  recordGameScore,
  resolveGameChallenge,
} from '../domain/rules/games';
import { assignFriendCircle, claimFounderBadge, INITIAL_FOUNDER_SLOTS } from '../domain/rules/socialFeatures';
import {
  addUserSkill,
  removeUserSkill,
  sendProfileLuv,
  toggleProfileFan,
  toggleSkillEndorsement,
} from '../domain/rules/profileInteractions';
import {
  addCommunityChatMessage,
  addCommunityNote,
  createGroupConversation,
  createLocalWhisper,
  replyLocalWhisper,
  toggleChatMessageReaction,
  toggleCommunityVoiceLounge,
  toggleEventRsvp,
  voteChatMessagePoll,
  voteCommunityNote,
  voteLocalWhisper,
} from '../domain/rules/socialExpansion';
import { placeAuctionBid } from '../domain/rules/marketplace';
import { collectProfileBadge, getBadgeById, toggleEquipProfileBadge } from '../domain/rules/badges';
import {
  createForumThread,
  markForumBestAnswer,
  replyForumThread,
  voteForumReply,
  voteForumThread,
} from '../domain/rules/forum';
import { Header } from './layout/Header';
import { LeftSidebar } from './layout/LeftSidebar';
import { RightSidebar } from './layout/RightSidebar';
import { Breadcrumb, type BreadcrumbItem } from './layout/Breadcrumb';
import { MobileBottomNav } from './layout/MobileBottomNav';
import { Feed } from './features/feed/Feed';
import { LegalModals } from './features/landing/LegalModals';
import { CookieBanner } from './features/landing/CookieBanner';
import { ErrorPage, type ErrorCode } from './features/errors/ErrorPage';
import { LoadingOverlay } from '../shared/components/LoadingOverlay';

const SearchResultsPage = lazy(() => import('./features/search/SearchResultsPage').then((m) => ({ default: m.SearchResultsPage })));
const CommunityPage = lazy(() => import('./features/community/CommunityPage').then((m) => ({ default: m.CommunityPage })));
const MessagesPage = lazy(() => import('./features/messages/MessagesPage').then((m) => ({ default: m.MessagesPage })));
const ProfilePage = lazy(() => import('./features/profile/ProfilePage').then((m) => ({ default: m.ProfilePage })));
const FriendsPage = lazy(() => import('./features/friends/FriendsPage').then((m) => ({ default: m.FriendsPage })));
const HashtagResultsPage = lazy(() => import('./features/search/HashtagResultsPage').then((m) => ({ default: m.HashtagResultsPage })));
const MarketplacePage = lazy(() => import('./features/marketplace/MarketplacePage').then((m) => ({ default: m.MarketplacePage })));
const LandingPage = lazy(() => import('./features/landing/LandingPage').then((m) => ({ default: m.LandingPage })));
const NotificationSettingsPage = lazy(() => import('./features/settings/NotificationSettingsPage').then((m) => ({ default: m.NotificationSettingsPage })));
const VideosPage = lazy(() => import('./features/videos/VideosPage').then((m) => ({ default: m.VideosPage })));
const ForumPage = lazy(() => import('./features/forum/ForumPage').then((m) => ({ default: m.ForumPage })));
const JobsPage = lazy(() => import('./features/jobs/JobsPage').then((m) => ({ default: m.JobsPage })));
const AnalyticsPage = lazy(() => import('./features/analytics/AnalyticsPage').then((m) => ({ default: m.AnalyticsPage })));
const GamesPage = lazy(() => import('./features/games/GamesPage').then((m) => ({ default: m.GamesPage })));
const EventsAndLocalPage = lazy(() => import('./features/events/EventsAndLocalPage').then((m) => ({ default: m.EventsAndLocalPage })));
import { clearReloadResubmissionState } from '../application/hooks/requestGuard';
import { AbilityProvider } from '@casl/react';
import { defineAbilitiesFor } from '../domain/rules/abilities';
import { pathToView, viewToPath } from '../application/router/routeMapper';
import { resolveActiveSession } from '../infrastructure/adapters/authAdapter';
import { saveScopedRecord } from '../infrastructure/adapters/storageAdapter';
import { usePageSeo } from '../infrastructure/web/seo';
import { showSwalAlert, showSwalConfirm, showSwalToast } from '../infrastructure/web/alerts';
import {
  USERS,
  POSTS,
  STORIES,
  CONVERSATIONS,
  SCRAPS,
  TESTIMONIALS,
  NOTIFICATION_SETTINGS,
  DEFAULT_PRIVACY_PREFERENCES,
  ORKUT_RATINGS_DATA,
  COMMUNITIES,
  MARKETPLACE_ITEMS,
  VIDEO_POSTS,
  FRIEND_REQUESTS,
  INITIAL_NOTIFICATIONS,
  PROFILE_QUESTIONS,
  JOB_OPPORTUNITIES,
  FORUM_THREADS,
  INITIAL_INVITES,
  GAME_SCORES,
  GAME_CHALLENGES,
  COMMUNITY_EVENTS,
  LOCAL_WHISPERS,
  CURRENT_USER_ID,
} from '../infrastructure/data/seed';

export type { View } from '../domain/navigation';

const STORAGE_KEY = 'socialsphere_app_state_v2';
const THEME_STORAGE_KEY = 'socialsphere_theme';

interface PersistedState {
  hasEnteredApp: boolean;
  users: User[];
  posts: Post[];
  stories: Story[];
  conversations: Conversation[];
  scraps: Scrap[];
  testimonials: Testimonial[];
  profileQuestions: ProfileQuestion[];
  notificationSettings: NotificationSettings;
  privacyPreferences: PrivacyPreferences;
  orkutRatings: Record<string, OrkutRatings>;
  userRatingVotes: Record<string, Partial<Record<keyof OrkutRatings, number>>>;
  profileVisitors: Record<string, string[]>;
  communities: Community[];
  marketplaceItems: MarketplaceItem[];
  videos: VideoPost[];
  friendRequests: FriendRequest[];
  jobOpportunities: JobOpportunity[];
  forumThreads: ForumThread[];
  founderSlots: number;
  notifications: NotificationItem[];
  invites?: UserInvite[];
  gameScores?: GameScoreEntry[];
  gameChallenges?: GameChallenge[];
  events?: CommunityEvent[];
  whispers?: LocalWhisper[];
}

function getInitialTheme(): 'light' | 'dark' {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'dark' || saved === 'light') return saved;
  } catch {
    // Ignora erro de acesso ao localStorage
  }
  return 'light';
}

function getInitialState(): PersistedState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PersistedState>;
      if (parsed && Array.isArray(parsed.users) && parsed.users.length > 0) {
        return {
          hasEnteredApp: Boolean(parsed.hasEnteredApp),
          users: parsed.users.map((u) => {
            const seed = USERS.find((s) => s.id === u.id);
            return seed
              ? {
                  ...u,
                  extendedBio: u.extendedBio ?? seed.extendedBio,
                  externalLinks: u.externalLinks ?? seed.externalLinks,
                  contactPhone: u.contactPhone ?? seed.contactPhone,
                  skills: u.skills ?? seed.skills,
                  interests: u.interests ?? seed.interests,
                  fans: u.fans ?? seed.fans,
                  luvsCount: u.luvsCount ?? seed.luvsCount,
                  luvsBy: u.luvsBy ?? seed.luvsBy,
                }
              : u;
          }),
          posts: parsed.posts ?? POSTS,
          stories: parsed.stories ?? STORIES,
          conversations: parsed.conversations?.some((c) => c.isGroup)
            ? parsed.conversations
            : [
                ...(parsed.conversations ?? CONVERSATIONS.filter((c) => !c.isGroup)),
                ...CONVERSATIONS.filter((c) => c.isGroup),
              ],
          scraps: parsed.scraps ?? SCRAPS,
          testimonials: parsed.testimonials ?? TESTIMONIALS,
          profileQuestions: parsed.profileQuestions ?? PROFILE_QUESTIONS,
          notificationSettings: parsed.notificationSettings ?? NOTIFICATION_SETTINGS,
          privacyPreferences: parsed.privacyPreferences ?? DEFAULT_PRIVACY_PREFERENCES,
          orkutRatings: parsed.orkutRatings ?? ORKUT_RATINGS_DATA,
          userRatingVotes: parsed.userRatingVotes ?? {},
          profileVisitors: parsed.profileVisitors ?? {
            'user-1': ['user-2', 'user-4', 'user-3', 'user-5', 'user-6'],
          },
          communities: (parsed.communities ?? COMMUNITIES).map((c) => {
            const seed = COMMUNITIES.find((s) => s.id === c.id);
            return seed
              ? {
                  ...c,
                  communityChat: c.communityChat ?? seed.communityChat,
                  voiceParticipantIds: c.voiceParticipantIds ?? seed.voiceParticipantIds,
                }
              : c;
          }),
          marketplaceItems: parsed.marketplaceItems?.some((i) => i.listingType)
            ? parsed.marketplaceItems
            : [
                ...(parsed.marketplaceItems ?? MARKETPLACE_ITEMS.filter((i) => !i.listingType)),
                ...MARKETPLACE_ITEMS.filter((i) => Boolean(i.listingType)),
              ],
          videos: parsed.videos?.some((v) => v.format === 'short')
            ? parsed.videos
            : [...(parsed.videos ?? VIDEO_POSTS.filter((v) => v.format !== 'short')), ...VIDEO_POSTS.filter((v) => v.format === 'short')],
          friendRequests: parsed.friendRequests ?? FRIEND_REQUESTS,
          jobOpportunities: parsed.jobOpportunities?.some((j) => j.id === 'job-4')
            ? parsed.jobOpportunities.map((j) => {
                const seed = JOB_OPPORTUNITIES.find((s) => s.id === j.id);
                return seed && !j.referrals && seed.referrals ? { ...j, referrals: seed.referrals } : j;
              })
            : [
                ...(parsed.jobOpportunities ?? []).map((j) => {
                  const seed = JOB_OPPORTUNITIES.find((s) => s.id === j.id);
                  return seed
                    ? {
                        ...seed,
                        ...j,
                        opportunityKind: j.opportunityKind ?? seed.opportunityKind,
                        budgetOrSalary: j.budgetOrSalary ?? seed.budgetOrSalary,
                        skills: j.skills ?? seed.skills,
                        category: j.category ?? seed.category,
                      }
                    : j;
                }),
                ...JOB_OPPORTUNITIES.filter(
                  (s) => !(parsed.jobOpportunities ?? []).some((p) => p.id === s.id)
                ),
              ],
          forumThreads: parsed.forumThreads ?? FORUM_THREADS,
          founderSlots:
            typeof parsed.founderSlots === 'number' ? parsed.founderSlots : INITIAL_FOUNDER_SLOTS,
          notifications: parsed.notifications ?? INITIAL_NOTIFICATIONS,
          invites: parsed.invites ?? INITIAL_INVITES,
          gameScores: parsed.gameScores ?? GAME_SCORES,
          gameChallenges: parsed.gameChallenges ?? GAME_CHALLENGES,
          events: parsed.events ?? COMMUNITY_EVENTS,
          whispers: parsed.whispers ?? LOCAL_WHISPERS,
        };
      }
    }
  } catch {
    // Ignora armazenamento corrompido e usa valores iniciais
  }

  return {
    hasEnteredApp: false,
    users: USERS,
    posts: POSTS,
    stories: STORIES,
    conversations: CONVERSATIONS,
    scraps: SCRAPS,
    testimonials: TESTIMONIALS,
    profileQuestions: PROFILE_QUESTIONS,
    notificationSettings: NOTIFICATION_SETTINGS,
    privacyPreferences: DEFAULT_PRIVACY_PREFERENCES,
    orkutRatings: ORKUT_RATINGS_DATA,
    userRatingVotes: {},
    profileVisitors: {
      'user-1': ['user-2', 'user-4', 'user-3', 'user-5', 'user-6'],
      'user-2': ['user-1', 'user-3', 'user-6'],
      'user-4': ['user-1', 'user-5', 'user-3'],
    },
    communities: COMMUNITIES,
    marketplaceItems: MARKETPLACE_ITEMS,
    videos: VIDEO_POSTS,
    friendRequests: FRIEND_REQUESTS,
    jobOpportunities: JOB_OPPORTUNITIES,
    forumThreads: FORUM_THREADS,
    founderSlots: INITIAL_FOUNDER_SLOTS,
    notifications: INITIAL_NOTIFICATIONS,
    invites: INITIAL_INVITES,
    gameScores: GAME_SCORES,
    gameChallenges: GAME_CHALLENGES,
    events: COMMUNITY_EVENTS,
    whispers: LOCAL_WHISPERS,
  };
}

const App: React.FC = () => {
  const [initial] = useState<PersistedState>(() => getInitialState());
  const navigate = useNavigate();
  const location = useLocation();

  const [theme, setTheme] = useState<'light' | 'dark'>(() => getInitialTheme());
  const [hasEnteredApp, setHasEnteredApp] = useState(initial.hasEnteredApp);
  const view = useMemo<View>(() => {
    if (location.pathname === '/' || location.pathname === '') {
      return { type: 'feed' };
    }
    return pathToView(location.pathname, location.search);
  }, [location.pathname, location.search]);
  const [users, setUsers] = useState<User[]>(initial.users);
  const [posts, setPosts] = useState<Post[]>(initial.posts);
  const [stories, setStories] = useState<Story[]>(initial.stories);
  const [conversations, setConversations] = useState<Conversation[]>(initial.conversations);
  const [scraps, setScraps] = useState<Scrap[]>(initial.scraps);
  const [testimonials, setTestimonials] = useState<Testimonial[]>(initial.testimonials);
  const [profileQuestions, setProfileQuestions] = useState<ProfileQuestion[]>(
    initial.profileQuestions
  );
  const [notificationSettings, setNotificationSettings] = useState<NotificationSettings>(
    initial.notificationSettings
  );
  const [privacyPreferences, setPrivacyPreferences] = useState<PrivacyPreferences>(
    initial.privacyPreferences
  );
  const [orkutRatings, setOrkutRatings] = useState<Record<string, OrkutRatings>>(initial.orkutRatings);
  const [userRatingVotes, setUserRatingVotes] = useState<
    Record<string, Partial<Record<keyof OrkutRatings, number>>>
  >(initial.userRatingVotes);
  const [profileVisitors, setProfileVisitors] = useState<Record<string, string[]>>(
    initial.profileVisitors
  );
  const [communities, setCommunities] = useState<Community[]>(initial.communities);
  const [marketplaceItems, setMarketplaceItems] = useState<MarketplaceItem[]>(initial.marketplaceItems);
  const [videos, setVideos] = useState<VideoPost[]>(initial.videos);
  const [friendRequests, setFriendRequests] = useState<FriendRequest[]>(initial.friendRequests);
  const [jobOpportunities, setJobOpportunities] = useState<JobOpportunity[]>(
    initial.jobOpportunities
  );
  const [forumThreads, setForumThreads] = useState<ForumThread[]>(initial.forumThreads);
  const [founderSlots, setFounderSlots] = useState<number>(initial.founderSlots);
  const [notifications, setNotifications] = useState<NotificationItem[]>(initial.notifications);
  const [invites, setInvites] = useState<UserInvite[]>(initial.invites ?? INITIAL_INVITES);
  const [gameScores, setGameScores] = useState<GameScoreEntry[]>(initial.gameScores ?? GAME_SCORES);
  const [gameChallenges, setGameChallenges] = useState<GameChallenge[]>(
    initial.gameChallenges ?? GAME_CHALLENGES
  );
  const [events, setEvents] = useState<CommunityEvent[]>(initial.events ?? COMMUNITY_EVENTS);
  const [whispers, setWhispers] = useState<LocalWhisper[]>(initial.whispers ?? LOCAL_WHISPERS);
  const [legalModal, setLegalModal] = useState<'terms' | 'privacy' | null>(null);
  const [loadingState, setLoadingState] = useState<{ active: boolean; message: string }>({
    active: false,
    message: '',
  });
  const processingRef = useRef(false);

  // Evita reenvio acidental de formulários ao recarregar/atualizar a página
  useEffect(() => {
    clearReloadResubmissionState();
  }, []);

  // Sincroniza tema claro/escuro com a tag <html> e localStorage
  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Ignora erro de quota
    }
  }, [theme]);

  const handleToggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  const showToast = useCallback((text: string, tone: 'info' | 'success' | 'warning' = 'info') => {
    const icon = tone === 'warning' ? 'warning' : tone === 'success' ? 'success' : 'info';
    void showSwalToast(text, icon);
  }, []);

  const handleSecurityAlert = useCallback((message: string) => {
    const isCriticalBlock = /(xss|sql|csrf|honeypot|bloquead|suspeit|inválid)/i.test(message);
    if (isCriticalBlock) {
      void showSwalAlert({
        title: 'Proteção de Segurança Ativada',
        text: message,
        icon: 'warning',
        confirmText: 'Entendi',
      });
    } else {
      void showSwalToast(message, 'warning');
    }
  }, []);

  // Executa ações críticas com overlay ofuscado e trava contra envios simultâneos
  const runWithLoading = useCallback((message: string, action: () => void, durationMs = 420) => {
    if (processingRef.current) return;
    processingRef.current = true;
    setLoadingState({ active: true, message });
    window.setTimeout(() => {
      try {
        action();
      } finally {
        setLoadingState({ active: false, message: '' });
        processingRef.current = false;
      }
    }, durationMs);
  }, []);

  // Persist state to localStorage
  useEffect(() => {
    try {
      const payload: PersistedState = {
        hasEnteredApp,
        users,
        posts,
        stories,
        conversations,
        scraps,
        testimonials,
        profileQuestions,
        notificationSettings,
        privacyPreferences,
        orkutRatings,
        userRatingVotes,
        profileVisitors,
        communities,
        marketplaceItems,
        videos,
        friendRequests,
        jobOpportunities,
        forumThreads,
        founderSlots,
        notifications,
        invites,
        gameScores,
        gameChallenges,
        events,
        whispers,
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignora erro de quota de armazenamento
    }
  }, [
    hasEnteredApp,
    users,
    posts,
    stories,
    conversations,
    scraps,
    testimonials,
    profileQuestions,
    notificationSettings,
    privacyPreferences,
    orkutRatings,
    userRatingVotes,
    profileVisitors,
    communities,
    marketplaceItems,
    videos,
    friendRequests,
    jobOpportunities,
    forumThreads,
    founderSlots,
    notifications,
    invites,
    gameScores,
    gameChallenges,
    events,
    whispers,
  ]);

  const currentUser = users.find((u) => u.id === CURRENT_USER_ID) || users[0];
  const ability = useMemo(() => defineAbilitiesFor(currentUser), [currentUser]);

  // Registra sessão ativa (Better Auth / local adapter) e último módulo em Unstorage
  useEffect(() => {
    if (!hasEnteredApp) return;
    resolveActiveSession(currentUser);
    void saveScopedRecord('last_view', view.type);
  }, [hasEnteredApp, currentUser, view.type]);

  // Navigate helper that records profile visits, syncs React Router 7 and scrolls to top
  const handleNavigate = useCallback(
    (nextView: View) => {
      const targetPath = viewToPath(nextView);
      if (`${location.pathname}${location.search}` !== targetPath) {
        navigate(targetPath);
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
      if (nextView.type === 'profile' && nextView.userId !== currentUser.id) {
        setProfileVisitors((prev) => {
          const existing = prev[nextView.userId] || [];
          const updated = [currentUser.id, ...existing.filter((id) => id !== currentUser.id)].slice(0, 9);
          return { ...prev, [nextView.userId]: updated };
        });
      }
    },
    [currentUser.id, location.pathname, location.search, navigate]
  );

  // Breadcrumb dinâmico por página (usado na UI e no Schema.org BreadcrumbList)
  const breadcrumbs = useMemo<BreadcrumbItem[]>(() => {
    if (!hasEnteredApp) {
      return [{ label: 'SocialSphere' }];
    }
    const home: BreadcrumbItem = { label: 'Início', view: { type: 'feed' } };
    switch (view.type) {
      case 'feed':
        return [{ label: 'Início' }, { label: 'Feed de Notícias' }];
      case 'profile': {
        const target = users.find((u) => u.id === view.userId);
        return [home, { label: 'Perfis' }, { label: target ? target.name : 'Perfil não encontrado' }];
      }
      case 'messages':
        return [home, { label: 'Mensagens' }];
      case 'communities': {
        const comm = view.communityId ? communities.find((c) => c.id === view.communityId) : null;
        return comm
          ? [home, { label: 'Comunidades', view: { type: 'communities' } }, { label: comm.name }]
          : [home, { label: 'Comunidades' }];
      }
      case 'forum':
        return [home, { label: 'Fórum da Comunidade' }];
      case 'friends':
        return [home, { label: 'Amigos e Conexões' }];
      case 'marketplace':
        return [home, { label: 'Marketplace' }];
      case 'jobs':
        return [home, { label: 'Empregos & Freelances' }];
      case 'analytics':
        return [home, { label: 'Analytics & Em Alta' }];
      case 'videos':
        return [home, { label: 'Vídeos & Lives' }];
      case 'events':
        return [home, { label: 'Eventos & Mural Local' }];
      case 'games': {
        const game = view.gameId ? getGameById(view.gameId) : undefined;
        return game
          ? [home, { label: 'Arena de Jogos', view: { type: 'games' } }, { label: game.title }]
          : [home, { label: 'Arena de Jogos' }];
      }
      case 'settings':
        return [home, { label: 'Configurações e Privacidade' }];
      case 'hashtag':
        return [home, { label: 'Explorar' }, { label: `#${view.tag}` }];
      case 'search':
        return [home, { label: 'Busca' }, { label: `"${view.query}"` }];
      case 'error':
        return [home, { label: `Erro ${view.code}` }];
      default:
        return [home];
    }
  }, [hasEnteredApp, view, users, communities]);

  // SEO, SEM, GEO e AEO dinâmico em todas as telas
  usePageSeo({
    hasEnteredApp,
    view,
    users,
    communities,
    breadcrumbs,
  });

  // User & Status handlers
  const handleUpdateUser = (updatedUser: User) => {
    runWithLoading('Atualizando seu perfil...', () => {
      setUsers((prev) => prev.map((u) => (u.id === updatedUser.id ? updatedUser : u)));
      showToast('Perfil atualizado com sucesso.', 'success');
    });
  };

  const handleUpdateStatus = (status: UserStatus) => {
    setUsers((prev) => prev.map((u) => (u.id === currentUser.id ? { ...u, status } : u)));
    showToast(`Status alterado para ${status}.`, 'info');
  };

  // Friend handlers
  const handleToggleFriend = (targetUserId: string) => {
    if (targetUserId === currentUser.id) return;
    const isAlreadyFriend = currentUser.friends.includes(targetUserId);
    const targetUser = users.find((u) => u.id === targetUserId);

    setUsers((prev) =>
      prev.map((u) => {
        if (u.id === currentUser.id) {
          const nextFriends = isAlreadyFriend
            ? u.friends.filter((id) => id !== targetUserId)
            : [...u.friends, targetUserId];
          return {
            ...u,
            friends: nextFriends,
            following: Math.max(0, u.following + (isAlreadyFriend ? -1 : 1)),
          };
        }
        if (u.id === targetUserId) {
          const nextFriends = isAlreadyFriend
            ? u.friends.filter((id) => id !== currentUser.id)
            : Array.from(new Set([...u.friends, currentUser.id]));
          return {
            ...u,
            friends: nextFriends,
            followers: Math.max(0, u.followers + (isAlreadyFriend ? -1 : 1)),
          };
        }
        return u;
      })
    );

    if (!isAlreadyFriend) {
      setFriendRequests((prev) => prev.filter((r) => r.fromUserId !== targetUserId));
      showToast(`${targetUser?.name || 'Usuário'} adicionado aos seus amigos!`, 'success');
    } else {
      showToast(`${targetUser?.name || 'Usuário'} removido da sua lista de amigos.`, 'info');
    }
  };

  const handleAcceptFriendRequest = (requestId: string) => {
    const req = friendRequests.find((r) => r.id === requestId);
    if (!req) return;
    setFriendRequests((prev) => prev.filter((r) => r.id !== requestId));
    if (!currentUser.friends.includes(req.fromUserId)) {
      handleToggleFriend(req.fromUserId);
    }
  };

  const handleDeclineFriendRequest = (requestId: string) => {
    setFriendRequests((prev) => prev.filter((r) => r.id !== requestId));
    showToast('Solicitação recusada.', 'info');
  };

  // Posts & Likes & Polls & Bookmarks & Comments & Share
  const handleAddPost = (
    content: string,
    visibility: PostVisibility,
    image?: string,
    poll?: PostPoll,
    extra?: CreatePostExtra
  ) => {
    runWithLoading(poll ? 'Publicando enquete no feed...' : 'Publicando no feed...', () => {
      const newPost: Post = {
        id: `post-${Date.now()}`,
        authorId: currentUser.id,
        content,
        image,
        images: extra?.images,
        photoFilter: extra?.photoFilter,
        mood: extra?.mood,
        postKind: extra?.postKind,
        articleTitle: extra?.articleTitle,
        poll,
        threadParts: extra?.threadParts,
        circleFilter: extra?.circleFilter,
        savedBy: [],
        visibility,
        timestamp: 'Agora mesmo',
        likes: [],
        comments: [],
      };
      setPosts((prev) => [newPost, ...prev]);
      showToast(
        poll
          ? 'Enquete publicada no feed!'
          : extra?.postKind === 'journal'
          ? 'Diário publicado no feed!'
          : extra?.threadParts?.length
          ? 'Fio publicado no feed!'
          : 'Publicação enviada para o feed!',
        'success'
      );
    });
  };

  const handleQuotePost = (post: Post, commentary: string) => {
    runWithLoading('Citando publicação...', () => {
      const quotedPost: Post = {
        id: `post-${Date.now()}`,
        authorId: currentUser.id,
        content: commentary,
        visibility: 'Public',
        timestamp: 'Agora mesmo',
        likes: [],
        comments: [],
        sharedFrom: {
          originalPostId: post.sharedFrom?.originalPostId || post.id,
          originalAuthorId: post.sharedFrom?.originalAuthorId || post.authorId,
          originalContent: post.sharedFrom?.originalContent || post.content,
          originalImage: post.sharedFrom?.originalImage || post.images?.[0] || post.image,
        },
      };
      setPosts((prev) => [quotedPost, ...prev]);
      showToast('Publicação citada / reblogada no feed!', 'success');
    }, 300);
  };

  const handleAddCommunityNote = (postId: string, noteText: string) => {
    setPosts((prev) => addCommunityNote(prev, postId, currentUser.id, noteText));
    showToast('Nota da Comunidade adicionada!', 'success');
  };

  const handleVoteCommunityNote = (postId: string, noteId: string, helpful: boolean) => {
    setPosts((prev) => voteCommunityNote(prev, postId, noteId, currentUser.id, helpful));
  };

  const handleUpdatePost = (postId: string, updates: { content: string; visibility: PostVisibility }) => {
    runWithLoading('Salvando alterações do post...', () => {
      setPosts((prev) => prev.map((p) => (p.id === postId ? { ...p, ...updates, edited: true } : p)));
      showToast('Publicação atualizada.', 'success');
    }, 320);
  };

  const handleDeletePost = (postId: string) => {
    setPosts((prev) => prev.filter((p) => p.id !== postId));
    showToast('Publicação excluída.', 'info');
  };

  const handleToggleLike = (postId: string) => {
    setPosts((prev) =>
      prev.map((p) => {
        if (p.id !== postId) return p;
        return applyReaction(p, currentUser.id, getUserReaction(p, currentUser.id) ?? 'like');
      })
    );
  };

  const handleReact = (postId: string, type: ReactionType) => {
    setPosts((prev) => prev.map((p) => (p.id === postId ? applyReaction(p, currentUser.id, type) : p)));
  };

  const handleToggleSavePost = (postId: string) => {
    const target = posts.find((p) => p.id === postId);
    const alreadySaved = target?.savedBy?.includes(currentUser.id) ?? false;
    setPosts((prev) =>
      prev.map((p) => {
        if (p.id !== postId) return p;
        const currentSaved = p.savedBy || [];
        return {
          ...p,
          savedBy: alreadySaved
            ? currentSaved.filter((id) => id !== currentUser.id)
            : [...currentSaved, currentUser.id],
        };
      })
    );
    showToast(
      alreadySaved ? 'Publicação removida dos itens salvos.' : 'Publicação salva para ler depois!',
      alreadySaved ? 'info' : 'success'
    );
  };

  const handleVotePoll = (postId: string, optionId: string) => {
    setPosts((prev) =>
      prev.map((p) => {
        if (p.id !== postId || !p.poll) return p;
        return {
          ...p,
          poll: {
            ...p.poll,
            options: p.poll.options.map((opt) => {
              const withoutUser = opt.votes.filter((id) => id !== currentUser.id);
              return opt.id === optionId
                ? { ...opt, votes: [...withoutUser, currentUser.id] }
                : { ...opt, votes: withoutUser };
            }),
          },
        };
      })
    );
    showToast('Seu voto na enquete foi registrado!', 'success');
  };

  const handleAddComment = (postId: string, text: string) => {
    const newComment: Comment = {
      id: `comment-${Date.now()}`,
      authorId: currentUser.id,
      text,
      timestamp: 'Agora mesmo',
    };
    setPosts((prev) =>
      prev.map((p) => (p.id === postId ? { ...p, comments: [...p.comments, newComment] } : p))
    );
  };

  const handleDeleteComment = (postId: string, commentId: string) => {
    setPosts((prev) =>
      prev.map((p) =>
        p.id === postId ? { ...p, comments: p.comments.filter((c) => c.id !== commentId) } : p
      )
    );
    showToast('Comentário removido.', 'info');
  };

  const handleSharePost = (post: Post) => {
    runWithLoading('Compartilhando publicação...', () => {
      const sharedPost: Post = {
        id: `post-${Date.now()}`,
        authorId: currentUser.id,
        content: 'Compartilhou uma publicação no feed.',
        visibility: 'Public',
        timestamp: 'Agora mesmo',
        likes: [],
        comments: [],
        sharedFrom: {
          originalPostId: post.sharedFrom?.originalPostId || post.id,
          originalAuthorId: post.sharedFrom?.originalAuthorId || post.authorId,
          originalContent: post.sharedFrom?.originalContent || post.content,
          originalImage: post.sharedFrom?.originalImage || post.image,
        },
      };
      setPosts((prev) => [sharedPost, ...prev]);
      showToast('Publicação compartilhada no seu feed!', 'success');
    }, 320);
  };

  // Stories
  const handleAddStory = (storyData: { caption: string; imageUrl?: string; bgGradient?: string }) => {
    runWithLoading('Publicando seu Story...', () => {
      const newStory: Story = {
        id: `story-${Date.now()}`,
        authorId: currentUser.id,
        caption: storyData.caption,
        imageUrl: storyData.imageUrl,
        bgGradient: storyData.bgGradient,
        timestamp: 'Agora',
      };
      setStories((prev) => [newStory, ...prev]);
      setUsers((prev) => prev.map((u) => (u.id === currentUser.id ? { ...u, hasStory: true } : u)));
      showToast('Story publicado!', 'success');
    });
  };

  // Conversations & Messages
  const ensureConversationWithUser = useCallback(
    (otherUserId: string): string => {
      const existing = conversations.find(
        (c) => !c.isGroup && c.participantIds.includes(currentUser.id) && c.participantIds.includes(otherUserId)
      );
      if (existing) return existing.id;

      const newConvo: Conversation = {
        id: `convo-${Date.now()}`,
        participantIds: [currentUser.id, otherUserId],
        messages: [],
        unreadCount: 0,
      };
      setConversations((prev) => [newConvo, ...prev]);
      return newConvo.id;
    },
    [conversations, currentUser.id]
  );

  const handleSendMessage = (
    conversationId: string,
    text: string,
    isNudge = false,
    extra?: {
      replyTo?: Message['replyTo'];
      expiresAt?: number;
      sticker?: string;
      callSummary?: Message['callSummary'];
      payment?: Message['payment'];
      audioNote?: Message['audioNote'];
      poll?: Message['poll'];
    }
  ) => {
    const newMsg: Message = {
      id: `msg-${Date.now()}`,
      senderId: currentUser.id,
      text,
      timestamp: new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }),
      isNudge,
      replyTo: extra?.replyTo,
      expiresAt: extra?.expiresAt,
      sticker: extra?.sticker,
      callSummary: extra?.callSummary,
      payment: extra?.payment,
      audioNote: extra?.audioNote,
      poll: extra?.poll,
      readBy: [currentUser.id],
    };
    setConversations((prev) =>
      prev.map((c) =>
        c.id === conversationId ? { ...c, messages: [...c.messages, newMsg], unreadCount: 0 } : c
      )
    );
  };

  const handleCreateGroup = (groupName: string, memberIds: string[]): string | null => {
    const created = createGroupConversation({
      groupName,
      creatorId: currentUser.id,
      memberIds,
    });
    if (!created) return null;
    setConversations((prev) => [created, ...prev]);
    showToast(`Grupo "${created.groupName}" criado!`, 'success');
    return created.id;
  };

  const handleReactChatMessage = (conversationId: string, messageId: string, emoji: string) => {
    setConversations((prev) =>
      toggleChatMessageReaction(prev, conversationId, messageId, currentUser.id, emoji)
    );
  };

  const handleVoteChatPoll = (conversationId: string, messageId: string, optionId: string) => {
    setConversations((prev) =>
      voteChatMessagePoll(prev, conversationId, messageId, optionId, currentUser.id)
    );
  };

  const handlePinChatMessage = (conversationId: string, messageId: string | undefined) => {
    setConversations((prev) =>
      prev.map((c) => (c.id === conversationId ? { ...c, pinnedMessageId: messageId } : c))
    );
    showToast(messageId ? 'Mensagem fixada no topo do chat.' : 'Mensagem desafixada.', 'info');
  };

  const handleStartChatAndOpen = (userId: string) => {
    const convoId = ensureConversationWithUser(userId);
    handleNavigate({ type: 'messages', conversationId: convoId });
  };

  const handleMarkConversationRead = useCallback((conversationId: string) => {
    setConversations((prev) =>
      prev.map((c) => (c.id === conversationId ? { ...c, unreadCount: 0 } : c))
    );
  }, []);

  const handleReplyStory = (recipientId: string, text: string) => {
    const convoId = ensureConversationWithUser(recipientId);
    handleSendMessage(convoId, text);
    showToast('Resposta enviada por mensagem!', 'success');
  };

  const handleContactSeller = (sellerId: string, itemTitle: string) => {
    const convoId = ensureConversationWithUser(sellerId);
    handleSendMessage(convoId, `Olá! Tenho interesse no anúncio: "${itemTitle}". Ainda está disponível?`);
    handleNavigate({ type: 'messages', conversationId: convoId });
    showToast('Mensagem enviada ao vendedor!', 'success');
  };

  // Scraps & Testimonials & Orkut Ratings
  const handleAddScrap = (recipientId: string, text: string) => {
    const newScrap: Scrap = {
      id: `scrap-${Date.now()}`,
      authorId: currentUser.id,
      recipientId,
      text,
      timestamp: 'Agora mesmo',
    };
    setScraps((prev) => [newScrap, ...prev]);
    showToast('Recado enviado para o mural!', 'success');
  };

  const handleDeleteScrap = (scrapId: string) => {
    setScraps((prev) => prev.filter((s) => s.id !== scrapId));
    showToast('Recado excluído.', 'info');
  };

  const handleAddTestimonial = (recipientId: string, text: string) => {
    const newTestimonial: Testimonial = {
      id: `testimonial-${Date.now()}`,
      authorId: currentUser.id,
      recipientId,
      text,
      timestamp: 'Agora mesmo',
    };
    setTestimonials((prev) => [newTestimonial, ...prev]);
    showToast('Depoimento enviado!', 'success');
  };

  const handleDeleteTestimonial = (testimonialId: string) => {
    setTestimonials((prev) => prev.filter((t) => t.id !== testimonialId));
    showToast('Depoimento excluído.', 'info');
  };

  // Pergunte-me (Ask.fm / Yik Yak)
  const handleAskQuestion = (recipientId: string, question: string, isAnonymous: boolean) => {
    const newQ = createProfileQuestion({
      recipientId,
      authorId: currentUser.id,
      question,
      isAnonymous,
    });
    setProfileQuestions((prev) => [newQ, ...prev]);
    showToast(
      isAnonymous ? 'Pergunta anônima enviada!' : 'Pergunta enviada para o perfil!',
      'success'
    );
  };

  const handleAnswerQuestion = (questionId: string, answer: string) => {
    setProfileQuestions((prev) => answerProfileQuestion(prev, questionId, answer));
    showToast('Resposta publicada no seu mural Pergunte-me!', 'success');
  };

  const handleDeleteQuestion = (questionId: string) => {
    setProfileQuestions((prev) => prev.filter((q) => q.id !== questionId));
    showToast('Pergunta removida.', 'info');
  };

  const handleToggleLikeQuestion = (questionId: string) => {
    setProfileQuestions((prev) => toggleQuestionLike(prev, questionId, currentUser.id));
  };

  const handleToggleTopFriend = (friendId: string) => {
    const isAlreadyTop = (currentUser.topFriends || []).includes(friendId);
    setUsers((prev) =>
      prev.map((u) =>
        u.id === currentUser.id
          ? { ...u, topFriends: toggleTopFriend(u.topFriends, friendId, 8) }
          : u
      )
    );
    showToast(
      isAlreadyTop ? 'Amigo removido do Top 8.' : 'Amigo fixado no seu Top 8!',
      'info'
    );
  };

  const handleAssignCircle = (friendId: string, circle: FriendCircle | '') => {
    setUsers((prev) =>
      prev.map((u) =>
        u.id === currentUser.id
          ? { ...u, friendCircles: assignFriendCircle(u.friendCircles, friendId, circle) }
          : u
      )
    );
    showToast(
      circle ? `Contato movido para o círculo "${circle}".` : 'Contato removido dos círculos.',
      'info'
    );
  };

  // Orkut Fans, Bebo Luvs & LinkedIn Skill Endorsements
  const handleToggleFan = (targetUserId: string) => {
    const res = toggleProfileFan(users, targetUserId, currentUser.id);
    setUsers(res.users);
    showToast(
      res.isNowFan ? 'Você agora é fã deste perfil!' : 'Você deixou de ser fã deste perfil.',
      res.isNowFan ? 'success' : 'info'
    );
  };

  const handleSendLuv = (targetUserId: string) => {
    const res = sendProfileLuv(users, targetUserId, currentUser.id);
    if (!res.sentNow) {
      showToast('Você já enviou um Luv para este perfil.', 'info');
      return;
    }
    setUsers(res.users);
    showToast('Luv ♥ enviado com carinho!', 'success');
  };

  const handleAddSkill = (skillName: string) => {
    setUsers((prev) =>
      prev.map((u) => (u.id === currentUser.id ? addUserSkill(u, skillName) : u))
    );
    showToast(`Competência "${skillName}" adicionada ao perfil.`, 'success');
  };

  const handleRemoveSkill = (skillName: string) => {
    setUsers((prev) =>
      prev.map((u) => (u.id === currentUser.id ? removeUserSkill(u, skillName) : u))
    );
    showToast(`Competência "${skillName}" removida.`, 'info');
  };

  const handleEndorseSkill = (targetUserId: string, skillName: string) => {
    const res = toggleSkillEndorsement(users, targetUserId, skillName, currentUser.id);
    setUsers(res.users);
    showToast(
      res.endorsedNow
        ? `Você recomendou a competência "${skillName}"!`
        : `Recomendação em "${skillName}" removida.`,
      res.endorsedNow ? 'success' : 'info'
    );
  };

  const handleToggleJobApply = (jobId: string) => {
    const target = jobOpportunities.find((j) => j.id === jobId);
    const alreadyApplied = target?.applicants.includes(currentUser.id) ?? false;
    setJobOpportunities((prev) => toggleJobApplication(prev, jobId, currentUser.id));
    showToast(
      alreadyApplied ? 'Candidatura cancelada.' : `Candidatura enviada para ${target?.company || 'a vaga'}!`,
      alreadyApplied ? 'info' : 'success'
    );
  };

  const handleAddJobOpportunity = (data: {
    title: string;
    company: string;
    location: string;
    modality: JobOpportunity['modality'];
    level: string;
    opportunityKind?: JobOpportunityKind;
    budgetOrSalary?: string;
    category?: string;
    skills?: string[];
    description: string;
  }) => {
    runWithLoading('Publicando oportunidade profissional...', () => {
      const newJob: JobOpportunity = {
        id: `job-${Date.now()}`,
        ...data,
        authorId: currentUser.id,
        timestamp: 'Agora mesmo',
        applicants: [],
        proposals: [],
      };
      setJobOpportunities((prev) => [newJob, ...prev]);
      showToast('Oportunidade publicada para a rede!', 'success');
    }, 360);
  };

  const handleSubmitJobProposal = (jobId: string, message: string, proposedRate?: string) => {
    const target = jobOpportunities.find((j) => j.id === jobId);
    setJobOpportunities((prev) =>
      submitJobProposal(prev, jobId, currentUser.id, message, proposedRate)
    );
    showToast(`Proposta enviada para ${target?.company || 'o anunciante'}!`, 'success');
  };

  const handleCancelJobApplication = (jobId: string) => {
    setJobOpportunities((prev) => cancelJobApplication(prev, jobId, currentUser.id));
    showToast('Candidatura cancelada.', 'info');
  };

  const handleDeleteJobOpportunity = (jobId: string) => {
    setJobOpportunities((prev) => deleteJobOpportunity(prev, jobId));
    showToast('Anúncio de oportunidade encerrado.', 'info');
  };

  const handleReferCandidate = (
    jobId: string,
    data: {
      candidateUserId?: string;
      candidateName: string;
      candidateContact?: string;
      note: string;
    }
  ) => {
    const res = submitJobReferral(jobOpportunities, jobId, {
      referrerId: currentUser.id,
      ...data,
    });
    if (res.duplicate) {
      showToast('Você já indicou este profissional para esta vaga.', 'info');
      return;
    }
    setJobOpportunities(res.jobs);
    showToast(`Indicação de ${data.candidateName} enviada com sucesso!`, 'success');
  };

  const handleCreateInvite = (data: {
    recipientName: string;
    recipientEmail?: string;
    personalNote?: string;
  }) => {
    const res = createUserInvite(invites, {
      inviterId: currentUser.id,
      inviterName: currentUser.name,
      ...data,
    });
    if (res.duplicate) {
      showToast('Já existe um convite pendente para este e-mail.', 'info');
      return res.created;
    }
    setInvites(res.invites);
    showToast(`Convite ${res.created.code} criado para ${data.recipientName}!`, 'success');
    return res.created;
  };

  const handleAcceptInvite = (data: {
    code: string;
    name: string;
    role: string;
    location: string;
  }) => {
    const res = acceptUserInvite(invites, data.code, data);
    if (!res.newUser || !res.inviterId) {
      showToast(res.reason || 'Não foi possível ativar este convite.', 'warning');
      return;
    }
    setInvites(res.invites);
    setUsers((prev) => [
      res.newUser!,
      ...prev.map((u) =>
        u.id === res.inviterId
          ? {
              ...u,
              friends: u.friends.includes(res.newUser!.id)
                ? u.friends
                : [...u.friends, res.newUser!.id],
            }
          : u
      ),
    ]);
    showToast(`${res.newUser.name} entrou na rede pelo convite ${data.code}!`, 'success');
  };

  const handleVoteRating = (targetUserId: string, category: keyof OrkutRatings, stars: number) => {
    const prevVote = userRatingVotes[targetUserId]?.[category] || 0;
    const delta = (stars - prevVote) * 2;
    setUserRatingVotes((prev) => ({
      ...prev,
      [targetUserId]: { ...(prev[targetUserId] || {}), [category]: stars },
    }));
    setOrkutRatings((prev) => {
      const current = prev[targetUserId] || { trustworthy: 80, cool: 80, sexy: 75 };
      return {
        ...prev,
        [targetUserId]: {
          ...current,
          [category]: Math.min(100, Math.max(10, current[category] + delta)),
        },
      };
    });
    showToast('Avaliação registrada!', 'success');
  };

  // Communities
  const handleToggleCommunityMembership = (communityId: string) => {
    const target = communities.find((c) => c.id === communityId);
    const isMember = target?.memberIds.includes(currentUser.id);
    setCommunities((prev) =>
      prev.map((c) => {
        if (c.id !== communityId) return c;
        return {
          ...c,
          memberIds: isMember
            ? c.memberIds.filter((id) => id !== currentUser.id)
            : [...c.memberIds, currentUser.id],
        };
      })
    );
    showToast(
      isMember ? `Você saiu de "${target?.name}".` : `Você agora participa de "${target?.name}"!`,
      isMember ? 'info' : 'success'
    );
  };

  const handleCreateCommunity = (data: {
    name: string;
    category: string;
    description: string;
    coverImage?: string;
    isChannel?: boolean;
  }) => {
    runWithLoading('Criando nova comunidade...', () => {
      const newComm: Community = {
        id: `comm-${Date.now()}`,
        name: data.name,
        category: data.category,
        description: data.description,
        coverImage: data.coverImage,
        isChannel: data.isChannel,
        accentColor: 'bg-blue-600',
        ownerId: currentUser.id,
        memberIds: [currentUser.id],
        topics: [],
      };
      setCommunities((prev) => [newComm, ...prev]);
      showToast(
        data.isChannel ? `Canal "${data.name}" criado!` : `Comunidade "${data.name}" criada!`,
        'success'
      );
    });
  };

  const handleCreateTopic = (communityId: string, title: string, content: string) => {
    runWithLoading('Publicando tópico no fórum...', () => {
      setCommunities((prev) =>
        prev.map((c) =>
          c.id === communityId
            ? {
                ...c,
                topics: [
                  {
                    id: `topic-${Date.now()}`,
                    title,
                    authorId: currentUser.id,
                    content,
                    timestamp: 'Agora mesmo',
                    replies: [],
                  },
                  ...c.topics,
                ],
              }
            : c
        )
      );
      showToast('Novo tópico publicado no fórum!', 'success');
    }, 340);
  };

  const handleReplyTopic = (communityId: string, topicId: string, text: string) => {
    setCommunities((prev) =>
      prev.map((c) => {
        if (c.id !== communityId) return c;
        return {
          ...c,
          topics: c.topics.map((t) =>
            t.id === topicId
              ? {
                  ...t,
                  replies: [
                    ...t.replies,
                    {
                      id: `rep-${Date.now()}`,
                      authorId: currentUser.id,
                      text,
                      timestamp: 'Agora mesmo',
                    },
                  ],
                }
              : t
          ),
        };
      })
    );
  };

  const handleVoteTopic = (communityId: string, topicId: string, vote: VoteDirection) => {
    setCommunities((prev) =>
      prev.map((c) =>
        c.id === communityId
          ? {
              ...c,
              topics: c.topics.map((t) =>
                t.id === topicId ? { ...t, ...applyVote(t.upvotes, t.downvotes, currentUser.id, vote) } : t
              ),
            }
          : c
      )
    );
  };

  const handleVoteReply = (communityId: string, topicId: string, replyId: string, vote: VoteDirection) => {
    setCommunities((prev) =>
      prev.map((c) =>
        c.id === communityId
          ? {
              ...c,
              topics: c.topics.map((t) =>
                t.id === topicId
                  ? {
                      ...t,
                      replies: t.replies.map((r) =>
                        r.id === replyId
                          ? { ...r, ...applyVote(r.upvotes, r.downvotes, currentUser.id, vote) }
                          : r
                      ),
                    }
                  : t
              ),
            }
          : c
      )
    );
  };

  const handleToggleCommunityLive = (communityId: string, liveTitle?: string) => {
    const target = communities.find((c) => c.id === communityId);
    const nextLive = !target?.isLive;
    setCommunities((prev) =>
      prev.map((c) =>
        c.id === communityId
          ? { ...c, isLive: nextLive, liveTitle: nextLive ? liveTitle || c.liveTitle : c.liveTitle }
          : c
      )
    );
    showToast(
      nextLive ? 'Transmissão ao vivo iniciada na comunidade!' : 'Transmissão ao vivo encerrada.',
      nextLive ? 'success' : 'info'
    );
  };

  const handleSendCommunityChat = (communityId: string, text: string) => {
    setCommunities((prev) => addCommunityChatMessage(prev, communityId, currentUser.id, text));
  };

  const handleToggleVoiceLounge = (communityId: string) => {
    const target = communities.find((c) => c.id === communityId);
    const wasIn = target?.voiceParticipantIds?.includes(currentUser.id) ?? false;
    setCommunities((prev) => toggleCommunityVoiceLounge(prev, communityId, currentUser.id));
    showToast(
      wasIn ? 'Você saiu da Sala de Voz.' : `Conectado à Sala de Voz de "${target?.name || 'Comunidade'}"!`,
      wasIn ? 'info' : 'success'
    );
  };

  // Eventos & Mural Local Anônimo (Facebook / Classmates / Yik Yak)
  const handleToggleEventRsvp = (eventId: string, choice: 'going' | 'interested') => {
    setEvents((prev) => toggleEventRsvp(prev, eventId, currentUser.id, choice));
    showToast(choice === 'going' ? 'Presença atualizada no evento!' : 'Interesse atualizado no evento!', 'success');
  };

  const handleCreateEvent = (
    data: Omit<CommunityEvent, 'id' | 'organizerId' | 'goingIds' | 'interestedIds' | 'timestamp'>
  ) => {
    runWithLoading('Publicando evento comunitário...', () => {
      const created: CommunityEvent = {
        ...data,
        id: `ev-${Date.now()}`,
        organizerId: currentUser.id,
        goingIds: [currentUser.id],
        interestedIds: [],
        timestamp: 'Agora mesmo',
      };
      setEvents((prev) => [created, ...prev]);
      showToast(`Evento "${created.title}" publicado!`, 'success');
    }, 340);
  };

  const handleCreateWhisper = (data: { city: string; text: string; topicTag?: string }) => {
    setWhispers((prev) => createLocalWhisper(prev, data));
    showToast('Sussurro publicado anonimamente no Mural Local!', 'success');
  };

  const handleVoteWhisper = (whisperId: string, direction: 1 | -1) => {
    setWhispers((prev) => voteLocalWhisper(prev, whisperId, currentUser.id, direction));
  };

  const handleReplyWhisper = (whisperId: string, text: string) => {
    setWhispers((prev) => replyLocalWhisper(prev, whisperId, text));
  };

  // Marketplace
  const handleAddMarketplaceItem = (
    item: Omit<MarketplaceItem, 'id' | 'sellerId' | 'timestamp' | 'savedBy'>
  ) => {
    runWithLoading('Publicando anúncio no Marketplace...', () => {
      const newItem: MarketplaceItem = {
        ...item,
        id: `item-${Date.now()}`,
        sellerId: currentUser.id,
        timestamp: 'Agora mesmo',
        savedBy: [],
      };
      setMarketplaceItems((prev) => [newItem, ...prev]);
      showToast('Anúncio publicado no Marketplace!', 'success');
    });
  };

  const handleToggleSaveItem = (itemId: string) => {
    setMarketplaceItems((prev) =>
      prev.map((item) => {
        if (item.id !== itemId) return item;
        const saved = item.savedBy.includes(currentUser.id);
        return {
          ...item,
          savedBy: saved
            ? item.savedBy.filter((id) => id !== currentUser.id)
            : [...item.savedBy, currentUser.id],
        };
      })
    );
  };

  const handlePlaceBid = (itemId: string) => {
    setMarketplaceItems((prev) => placeAuctionBid(prev, itemId, currentUser.id, 20));
    showToast('Lance de +R$ 20 registrado no leilão!', 'success');
  };

  const handleDeleteMarketplaceItem = (itemId: string) => {
    setMarketplaceItems((prev) => prev.filter((item) => item.id !== itemId));
    showToast('Anúncio encerrado e removido.', 'info');
  };

  const handleCollectBadge = (badgeId: string) => {
    const badge = getBadgeById(badgeId);
    setUsers((prev) => prev.map((u) => (u.id === currentUser.id ? collectProfileBadge(u, badgeId) : u)));
    showToast(
      badge ? `Selo "${badge.name}" adicionado à sua coleção!` : 'Selo colecionado!',
      'success'
    );
  };

  const handleToggleEquipBadge = (badgeId: string) => {
    const wasEquipped = (currentUser.equippedBadges || []).includes(badgeId);
    setUsers((prev) =>
      prev.map((u) => (u.id === currentUser.id ? toggleEquipProfileBadge(u, badgeId, 3) : u))
    );
    showToast(
      wasEquipped ? 'Selo removido do destaque do perfil.' : 'Selo fixado no destaque do perfil!',
      'info'
    );
  };

  // Fórum Aberto
  const handleCreateForumThread = (data: {
    title: string;
    category: ForumThread['category'];
    content: string;
  }) => {
    runWithLoading('Publicando tópico no fórum...', () => {
      const created = createForumThread({
        title: data.title,
        category: data.category,
        authorId: currentUser.id,
        content: data.content,
      });
      setForumThreads((prev) => [created, ...prev]);
      showToast('Tópico publicado no Fórum!', 'success');
    }, 340);
  };

  const handleReplyForumThread = (threadId: string, text: string) => {
    setForumThreads((prev) => replyForumThread(prev, threadId, currentUser.id, text));
    showToast('Resposta publicada no fórum!', 'success');
  };

  const handleVoteForumThread = (threadId: string, vote: VoteDirection) => {
    setForumThreads((prev) => voteForumThread(prev, threadId, currentUser.id, vote));
  };

  const handleVoteForumReply = (threadId: string, replyId: string, vote: VoteDirection) => {
    setForumThreads((prev) => voteForumReply(prev, threadId, replyId, currentUser.id, vote));
  };

  const handleMarkForumBestAnswer = (threadId: string, replyId: string) => {
    setForumThreads((prev) => markForumBestAnswer(prev, threadId, replyId));
    showToast('Destaque de melhor resposta atualizado!', 'success');
  };

  const handleClaimFounder = () => {
    const res = claimFounderBadge(users, currentUser.id, founderSlots);
    if (!res.claimedNow) {
      showToast('Você já possui o selo vitalício Criador Fundador!', 'info');
      return;
    }
    setUsers(res.users);
    setFounderSlots(res.slotsRemaining);
    showToast(
      `Parabéns! Selo Criador Fundador garantido (${res.slotsRemaining} vagas restantes).`,
      'success'
    );
  };

  // Videos
  const handleToggleLikeVideo = (videoId: string) => {
    setVideos((prev) =>
      prev.map((v) => {
        if (v.id !== videoId) return v;
        const liked = v.likes.includes(currentUser.id);
        return {
          ...v,
          likes: liked ? v.likes.filter((id) => id !== currentUser.id) : [...v.likes, currentUser.id],
        };
      })
    );
  };

  const handleAddVideoComment = (videoId: string, text: string) => {
    setVideos((prev) =>
      prev.map((v) =>
        v.id === videoId
          ? {
              ...v,
              comments: [
                ...v.comments,
                {
                  id: `vc-${Date.now()}`,
                  authorId: currentUser.id,
                  text,
                  timestamp: 'Agora mesmo',
                },
              ],
            }
          : v
      )
    );
  };

  const handleIncrementVideoView = (videoId: string) => {
    setVideos((prev) => prev.map((v) => (v.id === videoId ? { ...v, views: v.views + 1 } : v)));
  };

  const handleAddVideo = (data: {
    title: string;
    description: string;
    category: VideoPost['category'];
    duration: string;
    thumbnail: string;
    format: 'landscape' | 'short';
    musicTrack?: string;
    duetFromVideoId?: string;
    duetFromTitle?: string;
    loopSixSeconds?: boolean;
  }) => {
    runWithLoading('Publicando vídeo na comunidade...', () => {
      const newVideo: VideoPost = {
        id: `vid-${Date.now()}`,
        title: data.title,
        description: data.description,
        authorId: currentUser.id,
        category: data.category,
        duration: data.duration,
        views: 1,
        thumbnail: data.thumbnail,
        timestamp: 'Agora mesmo',
        likes: [],
        comments: [],
        format: data.format,
        musicTrack: data.musicTrack,
        duetFromVideoId: data.duetFromVideoId,
        duetFromTitle: data.duetFromTitle,
        loopSixSeconds: data.loopSixSeconds,
      };
      setVideos((prev) => [newVideo, ...prev]);
      showToast(
        data.format === 'short' ? 'Short publicado em 9:16!' : 'Vídeo publicado com sucesso!',
        'success'
      );
    }, 380);
  };

  // Arena de Jogos & Desafios Online
  const handleRecordGameScore = useCallback(
    (params: {
      gameId: GameId;
      score: number;
      won?: boolean;
      challengeId?: string;
      opponentSimulatedScore?: number;
    }) => {
      setGameScores((prev) =>
        recordGameScore(prev, {
          gameId: params.gameId,
          userId: currentUser.id,
          score: params.score,
          won: params.won,
        })
      );

      // Desbloqueia selo colecionável da Arena na primeira pontuação
      if (!(currentUser.unlockedBadges || []).includes('badge-arena-champion')) {
        setUsers((prev) =>
          prev.map((u) =>
            u.id === currentUser.id ? collectProfileBadge(u, 'badge-arena-champion') : u
          )
        );
      }

      if (params.challengeId) {
        setGameChallenges((prev) => {
          const resolved = resolveGameChallenge(prev, {
            challengeId: params.challengeId!,
            playerId: currentUser.id,
            playerScore: params.score,
            opponentSimulatedScore: params.opponentSimulatedScore,
          });
          if (resolved.completed) {
            const wonChallenge = resolved.completed.winnerId === currentUser.id;
            showToast(
              wonChallenge
                ? 'Vitória no desafio online! Seu placar superou o adversário.'
                : 'Desafio concluído e placar registrado no ranking!',
              wonChallenge ? 'success' : 'info'
            );
          }
          return resolved.next;
        });
      } else {
        showToast(`Pontuação de ${params.score} pts salva no Ranking da Arena!`, 'success');
      }
    },
    [currentUser.id, currentUser.unlockedBadges, showToast]
  );

  const handleCreateGameChallenge = (data: {
    gameId: GameId;
    opponentId: string;
    stakeLabel: string;
    message: string;
  }) => {
    const res = createGameChallenge(gameChallenges, {
      gameId: data.gameId,
      challengerId: currentUser.id,
      opponentId: data.opponentId,
      stakeLabel: data.stakeLabel,
      message: data.message,
    });
    if (!res.created) {
      showToast(res.error || 'Não foi possível criar o desafio.', 'warning');
      return;
    }
    setGameChallenges(res.next);
    const opponent = users.find((u) => u.id === data.opponentId);
    showToast(
      `Desafio enviado para ${opponent?.name || 'oponente'}! Você pode disputar agora ou aguardar.`,
      'success'
    );
  };

  const handleAcceptGameChallenge = (challengeId: string) => {
    setGameChallenges((prev) => acceptGameChallenge(prev, challengeId));
    showToast('Desafio aceito! Boa partida!', 'info');
  };

  const handleDeclineGameChallenge = (challengeId: string) => {
    setGameChallenges((prev) => declineGameChallenge(prev, challengeId));
    showToast('Desafio recusado.', 'info');
  };

  // Notifications
  const handleMarkNotificationRead = (id: string) => {
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
  };

  const handleMarkAllNotificationsRead = () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  };

  // Global Privacy: Export JSON, Anonymize (Right to be Forgotten) & Reset
  const handleExportData = () => {
    runWithLoading('Gerando pacote de portabilidade (JSON)...', () => {
      const exportPayload = {
        exportedAt: new Date().toISOString(),
        compliance: ['LGPD', 'GDPR', 'CCPA/CPRA', 'POPIA'],
        account: currentUser,
        privacyPreferences,
        notificationSettings,
        posts: posts.filter((p) => p.authorId === currentUser.id),
        scrapsSent: scraps.filter((s) => s.authorId === currentUser.id),
        scrapsReceived: scraps.filter((s) => s.recipientId === currentUser.id),
        testimonials: testimonials.filter(
          (t) => t.authorId === currentUser.id || t.recipientId === currentUser.id
        ),
        profileQuestions: profileQuestions.filter(
          (q) => q.recipientId === currentUser.id || q.authorId === currentUser.id
        ),
      };
      const blob = new Blob([JSON.stringify(exportPayload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `socialsphere-dados-${currentUser.handle.replace('@', '')}.json`;
      a.click();
      URL.revokeObjectURL(url);
      showToast('Arquivo de portabilidade de dados baixado!', 'success');
    }, 520);
  };

  const handleAnonymizeAccount = () => {
    runWithLoading('Anonimizando seus dados pessoais...', () => {
      setUsers((prev) =>
        prev.map((u) =>
          u.id === currentUser.id
            ? {
                ...u,
                name: 'Usuário Anonimizado',
                handle: '@anonimo',
                bio: 'Dados pessoais removidos a pedido do titular (LGPD / GDPR / CCPA / POPIA).',
                location: 'Não informado',
                role: 'Membro',
                avatar: '',
              }
            : u
        )
      );
      setPosts((prev) => prev.filter((p) => p.authorId !== currentUser.id));
      setScraps((prev) => prev.filter((s) => s.authorId !== currentUser.id));
      setProfileQuestions((prev) => prev.filter((q) => q.authorId !== currentUser.id));
      showToast('Perfil anonimizado e publicações removidas conforme sua solicitação.', 'info');
    }, 600);
  };

  const handleResetDemo = () => {
    runWithLoading('Restaurando dados iniciais da plataforma...', () => {
      localStorage.removeItem(STORAGE_KEY);
      setUsers(USERS);
      setPosts(POSTS);
      setStories(STORIES);
      setConversations(CONVERSATIONS);
      setScraps(SCRAPS);
      setTestimonials(TESTIMONIALS);
      setProfileQuestions(PROFILE_QUESTIONS);
      setNotificationSettings(NOTIFICATION_SETTINGS);
      setPrivacyPreferences(DEFAULT_PRIVACY_PREFERENCES);
      setOrkutRatings(ORKUT_RATINGS_DATA);
      setUserRatingVotes({});
      setCommunities(COMMUNITIES);
      setMarketplaceItems(MARKETPLACE_ITEMS);
      setVideos(VIDEO_POSTS);
      setFriendRequests(FRIEND_REQUESTS);
      setJobOpportunities(JOB_OPPORTUNITIES);
      setForumThreads(FORUM_THREADS);
      setFounderSlots(INITIAL_FOUNDER_SLOTS);
      setNotifications(INITIAL_NOTIFICATIONS);
      setInvites(INITIAL_INVITES);
      setGameScores(GAME_SCORES);
      setGameChallenges(GAME_CHALLENGES);
      setEvents(COMMUNITY_EVENTS);
      setWhispers(LOCAL_WHISPERS);
      navigate('/feed');
      showToast('Dados iniciais restaurados com sucesso.', 'info');
    }, 550);
  };

  const handleEnterApp = () => {
    runWithLoading('Preparando sua área na comunidade...', () => {
      setHasEnteredApp(true);
    }, 500);
  };

  const handleSavePrivacyPreferences = (next: PrivacyPreferences) => {
    setPrivacyPreferences(next);
    showToast('Preferências globais de privacidade atualizadas.', 'success');
  };

  if (!hasEnteredApp) {
    return (
      <Suspense fallback={null}>
        <LandingPage
          theme={theme}
          onToggleTheme={handleToggleTheme}
          privacyPreferences={privacyPreferences}
          onUpdatePrivacy={handleSavePrivacyPreferences}
          founderSlots={founderSlots}
          onClaimFounder={handleClaimFounder}
          onEnter={handleEnterApp}
          onSecurityAlert={handleSecurityAlert}
        />
        <LoadingOverlay isLoading={loadingState.active} message={loadingState.message} />
      </Suspense>
    );
  }

  const unreadMessagesCount = conversations.reduce((sum, c) => sum + (c.unreadCount || 0), 0);
  const pendingRequestsCount = friendRequests.filter((r) => r.toUserId === currentUser.id).length;
  const pendingGameChallengesCount = gameChallenges.filter(
    (c) => c.opponentId === currentUser.id && c.status === 'pending'
  ).length;
  const userCommunitiesCount = communities.filter((c) => c.memberIds.includes(currentUser.id)).length;

  const renderContent = () => {
    switch (view.type) {
      case 'feed':
        return (
          <Feed
            posts={posts}
            stories={stories}
            users={users}
            currentUser={currentUser}
            onNavigate={handleNavigate}
            onAddPost={handleAddPost}
            onUpdatePost={handleUpdatePost}
            onDeletePost={handleDeletePost}
            onToggleLike={handleToggleLike}
            onToggleSavePost={handleToggleSavePost}
            onVotePoll={handleVotePoll}
            onAddComment={handleAddComment}
            onDeleteComment={handleDeleteComment}
            onSharePost={handleSharePost}
            onQuotePost={handleQuotePost}
            onAddCommunityNote={handleAddCommunityNote}
            onVoteCommunityNote={handleVoteCommunityNote}
            onAddStory={handleAddStory}
            onReplyStory={handleReplyStory}
            onSecurityAlert={handleSecurityAlert}
          />
        );
      case 'profile': {
        const profileUser = users.find((u) => u.id === view.userId);
        if (!profileUser) {
          return (
            <ErrorPage
              code={404}
              customMessage="O perfil solicitado não foi encontrado ou foi removido."
              onGoHome={() => handleNavigate({ type: 'feed' })}
            />
          );
        }
        const profilePosts = posts.filter((p) => p.authorId === view.userId);
        const profileScraps = scraps.filter((s) => s.recipientId === view.userId);
        const profileTestimonials = testimonials.filter((t) => t.recipientId === view.userId);
        const targetQuestions = profileQuestions.filter((q) => q.recipientId === view.userId);
        const userListings = marketplaceItems.filter((item) => item.sellerId === view.userId);
        const ratings = orkutRatings[view.userId] || { trustworthy: 85, cool: 85, sexy: 75 };
        const visitors =
          profileVisitors[view.userId] ||
          users
            .filter((u) => u.id !== view.userId)
            .slice(0, 6)
            .map((u) => u.id);
        return (
          <ProfilePage
            key={profileUser.id}
            user={profileUser}
            currentUser={currentUser}
            users={users}
            communities={communities}
            posts={profilePosts}
            scraps={profileScraps}
            testimonials={profileTestimonials}
            profileQuestions={targetQuestions}
            userListings={userListings}
            ratings={ratings}
            userVotes={userRatingVotes[profileUser.id]}
            recentVisitorIds={visitors}
            onNavigate={handleNavigate}
            onUpdateUser={handleUpdateUser}
            onToggleFriend={handleToggleFriend}
            onStartChat={handleStartChatAndOpen}
            onToggleFan={handleToggleFan}
            onSendLuv={handleSendLuv}
            onAddSkill={handleAddSkill}
            onRemoveSkill={handleRemoveSkill}
            onEndorseSkill={handleEndorseSkill}
            onVoteRating={handleVoteRating}
            onAddPost={handleAddPost}
            onUpdatePost={handleUpdatePost}
            onDeletePost={handleDeletePost}
            onToggleLike={handleToggleLike}
            onToggleSavePost={handleToggleSavePost}
            onVotePoll={handleVotePoll}
            onAddComment={handleAddComment}
            onDeleteComment={handleDeleteComment}
            onSharePost={handleSharePost}
            onQuotePost={handleQuotePost}
            onAddCommunityNote={handleAddCommunityNote}
            onVoteCommunityNote={handleVoteCommunityNote}
            onAddScrap={handleAddScrap}
            onDeleteScrap={handleDeleteScrap}
            onAddTestimonial={handleAddTestimonial}
            onDeleteTestimonial={handleDeleteTestimonial}
            onAskQuestion={handleAskQuestion}
            onAnswerQuestion={handleAnswerQuestion}
            onDeleteQuestion={handleDeleteQuestion}
            onToggleLikeQuestion={handleToggleLikeQuestion}
            onToggleTopFriend={handleToggleTopFriend}
            onCollectBadge={handleCollectBadge}
            onToggleEquipBadge={handleToggleEquipBadge}
            onContactSeller={handleContactSeller}
            onPlaceBid={handlePlaceBid}
            onDeleteListing={handleDeleteMarketplaceItem}
            onSecurityAlert={handleSecurityAlert}
          />
        );
      }
      case 'messages':
        return (
          <MessagesPage
            key={view.conversationId ?? 'inbox'}
            conversations={conversations}
            currentUser={currentUser}
            users={users}
            initialConversationId={view.conversationId}
            onSendMessage={handleSendMessage}
            onStartChatWithUser={ensureConversationWithUser}
            onCreateGroup={handleCreateGroup}
            onReactMessage={handleReactChatMessage}
            onVoteChatPoll={handleVoteChatPoll}
            onPinMessage={handlePinChatMessage}
            onMarkConversationRead={handleMarkConversationRead}
            onNavigate={handleNavigate}
            onSecurityAlert={handleSecurityAlert}
          />
        );
      case 'hashtag':
        return (
          <HashtagResultsPage
            hashtag={view.tag}
            posts={posts}
            users={users}
            currentUser={currentUser}
            onNavigate={handleNavigate}
            onToggleLike={handleToggleLike}
            onToggleSavePost={handleToggleSavePost}
            onVotePoll={handleVotePoll}
            onUpdatePost={handleUpdatePost}
            onDeletePost={handleDeletePost}
            onAddComment={handleAddComment}
            onDeleteComment={handleDeleteComment}
            onSharePost={handleSharePost}
            onSecurityAlert={handleSecurityAlert}
          />
        );
      case 'search':
        return (
          <SearchResultsPage
            query={view.query}
            users={users}
            posts={posts}
            communities={communities}
            marketplaceItems={marketplaceItems}
            currentUser={currentUser}
            onNavigate={handleNavigate}
            onToggleFriend={handleToggleFriend}
            onToggleCommunityMembership={handleToggleCommunityMembership}
            onToggleLike={handleToggleLike}
            onToggleSavePost={handleToggleSavePost}
            onVotePoll={handleVotePoll}
            onUpdatePost={handleUpdatePost}
            onDeletePost={handleDeletePost}
            onAddComment={handleAddComment}
            onDeleteComment={handleDeleteComment}
            onSharePost={handleSharePost}
            onSecurityAlert={handleSecurityAlert}
          />
        );
      case 'settings':
        return (
          <NotificationSettingsPage
            settings={notificationSettings}
            privacyPreferences={privacyPreferences}
            theme={theme}
            currentUser={currentUser}
            onSave={(next) => {
              runWithLoading('Salvando configurações de notificação...', () => {
                setNotificationSettings(next);
                showToast('Configurações de notificação salvas.', 'success');
              }, 340);
            }}
            onSavePrivacy={(next) => {
              runWithLoading('Atualizando preferências de privacidade...', () => {
                handleSavePrivacyPreferences(next);
              }, 340);
            }}
            onToggleTheme={handleToggleTheme}
            onUpdateUser={handleUpdateUser}
            onNavigate={handleNavigate}
            onExportData={handleExportData}
            onAnonymizeAccount={handleAnonymizeAccount}
            onResetDemo={handleResetDemo}
            onOpenLegal={(type) => setLegalModal(type)}
            onPreviewError={(code: ErrorCode) => handleNavigate({ type: 'error', code })}
            onSecurityAlert={handleSecurityAlert}
          />
        );
      case 'communities':
        return (
          <CommunityPage
            key={view.communityId ?? 'list'}
            communities={communities}
            users={users}
            currentUser={currentUser}
            initialCommunityId={view.communityId}
            onToggleMembership={handleToggleCommunityMembership}
            onCreateCommunity={handleCreateCommunity}
            onCreateTopic={handleCreateTopic}
            onReplyTopic={handleReplyTopic}
            onVoteTopic={handleVoteTopic}
            onVoteReply={handleVoteReply}
            onToggleCommunityLive={handleToggleCommunityLive}
            onSendCommunityChat={handleSendCommunityChat}
            onToggleVoiceLounge={handleToggleVoiceLounge}
            onNavigate={handleNavigate}
            onSecurityAlert={handleSecurityAlert}
          />
        );
      case 'forum':
        return (
          <ForumPage
            threads={forumThreads}
            users={users}
            currentUser={currentUser}
            onCreateThread={handleCreateForumThread}
            onReplyThread={handleReplyForumThread}
            onVoteThread={handleVoteForumThread}
            onVoteReply={handleVoteForumReply}
            onMarkBestAnswer={handleMarkForumBestAnswer}
            onNavigate={handleNavigate}
            onSecurityAlert={handleSecurityAlert}
          />
        );
      case 'friends':
        return (
          <FriendsPage
            users={users}
            communities={communities}
            currentUser={currentUser}
            friendRequests={friendRequests}
            jobOpportunities={jobOpportunities}
            invites={invites}
            onAcceptRequest={handleAcceptFriendRequest}
            onDeclineRequest={handleDeclineFriendRequest}
            onToggleFriend={handleToggleFriend}
            onAssignCircle={handleAssignCircle}
            onStartChat={handleStartChatAndOpen}
            onToggleJobApply={handleToggleJobApply}
            onAddJobOpportunity={handleAddJobOpportunity}
            onCreateInvite={handleCreateInvite}
            onAcceptInvite={handleAcceptInvite}
            onNotifyToast={showToast}
            onNavigate={handleNavigate}
            onSecurityAlert={handleSecurityAlert}
          />
        );
      case 'marketplace':
        return (
          <MarketplacePage
            items={marketplaceItems}
            users={users}
            currentUser={currentUser}
            onAddItem={handleAddMarketplaceItem}
            onToggleSave={handleToggleSaveItem}
            onPlaceBid={handlePlaceBid}
            onDeleteItem={handleDeleteMarketplaceItem}
            onContactSeller={handleContactSeller}
            onNavigate={handleNavigate}
            onSecurityAlert={handleSecurityAlert}
          />
        );
      case 'jobs':
        return (
          <JobsPage
            jobs={jobOpportunities}
            users={users}
            currentUser={currentUser}
            onAddJob={handleAddJobOpportunity}
            onSubmitProposal={handleSubmitJobProposal}
            onCancelApplication={handleCancelJobApplication}
            onDeleteJob={handleDeleteJobOpportunity}
            onReferCandidate={handleReferCandidate}
            onNavigate={handleNavigate}
            onSecurityAlert={handleSecurityAlert}
          />
        );
      case 'analytics':
        return (
          <AnalyticsPage
            users={users}
            posts={posts}
            videos={videos}
            communities={communities}
            forumThreads={forumThreads}
            marketplaceItems={marketplaceItems}
            jobOpportunities={jobOpportunities}
            profileQuestions={profileQuestions}
            currentUser={currentUser}
            onNavigate={handleNavigate}
          />
        );
      case 'videos':
        return (
          <VideosPage
            videos={videos}
            users={users}
            communities={communities}
            currentUser={currentUser}
            onToggleLikeVideo={handleToggleLikeVideo}
            onAddVideoComment={handleAddVideoComment}
            onIncrementView={handleIncrementVideoView}
            onAddVideo={handleAddVideo}
            onNotifyToast={showToast}
            onNavigate={handleNavigate}
            onSecurityAlert={handleSecurityAlert}
          />
        );
      case 'events':
        return (
          <EventsAndLocalPage
            events={events}
            whispers={whispers}
            users={users}
            currentUser={currentUser}
            onToggleRsvp={handleToggleEventRsvp}
            onCreateEvent={handleCreateEvent}
            onCreateWhisper={handleCreateWhisper}
            onVoteWhisper={handleVoteWhisper}
            onReplyWhisper={handleReplyWhisper}
            onNavigate={handleNavigate}
            onSecurityAlert={handleSecurityAlert}
          />
        );
      case 'games':
        return (
          <GamesPage
            initialGameId={view.gameId}
            users={users}
            currentUser={currentUser}
            gameScores={gameScores}
            gameChallenges={gameChallenges}
            onRecordScore={handleRecordGameScore}
            onCreateChallenge={handleCreateGameChallenge}
            onAcceptChallenge={handleAcceptGameChallenge}
            onDeclineChallenge={handleDeclineGameChallenge}
            onShareScorePost={(content) => handleAddPost(content, 'Public')}
            onNavigate={handleNavigate}
            onSecurityAlert={handleSecurityAlert}
          />
        );
      case 'error':
        return (
          <ErrorPage
            code={view.code}
            customMessage={view.message}
            onGoHome={() => handleNavigate({ type: 'feed' })}
            onRetry={() => handleNavigate({ type: 'feed' })}
          />
        );
      default:
        return (
          <ErrorPage
            code={404}
            onGoHome={() => handleNavigate({ type: 'feed' })}
          />
        );
    }
  };

  const handleRequestLogout = async () => {
    const confirmed = await showSwalConfirm({
      title: 'Encerrar sessão?',
      text: 'Você voltará para a tela inicial do SocialSphere. Seus dados continuam salvos localmente.',
      confirmText: 'Sair agora',
      cancelText: 'Continuar conectado',
      icon: 'question',
    });
    if (!confirmed) return;
    runWithLoading('Encerrando sessão com segurança...', () => {
      setHasEnteredApp(false);
      navigate('/');
    }, 420);
  };

  return (
    <AbilityProvider value={ability}>
    <div className="aurora-canvas text-slate-900 dark:text-slate-100 min-h-screen flex flex-col transition-colors">
      <Header
        currentUser={currentUser}
        currentView={view}
        users={users}
        communities={communities}
        notifications={notifications}
        unreadMessagesCount={unreadMessagesCount}
        pendingRequestsCount={pendingRequestsCount}
        pendingGameChallengesCount={pendingGameChallengesCount}
        theme={theme}
        onToggleTheme={handleToggleTheme}
        onNavigate={handleNavigate}
        onUpdateStatus={handleUpdateStatus}
        onMarkNotificationRead={handleMarkNotificationRead}
        onMarkAllNotificationsRead={handleMarkAllNotificationsRead}
        onSecurityAlert={handleSecurityAlert}
        onLogout={() => {
          void handleRequestLogout();
        }}
      />

      <main className="max-w-7xl w-full mx-auto px-3 sm:px-4 pt-5 sm:pt-6 pb-20 lg:pb-12 grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6 flex-grow">
        <div className="hidden lg:block lg:col-span-3">
          <LeftSidebar
            currentUser={currentUser}
            currentView={view}
            posts={posts}
            pendingRequestsCount={pendingRequestsCount}
            pendingGameChallengesCount={pendingGameChallengesCount}
            communitiesCount={userCommunitiesCount}
            jobsCount={jobOpportunities.length}
            eventsCount={events.length}
            onNavigate={handleNavigate}
          />
        </div>

        <div className="lg:col-span-6 min-w-0">
          <Breadcrumb items={breadcrumbs} onNavigate={handleNavigate} />
          <ReactionsContext.Provider value={handleReact}><Suspense fallback={<div className="py-16 text-center text-slate-500" role="status"><i className="fa-solid fa-circle-notch fa-spin" aria-hidden="true"></i> Carregando...</div>}>{renderContent()}</Suspense></ReactionsContext.Provider>
        </div>

        <div className="hidden lg:block lg:col-span-3">
          <RightSidebar
            users={users}
            currentUser={currentUser}
            founderSlots={founderSlots}
            onClaimFounder={handleClaimFounder}
            onNavigate={handleNavigate}
            onStartChat={handleStartChatAndOpen}
            onToggleFriend={handleToggleFriend}
          />
        </div>
      </main>

      <footer className="glass-surface py-5 mt-auto mb-14 lg:mb-0 border-t border-slate-200/80 dark:border-slate-800/80 transition-colors">
        <div className="max-w-7xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-600 dark:text-slate-400">
          <p className="text-center sm:text-left font-medium">
            sistema desenvolvido pelo desenvolvedor HOTWYL | WILLFROMBRASIL.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-4 font-medium">
            <button
              type="button"
              onClick={() => setLegalModal('terms')}
              className="hover:text-blue-600 dark:hover:text-blue-400 transition-colors"
            >
              Termos de Uso
            </button>
            <button
              type="button"
              onClick={() => setLegalModal('privacy')}
              className="hover:text-blue-600 dark:hover:text-blue-400 transition-colors"
            >
              Privacidade (LGPD · GDPR · CCPA · POPIA)
            </button>
            <button
              type="button"
              onClick={() => handleNavigate({ type: 'settings' })}
              className="hover:text-blue-600 dark:hover:text-blue-400 transition-colors"
            >
              Configurações
            </button>
          </div>
        </div>
      </footer>

      <MobileBottomNav
        currentView={view}
        unreadMessagesCount={unreadMessagesCount}
        pendingRequestsCount={pendingRequestsCount}
        pendingGameChallengesCount={pendingGameChallengesCount}
        onNavigate={handleNavigate}
      />

      {legalModal && <LegalModals type={legalModal} onClose={() => setLegalModal(null)} />}
      <CookieBanner
        preferences={privacyPreferences}
        onSavePreferences={handleSavePrivacyPreferences}
        onOpenPrivacyPolicy={() => setLegalModal('privacy')}
      />
      <LoadingOverlay isLoading={loadingState.active} message={loadingState.message} />
    </div>
    </AbilityProvider>
  );
};

export default App;
