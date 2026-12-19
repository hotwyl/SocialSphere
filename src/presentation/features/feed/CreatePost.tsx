import React, { useState, useRef, useEffect } from 'react';
import type {
  FriendCircle,
  User,
  PostVisibility,
  PostPoll,
  PostMood,
  PostPhotoFilter,
} from '../../../domain/types';
import { CURATED_GALLERY } from '../../../infrastructure/data/seed';
import { Card } from '../../../shared/components/Card';
import { Avatar } from '../../../shared/components/Avatar';
import { Tooltip } from '../../../shared/components/Tooltip';
import { SecurityFields } from '../../../shared/components/SecurityFields';
import { getCsrfToken, validateSecureForm, sanitizeText, sanitizeUrl } from '../../../infrastructure/security/security';
import { readValidatedImageDataUrl } from '../../../infrastructure/security/fileValidation';
import { useGuardedSubmit } from '../../../application/hooks/requestGuard';
import { FRIEND_CIRCLES, normalizeThreadParts } from '../../../domain/rules/socialFeatures';
import { PHOTO_FILTERS, POST_MOODS, getPhotoFilterCss } from '../../../domain/rules/socialExpansion';

export interface CreatePostExtra {
  threadParts?: string[];
  circleFilter?: FriendCircle;
  images?: string[];
  photoFilter?: PostPhotoFilter;
  mood?: PostMood;
  postKind?: 'standard' | 'journal';
  articleTitle?: string;
}

interface CreatePostProps {
  currentUser: User;
  onAddPost: (
    content: string,
    visibility: PostVisibility,
    image?: string,
    poll?: PostPoll,
    extra?: CreatePostExtra
  ) => void;
  onSecurityAlert: (msg: string) => void;
}

const visibilityOptions: { value: PostVisibility; label: string; icon: string }[] = [
  { value: 'Public', label: 'Público', icon: 'fas fa-globe-americas' },
  { value: 'Friends', label: 'Amigos', icon: 'fas fa-user-group' },
  { value: 'Private', label: 'Só eu', icon: 'fas fa-lock' },
];

