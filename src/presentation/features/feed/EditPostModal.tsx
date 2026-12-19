import React, { useState, useEffect } from 'react';
import type { Post, PostVisibility } from '../../../domain/types';
import { Card } from '../../../shared/components/Card';
import { SecurityFields } from '../../../shared/components/SecurityFields';
import { getCsrfToken, validateSecureForm, sanitizeText } from '../../../infrastructure/security/security';

interface EditPostModalProps {
  post: Post;
  onClose: () => void;
  onSave: (updates: { content: string; visibility: PostVisibility }) => void;
  onSecurityAlert: (msg: string) => void;
}

const visibilityOptions: { value: PostVisibility; label: string; icon: string }[] = [
  { value: 'Public', label: 'Público', icon: 'fas fa-globe-americas' },
  { value: 'Friends', label: 'Amigos', icon: 'fas fa-user-friends' },
  { value: 'Private', label: 'Só eu', icon: 'fas fa-lock' },
];

export const EditPostModal: React.FC<EditPostModalProps> = ({
  post,
  onClose,
  onSave,
  onSecurityAlert,
}) => {
  const [content, setContent] = useState(post.content);
  const [visibility, setVisibility] = useState<PostVisibility>(post.visibility);
  const [honeypot, setHoneypot] = useState('');
  const csrfToken = getCsrfToken();

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!content.trim()) return;

    const check = validateSecureForm({
      values: [content],
      csrfToken,
      honeypotValue: honeypot,
    });
    if (!check.valid) {
      onSecurityAlert(check.reason || 'Alteração bloqueada por segurança.');
      return;
    }

    const safeContent = sanitizeText(content);
    if (!safeContent) return;
    onSave({ content: safeContent, visibility });
  };

  return (
    <div
      className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm z-50 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <Card className="w-full max-w-lg animate-fade-in">
        <div onClick={(e) => e.stopPropagation()}>
          <form onSubmit={handleSubmit} autoComplete="off">
            <SecurityFields csrfToken={csrfToken} honeypot={honeypot} onHoneypotChange={setHoneypot} />

            <div className="flex justify-between items-center mb-5">
              <h2 className="text-xl font-display font-bold text-slate-900 dark:text-slate-100">
                Editar publicação
              </h2>
              <button
                type="button"
                onClick={onClose}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1"
                aria-label="Fechar modal"
              >
                <i className="fas fa-times text-lg"></i>
              </button>
            </div>
            <textarea
              value={content}
              autoComplete="off"
              onChange={(e) => setContent(e.target.value)}
              className="w-full bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-xl p-3.5 text-sm text-slate-800 dark:text-slate-100 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 focus:outline-none resize-none"
              rows={6}
              autoFocus
            />
            <div className="mt-4">
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-2">
                Visibilidade
              </label>
              <div className="flex flex-wrap gap-2">
                {visibilityOptions.map((option) => (
                  <button
                    type="button"
                    key={option.value}
                    onClick={() => setVisibility(option.value)}
                    className={`flex items-center gap-2 text-xs font-semibold rounded-xl px-3.5 py-2 border transition-colors ${
                      visibility === option.value
                        ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300'
                        : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    <i className={option.icon}></i>
                    <span>{option.label}</span>
                  </button>
                ))}
              </div>
            </div>
            <div className="mt-6 flex justify-end gap-2.5">
              <button
                type="button"
                onClick={onClose}
                className="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-sm font-semibold px-4 py-2 rounded-xl hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="bg-blue-600 text-white text-sm font-semibold px-5 py-2 rounded-xl hover:bg-blue-700 disabled:bg-blue-300 transition-colors"
                disabled={!content.trim()}
              >
                Salvar Alterações
              </button>
            </div>
          </form>
        </div>
      </Card>
    </div>
  );
};
