import React, { useState, useEffect } from 'react';
import type { Community, LiveChatMessage, VideoPost, User } from '../../../domain/types';
import type { View } from '../../../domain/navigation';
import { CURATED_GALLERY, LIVE_CHAT_SEED } from '../../../infrastructure/data/seed';
import { Card } from '../../../shared/components/Card';
import { Avatar } from '../../../shared/components/Avatar';
import { PageGuide } from '../../../shared/components/PageGuide';
import { Tooltip } from '../../../shared/components/Tooltip';
import { SecurityFields } from '../../../shared/components/SecurityFields';
import { LiveStreamRoom } from './LiveStreamRoom';
import { getCsrfToken, sanitizeText, sanitizeUrl, validateSecureForm } from '../../../infrastructure/security/security';
import { useGuardedSubmit } from '../../../application/hooks/requestGuard';
import { TRENDING_SHORT_AUDIO_TRACKS } from '../../../domain/rules/socialExpansion';

interface VideosPageProps {
  videos: VideoPost[];
  users: User[];
  communities?: Community[];
  liveMessages?: LiveChatMessage[];
  currentUser: User;
  onToggleLikeVideo: (videoId: string) => void;
  onAddVideoComment: (videoId: string, text: string) => void;
  onIncrementView: (videoId: string) => void;
  onAddVideo?: (data: {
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
  }) => void;
  onNotifyToast?: (msg: string, tone?: 'info' | 'success' | 'warning') => void;
  onNavigate: (view: View) => void;
  onSecurityAlert?: (message: string) => void;
}

const CATEGORIES = ['Todos', 'Fotografia', 'Tecnologia', 'Arte', 'Viagens'];
const VIDEO_CATEGORIES: VideoPost['category'][] = ['Fotografia', 'Tecnologia', 'Arte', 'Viagens'];

