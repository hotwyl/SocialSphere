import React, { useState, useRef, useEffect } from 'react';
import type { Post, User, PostVisibility } from '../../../domain/types';
import { Card } from '../../../shared/components/Card';
import { Avatar } from '../../../shared/components/Avatar';
import { Tooltip } from '../../../shared/components/Tooltip';
import { CommentSection } from './CommentSection';
import { LinkedText } from '../../../shared/components/LinkedText';
import { showSwalConfirm, showSwalToast } from '../../../infrastructure/web/alerts';
import type { View } from '../../../domain/navigation';
import { useReact } from './ReactionsContext';
import { REACTIONS, getReaction, getUserReaction, topReactions } from '../../../domain/rules/reactions';
import { useAbility } from '@casl/react';
import { canManageOwnedItem, type AppAbility } from '../../../domain/rules/abilities';

interface PostCardProps {
  post: Post;
  author: User;
  currentUser: User;
  users: User[];
  onNavigate: (view: View) => void;
  onToggleLike: () => void;
  onToggleSave?: () => void;
  onVotePoll?: (optionId: string) => void;
  onEdit: () => void;
  onDelete: () => void;
  onAddComment: (postId: string, text: string) => void;
  onDeleteComment: (postId: string, commentId: string) => void;
  onShare: () => void;
  onSecurityAlert: (msg: string) => void;
}

const visibilityInfo: Record<PostVisibility, { icon: string; title: string }> = {
  Public: { icon: 'fas fa-globe-americas', title: 'Público' },
  Friends: { icon: 'fas fa-user-group', title: 'Amigos' },
  Private: { icon: 'fas fa-lock', title: 'Só eu' },
};

