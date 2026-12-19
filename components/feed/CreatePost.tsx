import React, { useState, useRef, useEffect } from 'react';
import type { User, PostVisibility, PostPoll } from '../../types';
import { CURATED_GALLERY } from '../../constants';
import { Card } from '../ui/Card';
import { Avatar } from '../ui/Avatar';
import { Tooltip } from '../ui/Tooltip';
import { SecurityFields } from '../ui/SecurityFields';
import { getCsrfToken, validateSecureForm, sanitizeText, sanitizeUrl } from '../../utils/security';
import { useGuardedSubmit } from '../../utils/requestGuard';

interface CreatePostProps {
  currentUser: User;
  onAddPost: (content: string, visibility: PostVisibility, image?: string, poll?: PostPoll) => void;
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
  const [image, setImage] = useState<string>('');
  const [showPhotoPicker, setShowPhotoPicker] = useState(false);
  const [showPollBuilder, setShowPollBuilder] = useState(false);
  const [pollQuestion, setPollQuestion] = useState('');
  const [pollOptions, setPollOptions] = useState<string[]>(['', '']);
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

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/') || file.type === 'image/svg+xml') {
      onSecurityAlert('Selecione apenas imagens JPG, PNG, GIF ou WEBP.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        const safe = sanitizeUrl(reader.result);
        if (safe) {
          setImage(safe);
          setShowPhotoPicker(false);
        }
      }
    };
    reader.readAsDataURL(file);
  };

  const handleApplyImageUrl = () => {
    const safe = sanitizeUrl(imageUrlInput);
    if (!safe) {
      onSecurityAlert('URL de imagem inválida ou bloqueada por segurança.');
      return;
    }
    setImage(safe);
    setImageUrlInput('');
    setShowPhotoPicker(false);
  };

  const handlePost = (e: React.FormEvent) => {
    e.preventDefault();
    const filledPollOptions = pollOptions.map((o) => o.trim()).filter(Boolean);
    const hasValidPoll = showPollBuilder && pollQuestion.trim().length > 0 && filledPollOptions.length >= 2;

    if (!postContent.trim() && !image && !hasValidPoll) return;

    const check = validateSecureForm({
      values: [postContent, image, pollQuestion, ...filledPollOptions],
      csrfToken,
      honeypotValue: honeypot,
    });
    if (!check.valid) {
      onSecurityAlert(check.reason || 'Publicação bloqueada por segurança.');
      return;
    }

    const safeText =
      sanitizeText(postContent) || (hasValidPoll ? 'Nova enquete aberta para votação!' : 'Nova foto compartilhada');
    const safeImage = image ? sanitizeUrl(image) : undefined;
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
      `${safeText}|${visibility}|${safeImage || ''}|${pollPayload?.question || ''}`,
      () => {
        onAddPost(safeText, visibility, safeImage || undefined, pollPayload);
        setPostContent('');
        setVisibility('Public');
        setImage('');
        setShowPhotoPicker(false);
        setShowPollBuilder(false);
        setPollQuestion('');
        setPollOptions(['', '']);
      },
      () => onSecurityAlert('Publicação duplicada ignorada. Aguarde um instante antes de enviar novamente.')
    );
  };

  const filledPollCount = pollOptions.filter((o) => o.trim()).length;
  const canSubmit =
    Boolean(postContent.trim()) ||
    Boolean(image) ||
    (showPollBuilder && Boolean(pollQuestion.trim()) && filledPollCount >= 2);

  return (
    <Card>
      <form onSubmit={handlePost} autoComplete="off">
        <SecurityFields csrfToken={csrfToken} honeypot={honeypot} onHoneypotChange={setHoneypot} />

        <div className="flex items-start gap-3">
          <Avatar src={currentUser.avatar} alt={currentUser.name} size="md" bgClass={currentUser.avatarBg} />
          <div className="flex-1 min-w-0">
            <textarea
              value={postContent}
              autoComplete="off"
              onChange={(e) => setPostContent(e.target.value)}
              placeholder={`No que você está pensando, ${currentUser.name.split(' ')[0]}? Ex.: "Passeio no parque hoje #fotografia #natureza"`}
              className="w-full bg-slate-100/90 dark:bg-slate-800/90 neu-inset rounded-xl p-3.5 text-sm text-slate-800 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 border border-transparent focus:bg-white dark:focus:bg-slate-950 focus:border-blue-400 focus:ring-2 focus:ring-blue-500/20 focus:outline-none resize-none transition-all"
              rows={3}
            />
            <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-1.5">
              Dica: adicione #hashtags, anexe uma foto ou crie uma enquete interativa abaixo.
            </p>
          </div>
        </div>

        {image && (
          <div className="mt-3 relative rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 max-h-72">
            <img src={image} alt="Prévia da imagem" referrerPolicy="no-referrer" className="w-full h-full max-h-72 object-cover" />
            <button
              type="button"
              onClick={() => setImage('')}
              className="absolute top-2.5 right-2.5 px-2.5 py-1 rounded-lg bg-slate-900/75 text-white text-xs font-semibold hover:bg-slate-900"
            >
              <i className="fas fa-xmark mr-1"></i>Remover
            </button>
          </div>
        )}

        {showPhotoPicker && (
          <div className="mt-3 p-4 rounded-xl bg-slate-50/90 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 space-y-3 animate-fade-in">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">Adicionar foto à publicação</p>
              <label className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer">
                <i className="fas fa-upload mr-1"></i>Enviar do dispositivo
                <input type="file" accept="image/png,image/jpeg,image/webp,image/gif" onChange={handleFileUpload} className="hidden" />
              </label>
            </div>

            <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
              {CURATED_GALLERY.map((item) => (
                <button
                  type="button"
                  key={item.url}
                  onClick={() => {
                    setImage(item.url);
                    setShowPhotoPicker(false);
                  }}
                  className="aspect-square rounded-lg overflow-hidden border border-slate-200 dark:border-slate-700 hover:border-blue-500 transition-colors"
                  title={item.label}
                >
                  <img src={item.url} alt={item.label} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                </button>
              ))}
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

        <div className="flex flex-wrap justify-between items-center gap-2.5 mt-4 pt-3 border-t border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-2 flex-wrap">
            <Tooltip content="Anexar foto da galeria ou do dispositivo">
              <button
                type="button"
                onClick={() => setShowPhotoPicker((prev) => !prev)}
                className={`flex items-center gap-1.5 text-xs font-semibold px-3 py-2 rounded-xl transition-colors ${
                  showPhotoPicker || image
                    ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                <i className="fas fa-image"></i>
                <span>Foto</span>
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