export const VideosPage: React.FC<VideosPageProps> = ({
  videos,
  users,
  communities = [],
  liveMessages = LIVE_CHAT_SEED,
  currentUser,
  onToggleLikeVideo,
  onAddVideoComment,
  onIncrementView,
  onAddVideo,
  onNotifyToast,
  onNavigate,
  onSecurityAlert,
}) => {
  const [selectedCategory, setSelectedCategory] = useState('Todos');
  const [viewMode, setViewMode] = useState<'feed' | 'shorts' | 'live'>('feed');
  const [shortIndex, setShortIndex] = useState(0);
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [playbackSpeed, setPlaybackSpeed] = useState<1 | 1.5 | 2>(1);
  const [vineLoop, setVineLoop] = useState(false);
  const [progress, setProgress] = useState<Record<string, number>>({});
  const [openCommentsId, setOpenCommentsId] = useState<string | null>(null);
  const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>({});
  const [honeypot, setHoneypot] = useState('');

  // Modal de publicação de vídeo / Short / Dueto
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newCategory, setNewCategory] = useState<VideoPost['category']>('Fotografia');
  const [newFormat, setNewFormat] = useState<'landscape' | 'short'>('short');
  const [newMusic, setNewMusic] = useState('');
  const [newThumb, setNewThumb] = useState<string>(CURATED_GALLERY[0].url);
  const [duetSource, setDuetSource] = useState<{ id: string; title: string } | null>(null);
  const [loopSixSeconds, setLoopSixSeconds] = useState(false);
  const [createHoneypot, setCreateHoneypot] = useState('');

  const csrfToken = getCsrfToken();
  const guardedSubmit = useGuardedSubmit(600);

  useEffect(() => {
    if (!playingId) return;
    const step = 2 * playbackSpeed;
    const interval = window.setInterval(() => {
      setProgress((prev) => {
        const current = prev[playingId] || 0;
        if (current >= 100) {
          if (vineLoop) {
            return { ...prev, [playingId]: 0 };
          }
          setPlayingId(null);
          return { ...prev, [playingId]: 0 };
        }
        return { ...prev, [playingId]: Math.min(100, current + step) };
      });
    }, 250);
    return () => window.clearInterval(interval);
  }, [playingId, playbackSpeed, vineLoop]);

  const filteredVideos = videos.filter((v) => {
    if (selectedCategory !== 'Todos' && v.category !== selectedCategory) return false;
    if (viewMode === 'shorts') return v.format === 'short';
    return true;
  });

  const filteredCount = filteredVideos.length;
  const activeShort = viewMode === 'shorts' && filteredCount > 0
    ? filteredVideos[shortIndex % filteredCount]
    : null;

  const handleStepShort = (delta: number) => {
    if (filteredCount === 0) return;
    setPlayingId(null);
    setShortIndex((prev) => (prev + delta + filteredCount) % filteredCount);
  };

  useEffect(() => {
    if (viewMode !== 'shorts' || filteredCount === 0) return;
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setPlayingId(null);
        setShortIndex((prev) => (prev + 1) % filteredCount);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setPlayingId(null);
        setShortIndex((prev) => (prev - 1 + filteredCount) % filteredCount);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [viewMode, filteredCount]);

  const handleOpenDuetModal = (video: VideoPost) => {
    setDuetSource({ id: video.id, title: video.title });
    setNewFormat('short');
    setNewCategory(video.category);
    setNewMusic(video.musicTrack || '');
    setNewTitle(`Dueto com: ${video.title.slice(0, 48)}`);
    setShowCreateModal(true);
  };

  const handleCreateVideoSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!onAddVideo || !newTitle.trim() || !newDesc.trim()) return;

    const check = validateSecureForm({
      values: [newTitle, newDesc, newMusic, newThumb],
      csrfToken,
      honeypotValue: createHoneypot,
    });
    if (!check.valid) {
      onSecurityAlert?.(check.reason || 'Publicação de vídeo bloqueada por segurança.');
      return;
    }

    const cleanTitle = sanitizeText(newTitle);
    const cleanDesc = sanitizeText(newDesc);
    const cleanMusic = sanitizeText(newMusic);
    const safeThumb = sanitizeUrl(newThumb) || CURATED_GALLERY[0].url;
    if (!cleanTitle || !cleanDesc) return;

    guardedSubmit(
      'create_video',
      `${newFormat}|${cleanTitle}|${cleanDesc}`,
      () => {
        onAddVideo({
          title: cleanTitle,
          description: cleanDesc,
          category: newCategory,
          duration: newFormat === 'short' ? (loopSixSeconds ? '00:06' : '00:15') : '05:20',
          thumbnail: safeThumb,
          format: newFormat,
          musicTrack: newFormat === 'short' ? cleanMusic || 'Áudio Original · SocialSphere' : undefined,
          duetFromVideoId: duetSource?.id,
          duetFromTitle: duetSource?.title,
          loopSixSeconds: newFormat === 'short' ? loopSixSeconds : undefined,
        });
        setNewTitle('');
        setNewDesc('');
        setNewMusic('');
        setDuetSource(null);
        setLoopSixSeconds(false);
        setCreateHoneypot('');
        setSelectedCategory('Todos');
        setViewMode(newFormat === 'short' ? 'shorts' : 'feed');
        setShortIndex(0);
        setShowCreateModal(false);
      },
      () => onSecurityAlert?.('Vídeo duplicado evitado. Aguarde um instante.')
    );
  };

  const handleTogglePlay = (videoId: string) => {
    if (playingId === videoId) {
      setPlayingId(null);
    } else {
      setPlayingId(videoId);
      onIncrementView(videoId);
    }
  };

  const handleCommentSubmit = (e: React.FormEvent, videoId: string) => {
    e.preventDefault();
    const rawText = (commentDrafts[videoId] || '').trim();
    if (!rawText) return;

    const check = validateSecureForm({
      values: [rawText],
      csrfToken,
      honeypotValue: honeypot,
    });
    if (!check.valid) {
      onSecurityAlert?.(check.reason || 'Comentário bloqueado por segurança.');
      return;
    }

    const cleanText = sanitizeText(rawText);
    if (!cleanText) return;

    guardedSubmit(
      `video_comment_${videoId}`,
      cleanText,
      () => {
        onAddVideoComment(videoId, cleanText);
        setCommentDrafts((prev) => ({ ...prev, [videoId]: '' }));
        setHoneypot('');
      },
      () => onSecurityAlert?.('Comentário duplicado ignorado. Aguarde um instante.')
    );
  };

  return (
    <div className="space-y-5">
      <PageGuide
        title="Assista e interaja com os Vídeos"
        description="Filtre por tema, controle a barra de progresso do player e deixe comentários para os criadores."
        example="Clique no botão de reproduzir no centro da capa e arraste ou clique na barra azul para avançar o vídeo."
        tips={[
          'Cada nova reprodução contabiliza visualizações em tempo real.',
          'Clique em "comentários" para abrir a conversa do vídeo e participar.',
        ]}
      />

      <Card>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-display font-bold text-slate-900 dark:text-slate-100">
              Vídeos, Shorts &amp; Lives
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
              Histórias, transmissões ao vivo (YouTube · Twitch · Periscope) e Shorts verticais com duetos e trilhas (TikTok · Kwai · Vine · Musical.ly).
            </p>
          </div>
          {onAddVideo && (
            <Tooltip content="Publicar um novo vídeo horizontal ou Short vertical">
              <button
                type="button"
                onClick={() => setShowCreateModal(true)}
                className="btn-brand px-4 py-2.5 text-xs inline-flex items-center gap-2 shrink-0 self-start"
              >
                <i className="fas fa-video"></i>
                <span>Publicar Vídeo / Short</span>
              </button>
            </Tooltip>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 mt-4">
          <div className="inline-flex p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
            <button
              type="button"
              onClick={() => {
                setViewMode('feed');
                setPlayingId(null);
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                viewMode === 'feed'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              <i className="fas fa-film mr-1.5"></i>
              Feed Completo
            </button>
            <button
              type="button"
              onClick={() => {
                setViewMode('shorts');
                setShortIndex(0);
                setPlayingId(null);
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors inline-flex items-center gap-1.5 ${
                viewMode === 'shorts'
                  ? 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              <i className="fas fa-mobile-screen-button"></i>
              <span>Shorts &amp; Reels</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setViewMode('live');
                setPlayingId(null);
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors inline-flex items-center gap-1.5 ${
                viewMode === 'live'
                  ? 'bg-gradient-to-r from-rose-600 to-pink-600 text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              <i className="fas fa-tower-broadcast"></i>
              <span>Ao Vivo</span>
              <span className="px-1.5 py-0.2 rounded-full bg-rose-500/20 text-rose-600 dark:text-rose-300 text-[10px] font-bold">
                Live
              </span>
            </button>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {CATEGORIES.map((cat) => (
              <button
                type="button"
                key={cat}
                onClick={() => {
                  setSelectedCategory(cat);
                  setShortIndex(0);
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                  selectedCategory === cat
                    ? 'bg-slate-900 dark:bg-blue-600 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>
      </Card>

      {viewMode === 'live' ? (
        <LiveStreamRoom
          users={users}
          currentUser={currentUser}
          liveCommunities={communities.filter((c) => c.isLive)}
          initialMessages={liveMessages}
          onNavigate={onNavigate}
          onNotifyToast={onNotifyToast}
          onSecurityAlert={onSecurityAlert}
        />
      ) : viewMode === 'shorts' && activeShort ? (
        (() => {
          const sAuthor = users.find((u) => u.id === activeShort.authorId);
          const sLiked = activeShort.likes.includes(currentUser.id);
          const sPlaying = playingId === activeShort.id;
          const sPct = progress[activeShort.id] || 0;
          const sCommentsOpen = openCommentsId === activeShort.id;
          const currentPos = (shortIndex % filteredVideos.length) + 1;

          return (
            <Card className="p-4 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                <span className="text-xs font-mono font-semibold text-slate-500 dark:text-slate-400">
                  Short {currentPos} de {filteredVideos.length} · Formato 9:16 (↑/↓)
                </span>
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setVineLoop((prev) => !prev)}
                    className={`px-2.5 py-1.5 rounded-xl text-[11px] font-semibold transition-colors ${
                      vineLoop
                        ? 'bg-emerald-600 text-white'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                    }`}
                    title="Repetir continuamente estilo Vine"
                  >
                    <i className="fas fa-repeat mr-1"></i>Loop Vine
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setPlaybackSpeed((prev) => (prev === 1 ? 1.5 : prev === 1.5 ? 2 : 1))
                    }
                    className="px-2.5 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-[11px] font-mono font-bold text-slate-700 dark:text-slate-200"
                    title="Velocidade de reprodução"
                  >
                    {playbackSpeed}x
                  </button>
                  <button
                    type="button"
                    onClick={() => handleStepShort(-1)}
                    aria-label="Short anterior"
                    className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
                  >
                    <i className="fas fa-chevron-up mr-1"></i>Anterior
                  </button>
                  <button
                    type="button"
                    onClick={() => handleStepShort(1)}
                    aria-label="Próximo Short"
                    className="btn-brand px-3 py-1.5 text-xs"
                  >
                    Próximo<i className="fas fa-chevron-down ml-1"></i>
                  </button>
                </div>
              </div>

              <div className="max-w-sm mx-auto">
                <div className="relative aspect-[9/16] rounded-3xl overflow-hidden bg-slate-950 shadow-2xl border border-slate-800">
                  <img
                    src={activeShort.thumbnail}
                    alt={activeShort.title}
                    referrerPolicy="no-referrer"
                    className={`w-full h-full object-cover transition-transform duration-700 ${
                      sPlaying ? 'scale-105 brightness-90' : 'brightness-95'
                    }`}
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/15 to-black/30" />

                  {/* Top Duration & Novelty Badge */}
                  <div className="absolute top-4 left-4 right-4 flex items-center justify-between text-xs text-white">
                    <span className="px-2.5 py-1 rounded-full bg-black/50 backdrop-blur-md font-semibold">
                      <i className="fas fa-bolt text-amber-400 mr-1"></i>Reels / Short
                    </span>
                    <span className="px-2.5 py-1 rounded-full bg-black/50 backdrop-blur-md font-mono tabular-nums">
                      {activeShort.duration} · {activeShort.views.toLocaleString('pt-BR')} views
                    </span>
                  </div>

                  {/* Center Play Button */}
                  <button
                    type="button"
                    onClick={() => handleTogglePlay(activeShort.id)}
                    className="absolute inset-0 flex items-center justify-center group"
                    aria-label={sPlaying ? 'Pausar Short' : 'Reproduzir Short'}
                  >
                    <span className="w-16 h-16 rounded-full bg-white/90 text-slate-900 flex items-center justify-center shadow-lg group-hover:scale-105 transition-transform">
                      <i className={`fas ${sPlaying ? 'fa-pause' : 'fa-play ml-1'} text-xl`}></i>
                    </span>
                  </button>

                  {/* Right Vertical Action Rail */}
                  <div className="absolute right-3 bottom-24 flex flex-col items-center gap-3 z-10">
                    <button
                      type="button"
                      onClick={() => onToggleLikeVideo(activeShort.id)}
                      aria-label="Curtir Short"
                      className="flex flex-col items-center gap-1 text-white"
                    >
                      <span
                        className={`w-11 h-11 rounded-full flex items-center justify-center backdrop-blur-md transition-colors ${
                          sLiked ? 'bg-rose-600 text-white' : 'bg-black/45 hover:bg-black/65'
                        }`}
                      >
                        <i className="fas fa-heart text-base"></i>
                      </span>
                      <span className="text-[11px] font-mono tabular-nums font-bold">
                        {activeShort.likes.length}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setOpenCommentsId(sCommentsOpen ? null : activeShort.id)}
                      aria-label="Comentários do Short"
                      className="flex flex-col items-center gap-1 text-white"
                    >
                      <span className="w-11 h-11 rounded-full bg-black/45 hover:bg-black/65 backdrop-blur-md flex items-center justify-center">
                        <i className="fas fa-comment-dots text-base"></i>
                      </span>
                      <span className="text-[11px] font-mono tabular-nums font-bold">
                        {activeShort.comments.length}
                      </span>
                    </button>

                    {onAddVideo && (
                      <button
                        type="button"
                        onClick={() => handleOpenDuetModal(activeShort)}
                        aria-label="Fazer Dueto"
                        title="Fazer Dueto / Remix (TikTok / Kwai / Musical.ly)"
                        className="flex flex-col items-center gap-1 text-white"
                      >
                        <span className="w-11 h-11 rounded-full bg-black/45 hover:bg-indigo-600/80 backdrop-blur-md flex items-center justify-center transition-colors">
                          <i className="fas fa-code-branch text-base"></i>
                        </span>
                        <span className="text-[10px] font-bold">Dueto</span>
                      </button>
                    )}
                  </div>

                  {/* Bottom Metadata & Scrubber */}
                  <div className="absolute bottom-0 left-0 right-0 p-4 pr-16 space-y-2 text-white">
                    {activeShort.duetFromTitle && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-indigo-600/85 text-white text-[10px] font-bold">
                        <i className="fas fa-code-branch"></i>
                        <span className="truncate max-w-[200px]">Dueto de: {activeShort.duetFromTitle}</span>
                      </span>
                    )}
                    {sAuthor && (
                      <button
                        type="button"
                        onClick={() => onNavigate({ type: 'profile', userId: sAuthor.id })}
                        className="inline-flex items-center gap-2 hover:underline"
                      >
                        <Avatar src={sAuthor.avatar} alt={sAuthor.name} size="xs" bgClass={sAuthor.avatarBg} />
                        <span className="text-xs font-bold">{sAuthor.name}</span>
                      </button>
                    )}
                    <h2 className="text-sm font-display font-bold leading-snug">{activeShort.title}</h2>
                    {activeShort.musicTrack && (
                      <p className="text-[11px] text-white/85 flex items-center gap-1.5">
                        <i className="fas fa-music text-sky-400"></i>
                        <span className="truncate">{activeShort.musicTrack}</span>
                      </p>
                    )}
                    <div className="h-1 bg-white/30 rounded-full overflow-hidden">
                      <div className="h-full bg-sky-400 transition-all duration-200" style={{ width: `${sPct}%` }} />
                    </div>
                  </div>
                </div>

                {sCommentsOpen && (
                  <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800 space-y-3">
                    {activeShort.comments.map((c) => {
                      const cAuthor = users.find((u) => u.id === c.authorId);
                      return (
                        <div key={c.id} className="bg-slate-100 dark:bg-slate-800 rounded-xl px-3 py-2">
                          <span className="text-xs font-bold text-slate-900 dark:text-slate-100">
                            {cAuthor?.name || 'Membro'}
                          </span>
                          <p className="text-xs text-slate-700 dark:text-slate-300 mt-0.5">{c.text}</p>
                        </div>
                      );
                    })}
                    <form
                      onSubmit={(e) => handleCommentSubmit(e, activeShort.id)}
                      autoComplete="off"
                      className="flex gap-2 relative"
                    >
                      <SecurityFields csrfToken={csrfToken} honeypot={honeypot} onHoneypotChange={setHoneypot} />
                      <input
                        type="text"
                        autoComplete="off"
                        value={commentDrafts[activeShort.id] || ''}
                        onChange={(e) =>
                          setCommentDrafts((prev) => ({ ...prev, [activeShort.id]: e.target.value }))
                        }
                        placeholder="Comentar neste Short..."
                        maxLength={400}
                        className="flex-1 bg-slate-100 dark:bg-slate-800 rounded-xl px-3.5 py-2 text-xs text-slate-800 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                      />
                      <button
                        type="submit"
                        disabled={!(commentDrafts[activeShort.id] || '').trim()}
                        className="btn-brand px-3.5 py-2 text-xs disabled:opacity-40"
                      >
                        Enviar
                      </button>
                    </form>
                  </div>
                )}
              </div>
            </Card>
          );
        })()
      ) : filteredVideos.length === 0 ? (
        <Card className="text-center py-12">
          <i className="fas fa-film text-3xl text-slate-300 dark:text-slate-600 mb-3"></i>
          <p className="font-semibold text-slate-700 dark:text-slate-200">Nenhum vídeo nesta categoria.</p>
        </Card>
      ) : (
        filteredVideos.map((video) => {
          const author = users.find((u) => u.id === video.authorId);
          const isLiked = video.likes.includes(currentUser.id);
          const isPlaying = playingId === video.id;
          const pct = progress[video.id] || 0;
          const showComments = openCommentsId === video.id;

          return (
            <Card key={video.id} interactive className="p-0 overflow-hidden">
              {/* Author Header */}
              <div className="p-4 flex items-center justify-between gap-3">
                {author && (
                  <button
                    type="button"
                    onClick={() => onNavigate({ type: 'profile', userId: author.id })}
                    className="flex items-center gap-3 text-left min-w-0"
                  >
                    <Avatar src={author.avatar} alt={author.name} size="sm" status={author.status} bgClass={author.avatarBg} />
                    <div className="min-w-0">
                      <p className="font-bold text-slate-900 dark:text-slate-100 text-sm hover:underline truncate">{author.name}</p>
                      <p className="text-xs text-slate-400 dark:text-slate-500">
                        {video.category} · {video.timestamp}
                      </p>
                    </div>
                  </button>
                )}
                <span className="text-xs font-mono tabular-nums text-slate-400 dark:text-slate-500 shrink-0">
                  {video.views.toLocaleString('pt-BR')} visualizações
                </span>
              </div>

              {/* Interactive Video Player Preview */}
              <div className="relative aspect-video bg-slate-950 overflow-hidden">
                <img
                  src={video.thumbnail}
                  alt={video.title}
                  referrerPolicy="no-referrer"
                  className={`w-full h-full object-cover transition-transform duration-700 ${
                    isPlaying ? 'scale-105 brightness-90' : 'brightness-95'
                  }`}
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-transparent" />

                <button
                  type="button"
                  onClick={() => handleTogglePlay(video.id)}
                  className="absolute inset-0 flex items-center justify-center group"
                  aria-label={isPlaying ? 'Pausar vídeo' : 'Reproduzir vídeo'}
                >
                  <span className="w-16 h-16 rounded-full bg-white/90 text-slate-900 flex items-center justify-center shadow-lg group-hover:scale-105 transition-transform">
                    <i className={`fas ${isPlaying ? 'fa-pause' : 'fa-play ml-1'} text-xl`}></i>
                  </span>
                </button>

                {/* Scrubber Bar */}
                <div className="absolute bottom-0 left-0 right-0 p-4 space-y-2">
                  <div className="flex items-center justify-between text-xs text-white/90 font-mono tabular-nums">
                    <span>{isPlaying ? 'Reproduzindo' : 'Pronto para assistir'}</span>
                    <span>{video.duration}</span>
                  </div>
                  <div
                    className="h-1.5 bg-white/30 rounded-full overflow-hidden cursor-pointer"
                    onClick={(e) => {
                      const rect = e.currentTarget.getBoundingClientRect();
                      const ratio = Math.min(100, Math.max(0, ((e.clientX - rect.left) / rect.width) * 100));
                      setProgress((prev) => ({ ...prev, [video.id]: ratio }));
                    }}
                  >
                    <div
                      className="h-full bg-blue-500 transition-all duration-200"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              </div>

              {/* Details & Actions */}
              <div className="p-4 sm:p-5 space-y-3">
                <div>
                  <h2 className="text-base font-display font-bold text-slate-900 dark:text-slate-100">{video.title}</h2>
                  <p className="text-sm text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">{video.description}</p>
                </div>

                <div className="flex items-center gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => onToggleLikeVideo(video.id)}
                    className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors ${
                      isLiked
                        ? 'bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400'
                        : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    <i className={isLiked ? 'fas fa-thumbs-up' : 'far fa-thumbs-up'}></i>
                    <span className="font-mono tabular-nums">{video.likes.length}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setOpenCommentsId(showComments ? null : video.id)}
                    className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors ${
                      showComments
                        ? 'bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400'
                        : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    <i className="far fa-comment-alt"></i>
                    <span className="font-mono tabular-nums">{video.comments.length} comentários</span>
                  </button>
                </div>

                {showComments && (
                  <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-3">
                    {video.comments.map((c) => {
                      const cAuthor = users.find((u) => u.id === c.authorId);
                      return (
                        <div key={c.id} className="flex items-start gap-2.5">
                          <Avatar src={cAuthor?.avatar} alt={cAuthor?.name || 'Usuário'} size="xs" bgClass={cAuthor?.avatarBg} />
                          <div className="bg-slate-100 dark:bg-slate-800 rounded-xl px-3 py-2 flex-1">
                            <div className="flex items-baseline justify-between gap-2">
                              <span className="text-xs font-bold text-slate-900 dark:text-slate-100">{cAuthor?.name || 'Membro'}</span>
                              <span className="text-[11px] text-slate-400 dark:text-slate-500">{c.timestamp}</span>
                            </div>
                            <p className="text-xs text-slate-700 dark:text-slate-300 mt-0.5">{c.text}</p>
                          </div>
                        </div>
                      );
                    })}
                    <form
                      onSubmit={(e) => handleCommentSubmit(e, video.id)}
                      autoComplete="off"
                      className="flex gap-2 relative"
                    >
                      <SecurityFields csrfToken={csrfToken} honeypot={honeypot} onHoneypotChange={setHoneypot} />
                      <input
                        type="text"
                        autoComplete="off"
                        value={commentDrafts[video.id] || ''}
                        onChange={(e) =>
                          setCommentDrafts((prev) => ({ ...prev, [video.id]: e.target.value }))
                        }
                        placeholder="Comentar neste vídeo..."
                        maxLength={400}
                        className="flex-1 bg-slate-100 dark:bg-slate-800 rounded-xl px-3.5 py-2 text-xs text-slate-800 dark:text-slate-100 placeholder-slate-400 focus:bg-white dark:focus:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                      />
                      <button
                        type="submit"
                        disabled={!(commentDrafts[video.id] || '').trim()}
                        className="px-3.5 py-2 rounded-xl bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 disabled:opacity-40"
                      >
                        Enviar
                      </button>
                    </form>
                  </div>
                )}
              </div>
            </Card>
          );
        })
      )}

      {showCreateModal && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Publicar novo vídeo ou Short"
        >
          <Card className="w-full max-w-md max-h-[90vh] overflow-y-auto animate-fade-in">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-display font-bold text-slate-900 dark:text-slate-100">
                Publicar Vídeo ou Short
              </h2>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                aria-label="Fechar janela"
                className="w-8 h-8 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center text-slate-500"
              >
                <i className="fas fa-xmark"></i>
              </button>
            </div>

            <form onSubmit={handleCreateVideoSubmit} autoComplete="off" className="space-y-3.5 relative">
              <SecurityFields csrfToken={csrfToken} honeypot={createHoneypot} onHoneypotChange={setCreateHoneypot} />

              <div className="grid grid-cols-2 gap-2">
                {(['short', 'landscape'] as const).map((fmt) => (
                  <button
                    key={fmt}
                    type="button"
                    onClick={() => setNewFormat(fmt)}
                    className={`py-2 px-3 rounded-xl text-xs font-semibold border transition-colors ${
                      newFormat === fmt
                        ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300'
                        : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {fmt === 'short' ? 'Short Vertical (9:16)' : 'Vídeo Horizontal (16:9)'}
                  </button>
                ))}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Título
                </label>
                <input
                  type="text"
                  autoComplete="off"
                  required
                  maxLength={90}
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="Ex.: Café e código no estúdio em 15s"
                  className="w-full bg-slate-100 dark:bg-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Categoria
                </label>
                <select
                  value={newCategory}
                  onChange={(e) => setNewCategory(e.target.value as VideoPost['category'])}
                  className="w-full bg-slate-100 dark:bg-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                >
                  {VIDEO_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              {newFormat === 'short' && (
                <div className="space-y-2">
                  {duetSource && (
                    <div className="p-2.5 rounded-xl bg-indigo-50 dark:bg-indigo-950/50 border border-indigo-200 dark:border-indigo-800 flex items-center justify-between text-xs">
                      <span className="font-semibold text-indigo-700 dark:text-indigo-300 truncate">
                        <i className="fas fa-code-branch mr-1.5"></i>Dueto com: {duetSource.title}
                      </span>
                      <button
                        type="button"
                        onClick={() => setDuetSource(null)}
                        className="text-indigo-600 hover:underline ml-2 shrink-0"
                      >
                        Remover
                      </button>
                    </div>
                  )}
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Trilha Sonora / Dublagem (Musical.ly · TikTok)
                  </label>
                  <input
                    type="text"
                    autoComplete="off"
                    maxLength={60}
                    value={newMusic}
                    onChange={(e) => setNewMusic(e.target.value)}
                    placeholder="Ex.: Bossa Lo-Fi · Áudio Original"
                    className="w-full bg-slate-100 dark:bg-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                  />
                  <div className="flex flex-wrap gap-1">
                    {TRENDING_SHORT_AUDIO_TRACKS.map((track) => (
                      <button
                        key={track}
                        type="button"
                        onClick={() => setNewMusic(track)}
                        className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${
                          newMusic === track
                            ? 'bg-blue-600 text-white border-blue-600'
                            : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        ♪ {track}
                      </button>
                    ))}
                  </div>
                  <label className="inline-flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer pt-1">
                    <input
                      type="checkbox"
                      checked={loopSixSeconds}
                      onChange={(e) => setLoopSixSeconds(e.target.checked)}
                      className="w-4 h-4 rounded accent-blue-600"
                    />
                    <span>Formato Loop Rápido de 6 segundos (estilo Vine)</span>
                  </label>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Descrição
                </label>
                <textarea
                  autoComplete="off"
                  required
                  rows={2}
                  maxLength={240}
                  value={newDesc}
                  onChange={(e) => setNewDesc(e.target.value)}
                  placeholder="Conte rapidamente o que a comunidade vai assistir..."
                  className="w-full bg-slate-100 dark:bg-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500/30 resize-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Capa do Vídeo
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {CURATED_GALLERY.slice(0, 6).map((item) => (
                    <button
                      key={item.url}
                      type="button"
                      onClick={() => setNewThumb(item.url)}
                      className={`relative rounded-xl overflow-hidden aspect-video border-2 transition-all ${
                        newThumb === item.url ? 'border-blue-600 ring-2 ring-blue-500/30' : 'border-transparent'
                      }`}
                    >
                      <img src={item.url} alt={item.label} className="w-full h-full object-cover" />
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={!newTitle.trim() || !newDesc.trim()}
                  className="btn-brand px-4 py-2 text-xs disabled:opacity-40"
                >
                  Publicar Agora
                </button>
              </div>
            </form>
          </Card>
        </div>
      )}
    </div>
  );
};
