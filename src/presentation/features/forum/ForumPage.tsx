import React, { useState } from 'react';
import type { ForumThread, User } from '../../../domain/types';
import type { View } from '../../../domain/navigation';
import { Card } from '../../../shared/components/Card';
import { Avatar } from '../../../shared/components/Avatar';
import { PageGuide } from '../../../shared/components/PageGuide';
import { SecurityFields } from '../../../shared/components/SecurityFields';
import { RichTextEditor } from '../../../shared/components/RichTextEditor';
import { getCsrfToken, sanitizeText, validateSecureForm } from '../../../infrastructure/security/security';
import { useDebounce, useGuardedSubmit } from '../../../application/hooks/requestGuard';
import { FORUM_CATEGORIES, sortForumThreads } from '../../../domain/rules/forum';
import { getUserVote, getVoteScore, type VoteDirection } from '../../../domain/rules/communityVoting';

interface ForumPageProps {
  threads: ForumThread[];
  users: User[];
  currentUser: User;
  onCreateThread: (data: { title: string; category: ForumThread['category']; content: string }) => void;
  onReplyThread: (threadId: string, text: string) => void;
  onVoteThread: (threadId: string, vote: VoteDirection) => void;
  onVoteReply: (threadId: string, replyId: string, vote: VoteDirection) => void;
  onMarkBestAnswer: (threadId: string, replyId: string) => void;
  onNavigate: (view: View) => void;
  onSecurityAlert?: (msg: string) => void;
}

