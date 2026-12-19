import React, { useState, useEffect } from 'react';
import type { Story, User } from '../../../domain/types';
import type { View } from '../../../domain/navigation';
import { CURATED_GALLERY } from '../../../infrastructure/data/seed';
import { Card } from '../../../shared/components/Card';
import { Avatar } from '../../../shared/components/Avatar';
import { SecurityFields } from '../../../shared/components/SecurityFields';
import { getCsrfToken, validateSecureForm, sanitizeText } from '../../../infrastructure/security/security';
import { readValidatedImageDataUrl } from '../../../infrastructure/security/fileValidation';
import { useGuardedSubmit } from '../../../application/hooks/requestGuard';

interface StoriesProps {
  stories: Story[];
  users: User[];
  currentUser: User;
  onAddStory: (story: { caption: string; imageUrl?: string; bgGradient?: string }) => void;
  onReplyStory: (recipientId: string, text: string) => void;
  onNavigate: (view: View) => void;
  onSecurityAlert: (msg: string) => void;
}

const STORY_GRADIENTS = [
  { id: 'ocean', label: 'Oceano', className: 'from-blue-600 via-indigo-600 to-slate-900' },
  { id: 'sunset', label: 'Pôr do Sol', className: 'from-amber-500 via-rose-500 to-purple-700' },
  { id: 'forest', label: 'Serra', className: 'from-emerald-600 via-teal-600 to-slate-800' },
  { id: 'graphite', label: 'Minimal', className: 'from-slate-800 via-slate-900 to-black' },
];

