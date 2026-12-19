import React, { lazy, Suspense, useState, useEffect, useCallback, useRef, useMemo } from 'react';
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
} from './types';
import { UserStatus } from './types';
import type { View } from './navigation';
import { Header } from './components/layout/Header';
import { LeftSidebar } from './components/layout/LeftSidebar';
import { RightSidebar } from './components/layout/RightSidebar';
import { Breadcrumb, type BreadcrumbItem } from './components/layout/Breadcrumb';
import { MobileBottomNav } from './components/layout/MobileBottomNav';
import { Feed } from './components/feed/Feed';
import { LegalModals } from './components/landing/LegalModals';
import { CookieBanner } from './components/landing/CookieBanner';
import { ErrorPage, type ErrorCode } from './components/errors/ErrorPage';
import { LoadingOverlay } from './components/ui/LoadingOverlay';

const SearchResultsPage = lazy(() => import('./components/search/SearchResultsPage').then((m) => ({ default: m.SearchResultsPage })));
const CommunityPage = lazy(() => import('./components/community/CommunityPage').then((m) => ({ default: m.CommunityPage })));
const MessagesPage = lazy(() => import('./components/messages/MessagesPage').then((m) => ({ default: m.MessagesPage })));
const ProfilePage = lazy(() => import('./components/profile/ProfilePage').then((m) => ({ default: m.ProfilePage })));
const FriendsPage = lazy(() => import('./components/friends/FriendsPage').then((m) => ({ default: m.FriendsPage })));
const HashtagResultsPage = lazy(() => import('./components/search/HashtagResultsPage').then((m) => ({ default: m.HashtagResultsPage })));
const MarketplacePage = lazy(() => import('./components/marketplace/MarketplacePage').then((m) => ({ default: m.MarketplacePage })));
const LandingPage = lazy(() => import('./components/landing/LandingPage').then((m) => ({ default: m.LandingPage })));
const NotificationSettingsPage = lazy(() => import('./components/settings/NotificationSettingsPage').then((m) => ({ default: m.NotificationSettingsPage })));
const VideosPage = lazy(() => import('./components/videos/VideosPage').then((m) => ({ default: m.VideosPage })));
import { clearReloadResubmissionState } from './utils/requestGuard';
import { usePageSeo } from './utils/seo';
import { showSwalAlert, showSwalConfirm, showSwalToast } from './utils/alerts';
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
  CURRENT_USER_ID,
} from './constants';

export type { View } from './navigation';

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
  notificationSettings: NotificationSettings;
  privacyPreferences: PrivacyPreferences;
  orkutRatings: Record<string, OrkutRatings>;
  userRatingVotes: Record<string, Partial<Record<keyof OrkutRatings, number>>>;
  profileVisitors: Record<string, string[]>;
  communities: Community[];
  marketplaceItems: MarketplaceItem[];
  videos: VideoPost[];
  friendRequests: FriendRequest[];
  notifications: NotificationItem[];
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
          users: parsed.users,
          posts: parsed.posts ?? POSTS,
          stories: parsed.stories ?? STORIES,
          conversations: parsed.conversations ?? CONVERSATIONS,
          scraps: parsed.scraps ?? SCRAPS,
          testimonials: parsed.testimonials ?? TESTIMONIALS,
          notificationSettings: parsed.notificationSettings ?? NOTIFICATION_SETTINGS,
          privacyPreferences: parsed.privacyPreferences ?? DEFAULT_PRIVACY_PREFERENCES,
          orkutRatings: parsed.orkutRatings ?? ORKUT_RATINGS_DATA,
          userRatingVotes: parsed.userRatingVotes ?? {},
          profileVisitors: parsed.profileVisitors ?? {
            'user-1': ['user-2', 'user-4', 'user-3', 'user-5', 'user-6'],
          },
          communities: parsed.communities ?? COMMUNITIES,
          marketplaceItems: parsed.marketplaceItems ?? MARKETPLACE_ITEMS,
          videos: parsed.videos ?? VIDEO_POSTS,
          friendRequests: parsed.friendRequests ?? FRIEND_REQUESTS,
          notifications: parsed.notifications ?? INITIAL_NOTIFICATIONS,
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
    notifications: INITIAL_NOTIFICATIONS,
  };
}