export const ForumPage: React.FC<ForumPageProps> = ({
  threads,
  users,
  currentUser,
  onCreateThread,
  onReplyThread,
  onVoteThread,
  onVoteReply,
  onMarkBestAnswer,
  onNavigate,
  onSecurityAlert,
}) => {
  const [selectedCategory, setSelectedCategory] = useState<'Todas' | ForumThread['category']>('Todas');
  const [sortMode, setSortMode] = useState<'top' | 'recent' | 'unanswered'>('top');
  const [searchQuery, setSearchQuery] = useState('');
  const debouncedSearch = useDebounce(searchQuery, 250);
  const [showCreateForm, setShowCreateForm] = useState(false);

  const [newTitle, setNewTitle] = useState('');
  const [newCategory, setNewCategory] = useState<ForumThread['category']>('Geral');
  const [newContent, setNewContent] = useState('');
  const [createHoneypot, setCreateHoneypot] = useState('');

  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [replyHoneypot, setReplyHoneypot] = useState('');
  const csrfToken = getCsrfToken();
  const guardedSubmit = useGuardedSubmit(600);

  const filteredThreads = sortForumThreads(threads, sortMode).filter((t) => {
    if (selectedCategory !== 'Todas' && t.category !== selectedCategory) return false;
    if (debouncedSearch.trim()) {
      const q = debouncedSearch.toLowerCase();
      return (
        t.title.toLowerCase().includes(q) ||
        t.content.toLowerCase().includes(q) ||
        t.category.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !newContent.trim()) return;

    const check = validateSecureForm({
      values: [newTitle, newContent],
      csrfToken,
      honeypotValue: createHoneypot,
    });
    if (!check.valid) {
      onSecurityAlert?.(check.reason || 'Tópico bloqueado por segurança.');
      return;
    }

    const cleanTitle = sanitizeText(newTitle);
    const cleanContent = sanitizeText(newContent);
    if (!cleanTitle || !cleanContent) return;

    guardedSubmit(
      'create_forum_thread',
      `${newCategory}|${cleanTitle}|${cleanContent}`,
      () => {
        onCreateThread({ title: cleanTitle, category: newCategory, content: cleanContent });
        setNewTitle('');
        setNewContent('');
        setCreateHoneypot('');
        setShowCreateForm(false);
      },
      () => onSecurityAlert?.('Este tópico já foi publicado recentemente.')
    );
  };

  const handleReplySubmit = (e: React.FormEvent, threadId: string) => {
    e.preventDefault();
    const raw = (replyDrafts[threadId] || '').trim();
    if (!raw) return;

    const check = validateSecureForm({
      values: [raw],
      csrfToken,
      honeypotValue: replyHoneypot,
    });
    if (!check.valid) {
      onSecurityAlert?.(check.reason || 'Resposta bloqueada por segurança.');
      return;
    }

    const cleanText = sanitizeText(raw);
    if (!cleanText) return;

    guardedSubmit(
      `reply_forum_${threadId}`,
      cleanText,
      () => {
        onReplyThread(threadId, cleanText);
        setReplyDrafts((prev) => ({ ...prev, [threadId]: '' }));
        setReplyHoneypot('');
      },
      () => onSecurityAlert?.('Resposta duplicada evitada.')
    );
  };

  return (
    <div className="space-y-5">
      <PageGuide
        title="Fórum Aberto de Debates & Dúvidas"
        description="Tire dúvidas, vote nas melhores respostas (estilo Reddit/Quora) e abra tópicos abertos para toda a comunidade."
        example='Clique em "Novo Tópico", escolha a categoria e marque a "Melhor Resposta" quando receber a solução ideal.'
        tips={[
          'Use o filtro "Sem Resposta" para ajudar membros que acabaram de abrir uma pergunta.',
          'Autores podem destacar a resposta mais útil com o selo "Melhor Resposta".',
        ]}
      />

      <Card>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-display font-bold text-slate-900 dark:text-slate-100">
              Fórum da Comunidade
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
              Debates organizados por categoria com votos e destaque de melhor resposta.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowCreateForm((prev) => !prev)}
            className="btn-brand text-sm px-4 py-2.5 whitespace-nowrap shrink-0 self-start"
          >
            <i className="fas fa-plus mr-2"></i>Novo Tópico
          </button>
        </div>

        {showCreateForm && (
          <form
            onSubmit={handleCreateSubmit}
            autoComplete="off"
            className="mt-5 p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 space-y-3 animate-fade-in relative"
          >
            <SecurityFields csrfToken={csrfToken} honeypot={createHoneypot} onHoneypotChange={setCreateHoneypot} />
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <input
                type="text"
                autoComplete="off"
                required
                maxLength={140}
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="Título da pergunta ou debate..."
                className="sm:col-span-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
              />
              <select
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value as ForumThread['category'])}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
              >
                {FORUM_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
            <RichTextEditor
              value={newContent}
              onChange={setNewContent}
              placeholder="Explique o contexto ou compartilhe seu ponto de vista..."
              ariaLabel="Conteúdo do tópico no fórum"
              minHeightClass="min-h-[96px]"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowCreateForm(false)}
                className="px-4 py-2 rounded-xl bg-slate-200 dark:bg-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={!newTitle.trim() || !newContent.trim()}
                className="btn-brand px-4 py-2 text-xs disabled:opacity-40"
              >
                Publicar no Fórum
              </button>
            </div>
          </form>
        )}

        <div className="mt-4 flex flex-col sm:flex-row gap-3">
          <div className="flex-1 flex items-center bg-slate-100 dark:bg-slate-800 rounded-xl px-3.5 py-2">
            <i className="fas fa-search text-slate-400 text-xs"></i>
            <input
              type="text"
              autoComplete="off"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar tópicos no fórum..."
              className="bg-transparent ml-2 text-sm text-slate-800 dark:text-slate-100 placeholder-slate-400 focus:outline-none w-full"
            />
          </div>
          <div className="inline-flex p-1 bg-slate-100 dark:bg-slate-800 rounded-xl shrink-0">
            {([
              { id: 'top', label: 'Em Alta' },
              { id: 'recent', label: 'Recentes' },
              { id: 'unanswered', label: 'Sem Resposta' },
            ] as const).map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setSortMode(m.id)}
                className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors ${
                  sortMode === m.id
                    ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5 mt-3">
          {(['Todas', ...FORUM_CATEGORIES] as const).map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`px-3 py-1 rounded-full text-xs font-semibold transition-colors ${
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

      {filteredThreads.length === 0 ? (
        <Card className="text-center py-12">
          <i className="fas fa-comments text-3xl text-slate-300 dark:text-slate-600 mb-3"></i>
          <p className="font-semibold text-slate-700 dark:text-slate-200">Nenhum tópico encontrado.</p>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Altere o filtro ou abra uma nova discussão agora mesmo.
          </p>
        </Card>
      ) : (
        filteredThreads.map((thread) => {
          const author = users.find((u) => u.id === thread.authorId);
          const score = getVoteScore(thread.upvotes, thread.downvotes);
          const myVote = getUserVote(thread.upvotes, thread.downvotes, currentUser.id);
          const isThreadAuthor = thread.authorId === currentUser.id;

          return (
            <Card key={thread.id} interactive className="p-4 sm:p-5">
              <div className="flex items-start gap-3">
                <div className="flex flex-col items-center gap-0.5 px-1.5 py-1.5 rounded-xl bg-slate-100/90 dark:bg-slate-800/80 shrink-0">
                  <button
                    type="button"
                    onClick={() => onVoteThread(thread.id, 1)}
                    aria-label="Votar positivo no tópico do fórum"
                    className={`w-6 h-6 rounded-md flex items-center justify-center text-xs ${
                      myVote === 1
                        ? 'text-orange-600 dark:text-orange-400 bg-orange-100 dark:bg-orange-950/60'
                        : 'text-slate-500 hover:text-orange-600'
                    }`}
                  >
                    <i className="fas fa-chevron-up"></i>
                  </button>
                  <span className="text-xs font-mono font-bold tabular-nums text-slate-800 dark:text-slate-100">
                    {score}
                  </span>
                  <button
                    type="button"
                    onClick={() => onVoteThread(thread.id, -1)}
                    aria-label="Votar negativo no tópico do fórum"
                    className={`w-6 h-6 rounded-md flex items-center justify-center text-xs ${
                      myVote === -1
                        ? 'text-blue-600 dark:text-blue-400 bg-blue-100 dark:bg-blue-950/60'
                        : 'text-slate-500 hover:text-blue-600'
                    }`}
                  >
                    <i className="fas fa-chevron-down"></i>
                  </button>
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 mb-1">
                    <span className="px-2 py-0.5 rounded-full bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 text-[11px] font-semibold">
                      {thread.category}
                    </span>
                    {thread.bestReplyId && (
                      <span className="px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 text-[11px] font-bold">
                        <i className="fas fa-circle-check mr-1"></i>Resolvido
                      </span>
                    )}
                    <span className="text-[11px] text-slate-400">{thread.timestamp}</span>
                  </div>

                  <h2 className="text-base font-display font-bold text-slate-900 dark:text-slate-100">
                    {thread.title}
                  </h2>

                  {author && (
                    <button
                      type="button"
                      onClick={() => onNavigate({ type: 'profile', userId: author.id })}
                      className="inline-flex items-center gap-1.5 mt-1.5 text-xs text-slate-500 dark:text-slate-400 hover:underline"
                    >
                      <Avatar src={author.avatar} alt={author.name} size="xs" bgClass={author.avatarBg} />
                      <span className="font-semibold text-slate-700 dark:text-slate-300">{author.name}</span>
                    </button>
                  )}

                  <p className="text-sm text-slate-700 dark:text-slate-300 mt-2 leading-relaxed">
                    {thread.content}
                  </p>

                  {thread.replies.length > 0 && (
                    <div className="mt-4 space-y-2.5 pl-3.5 border-l-2 border-slate-200 dark:border-slate-700">
                      {thread.replies.map((reply) => {
                        const rAuthor = users.find((u) => u.id === reply.authorId);
                        const isBest = thread.bestReplyId === reply.id;
                        const rScore = getVoteScore(reply.upvotes, reply.downvotes);
                        const myReplyVote = getUserVote(reply.upvotes, reply.downvotes, currentUser.id);

                        return (
                          <div
                            key={reply.id}
                            className={`rounded-xl p-3 border ${
                              isBest
                                ? 'bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-300 dark:border-emerald-800'
                                : 'bg-slate-50 dark:bg-slate-800/70 border-transparent'
                            }`}
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => rAuthor && onNavigate({ type: 'profile', userId: rAuthor.id })}
                                  className="text-xs font-bold text-slate-900 dark:text-slate-100 hover:underline"
                                >
                                  {rAuthor?.name || 'Membro'}
                                </button>
                                {isBest && (
                                  <span className="text-[10px] font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-100 dark:bg-emerald-900/60 px-2 py-0.5 rounded-full">
                                    ★ Melhor Resposta
                                  </span>
                                )}
                              </div>
                              <div className="flex items-center gap-2.5 text-[11px]">
                                <span className="inline-flex items-center gap-1 font-mono tabular-nums text-slate-500">
                                  <button
                                    type="button"
                                    onClick={() => onVoteReply(thread.id, reply.id, 1)}
                                    aria-label="Votar positivo na resposta do fórum"
                                    className={myReplyVote === 1 ? 'text-orange-600' : 'hover:text-orange-600'}
                                  >
                                    <i className="fas fa-arrow-up"></i>
                                  </button>
                                  <span>{rScore}</span>
                                  <button
                                    type="button"
                                    onClick={() => onVoteReply(thread.id, reply.id, -1)}
                                    aria-label="Votar negativo na resposta do fórum"
                                    className={myReplyVote === -1 ? 'text-blue-600' : 'hover:text-blue-600'}
                                  >
                                    <i className="fas fa-arrow-down"></i>
                                  </button>
                                </span>
                                {isThreadAuthor && (
                                  <button
                                    type="button"
                                    onClick={() => onMarkBestAnswer(thread.id, reply.id)}
                                    className="font-semibold text-emerald-700 dark:text-emerald-300 hover:underline"
                                  >
                                    {isBest ? 'Desmarcar' : 'Melhor Resposta'}
                                  </button>
                                )}
                              </div>
                            </div>
                            <p className="text-sm text-slate-700 dark:text-slate-300 mt-1">{reply.text}</p>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  <form
                    onSubmit={(e) => handleReplySubmit(e, thread.id)}
                    autoComplete="off"
                    className="mt-3 flex gap-2 relative"
                  >
                    <SecurityFields csrfToken={csrfToken} honeypot={replyHoneypot} onHoneypotChange={setReplyHoneypot} />
                    <input
                      type="text"
                      autoComplete="off"
                      maxLength={600}
                      value={replyDrafts[thread.id] || ''}
                      onChange={(e) =>
                        setReplyDrafts((prev) => ({ ...prev, [thread.id]: e.target.value }))
                      }
                      placeholder="Responder neste tópico do fórum..."
                      className="flex-1 bg-slate-100 dark:bg-slate-800 rounded-xl px-3.5 py-2 text-xs text-slate-800 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                    />
                    <button
                      type="submit"
                      disabled={!(replyDrafts[thread.id] || '').trim()}
                      className="btn-brand px-3.5 py-2 text-xs disabled:opacity-40"
                    >
                      Responder
                    </button>
                  </form>
                </div>
              </div>
            </Card>
          );
        })
      )}
    </div>
  );
};
