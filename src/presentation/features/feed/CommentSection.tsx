import React, { useState } from 'react';
import type { Comment, User } from '../../../domain/types';
import { Avatar } from '../../../shared/components/Avatar';
import { LinkedText } from '../../../shared/components/LinkedText';
import { SecurityFields } from '../../../shared/components/SecurityFields';
import { getCsrfToken, validateSecureForm, sanitizeText } from '../../../infrastructure/security/security';
import { useGuardedSubmit } from '../../../application/hooks/requestGuard';
import type { View } from '../../../domain/navigation';

interface CommentSectionProps {
  comments: Comment[];
  users: User[];
  currentUser: User;
  onAddComment: (text: string) => void;
  onDeleteComment: (commentId: string) => void;
  onNavigate: (view: View) => void;
  onSecurityAlert: (msg: string) => void;
}

export const CommentSection: React.FC<CommentSectionProps> = ({
  comments,
  users,
  currentUser,
  onAddComment,
  onDeleteComment,
  onNavigate,
  onSecurityAlert,
}) => {
  const [newComment, setNewComment] = useState('');
  const [honeypot, setHoneypot] = useState('');
  const csrfToken = getCsrfToken();
  const guardedSubmit = useGuardedSubmit(500);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newComment.trim()) return;

    const check = validateSecureForm({
      values: [newComment],
      csrfToken,
      honeypotValue: honeypot,
    });
    if (!check.valid) {
      onSecurityAlert(check.reason || 'Comentário bloqueado por segurança.');
      return;
    }

    const safeText = sanitizeText(newComment);
    if (!safeText) return;

    guardedSubmit(
      'add_comment',
      safeText,
      () => {
        onAddComment(safeText);
        setNewComment('');
      },
      () => onSecurityAlert('Comentário duplicado evitado.')
    );
  };

  return (
    <div className="pt-3 space-y-4">
      {comments.length > 0 && (
        <div className="space-y-3">
          {comments.map((comment) => {
            const author = users.find((u) => u.id === comment.authorId);
            if (!author) return null;
            const isCurrentUserComment = comment.authorId === currentUser.id;
            return (
              <div key={comment.id} className="flex items-start gap-2.5">
                <button
                  type="button"
                  onClick={() => onNavigate({ type: 'profile', userId: author.id })}
                  className="shrink-0 mt-0.5"
                >
                  <Avatar src={author.avatar} alt={author.name} size="xs" bgClass={author.avatarBg} />
                </button>
                <div className="flex-1 min-w-0">
                  <div className="bg-slate-100 dark:bg-slate-800 rounded-2xl px-3.5 py-2.5 inline-block max-w-full">
                    <button
                      type="button"
                      onClick={() => onNavigate({ type: 'profile', userId: author.id })}
                      className="font-bold text-xs text-slate-900 dark:text-slate-100 hover:underline block mb-0.5"
                    >
                      {author.name}
                    </button>
                    <LinkedText
                      text={comment.text}
                      className="text-sm text-slate-700 dark:text-slate-300"
                      onHashtagClick={(tag) => onNavigate({ type: 'hashtag', tag })}
                    />
                  </div>
                  <div className="flex items-center gap-3 text-xs text-slate-400 mt-1 pl-3">
                    <span>{comment.timestamp}</span>
                    {isCurrentUserComment && (
                      <button
                        type="button"
                        onClick={() => onDeleteComment(comment.id)}
                        className="font-semibold hover:underline text-rose-500 dark:text-rose-400"
                      >
                        Excluir
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <form onSubmit={handleSubmit} autoComplete="off" className="flex items-center gap-2.5">
        <SecurityFields csrfToken={csrfToken} honeypot={honeypot} onHoneypotChange={setHoneypot} />
        <Avatar src={currentUser.avatar} alt={currentUser.name} size="xs" bgClass={currentUser.avatarBg} />
        <input
          type="text"
          autoComplete="off"
          value={newComment}
          onChange={(e) => setNewComment(e.target.value)}
          placeholder="Escreva um comentário..."
          className="flex-1 bg-slate-100 dark:bg-slate-800 rounded-xl px-3.5 py-2 text-sm text-slate-800 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 border border-transparent focus:bg-white dark:focus:bg-slate-950 focus:border-blue-400 focus:outline-none transition-colors"
        />
        <button
          type="submit"
          disabled={!newComment.trim()}
          className="px-3.5 py-2 rounded-xl bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 disabled:opacity-40 transition-colors shrink-0"
        >
          Enviar
        </button>
      </form>
    </div>
  );
};
