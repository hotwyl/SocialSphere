import React, { useState, useEffect } from 'react';
import type { VideoPost, User } from '../../types';
import type { View } from '../../navigation';
import { Card } from '../ui/Card';
import { Avatar } from '../ui/Avatar';
import { PageGuide } from '../ui/PageGuide';
import { SecurityFields } from '../ui/SecurityFields';
import { getCsrfToken, sanitizeText, validateSecureForm } from '../../utils/security';
import { useGuardedSubmit } from '../../utils/requestGuard';

interface VideosPageProps {
  videos: VideoPost[];
  users: User[];
  currentUser: User;
  onToggleLikeVideo: (videoId: string) => void;
  onAddVideoComment: (videoId: string, text: string) => void;
  onIncrementView: (videoId: string) => void;
  onNavigate: (view: View) => void;
  onSecurityAlert?: (message: string) => void;
}

const CATEGORIES = ['Todos', 'Fotografia', 'Tecnologia', 'Arte', 'Viagens'];

export const VideosPage: React.FC<VideosPageProps> = ({
  videos,
  users,
  currentUser,
  onToggleLikeVideo,
  onAddVideoComment,
  onIncrementView,
  onNavigate,
  onSecurityAlert,
}) => {
  const [selectedCategory, setSelectedCategory] = useState('Todos');
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [progress, setProgress] = useState<Record<string, number>>({});
  const [openCommentsId, setOpenCommentsId] = useState<string | null>(null);
  const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>({});
  const [honeypot, setHoneypot] = useState('');

  const csrfToken = getCsrfToken();
  const guardedSubmit = useGuardedSubmit(600);

  useEffect(() => {
    if (!playingId) return;
    const interval = window.setInterval(() => {
      setProgress((prev) => {
        const current = prev[playingId] || 0;
        if (current >= 100) {
          setPlayingId(null);
          return { ...prev, [playingId]: 0 };
        }
        return { ...prev, [playingId]: current + 2 };
      });
    }, 250);
    return () => window.clearInterval(interval);
  }, [playingId]);

  const filteredVideos = videos.filter(
    (v) => selectedCategory === 'Todos' || v.category === selectedCategory
  );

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
        <h1 className="text-2xl font-display font-bold text-slate-900 dark:text-slate-100">Vídeos</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
          Histórias, bastidores e tutoriais compartilhados pela comunidade.
        </p>

        <div className="flex flex-wrap gap-1.5 mt-4">
          {CATEGORIES.map((cat) => (
            <button
              type="button"
              key={cat}
              onClick={() => setSelectedCategory(cat)}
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
      </Card>

      {filteredVideos.length === 0 ? (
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
    </div>
  );
};