export const Stories: React.FC<StoriesProps> = ({
  stories,
  users,
  currentUser,
  onAddStory,
  onReplyStory,
  onNavigate,
  onSecurityAlert,
}) => {
  const [viewingIndex, setViewingIndex] = useState<number | null>(null);
  const [replyText, setReplyText] = useState('');
  const [replyHoneypot, setReplyHoneypot] = useState('');
  const [isCreating, setIsCreating] = useState(false);
  const [newCaption, setNewCaption] = useState('');
  const [createHoneypot, setCreateHoneypot] = useState('');
  const [selectedImage, setSelectedImage] = useState<string>('');
  const [selectedGradient, setSelectedGradient] = useState<string>(STORY_GRADIENTS[0].className);

  const csrfToken = getCsrfToken();
  const guardedSubmit = useGuardedSubmit(600);

  const activeStory = viewingIndex !== null ? stories[viewingIndex] : null;
  const activeAuthor = activeStory ? users.find((u) => u.id === activeStory.authorId) : null;

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (viewingIndex !== null) {
        if (e.key === 'Escape') setViewingIndex(null);
        if (e.key === 'ArrowRight' && viewingIndex < stories.length - 1) setViewingIndex(viewingIndex + 1);
        if (e.key === 'ArrowLeft' && viewingIndex > 0) setViewingIndex(viewingIndex - 1);
      } else if (isCreating && e.key === 'Escape') {
        setIsCreating(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [viewingIndex, isCreating, stories.length]);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const result = await readValidatedImageDataUrl(file);
    if (result.dataUrl) {
      setSelectedImage(result.dataUrl);
    } else if (result.reason) {
      onSecurityAlert(result.reason);
    }
  };

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCaption.trim() && !selectedImage) return;

    const check = validateSecureForm({
      values: [newCaption, selectedImage],
      csrfToken,
      honeypotValue: createHoneypot,
    });
    if (!check.valid) {
      onSecurityAlert(check.reason || 'Story bloqueado por segurança.');
      return;
    }

    const safeCaption = sanitizeText(newCaption) || 'Novo momento compartilhado';
    guardedSubmit(
      'create_story',
      `${safeCaption}|${selectedImage}`,
      () => {
        onAddStory({
          caption: safeCaption,
          imageUrl: selectedImage || undefined,
          bgGradient: selectedImage ? undefined : selectedGradient,
        });
        setNewCaption('');
        setSelectedImage('');
        setIsCreating(false);
      },
      () => onSecurityAlert('Envio duplicado de story evitado.')
    );
  };

  const handleReplySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeStory || !replyText.trim()) return;

    const check = validateSecureForm({
      values: [replyText],
      csrfToken,
      honeypotValue: replyHoneypot,
    });
    if (!check.valid) {
      onSecurityAlert(check.reason || 'Resposta bloqueada por segurança.');
      return;
    }

    const safeReply = sanitizeText(replyText);
    if (!safeReply) return;

    guardedSubmit(
      'reply_story',
      `${activeStory.id}|${safeReply}`,
      () => {
        onReplyStory(activeStory.authorId, `Respondeu ao seu story: "${safeReply}"`);
        setReplyText('');
        setViewingIndex(null);
      },
      () => onSecurityAlert('Resposta duplicada evitada.')
    );
  };

  return (
    <>
      <Card className="p-4">
        <div className="flex items-baseline justify-between mb-3">
          <h2 className="text-sm font-display font-bold text-slate-900 dark:text-slate-100">Stories</h2>
          <span className="text-xs text-slate-400">Clique para visualizar ou publicar um momento</span>
        </div>

        <div className="flex gap-3 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => setIsCreating(true)}
            className="shrink-0 w-28 h-44 rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:border-blue-400 transition-colors flex flex-col relative group text-center"
          >
            <div className="h-28 w-full bg-gradient-to-br from-slate-200 to-slate-100 dark:from-slate-800 dark:to-slate-900 flex items-center justify-center overflow-hidden">
              <Avatar src={currentUser.avatar} alt={currentUser.name} size="md" bgClass={currentUser.avatarBg} />
            </div>
            <div className="w-8 h-8 rounded-full bg-blue-600 text-white flex items-center justify-center border-2 border-white dark:border-slate-900 absolute top-24 left-1/2 -translate-x-1/2 group-hover:scale-105 transition-transform">
              <i className="fas fa-plus text-xs"></i>
            </div>
            <div className="flex-1 flex items-end justify-center pb-2.5 px-2 bg-white dark:bg-slate-900">
              <span className="font-semibold text-slate-800 dark:text-slate-100 text-xs leading-tight">Criar Story</span>
            </div>
          </button>

          {stories.map((story, idx) => {
            const author = users.find((user) => user.id === story.authorId);
            if (!author) return null;
            return (
              <button
                type="button"
                key={story.id}
                onClick={() => setViewingIndex(idx)}
                className="shrink-0 w-28 h-44 rounded-xl overflow-hidden relative cursor-pointer group text-left border border-slate-200/80 dark:border-slate-700"
              >
                {story.imageUrl ? (
                  <img
                    src={story.imageUrl}
                    alt={`Story de ${author.name}`}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                ) : (
                  <div className={`w-full h-full bg-gradient-to-br ${story.bgGradient || STORY_GRADIENTS[0].className} p-3 flex items-center justify-center`}>
                    <p className="text-white text-xs font-medium text-center line-clamp-4">{story.caption}</p>
                  </div>
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-transparent" />
                <div className="absolute top-2.5 left-2.5">
                  <Avatar src={author.avatar} alt={author.name} size="xs" hasStory bgClass={author.avatarBg} />
                </div>
                <div className="absolute bottom-2.5 left-2.5 right-2.5">
                  <p className="text-white font-semibold text-xs truncate">{author.name.split(' ')[0]}</p>
                  <p className="text-white/75 text-[11px] font-mono">{story.timestamp}</p>
                </div>
              </button>
            );
          })}
        </div>
      </Card>

      {activeStory && activeAuthor && viewingIndex !== null && (
        <div
          className="fixed inset-0 bg-slate-950/90 z-50 flex items-center justify-center p-4 backdrop-blur-sm"
          onClick={() => setViewingIndex(null)}
        >
          <div
            className="relative w-full max-w-sm h-[80vh] max-h-[680px] rounded-2xl overflow-hidden bg-slate-900 shadow-2xl flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="absolute top-3 left-3 right-3 z-20 flex gap-1.5">
              {stories.map((s, i) => (
                <div key={s.id} className="h-1 flex-1 rounded-full bg-white/30 overflow-hidden">
                  <div className={`h-full bg-white transition-all duration-300 ${i <= viewingIndex ? 'w-full' : 'w-0'}`} />
                </div>
              ))}
            </div>

            <div className="absolute top-7 left-3 right-3 z-20 flex items-center justify-between">
              <button
                type="button"
                onClick={() => {
                  setViewingIndex(null);
                  onNavigate({ type: 'profile', userId: activeAuthor.id });
                }}
                className="flex items-center gap-2.5 text-left"
              >
                <Avatar src={activeAuthor.avatar} alt={activeAuthor.name} size="sm" bgClass={activeAuthor.avatarBg} />
                <div>
                  <p className="text-white font-semibold text-sm leading-tight">{activeAuthor.name}</p>
                  <p className="text-white/75 text-xs font-mono">{activeStory.timestamp}</p>
                </div>
              </button>
              <button
                type="button"
                onClick={() => setViewingIndex(null)}
                className="w-8 h-8 rounded-full bg-black/40 text-white hover:bg-black/60 flex items-center justify-center"
                aria-label="Fechar story"
              >
                <i className="fas fa-times"></i>
              </button>
            </div>

            <div className="relative flex-1 flex items-center justify-center">
              {activeStory.imageUrl ? (
                <img
                  src={activeStory.imageUrl}
                  alt={activeStory.caption}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className={`w-full h-full bg-gradient-to-br ${activeStory.bgGradient || STORY_GRADIENTS[0].className} flex items-center justify-center p-8`}>
                  <p className="text-white font-display text-2xl font-bold text-center leading-snug">
                    {activeStory.caption}
                  </p>
                </div>
              )}

              <div className="absolute inset-0 bg-gradient-to-b from-black/50 via-transparent to-black/80 pointer-events-none" />

              {viewingIndex > 0 && (
                <button
                  type="button"
                  onClick={() => setViewingIndex(viewingIndex - 1)}
                  className="absolute left-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-black/45 text-white hover:bg-black/70 flex items-center justify-center"
                  aria-label="Story anterior"
                >
                  <i className="fas fa-chevron-left text-sm"></i>
                </button>
              )}
              {viewingIndex < stories.length - 1 && (
                <button
                  type="button"
                  onClick={() => setViewingIndex(viewingIndex + 1)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-black/45 text-white hover:bg-black/70 flex items-center justify-center"
                  aria-label="Próximo story"
                >
                  <i className="fas fa-chevron-right text-sm"></i>
                </button>
              )}
            </div>

            <div className="absolute bottom-0 left-0 right-0 z-20 p-4 space-y-3">
              {activeStory.imageUrl && activeStory.caption && (
                <p className="text-white text-sm leading-relaxed drop-shadow">{activeStory.caption}</p>
              )}
              {activeAuthor.id !== currentUser.id && (
                <form onSubmit={handleReplySubmit} autoComplete="off" className="flex items-center gap-2">
                  <SecurityFields csrfToken={csrfToken} honeypot={replyHoneypot} onHoneypotChange={setReplyHoneypot} />
                  <input
                    type="text"
                    autoComplete="off"
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    placeholder={`Responder para ${activeAuthor.name.split(' ')[0]}...`}
                    className="flex-1 bg-white/15 backdrop-blur-md text-white placeholder-white/70 text-sm px-4 py-2 rounded-full border border-white/25 focus:outline-none focus:border-white"
                  />
                  <button
                    type="submit"
                    disabled={!replyText.trim()}
                    className="w-9 h-9 rounded-full bg-blue-600 text-white flex items-center justify-center hover:bg-blue-700 disabled:opacity-50"
                    aria-label="Enviar resposta"
                  >
                    <i className="fas fa-paper-plane text-xs"></i>
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      )}

      {isCreating && (
        <div
          className="fixed inset-0 bg-slate-950/60 z-50 flex items-center justify-center p-4 backdrop-blur-sm"
          onClick={() => setIsCreating(false)}
        >
          <div
            className="bg-white dark:bg-slate-900 rounded-2xl w-full max-w-md shadow-2xl border border-slate-200 dark:border-slate-700 overflow-hidden animate-fade-in"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <h2 className="text-lg font-display font-bold text-slate-900 dark:text-slate-100">Criar Story</h2>
              <button
                type="button"
                onClick={() => setIsCreating(false)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1"
                aria-label="Fechar modal"
              >
                <i className="fas fa-times text-lg"></i>
              </button>
            </div>

            <form onSubmit={handleCreateSubmit} autoComplete="off" className="p-6 space-y-4">
              <SecurityFields csrfToken={csrfToken} honeypot={createHoneypot} onHoneypotChange={setCreateHoneypot} />

              <div className="h-44 rounded-xl overflow-hidden relative border border-slate-200 dark:border-slate-700">
                {selectedImage ? (
                  <>
                    <img
                      src={selectedImage}
                      alt="Prévia do story"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => setSelectedImage('')}
                      className="absolute top-2 right-2 px-2.5 py-1 bg-black/60 text-white text-xs rounded-lg hover:bg-black/80"
                    >
                      Remover foto
                    </button>
                  </>
                ) : (
                  <div className={`w-full h-full bg-gradient-to-br ${selectedGradient} flex items-center justify-center p-5`}>
                    <p className="text-white font-display font-bold text-center text-lg">
                      {newCaption.trim() || 'Escreva algo para seu story...'}
                    </p>
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                  Legenda ou texto
                </label>
                <input
                  type="text"
                  autoComplete="off"
                  value={newCaption}
                  onChange={(e) => setNewCaption(e.target.value)}
                  placeholder='Ex.: "Café da manhã antes da trilha!"'
                  maxLength={140}
                  className="w-full bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2.5 text-sm text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              {!selectedImage && (
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">Fundo</label>
                  <div className="grid grid-cols-4 gap-2">
                    {STORY_GRADIENTS.map((g) => (
                      <button
                        type="button"
                        key={g.id}
                        onClick={() => setSelectedGradient(g.className)}
                        className={`h-9 rounded-lg bg-gradient-to-br ${g.className} ${
                          selectedGradient === g.className ? 'ring-2 ring-offset-2 ring-blue-600 dark:ring-offset-slate-900' : ''
                        }`}
                        title={g.label}
                        aria-label={`Fundo ${g.label}`}
                      />
                    ))}
                  </div>
                </div>
              )}

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">Ou escolha uma foto</label>
                  <label className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer">
                    Enviar arquivo
                    <input type="file" accept="image/png,image/jpeg,image/webp,image/gif" onChange={handleFileUpload} className="hidden" />
                  </label>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {CURATED_GALLERY.slice(0, 3).map((item) => (
                    <button
                      type="button"
                      key={item.url}
                      onClick={() => setSelectedImage(item.url)}
                      className={`h-14 rounded-lg overflow-hidden border-2 transition-colors ${
                        selectedImage === item.url ? 'border-blue-600' : 'border-transparent'
                      }`}
                    >
                      <img src={item.url} alt={item.label} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsCreating(false)}
                  className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-sm font-semibold hover:bg-slate-200 dark:hover:bg-slate-700"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={!newCaption.trim() && !selectedImage}
                  className="px-5 py-2 rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 disabled:opacity-50"
                >
                  Publicar Story
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
};