export const CreatePost: React.FC<CreatePostProps> = ({
  currentUser,
  onAddPost,
  onSecurityAlert,
}) => {
  const [postContent, setPostContent] = useState('');
  const [visibility, setVisibility] = useState<PostVisibility>('Public');
  const [images, setImages] = useState<string[]>([]);
  const [photoFilter, setPhotoFilter] = useState<PostPhotoFilter>('original');
  const [mood, setMood] = useState<PostMood | ''>('');
  const [showMoodPicker, setShowMoodPicker] = useState(false);
  const [showJournalBuilder, setShowJournalBuilder] = useState(false);
  const [articleTitle, setArticleTitle] = useState('');
  const [showPhotoPicker, setShowPhotoPicker] = useState(false);
  const [showPollBuilder, setShowPollBuilder] = useState(false);
  const [pollQuestion, setPollQuestion] = useState('');
  const [pollOptions, setPollOptions] = useState<string[]>(['', '']);
  const [showThreadBuilder, setShowThreadBuilder] = useState(false);
  const [threadParts, setThreadParts] = useState<string[]>(['']);
  const [circleFilter, setCircleFilter] = useState<FriendCircle | ''>('');
  const [imageUrlInput, setImageUrlInput] = useState('');
  const [isVisibilitySelectorOpen, setIsVisibilitySelectorOpen] = useState(false);
  const [honeypot, setHoneypot] = useState('');
  const selectorRef = useRef<HTMLDivElement>(null);

  const csrfToken = getCsrfToken();
  const guardedSubmit = useGuardedSubmit(600);
  const selectedOption = visibilityOptions.find((o) => o.value === visibility) || visibilityOptions[0];

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (selectorRef.current && !selectorRef.current.contains(event.target as Node)) {
        setIsVisibilitySelectorOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const appendImageSafely = (url: string) => {
    setImages((prev) => {
      if (prev.includes(url)) return prev;
      if (prev.length >= 4) return [...prev.slice(1), url];
      return [...prev, url];
    });
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const result = await readValidatedImageDataUrl(file);
    if (result.dataUrl) {
      appendImageSafely(result.dataUrl);
      setShowPhotoPicker(false);
    } else if (result.reason) {
      onSecurityAlert(result.reason);
    }
  };

  const handleApplyImageUrl = () => {
    const safe = sanitizeUrl(imageUrlInput);
    if (!safe) {
      onSecurityAlert('URL de imagem inválida ou bloqueada por segurança.');
      return;
    }
    appendImageSafely(safe);
    setImageUrlInput('');
    setShowPhotoPicker(false);
  };

  const handlePost = (e: React.FormEvent) => {
    e.preventDefault();
    const filledPollOptions = pollOptions.map((o) => o.trim()).filter(Boolean);
    const hasValidPoll = showPollBuilder && pollQuestion.trim().length > 0 && filledPollOptions.length >= 2;

    const filledThreadParts = showThreadBuilder ? normalizeThreadParts(threadParts) : [];
    const hasImages = images.length > 0;

    if (!postContent.trim() && !hasImages && !hasValidPoll) return;

    const check = validateSecureForm({
      values: [postContent, articleTitle, ...images, pollQuestion, ...filledPollOptions, ...filledThreadParts],
      csrfToken,
      honeypotValue: honeypot,
    });
    if (!check.valid) {
      onSecurityAlert(check.reason || 'Publicação bloqueada por segurança.');
      return;
    }

    const safeText =
      sanitizeText(postContent) || (hasValidPoll ? 'Nova enquete aberta para votação!' : 'Nova foto compartilhada');
    const safeImages = images.map((img) => sanitizeUrl(img)).filter(Boolean);
    const safeImage = safeImages[0];
    const safeArticleTitle = showJournalBuilder ? sanitizeText(articleTitle).slice(0, 120) : '';
    const safeThreads = filledThreadParts.map((t) => sanitizeText(t)).filter(Boolean);
    const pollPayload: PostPoll | undefined = hasValidPoll
      ? {
          question: sanitizeText(pollQuestion),
          options: filledPollOptions.slice(0, 4).map((opt, idx) => ({
            id: `opt-${Date.now()}-${idx}`,
            label: sanitizeText(opt),
            votes: [],
          })),
        }
      : undefined;

    guardedSubmit(
      'create_post',
      `${safeText}|${visibility}|${safeImages.join(',')}|${pollPayload?.question || ''}|${safeThreads.join('|')}|${safeArticleTitle}`,
      () => {
        onAddPost(safeText, visibility, safeImage || undefined, pollPayload, {
          threadParts: safeThreads.length > 0 ? safeThreads : undefined,
          circleFilter: visibility === 'Friends' && circleFilter ? circleFilter : undefined,
          images: safeImages.length > 1 ? safeImages : undefined,
          photoFilter: safeImages.length > 0 && photoFilter !== 'original' ? photoFilter : undefined,
          mood: mood || undefined,
          postKind: showJournalBuilder && safeArticleTitle ? 'journal' : undefined,
          articleTitle: safeArticleTitle || undefined,
        });
        setPostContent('');
        setVisibility('Public');
        setCircleFilter('');
        setImages([]);
        setPhotoFilter('original');
        setMood('');
        setShowMoodPicker(false);
        setShowJournalBuilder(false);
        setArticleTitle('');
        setShowPhotoPicker(false);
        setShowPollBuilder(false);
        setShowThreadBuilder(false);
        setThreadParts(['']);
        setPollQuestion('');
        setPollOptions(['', '']);
      },
      () => onSecurityAlert('Publicação duplicada ignorada. Aguarde um instante antes de enviar novamente.')
    );
  };

  const filledPollCount = pollOptions.filter((o) => o.trim()).length;
  const canSubmit =
    Boolean(postContent.trim()) ||
    images.length > 0 ||
    (showPollBuilder && Boolean(pollQuestion.trim()) && filledPollCount >= 2);

  return (
    <Card>
      <form onSubmit={handlePost} autoComplete="off">
        <SecurityFields csrfToken={csrfToken} honeypot={honeypot} onHoneypotChange={setHoneypot} />

        <div className="flex items-start gap-3">
          <Avatar src={currentUser.avatar} alt={currentUser.name} size="md" bgClass={currentUser.avatarBg} />
          <div className="flex-1 min-w-0">
            {showJournalBuilder && (
              <input
                type="text"
                autoComplete="off"
                maxLength={120}
                value={articleTitle}
                onChange={(e) => setArticleTitle(e.target.value)}
                placeholder="Título do Diário / Artigo (estilo Tumblr · LiveJournal)..."
                className="w-full mb-2 bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/70 rounded-xl px-3.5 py-2 text-sm font-display font-bold text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-500/30"
              />
            )}
            <textarea
              value={postContent}
              autoComplete="off"
              onChange={(e) => setPostContent(e.target.value)}
              placeholder={
                showJournalBuilder
                  ? 'Escreva seu relato, diário ou crônica criativa com liberdade...'
                  : `No que você está pensando, ${currentUser.name.split(' ')[0]}? Ex.: "Passeio no parque hoje #fotografia #natureza"`
              }
              className="w-full bg-slate-100/90 dark:bg-slate-800/90 neu-inset rounded-xl p-3.5 text-sm text-slate-800 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 border border-transparent focus:bg-white dark:focus:bg-slate-950 focus:border-blue-400 focus:ring-2 focus:ring-blue-500/20 focus:outline-none resize-none transition-all"
              rows={showJournalBuilder ? 5 : 3}
            />
            <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-1.5">
              Dica: adicione #hashtags, até 4 fotos com filtros, humor do momento ou crie um fio/diário.
            </p>
          </div>
        </div>

        {images.length > 0 && (
          <div className="mt-3 space-y-2.5">
            <div className={`grid gap-2 ${images.length === 1 ? 'grid-cols-1' : 'grid-cols-2'}`}>
              {images.map((imgUrl, idx) => (
                <div key={`${imgUrl}-${idx}`} className="relative rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 max-h-56">
                  <img
                    src={imgUrl}
                    alt={`Prévia ${idx + 1}`}
                    referrerPolicy="no-referrer"
                    className={`w-full h-44 object-cover ${getPhotoFilterCss(photoFilter)}`}
                  />
                  <button
                    type="button"
                    onClick={() => setImages((prev) => prev.filter((_, i) => i !== idx))}
                    className="absolute top-2 right-2 px-2 py-1 rounded-lg bg-slate-900/75 text-white text-[11px] font-semibold hover:bg-slate-900"
                  >
                    <i className="fas fa-xmark mr-1"></i>Remover
                  </button>
                </div>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mr-1">
                Filtro (Instagram/Fotolog):
              </span>
              {PHOTO_FILTERS.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setPhotoFilter(f.id)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors ${
                    photoFilter === f.id
                      ? 'bg-slate-900 dark:bg-blue-600 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {showMoodPicker && (
          <div className="mt-3 p-3 rounded-xl bg-slate-50/90 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 animate-fade-in">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                Qualificador de Humor / Ação (Plurk · Peach · LiveJournal)
              </span>
              {mood && (
                <button
                  type="button"
                  onClick={() => setMood('')}
                  className="text-[11px] text-rose-500 font-semibold hover:underline"
                >
                  Limpar
                </button>
              )}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {POST_MOODS.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    setMood(mood === m.id ? '' : m.id);
                    setShowMoodPicker(false);
                  }}
                  className={`px-2.5 py-1 rounded-full text-xs font-semibold transition-colors ${
                    mood === m.id
                      ? 'bg-blue-600 text-white'
                      : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                  }`}
                >
                  {m.emoji} {m.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {showPhotoPicker && (
          <div className="mt-3 p-4 rounded-xl bg-slate-50/90 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 space-y-3 animate-fade-in">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                Adicionar até 4 fotos ({images.length}/4 selecionadas)
              </p>
              <label className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer">
                <i className="fas fa-upload mr-1"></i>Enviar do dispositivo
                <input type="file" accept="image/png,image/jpeg,image/webp,image/gif" onChange={handleFileUpload} className="hidden" />
              </label>
            </div>

            <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
              {CURATED_GALLERY.map((item) => {
                const selected = images.includes(item.url);
                return (
                  <button
                    type="button"
                    key={item.url}
                    onClick={() => {
                      appendImageSafely(item.url);
                    }}
                    className={`aspect-square rounded-lg overflow-hidden border-2 transition-colors ${
                      selected ? 'border-blue-600 ring-2 ring-blue-500/30' : 'border-slate-200 dark:border-slate-700 hover:border-blue-500'
                    }`}
                    title={item.label}
                  >
                    <img src={item.url} alt={item.label} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                  </button>
                );
              })}
            </div>

            <div className="flex gap-2">
              <input
                type="url"
                autoComplete="off"
                value={imageUrlInput}
                onChange={(e) => setImageUrlInput(e.target.value)}
                placeholder="Ou cole uma URL segura (https://...)..."
                className="flex-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-1.5 text-xs text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              <button
                type="button"
                onClick={handleApplyImageUrl}
                disabled={!imageUrlInput.trim()}
                className="px-3 py-1.5 rounded-lg bg-slate-800 dark:bg-slate-700 text-white text-xs font-semibold hover:bg-slate-900 disabled:opacity-40"
              >
                Usar URL
              </button>
            </div>
          </div>
        )}

        {showPollBuilder && (
          <div className="mt-3 p-4 rounded-xl bg-slate-50/90 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 space-y-2.5 animate-fade-in">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                <i className="fas fa-square-poll-horizontal text-blue-600 dark:text-blue-400 mr-1.5"></i>
                Criar enquete rápida
              </p>
              <button
                type="button"
                onClick={() => setShowPollBuilder(false)}
                className="text-xs text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                Fechar
              </button>
            </div>

            <input
              type="text"
              autoComplete="off"
              value={pollQuestion}
              onChange={(e) => setPollQuestion(e.target.value)}
              placeholder="Pergunta da enquete (ex: Qual filme ver no fim de semana?)"
              maxLength={140}
              className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />

            <div className="space-y-2">
              {pollOptions.map((opt, idx) => (
                <div key={idx} className="flex items-center gap-2">
                  <input
                    type="text"
                    autoComplete="off"
                    value={opt}
                    onChange={(e) =>
                      setPollOptions((prev) => prev.map((v, i) => (i === idx ? e.target.value : v)))
                    }
                    placeholder={`Opção ${idx + 1}`}
                    maxLength={80}
                    className="flex-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-1.5 text-xs text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                  {pollOptions.length > 2 && (
                    <button
                      type="button"
                      onClick={() => setPollOptions((prev) => prev.filter((_, i) => i !== idx))}
                      className="text-slate-400 hover:text-rose-500 px-1.5"
                      aria-label="Remover opção"
                    >
                      <i className="fas fa-xmark text-xs"></i>
                    </button>
                  )}
                </div>
              ))}
            </div>

            {pollOptions.length < 4 && (
              <button
                type="button"
                onClick={() => setPollOptions((prev) => [...prev, ''])}
                className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline"
              >
                <i className="fas fa-plus mr-1"></i>Adicionar opção
              </button>
            )}
          </div>
        )}

        {showThreadBuilder && (
          <div className="mt-3 p-4 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 space-y-2.5 animate-fade-in">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                <i className="fas fa-bars-staggered text-sky-600 mr-1.5"></i>
                Fio / Thread encadeada (X · Threads · Bluesky)
              </span>
              <button
                type="button"
                onClick={() => setShowThreadBuilder(false)}
                className="text-xs text-slate-400 hover:text-rose-500"
              >
                Remover
              </button>
            </div>
            {threadParts.map((part, idx) => (
              <div key={idx} className="flex items-start gap-2">
                <span className="mt-2 text-[11px] font-mono font-bold text-slate-400 w-7 shrink-0">
                  {idx + 2}/{threadParts.length + 1}
                </span>
                <textarea
                  autoComplete="off"
                  rows={2}
                  maxLength={280}
                  value={part}
                  onChange={(e) =>
                    setThreadParts((prev) => prev.map((v, i) => (i === idx ? e.target.value : v)))
                  }
                  placeholder={`Continuação do fio (parte ${idx + 2})...`}
                  className="flex-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-1.5 text-xs text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
                />
                {threadParts.length > 1 && (
                  <button
                    type="button"
                    onClick={() => setThreadParts((prev) => prev.filter((_, i) => i !== idx))}
                    aria-label="Remover parte do fio"
                    className="mt-1.5 text-slate-400 hover:text-rose-500 px-1"
                  >
                    <i className="fas fa-xmark text-xs"></i>
                  </button>
                )}
              </div>
            ))}
            {threadParts.length < 3 && (
              <button
                type="button"
                onClick={() => setThreadParts((prev) => [...prev, ''])}
                className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline"
              >
                <i className="fas fa-plus mr-1"></i>Adicionar continuação ao fio
              </button>
            )}
          </div>
        )}

        {visibility === 'Friends' && (
          <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
            <span className="text-slate-500 dark:text-slate-400 font-semibold">
              Círculo (Google+):
            </span>
            <select
              aria-label="Filtrar público por círculo de amigos"
              value={circleFilter}
              onChange={(e) => setCircleFilter(e.target.value as FriendCircle | '')}
              className="bg-slate-100 dark:bg-slate-800 rounded-lg px-2.5 py-1 text-xs text-slate-700 dark:text-slate-200"
            >
              <option value="">Todos os amigos</option>
              {FRIEND_CIRCLES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
        )}

        <div className="flex flex-wrap justify-between items-center gap-2.5 mt-4 pt-3 border-t border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-2 flex-wrap">
            <Tooltip content="Anexar até 4 fotos (Carrossel + Filtros)">
              <button
                type="button"
                onClick={() => setShowPhotoPicker((prev) => !prev)}
                className={`flex items-center gap-1.5 text-xs font-semibold px-3 py-2 rounded-xl transition-colors ${
                  showPhotoPicker || images.length > 0
                    ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                <i className="fas fa-images"></i>
                <span>Foto{images.length > 0 ? ` (${images.length})` : ''}</span>
              </button>
            </Tooltip>

            <Tooltip content="Adicionar humor ou atividade (Plurk / Peach / LiveJournal)">
              <button
                type="button"
                onClick={() => setShowMoodPicker((prev) => !prev)}
                className={`flex items-center gap-1.5 text-xs font-semibold px-3 py-2 rounded-xl transition-colors ${
                  showMoodPicker || mood
                    ? 'bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                <i className="far fa-face-laugh"></i>
                <span>{mood ? POST_MOODS.find((m) => m.id === mood)?.emoji : 'Humor'}</span>
              </button>
            </Tooltip>

            <Tooltip content="Escrever Diário ou Artigo (Tumblr / LiveJournal / Spaces)">
              <button
                type="button"
                onClick={() => setShowJournalBuilder((prev) => !prev)}
                className={`flex items-center gap-1.5 text-xs font-semibold px-3 py-2 rounded-xl transition-colors ${
                  showJournalBuilder
                    ? 'bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                <i className="fas fa-book-open"></i>
                <span>Diário</span>
              </button>
            </Tooltip>

            <Tooltip content="Adicionar enquete com votação ao vivo">
              <button
                type="button"
                onClick={() => setShowPollBuilder((prev) => !prev)}
                className={`flex items-center gap-1.5 text-xs font-semibold px-3 py-2 rounded-xl transition-colors ${
                  showPollBuilder
                    ? 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                <i className="fas fa-square-poll-horizontal"></i>
                <span>Enquete</span>
              </button>
            </Tooltip>

            <Tooltip content="Criar publicação em fio encadeado (estilo X / Threads)">
              <button
                type="button"
                onClick={() => setShowThreadBuilder((prev) => !prev)}
                className={`flex items-center gap-1.5 text-xs font-semibold px-3 py-2 rounded-xl transition-colors ${
                  showThreadBuilder
                    ? 'bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                <i className="fas fa-bars-staggered"></i>
                <span>Fio</span>
              </button>
            </Tooltip>

            <div className="relative" ref={selectorRef}>
              <Tooltip content="Definir quem pode ver esta publicação">
                <button
                  type="button"
                  onClick={() => setIsVisibilitySelectorOpen((prev) => !prev)}
                  className="flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-xl px-3 py-2 transition-colors"
                >
                  <i className={selectedOption.icon}></i>
                  <span>{selectedOption.label}</span>
                  <i className="fas fa-chevron-down text-[10px]"></i>
                </button>
              </Tooltip>
              {isVisibilitySelectorOpen && (
                <div className="absolute left-0 bottom-full mb-2 w-40 glass-surface rounded-xl shadow-xl py-1 z-20 animate-fade-in">
                  {visibilityOptions.map((option) => (
                    <button
                      type="button"
                      key={option.value}
                      onClick={() => {
                        setVisibility(option.value);
                        setIsVisibilitySelectorOpen(false);
                      }}
                      className={`w-full text-left flex items-center gap-2.5 px-3.5 py-2 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 ${
                        visibility === option.value
                          ? 'text-blue-600 dark:text-blue-400 bg-blue-50/50 dark:bg-blue-950/40'
                          : 'text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      <i className={`${option.icon} w-4 text-center`}></i>
                      <span>{option.label}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          <button
            type="submit"
            className="bg-gradient-to-r from-blue-600 to-indigo-600 text-white text-sm font-semibold py-2 px-5 rounded-xl clay-tile hover:brightness-110 disabled:opacity-40 disabled:cursor-not-allowed transition-all"
            disabled={!canSubmit}
          >
            <i className="fas fa-paper-plane mr-1.5 text-xs"></i>
            Publicar
          </button>
        </div>
      </form>
    </Card>
  );
};