export const PostCard: React.FC<PostCardProps> = ({
  post,
  author,
  currentUser,
  users,
  onNavigate,
  onToggleLike,
  onToggleSave,
  onVotePoll,
  onEdit,
  onDelete,
  onAddComment,
  onDeleteComment,
  onShare,
  onSecurityAlert,
}) => {
  const [showComments, setShowComments] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  const react = useReact();
  const ability = useAbility<AppAbility>();
  const myReaction = getUserReaction(post, currentUser.id);
  const myReactionInfo = getReaction(myReaction ?? undefined);
  const isLiked = Boolean(myReaction);
  const isSaved = Boolean(post.savedBy?.includes(currentUser.id));
  const likeCount = post.likes.length;
  const isCurrentUserPost = canManageOwnedItem(ability, 'Post', currentUser.id, post.authorId);
  const visibility = visibilityInfo[post.visibility];

  const sharedAuthor = post.sharedFrom
    ? users.find((u) => u.id === post.sharedFrom?.originalAuthorId)
    : null;

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleConfirmDelete = async () => {
    setMenuOpen(false);
    const confirmed = await showSwalConfirm({
      title: 'Excluir publicação?',
      text: 'Esta publicação e seus comentários serão removidos permanentemente do feed.',
      confirmText: 'Sim, excluir',
      cancelText: 'Cancelar',
      danger: true,
    });
    if (confirmed) {
      onDelete();
    }
  };

  const handleCopyLink = () => {
    setMenuOpen(false);
    const url = `${window.location.origin}/#post-${post.id}`;
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(url).catch(() => {});
    }
    showSwalToast('Link da publicação copiado!', 'success');
  };

  const totalPollVotes = post.poll
    ? post.poll.options.reduce((sum, opt) => sum + opt.votes.length, 0)
    : 0;
  const userVotedOptionId = post.poll
    ? post.poll.options.find((opt) => opt.votes.includes(currentUser.id))?.id
    : undefined;

  return (
    <>
      <Card>
        <div className="flex justify-between items-start gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => onNavigate({ type: 'profile', userId: author.id })}
              className="shrink-0"
            >
              <Avatar src={author.avatar} alt={author.name} size="md" status={author.status} bgClass={author.avatarBg} />
            </button>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  className="font-display font-bold text-slate-900 dark:text-slate-100 hover:underline text-left truncate block"
                  onClick={() => onNavigate({ type: 'profile', userId: author.id })}
                >
                  {author.name}
                </button>
                {author.isFounder && (
                  <span
                    title="Criador Fundador Vitalício"
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950/70 text-amber-800 dark:text-amber-300 text-[10px] font-bold"
                  >
                    <i className="fas fa-crown text-[9px] text-amber-500"></i>
                    <span>Fundador</span>
                  </span>
                )}
              </div>
              <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                <span>{post.timestamp}</span>
                {post.edited && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>Editado</span>
                  </>
                )}
                <span aria-hidden="true">·</span>
                <span title={visibility.title} className="inline-flex items-center gap-1">
                  <i className={visibility.icon}></i>
                  <span>{visibility.title}</span>
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            {onToggleSave && (
              <Tooltip content={isSaved ? 'Remover dos salvos' : 'Salvar publicação'}>
                <button
                  type="button"
                  onClick={onToggleSave}
                  className={`rounded-xl w-9 h-9 flex items-center justify-center transition-colors ${
                    isSaved
                      ? 'text-amber-500 bg-amber-50 dark:bg-amber-950/50'
                      : 'text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                  aria-label={isSaved ? 'Remover dos salvos' : 'Salvar publicação'}
                >
                  <i className={isSaved ? 'fas fa-bookmark' : 'far fa-bookmark'}></i>
                </button>
              </Tooltip>
            )}

            <div className="relative" ref={menuRef}>
              <Tooltip content="Mais opções">
                <button
                  type="button"
                  onClick={() => setMenuOpen((prev) => !prev)}
                  className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl w-9 h-9 flex items-center justify-center transition-colors"
                  aria-label="Opções da publicação"
                >
                  <i className="fas fa-ellipsis"></i>
                </button>
              </Tooltip>

              {menuOpen && (
                <div className="absolute right-0 mt-1.5 w-48 glass-surface rounded-xl shadow-xl py-1 z-20 animate-fade-in">
                  <button
                    type="button"
                    onClick={handleCopyLink}
                    className="w-full text-left px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2"
                  >
                    <i className="fas fa-link w-3.5 text-slate-400"></i>
                    <span>Copiar link</span>
                  </button>

                  {isCurrentUserPost && (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          setMenuOpen(false);
                          onEdit();
                        }}
                        className="w-full text-left px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2"
                      >
                        <i className="fas fa-pen w-3.5 text-slate-400"></i>
                        <span>Editar publicação</span>
                      </button>

                      <button
                        type="button"
                        onClick={handleConfirmDelete}
                        className="w-full text-left px-3.5 py-2 text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 flex items-center gap-2"
                      >
                        <i className="fas fa-trash-can w-3.5"></i>
                        <span>Excluir publicação</span>
                      </button>
                    </>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="my-4 text-[15px]">
          {post.circleFilter && (
            <span className="inline-flex items-center gap-1 mb-2 px-2 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 text-[11px] font-semibold">
              <i className="fas fa-circle-nodes text-[10px]"></i>
              Círculo: {post.circleFilter}
            </span>
          )}
          <LinkedText text={post.content} onHashtagClick={(tag) => onNavigate({ type: 'hashtag', tag })} />
          {post.threadParts && post.threadParts.length > 0 && (
            <div className="mt-3 pl-4 border-l-2 border-sky-400/70 dark:border-sky-500/60 space-y-2.5">
              {post.threadParts.map((part, idx) => (
                <div
                  key={idx}
                  className="p-3 rounded-xl bg-slate-50/90 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800 text-sm"
                >
                  <span className="text-[10px] font-mono font-bold text-sky-600 dark:text-sky-400 block mb-1">
                    Fio {idx + 2}/{post.threadParts!.length + 1}
                  </span>
                  <LinkedText text={part} onHashtagClick={(tag) => onNavigate({ type: 'hashtag', tag })} />
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Enquete Interativa */}
        {post.poll && (
          <div className="mb-4 p-4 rounded-xl bg-slate-50/90 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/80 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <p className="font-display font-bold text-sm text-slate-900 dark:text-slate-100">
                <i className="fas fa-square-poll-horizontal text-blue-600 dark:text-blue-400 mr-1.5"></i>
                {post.poll.question}
              </p>
              <span className="text-[11px] font-mono tabular-nums text-slate-400 shrink-0">
                {totalPollVotes} {totalPollVotes === 1 ? 'voto' : 'votos'}
              </span>
            </div>

            <div className="space-y-2">
              {post.poll.options.map((opt) => {
                const pct = totalPollVotes > 0 ? Math.round((opt.votes.length / totalPollVotes) * 100) : 0;
                const isSelected = userVotedOptionId === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onVotePoll?.(opt.id)}
                    className={`relative w-full text-left overflow-hidden rounded-xl border px-3.5 py-2.5 transition-all ${
                      isSelected
                        ? 'border-blue-500 bg-blue-50/60 dark:bg-blue-950/40'
                        : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-blue-300 dark:hover:border-blue-600'
                    }`}
                  >
                    <div
                      className={`absolute inset-y-0 left-0 transition-all duration-300 ${
                        isSelected
                          ? 'bg-blue-500/15 dark:bg-blue-500/25'
                          : 'bg-slate-200/50 dark:bg-slate-700/40'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                    <div className="relative flex items-center justify-between gap-3 text-xs font-semibold">
                      <span className="text-slate-800 dark:text-slate-100 flex items-center gap-2">
                        {isSelected && <i className="fas fa-circle-check text-blue-600 dark:text-blue-400"></i>}
                        <span>{opt.label}</span>
                      </span>
                      <span className="font-mono tabular-nums text-slate-500 dark:text-slate-300 shrink-0">
                        {pct}%
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {post.sharedFrom && (
          <div className="mb-4 p-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/50 space-y-2.5">
            {sharedAuthor && (
              <button
                type="button"
                onClick={() => onNavigate({ type: 'profile', userId: sharedAuthor.id })}
                className="flex items-center gap-2 text-left"
              >
                <Avatar src={sharedAuthor.avatar} alt={sharedAuthor.name} size="xs" bgClass={sharedAuthor.avatarBg} />
                <span className="text-xs font-bold text-slate-800 dark:text-slate-200 hover:underline">
                  {sharedAuthor.name}
                </span>
              </button>
            )}
            <LinkedText
              text={post.sharedFrom.originalContent}
              className="text-sm text-slate-600 dark:text-slate-300"
              onHashtagClick={(tag) => onNavigate({ type: 'hashtag', tag })}
            />
            {post.sharedFrom.originalImage && (
              <img
                src={post.sharedFrom.originalImage}
                alt="Publicação compartilhada"
                referrerPolicy="no-referrer"
                className="w-full max-h-64 object-cover rounded-lg"
              />
            )}
          </div>
        )}

        {post.image && (
          <button
            type="button"
            onClick={() => setLightboxOpen(true)}
            className="block w-full mb-4 rounded-xl overflow-hidden border border-slate-200/80 dark:border-slate-800 group"
            aria-label="Ampliar imagem da publicação"
          >
            <img
              src={post.image}
              alt="Conteúdo da publicação"
              referrerPolicy="no-referrer"
              className="w-full max-h-[440px] object-cover group-hover:scale-[1.01] transition-transform duration-300"
            />
          </button>
        )}

        {(likeCount > 0 || post.comments.length > 0) && (
          <div className="flex justify-between items-center text-xs text-slate-500 dark:text-slate-400 pb-2.5">
            <div className="font-mono tabular-nums">
              {likeCount > 0 && (
                <span className="inline-flex items-center gap-1.5">
                  <span className="flex -space-x-1" aria-hidden="true">
                    {topReactions(post).map((t) => (
                      <span key={t} className="w-5 h-5 rounded-full bg-white dark:bg-slate-800 ring-2 ring-white dark:ring-slate-900 flex items-center justify-center text-[11px]">
                        {getReaction(t)?.emoji}
                      </span>
                    ))}
                  </span>
                  {likeCount} {likeCount === 1 ? 'reação' : 'reações'}
                </span>
              )}
            </div>
            <div className="font-mono tabular-nums">
              {post.comments.length > 0 && (
                <button
                  type="button"
                  className="hover:underline"
                  onClick={() => setShowComments((prev) => !prev)}
                >
                  {post.comments.length} {post.comments.length === 1 ? 'comentário' : 'comentários'}
                </button>
              )}
            </div>
          </div>
        )}

        <div className="grid grid-cols-3 gap-1 border-t border-slate-100 dark:border-slate-800 pt-2">
          <div className="relative group/react">
            <div
              role="group"
              aria-label="Escolha uma reação"
              className="absolute bottom-full left-0 mb-1 hidden group-hover/react:flex group-focus-within/react:flex items-center gap-0.5 p-1.5 rounded-full glass-surface shadow-xl z-20 animate-fade-in"
            >
              {REACTIONS.map((r) => (
                <button
                  key={r.type}
                  type="button"
                  title={r.label}
                  aria-label={r.label}
                  onClick={() => (react ? react(post.id, r.type) : onToggleLike())}
                  className={`w-9 h-9 text-xl rounded-full hover:scale-125 hover:-translate-y-1 transition-transform ${
                    myReaction === r.type ? 'bg-blue-100 dark:bg-blue-900/50' : ''
                  }`}
                >
                  {r.emoji}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={onToggleLike}
              className={`w-full flex justify-center items-center gap-2 py-2.5 rounded-xl text-sm font-semibold transition-colors ${
                isLiked
                  ? 'text-blue-600 dark:text-blue-400 bg-blue-50/70 dark:bg-blue-950/50'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              {myReactionInfo ? (
                <span aria-hidden="true">{myReactionInfo.emoji}</span>
              ) : (
                <i className="far fa-thumbs-up"></i>
              )}
              <span>{myReactionInfo ? myReactionInfo.label : 'Curtir'}</span>
            </button>
          </div>
          <button
            type="button"
            onClick={() => setShowComments((prev) => !prev)}
            className={`flex justify-center items-center gap-2 py-2.5 rounded-xl text-sm font-semibold transition-colors ${
              showComments
                ? 'text-blue-600 dark:text-blue-400 bg-blue-50/70 dark:bg-blue-950/50'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <i className="far fa-comment-dots"></i>
            <span>Comentar</span>
          </button>
          <button
            type="button"
            onClick={onShare}
            className="flex justify-center items-center gap-2 py-2.5 rounded-xl text-sm font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <i className="fas fa-share-nodes"></i>
            <span>Compartilhar</span>
          </button>
        </div>

        {showComments && (
          <div className="border-t border-slate-100 dark:border-slate-800 mt-2">
            <CommentSection
              comments={post.comments}
              users={users}
              currentUser={currentUser}
              onAddComment={(text) => onAddComment(post.id, text)}
              onDeleteComment={(commentId) => onDeleteComment(post.id, commentId)}
              onNavigate={onNavigate}
              onSecurityAlert={onSecurityAlert}
            />
          </div>
        )}
      </Card>

      {lightboxOpen && post.image && (
        <div
          className="fixed inset-0 bg-slate-950/90 z-50 flex items-center justify-center p-4 backdrop-blur-sm"
          onClick={() => setLightboxOpen(false)}
        >
          <div className="relative max-w-4xl w-full" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={() => setLightboxOpen(false)}
              className="absolute -top-11 right-0 text-white/80 hover:text-white text-sm font-semibold flex items-center gap-2"
            >
              <span>Fechar</span>
              <i className="fas fa-xmark text-lg"></i>
            </button>
            <img
              src={post.image}
              alt="Imagem ampliada"
              referrerPolicy="no-referrer"
              className="w-full max-h-[82vh] object-contain rounded-xl"
            />
          </div>
        </div>
      )}
    </>
  );
};
