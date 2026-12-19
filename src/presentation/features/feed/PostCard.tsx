import React, { useState, useRef, useEffect } from 'react';
import type { Post, User, PostVisibility } from '../../../domain/types';
import { Card } from '../../../shared/components/Card';
import { Avatar } from '../../../shared/components/Avatar';
import { Tooltip } from '../../../shared/components/Tooltip';
import { CommentSection } from './CommentSection';
import { LinkedText } from '../../../shared/components/LinkedText';
import { SecurityFields } from '../../../shared/components/SecurityFields';
import { showSwalConfirm, showSwalToast } from '../../../infrastructure/web/alerts';
import type { View } from '../../../domain/navigation';
import { useReact } from './ReactionsContext';
import { REACTIONS, getReaction, getUserReaction, topReactions } from '../../../domain/rules/reactions';
import { useAbility } from '@casl/react';
import { canManageOwnedItem, type AppAbility } from '../../../domain/rules/abilities';
import { getPhotoFilterCss, getPostMoodMeta, PHOTO_FILTERS } from '../../../domain/rules/socialExpansion';
import { getCsrfToken, sanitizeText, validateSecureForm } from '../../../infrastructure/security/security';
import { CommunityNoteSchema } from '../../../domain/schemas/socialSchemas';
import { useGuardedSubmit } from '../../../application/hooks/requestGuard';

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
  onQuotePost?: (post: Post, commentary: string) => void;
  onAddCommunityNote?: (postId: string, noteText: string) => void;
  onVoteCommunityNote?: (postId: string, noteId: string, helpful: boolean) => void;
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
  onQuotePost,
  onAddCommunityNote,
  onVoteCommunityNote,
  onSecurityAlert,
}) => {
  const [showComments, setShowComments] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [slideIndex, setSlideIndex] = useState(0);
  const [showNoteForm, setShowNoteForm] = useState(false);
  const [noteDraft, setNoteDraft] = useState('');
  const [noteHoneypot, setNoteHoneypot] = useState('');
  const [showQuoteModal, setShowQuoteModal] = useState(false);
  const [quoteText, setQuoteText] = useState('');
  const [quoteHoneypot, setQuoteHoneypot] = useState('');
  const menuRef = useRef<HTMLDivElement>(null);

  const csrfToken = getCsrfToken();
  const guardedSubmit = useGuardedSubmit(600);
  const react = useReact();
  const ability = useAbility<AppAbility>();
  const myReaction = getUserReaction(post, currentUser.id);
  const myReactionInfo = getReaction(myReaction ?? undefined);
  const isLiked = Boolean(myReaction);
  const isSaved = Boolean(post.savedBy?.includes(currentUser.id));
  const likeCount = post.likes.length;
  const isCurrentUserPost = canManageOwnedItem(ability, 'Post', currentUser.id, post.authorId);
  const visibility = visibilityInfo[post.visibility];
  const moodMeta = getPostMoodMeta(post.mood);
  const mediaImages = post.images && post.images.length > 0 ? post.images : post.image ? [post.image] : [];
  const activeSlide = mediaImages.length > 0 ? mediaImages[slideIndex % mediaImages.length] : null;
  const filterCss = getPhotoFilterCss(post.photoFilter);
  const filterLabel =
    post.photoFilter && post.photoFilter !== 'original'
      ? PHOTO_FILTERS.find((f) => f.id === post.photoFilter)?.label
      : null;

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

  const handleSubmitNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!onAddCommunityNote || !noteDraft.trim()) return;
    const check = validateSecureForm({
      values: [noteDraft],
      csrfToken,
      honeypotValue: noteHoneypot,
    });
    if (!check.valid) {
      onSecurityAlert(check.reason || 'Nota bloqueada por segurança.');
      return;
    }
    const parsed = CommunityNoteSchema.safeParse({ text: noteDraft });
    if (!parsed.success) {
      onSecurityAlert(parsed.error.issues[0]?.message || 'Nota muito curta.');
      return;
    }
    const safeNote = sanitizeText(parsed.data.text);
    guardedSubmit(
      `note_${post.id}`,
      safeNote,
      () => {
        onAddCommunityNote(post.id, safeNote);
        setNoteDraft('');
        setNoteHoneypot('');
        setShowNoteForm(false);
      },
      () => onSecurityAlert('Nota duplicada ignorada. Aguarde um instante.')
    );
  };

  const handleSubmitQuote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!onQuotePost) return;
    const check = validateSecureForm({
      values: [quoteText],
      csrfToken,
      honeypotValue: quoteHoneypot,
    });
    if (!check.valid) {
      onSecurityAlert(check.reason || 'Comentário bloqueado por segurança.');
      return;
    }
    const safeComment = sanitizeText(quoteText) || 'Reblogado no meu feed.';
    guardedSubmit(
      `quote_${post.id}`,
      safeComment,
      () => {
        onQuotePost(post, safeComment);
        setQuoteText('');
        setQuoteHoneypot('');
        setShowQuoteModal(false);
      },
      () => onSecurityAlert('Aguarde um instante antes de citar novamente.')
    );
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

                  {onAddCommunityNote && (
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        setShowNoteForm((prev) => !prev);
                      }}
                      className="w-full text-left px-3.5 py-2 text-xs font-semibold text-sky-700 dark:text-sky-300 hover:bg-sky-50 dark:hover:bg-sky-950/40 flex items-center gap-2"
                    >
                      <i className="fas fa-circle-info w-3.5"></i>
                      <span>Adicionar Nota (X)</span>
                    </button>
                  )}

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
          <div className="flex flex-wrap items-center gap-1.5 mb-2">
            {post.circleFilter && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 text-[11px] font-semibold">
                <i className="fas fa-circle-nodes text-[10px]"></i>
                Círculo: {post.circleFilter}
              </span>
            )}
            {moodMeta && (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 text-[11px] font-semibold">
                <span>{moodMeta.emoji}</span>
                <span>{moodMeta.label}</span>
              </span>
            )}
            {post.postKind === 'journal' && (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 text-[11px] font-semibold">
                <i className="fas fa-book-open text-[10px]"></i>
                <span>Diário · Blog</span>
              </span>
            )}
          </div>
          {post.articleTitle && (
            <h3 className="text-lg font-display font-bold text-slate-900 dark:text-slate-100 mb-1.5">
              {post.articleTitle}
            </h3>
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

        {activeSlide && (
          <div className="relative mb-4 rounded-xl overflow-hidden border border-slate-200/80 dark:border-slate-800 group">
            <button
              type="button"
              onClick={() => setLightboxOpen(true)}
              className="block w-full"
              aria-label="Ampliar imagem da publicação"
            >
              <img
                src={activeSlide}
                alt="Conteúdo da publicação"
                referrerPolicy="no-referrer"
                className={`w-full max-h-[440px] object-cover group-hover:scale-[1.01] transition-transform duration-300 ${filterCss}`}
              />
            </button>
            {filterLabel && (
              <span className="absolute top-3 left-3 px-2.5 py-0.5 rounded-full bg-black/55 backdrop-blur-sm text-white text-[10px] font-semibold">
                <i className="fas fa-wand-magic-sparkles mr-1"></i>
                {filterLabel}
              </span>
            )}
            {mediaImages.length > 1 && (
              <>
                <span className="absolute top-3 right-3 px-2.5 py-0.5 rounded-full bg-black/60 text-white text-[11px] font-mono tabular-nums">
                  {(slideIndex % mediaImages.length) + 1}/{mediaImages.length}
                </span>
                <button
                  type="button"
                  onClick={() => setSlideIndex((prev) => (prev - 1 + mediaImages.length) % mediaImages.length)}
                  aria-label="Foto anterior"
                  className="absolute left-2.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-black/55 text-white hover:bg-black/75 flex items-center justify-center"
                >
                  <i className="fas fa-chevron-left text-xs"></i>
                </button>
                <button
                  type="button"
                  onClick={() => setSlideIndex((prev) => (prev + 1) % mediaImages.length)}
                  aria-label="Próxima foto"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-black/55 text-white hover:bg-black/75 flex items-center justify-center"
                >
                  <i className="fas fa-chevron-right text-xs"></i>
                </button>
                <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex gap-1.5">
                  {mediaImages.map((_, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => setSlideIndex(i)}
                      aria-label={`Ir para foto ${i + 1}`}
                      className={`w-2 h-2 rounded-full transition-all ${
                        i === slideIndex % mediaImages.length ? 'bg-white w-4' : 'bg-white/50'
                      }`}
                    />
                  ))}
                </div>
              </>
            )}
          </div>
        )}

        {/* Notas da Comunidade (X / Twitter) */}
        {((post.communityNotes && post.communityNotes.length > 0) || showNoteForm) && (
          <div className="mb-4 space-y-2.5">
            {post.communityNotes?.map((note) => {
              const helpful = note.helpfulVotes.includes(currentUser.id);
              const notHelpful = note.notHelpfulVotes.includes(currentUser.id);
              return (
                <div
                  key={note.id}
                  className="p-3.5 rounded-xl bg-sky-50/80 dark:bg-sky-950/30 border border-sky-200 dark:border-sky-800/70 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-bold text-sky-800 dark:text-sky-300 inline-flex items-center gap-1.5">
                      <i className="fas fa-users-viewfinder"></i>
                      <span>Nota da Comunidade (Contexto)</span>
                    </span>
                    <span className="text-[11px] text-slate-400">{note.timestamp}</span>
                  </div>
                  <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
                    {note.text}
                  </p>
                  {onVoteCommunityNote && (
                    <div className="flex items-center gap-2 text-[11px] pt-1">
                      <span className="text-slate-500 dark:text-slate-400">Esta nota foi útil?</span>
                      <button
                        type="button"
                        onClick={() => onVoteCommunityNote(post.id, note.id, true)}
                        className={`px-2.5 py-0.5 rounded-full font-semibold transition-colors ${
                          helpful
                            ? 'bg-emerald-600 text-white'
                            : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                        }`}
                      >
                        Sim ({note.helpfulVotes.length})
                      </button>
                      <button
                        type="button"
                        onClick={() => onVoteCommunityNote(post.id, note.id, false)}
                        className={`px-2.5 py-0.5 rounded-full font-semibold transition-colors ${
                          notHelpful
                            ? 'bg-rose-600 text-white'
                            : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                        }`}
                      >
                        Não ({note.notHelpfulVotes.length})
                      </button>
                    </div>
                  )}
                </div>
              );
            })}

            {showNoteForm && onAddCommunityNote && (
              <form
                onSubmit={handleSubmitNote}
                autoComplete="off"
                className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 space-y-2 relative"
              >
                <SecurityFields csrfToken={csrfToken} honeypot={noteHoneypot} onHoneypotChange={setNoteHoneypot} />
                <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Adicionar contexto colaborativo para este post:
                </p>
                <textarea
                  autoComplete="off"
                  rows={2}
                  maxLength={320}
                  value={noteDraft}
                  onChange={(e) => setNoteDraft(e.target.value)}
                  placeholder="Explique fontes, dados ou esclarecimentos de forma objetiva (mín. 8 caracteres)..."
                  className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-800 dark:text-slate-100 resize-none"
                />
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowNoteForm(false)}
                    className="px-3 py-1 rounded-lg bg-slate-200 dark:bg-slate-700 text-xs font-semibold"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={noteDraft.trim().length < 8}
                    className="btn-brand px-3.5 py-1 text-xs disabled:opacity-40"
                  >
                    Publicar Nota
                  </button>
                </div>
              </form>
            )}
          </div>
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
            onClick={() => (onQuotePost ? setShowQuoteModal(true) : onShare())}
            className="flex justify-center items-center gap-2 py-2.5 rounded-xl text-sm font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <i className="fas fa-share-nodes"></i>
            <span>{onQuotePost ? 'Repostar / Citar' : 'Compartilhar'}</span>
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

      {lightboxOpen && activeSlide && (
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
              src={activeSlide}
              alt="Imagem ampliada"
              referrerPolicy="no-referrer"
              className={`w-full max-h-[82vh] object-contain rounded-xl ${filterCss}`}
            />
          </div>
        </div>
      )}

      {showQuoteModal && onQuotePost && (
        <div
          className="fixed inset-0 bg-slate-950/60 z-50 flex items-center justify-center p-4 backdrop-blur-sm"
          onClick={() => setShowQuoteModal(false)}
        >
          <Card className="w-full max-w-md animate-fade-in">
            <div onClick={(e) => e.stopPropagation()} className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-display font-bold text-slate-900 dark:text-slate-100">
                  Compartilhar / Citar (X · Tumblr)
                </h2>
                <button
                  type="button"
                  onClick={() => setShowQuoteModal(false)}
                  aria-label="Fechar"
                  className="text-slate-400 hover:text-slate-700 dark:hover:text-white p-1"
                >
                  <i className="fas fa-xmark"></i>
                </button>
              </div>
              <form onSubmit={handleSubmitQuote} autoComplete="off" className="space-y-3 relative">
                <SecurityFields csrfToken={csrfToken} honeypot={quoteHoneypot} onHoneypotChange={setQuoteHoneypot} />
                <textarea
                  autoComplete="off"
                  rows={3}
                  maxLength={400}
                  value={quoteText}
                  onChange={(e) => setQuoteText(e.target.value)}
                  placeholder="Adicione seu comentário ou opinião ao citar esta publicação..."
                  className="w-full bg-slate-100 dark:bg-slate-800 rounded-xl p-3 text-sm text-slate-900 dark:text-slate-100 resize-none focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                />
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-300 line-clamp-3">
                  <strong className="text-slate-800 dark:text-slate-100">{author.name}:</strong> {post.content}
                </div>
                <div className="flex flex-wrap justify-between gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setShowQuoteModal(false);
                      onShare();
                    }}
                    className="px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-200"
                  >
                    Repostar Direto
                  </button>
                  <button
                    type="submit"
                    disabled={!quoteText.trim()}
                    className="btn-brand px-4 py-2 text-xs disabled:opacity-40"
                  >
                    Citar / Reblogar
                  </button>
                </div>
              </form>
            </div>
          </Card>
        </div>
      )}
    </>
  );
};
