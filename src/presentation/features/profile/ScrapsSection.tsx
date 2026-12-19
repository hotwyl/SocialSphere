import React, { useState } from 'react';
import type { Scrap, User } from '../../../domain/types';
import type { View } from '../../../domain/navigation';
import { Card } from '../../../shared/components/Card';
import { Avatar } from '../../../shared/components/Avatar';
import { SecurityFields } from '../../../shared/components/SecurityFields';
import { getCsrfToken, validateSecureForm, sanitizeText } from '../../../infrastructure/security/security';
import { useGuardedSubmit } from '../../../application/hooks/requestGuard';

interface ScrapsSectionProps {
  scraps: Scrap[];
  users: User[];
  profileOwner: User;
  currentUser: User;
  onAddScrap: (text: string) => void;
  onDeleteScrap: (scrapId: string) => void;
  onNavigate: (view: View) => void;
  onSecurityAlert: (msg: string) => void;
}

export const ScrapsSection: React.FC<ScrapsSectionProps> = ({
  scraps,
  users,
  profileOwner,
  currentUser,
  onAddScrap,
  onDeleteScrap,
  onNavigate,
  onSecurityAlert,
}) => {
  const [newScrap, setNewScrap] = useState('');
  const [honeypot, setHoneypot] = useState('');
  const isOwnProfile = profileOwner.id === currentUser.id;
  const csrfToken = getCsrfToken();
  const guardedSubmit = useGuardedSubmit(600);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newScrap.trim()) return;

    const check = validateSecureForm({
      values: [newScrap],
      csrfToken,
      honeypotValue: honeypot,
    });
    if (!check.valid) {
      onSecurityAlert(check.reason || 'Recado bloqueado por segurança.');
      return;
    }

    const safe = sanitizeText(newScrap);
    if (!safe) return;

    guardedSubmit(
      'add_scrap',
      `${profileOwner.id}|${safe}`,
      () => {
        onAddScrap(safe);
        setNewScrap('');
      },
      () => onSecurityAlert('Recado duplicado evitado.')
    );
  };

  return (
    <Card>
      <div className="flex items-baseline justify-between mb-1">
        <h3 className="text-base font-display font-bold text-slate-900 dark:text-slate-100">Recados (Scraps)</h3>
        <span className="text-xs text-slate-400 font-mono tabular-nums">{scraps.length}</span>
      </div>
      <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
        Mensagens rápidas deixadas no mural público do perfil.
      </p>

      {!isOwnProfile && (
        <form onSubmit={handleSubmit} autoComplete="off" className="flex items-start gap-3 mb-5 pb-5 border-b border-slate-100 dark:border-slate-800">
          <SecurityFields csrfToken={csrfToken} honeypot={honeypot} onHoneypotChange={setHoneypot} />
          <Avatar src={currentUser.avatar} alt={currentUser.name} size="sm" bgClass={currentUser.avatarBg} />
          <div className="flex-1">
            <textarea
              value={newScrap}
              autoComplete="off"
              onChange={(e) => setNewScrap(e.target.value)}
              className="w-full bg-slate-100 dark:bg-slate-800 rounded-xl p-3 text-sm text-slate-800 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 border border-transparent focus:bg-white dark:focus:bg-slate-950 focus:border-blue-400 focus:outline-none resize-none"
              rows={2}
              placeholder={`Deixe um recado para ${profileOwner.name.split(' ')[0]}... Ex.: "Passando para desejar ótima semana!"`}
            />
            <div className="text-right mt-2">
              <button
                type="submit"
                disabled={!newScrap.trim()}
                className="bg-blue-600 text-white text-xs font-semibold px-4 py-2 rounded-xl hover:bg-blue-700 disabled:opacity-40 transition-colors"
              >
                Enviar Recado
              </button>
            </div>
          </div>
        </form>
      )}

      <div className="space-y-4">
        {scraps.map((scrap) => {
          const author = users.find((u) => u.id === scrap.authorId);
          if (!author) return null;
          const canDelete = scrap.authorId === currentUser.id || isOwnProfile;
          return (
            <div key={scrap.id} className="flex items-start gap-3">
              <button
                type="button"
                onClick={() => onNavigate({ type: 'profile', userId: author.id })}
                className="shrink-0"
              >
                <Avatar src={author.avatar} alt={author.name} size="sm" bgClass={author.avatarBg} />
              </button>
              <div className="flex-1 min-w-0">
                <div className="flex items-baseline justify-between gap-2">
                  <div className="flex items-baseline gap-2 min-w-0">
                    <button
                      type="button"
                      onClick={() => onNavigate({ type: 'profile', userId: author.id })}
                      className="font-bold text-slate-900 dark:text-slate-100 text-sm hover:underline truncate"
                    >
                      {author.name}
                    </button>
                    <span className="text-xs text-slate-400 shrink-0">{scrap.timestamp}</span>
                  </div>
                  {canDelete && (
                    <button
                      type="button"
                      onClick={() => onDeleteScrap(scrap.id)}
                      className="text-xs text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 transition-colors shrink-0"
                    >
                      Excluir
                    </button>
                  )}
                </div>
                <p className="text-slate-700 dark:text-slate-300 text-sm mt-1 leading-relaxed break-words">
                  {scrap.text}
                </p>
              </div>
            </div>
          );
        })}

        {scraps.length === 0 && (
          <p className="text-slate-500 dark:text-slate-400 text-sm">Nenhum recado neste mural ainda.</p>
        )}
      </div>
    </Card>
  );
};