const App: React.FC = () => {
  const [initial] = useState<PersistedState>(() => getInitialState());

  const [theme, setTheme] = useState<'light' | 'dark'>(() => getInitialTheme());
  const [hasEnteredApp, setHasEnteredApp] = useState(initial.hasEnteredApp);
  const [view, setView] = useState<View>({ type: 'feed' });
  const [users, setUsers] = useState<User[]>(initial.users);
  const [posts, setPosts] = useState<Post[]>(initial.posts);
  const [stories, setStories] = useState<Story[]>(initial.stories);
  const [conversations, setConversations] = useState<Conversation[]>(initial.conversations);
  const [scraps, setScraps] = useState<Scrap[]>(initial.scraps);
  const [testimonials, setTestimonials] = useState<Testimonial[]>(initial.testimonials);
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
  const [notifications, setNotifications] = useState<NotificationItem[]>(initial.notifications);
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
        notificationSettings,
        privacyPreferences,
        orkutRatings,
        userRatingVotes,
        profileVisitors,
        communities,
        marketplaceItems,
        videos,
        friendRequests,
        notifications,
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
    notificationSettings,
    privacyPreferences,
    orkutRatings,
    userRatingVotes,
    profileVisitors,
    communities,
    marketplaceItems,
    videos,
    friendRequests,
    notifications,
  ]);

  const currentUser = users.find((u) => u.id === CURRENT_USER_ID) || users[0];

  // Navigate helper that records profile visits and scrolls to top
  const handleNavigate = useCallback(
    (nextView: View) => {
      setView(nextView);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      if (nextView.type === 'profile' && nextView.userId !== currentUser.id) {
        setProfileVisitors((prev) => {
          const existing = prev[nextView.userId] || [];
          const updated = [currentUser.id, ...existing.filter((id) => id !== currentUser.id)].slice(0, 9);
          return { ...prev, [nextView.userId]: updated };
        });
      }
    },
    [currentUser.id]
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
      case 'friends':
        return [home, { label: 'Amigos e Conexões' }];
      case 'marketplace':
        return [home, { label: 'Marketplace' }];
      case 'videos':
        return [home, { label: 'Vídeos' }];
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
    poll?: PostPoll
  ) => {
    runWithLoading(poll ? 'Publicando enquete no feed...' : 'Publicando no feed...', () => {
      const newPost: Post = {
        id: `post-${Date.now()}`,
        authorId: currentUser.id,
        content,
        image,
        poll,
        savedBy: [],
        visibility,
        timestamp: 'Agora mesmo',
        likes: [],
        comments: [],
      };
      setPosts((prev) => [newPost, ...prev]);
      showToast(
        poll ? 'Enquete publicada no feed!' : 'Publicação enviada para o feed!',
        'success'
      );
    });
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
        const alreadyLiked = p.likes.includes(currentUser.id);
        return {
          ...p,
          likes: alreadyLiked
            ? p.likes.filter((id) => id !== currentUser.id)
            : [...p.likes, currentUser.id],
        };
      })
    );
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
        (c) => c.participantIds.includes(currentUser.id) && c.participantIds.includes(otherUserId)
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

  const handleSendMessage = (conversationId: string, text: string, isNudge = false) => {
    const newMsg = {
      id: `msg-${Date.now()}`,
      senderId: currentUser.id,
      text,
      timestamp: new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }),
      isNudge,
    };
    setConversations((prev) =>
      prev.map((c) =>
        c.id === conversationId ? { ...c, messages: [...c.messages, newMsg], unreadCount: 0 } : c
      )
    );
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
  }) => {
    runWithLoading('Criando nova comunidade...', () => {
      const newComm: Community = {
        id: `comm-${Date.now()}`,
        name: data.name,
        category: data.category,
        description: data.description,
        coverImage: data.coverImage,
        accentColor: 'bg-blue-600',
        ownerId: currentUser.id,
        memberIds: [currentUser.id],
        topics: [],
      };
      setCommunities((prev) => [newComm, ...prev]);
      showToast(`Comunidade "${data.name}" criada!`, 'success');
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
      setNotificationSettings(NOTIFICATION_SETTINGS);
      setPrivacyPreferences(DEFAULT_PRIVACY_PREFERENCES);
      setOrkutRatings(ORKUT_RATINGS_DATA);
      setUserRatingVotes({});
      setCommunities(COMMUNITIES);
      setMarketplaceItems(MARKETPLACE_ITEMS);
      setVideos(VIDEO_POSTS);
      setFriendRequests(FRIEND_REQUESTS);
      setNotifications(INITIAL_NOTIFICATIONS);
      setView({ type: 'feed' });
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
          onEnter={handleEnterApp}
          onSecurityAlert={handleSecurityAlert}
        />
        <LoadingOverlay isLoading={loadingState.active} message={loadingState.message} />
      </Suspense>
    );
  }

  const unreadMessagesCount = conversations.reduce((sum, c) => sum + (c.unreadCount || 0), 0);
  const pendingRequestsCount = friendRequests.filter((r) => r.toUserId === currentUser.id).length;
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
            posts={profilePosts}
            scraps={profileScraps}
            testimonials={profileTestimonials}
            ratings={ratings}
            userVotes={userRatingVotes[profileUser.id]}
            recentVisitorIds={visitors}
            onNavigate={handleNavigate}
            onUpdateUser={handleUpdateUser}
            onToggleFriend={handleToggleFriend}
            onStartChat={handleStartChatAndOpen}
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
            onAddScrap={handleAddScrap}
            onDeleteScrap={handleDeleteScrap}
            onAddTestimonial={handleAddTestimonial}
            onDeleteTestimonial={handleDeleteTestimonial}
            onSecurityAlert={handleSecurityAlert}
          />
        );
      }
      case 'messages':
        return (
          <MessagesPage
            conversations={conversations}
            currentUser={currentUser}
            users={users}
            initialConversationId={view.conversationId}
            onSendMessage={handleSendMessage}
            onStartChatWithUser={ensureConversationWithUser}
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
            communities={communities}
            users={users}
            currentUser={currentUser}
            initialCommunityId={view.communityId}
            onToggleMembership={handleToggleCommunityMembership}
            onCreateCommunity={handleCreateCommunity}
            onCreateTopic={handleCreateTopic}
            onReplyTopic={handleReplyTopic}
            onNavigate={handleNavigate}
            onSecurityAlert={handleSecurityAlert}
          />
        );
      case 'friends':
        return (
          <FriendsPage
            users={users}
            currentUser={currentUser}
            friendRequests={friendRequests}
            onAcceptRequest={handleAcceptFriendRequest}
            onDeclineRequest={handleDeclineFriendRequest}
            onToggleFriend={handleToggleFriend}
            onStartChat={handleStartChatAndOpen}
            onNavigate={handleNavigate}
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
            onContactSeller={handleContactSeller}
            onNavigate={handleNavigate}
            onSecurityAlert={handleSecurityAlert}
          />
        );
      case 'videos':
        return (
          <VideosPage
            videos={videos}
            users={users}
            currentUser={currentUser}
            onToggleLikeVideo={handleToggleLikeVideo}
            onAddVideoComment={handleAddVideoComment}
            onIncrementView={handleIncrementVideoView}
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
    }, 420);
  };

  return (
    <div className="aurora-canvas text-slate-900 dark:text-slate-100 min-h-screen flex flex-col transition-colors">
      <Header
        currentUser={currentUser}
        currentView={view}
        users={users}
        communities={communities}
        notifications={notifications}
        unreadMessagesCount={unreadMessagesCount}
        pendingRequestsCount={pendingRequestsCount}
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
            communitiesCount={userCommunitiesCount}
            onNavigate={handleNavigate}
          />
        </div>

        <div className="lg:col-span-6 min-w-0">
          <Breadcrumb items={breadcrumbs} onNavigate={handleNavigate} />
          <Suspense fallback={<div className="py-16 text-center text-slate-500" role="status"><i className="fa-solid fa-circle-notch fa-spin" aria-hidden="true"></i> Carregando...</div>}>{renderContent()}</Suspense>
        </div>

        <div className="hidden lg:block lg:col-span-3">
          <RightSidebar
            users={users}
            currentUser={currentUser}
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
  );
};

export default App;
