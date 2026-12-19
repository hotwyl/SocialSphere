import React, { useState } from 'react';
import type { ProfileQuestion, User } from '../../../domain/types';
import type { View } from '../../../domain/navigation';
import { Card } from '../../../shared/components/Card';
import { Avatar } from '../../../shared/components/Avatar';
import { HelpButton } from '../../../shared/components/HelpButton';
import { Tooltip } from '../../../shared/components/Tooltip';
import { SecurityFields } from '../../../shared/components/SecurityFields';
import { getCsrfToken, sanitizeText, validateSecureForm } from '../../../infrastructure/security/security';
import { useGuardedSubmit } from '../../../application/hooks/requestGuard';
import { partitionProfileQuestions } from '../../../domain/rules/questions';

interface QuestionsSectionProps {
  questions: ProfileQuestion[];
  users: User[];
  profileOwner: User;
  currentUser: User;
  onAskQuestion: (recipientId: string, question: string, isAnonymous: boolean) => void;
  onAnswerQuestion: (questionId: string, answer: string) => void;
  onDeleteQuestion: (questionId: string) => void;
  onToggleLikeQuestion: (questionId: string) => void;
  onNavigate: (view: View) => void;
  onSecurityAlert: (msg: string) => void;
}

export const QuestionsSection: React.FC<QuestionsSectionProps> = ({
  questions,
  users,
  profileOwner,
  currentUser,
  onAskQuestion,
  onAnswerQuestion,
  onDeleteQuestion,
  onToggleLikeQuestion,
  onNavigate,
  onSecurityAlert,
}) => {
  const [questionText, setQuestionText] = useState('');
  const [isAnonymous, setIsAnonymous] = useState(true);
  const [askHoneypot, setAskHoneypot] = useState('');
  const [answerDrafts, setAnswerDrafts] = useState<Record<string, string>>({});
  const [answerHoneypot, setAnswerHoneypot] = useState('');

  const isOwnProfile = profileOwner.id === currentUser.id;
  const csrfToken = getCsrfToken();
  const guardedSubmit = useGuardedSubmit(600);
  const { pending, answered } = partitionProfileQuestions(questions, profileOwner.id);

  const handleAskSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!questionText.trim()) return;

    const check = validateSecureForm({
      values: [questionText],
      csrfToken,
      honeypotValue: askHoneypot,
    });
    if (!check.valid) {
      onSecurityAlert(check.reason || 'Pergunta bloqueada por segurança.');
      return;
    }

    const safeQuestion = sanitizeText(questionText);
    if (!safeQuestion) return;

    guardedSubmit(
      'ask_profile_question',
      `${profileOwner.id}|${isAnonymous}|${safeQuestion}`,
      () => {
        onAskQuestion(profileOwner.id, safeQuestion, isAnonymous);
        setQuestionText('');
        setAskHoneypot('');
      },
      () => onSecurityAlert('Pergunta duplicada evitada. Aguarde um instante.')
    );
  };

  const handleAnswerSubmit = (e: React.FormEvent, questionId: string) => {
    e.preventDefault();
    const raw = (answerDrafts[questionId] || '').trim();
    if (!raw) return;

    const check = validateSecureForm({
      values: [raw],
      csrfToken,
      honeypotValue: answerHoneypot,
    });
    if (!check.valid) {
      onSecurityAlert(check.reason || 'Resposta bloqueada por segurança.');
      return;
    }

    const safeAnswer = sanitizeText(raw);
    if (!safeAnswer) return;

    guardedSubmit(
      `answer_question_${questionId}`,
      safeAnswer,
      () => {
        onAnswerQuestion(questionId, safeAnswer);
        setAnswerDrafts((prev) => ({ ...prev, [questionId]: '' }));
        setAnswerHoneypot('');
      },
      () => onSecurityAlert('Resposta duplicada evitada.')
    );
  };

  return (
    <Card>
      <div className="flex items-start justify-between gap-3 mb-2">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="text-base font-display font-bold text-slate-900 dark:text-slate-100">
              Pergunte-me
            </h3>
            <span className="px-2 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 text-[10px] font-bold uppercase tracking-wide">
              Ask · Anônimo
            </span>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {isOwnProfile
              ? 'Responda perguntas anônimas ou identificadas recebidas da comunidade.'
              : `Envie uma pergunta aberta ou anônima para ${profileOwner.name.split(' ')[0]} responder no perfil.`}
          </p>
        </div>

        <HelpButton
          compact
          topic={{
            title: 'Pergunte-me (Anônimo ou Aberto)',
            summary: 'Inspirado no Ask.fm e Yik Yak, permite enviar perguntas com identidade protegida ou pública.',
            example: 'Marque "Enviar anonimamente" ao visitar o perfil de um amigo para enviar uma pergunta confidencial.',
            tips: [
              'Ao visitar um amigo, marque ou desmarque a opção "Enviar anonimamente" antes de enviar.',
              'No seu próprio perfil, veja perguntas pendentes na caixa de entrada e publique suas respostas.',
              'Perguntas só ficam públicas no mural depois que o dono do perfil responde.',
            ],
          }}
        />
      </div>

      {!isOwnProfile && (
        <form
          onSubmit={handleAskSubmit}
          autoComplete="off"
          className="mt-4 mb-5 pb-5 border-b border-slate-100 dark:border-slate-800 space-y-3 relative"
        >
          <SecurityFields csrfToken={csrfToken} honeypot={askHoneypot} onHoneypotChange={setAskHoneypot} />
          <textarea
            value={questionText}
            autoComplete="off"
            maxLength={320}
            rows={2}
            onChange={(e) => setQuestionText(e.target.value)}
            placeholder={`Pergunte algo para ${profileOwner.name.split(' ')[0]}... Ex.: "Qual livro ou trilha mais te inspirou este ano?"`}
            className="w-full bg-slate-100 dark:bg-slate-800 rounded-xl p-3 text-sm text-slate-800 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 border border-transparent focus:bg-white dark:focus:bg-slate-950 focus:border-blue-400 focus:outline-none resize-none"
          />

          <div className="flex flex-wrap items-center justify-between gap-3">
            <label className="inline-flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={isAnonymous}
                onChange={(e) => setIsAnonymous(e.target.checked)}
                className="w-4 h-4 rounded accent-indigo-600"
              />
              <span>Enviar anonimamente (seu nome fica oculto)</span>
            </label>

            <button
              type="submit"
              disabled={!questionText.trim()}
              className="btn-brand text-xs px-4 py-2 disabled:opacity-40 inline-flex items-center gap-1.5"
            >
              <i className={`fas ${isAnonymous ? 'fa-user-secret' : 'fa-paper-plane'} text-[11px]`}></i>
              <span>{isAnonymous ? 'Perguntar Anonimamente' : 'Enviar Pergunta'}</span>
            </button>
          </div>
        </form>
      )}

      {isOwnProfile && pending.length > 0 && (
        <div className="mt-4 mb-5 p-4 rounded-2xl bg-indigo-50/80 dark:bg-indigo-950/40 border border-indigo-200/80 dark:border-indigo-800/70 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-indigo-800 dark:text-indigo-200 flex items-center gap-2">
              <i className="fas fa-inbox"></i>
              <span>Aguardando sua resposta ({pending.length})</span>
            </span>
            <span className="text-[11px] text-indigo-600 dark:text-indigo-300">
              Só você vê até responder
            </span>
          </div>

          {pending.map((item) => {
            const author = item.authorId ? users.find((u) => u.id === item.authorId) : null;
            const draft = answerDrafts[item.id] || '';
            return (
              <div
                key={item.id}
                className="p-3.5 rounded-xl bg-white/95 dark:bg-slate-900/90 border border-indigo-100 dark:border-slate-800 space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200">
                    <i className={`fas ${item.isAnonymous ? 'fa-user-secret text-indigo-500' : 'fa-user text-blue-500'}`}></i>
                    <span>{item.isAnonymous || !author ? 'Pergunta anônima' : author.name}</span>
                    <span className="text-slate-400 font-normal">· {item.timestamp}</span>
                  </span>
                  <Tooltip content="Excluir esta pergunta sem responder">
                    <button
                      type="button"
                      onClick={() => onDeleteQuestion(item.id)}
                      className="text-xs text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 transition-colors"
                    >
                      Ignorar
                    </button>
                  </Tooltip>
                </div>

                <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                  "{item.question}"
                </p>

                <form
                  onSubmit={(e) => handleAnswerSubmit(e, item.id)}
                  autoComplete="off"
                  className="flex flex-col sm:flex-row gap-2 relative"
                >
                  <SecurityFields csrfToken={csrfToken} honeypot={answerHoneypot} onHoneypotChange={setAnswerHoneypot} />
                  <input
                    type="text"
                    autoComplete="off"
                    maxLength={500}
                    value={draft}
                    onChange={(e) =>
                      setAnswerDrafts((prev) => ({ ...prev, [item.id]: e.target.value }))
                    }
                    placeholder="Escreva sua resposta pública..."
                    className="flex-1 bg-slate-100 dark:bg-slate-800 rounded-xl px-3.5 py-2 text-xs text-slate-800 dark:text-slate-100 placeholder-slate-400 focus:bg-white dark:focus:bg-slate-950 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                  />
                  <button
                    type="submit"
                    disabled={!draft.trim()}
                    className="btn-brand px-4 py-2 text-xs shrink-0 disabled:opacity-40"
                  >
                    Publicar Resposta
                  </button>
                </form>
              </div>
            );
          })}
        </div>
      )}

      <div className="space-y-4 mt-4">
        {answered.map((item) => {
          const author = !item.isAnonymous && item.authorId ? users.find((u) => u.id === item.authorId) : null;
          const isLiked = item.likes.includes(currentUser.id);
          const canDelete = isOwnProfile || item.authorId === currentUser.id;

          return (
            <div
              key={item.id}
              className="p-4 rounded-xl bg-slate-50/90 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800 space-y-2.5"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  {author ? (
                    <button
                      type="button"
                      onClick={() => onNavigate({ type: 'profile', userId: author.id })}
                      className="inline-flex items-center gap-2 min-w-0 hover:underline text-left"
                    >
                      <Avatar src={author.avatar} alt={author.name} size="xs" bgClass={author.avatarBg} />
                      <span className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate">
                        {author.name}
                      </span>
                    </button>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                      <span className="w-6 h-6 rounded-full bg-indigo-100 dark:bg-indigo-950 flex items-center justify-center">
                        <i className="fas fa-user-secret text-[11px]"></i>
                      </span>
                      <span>Anônimo</span>
                    </span>
                  )}
                  <span className="text-[11px] text-slate-400 shrink-0">· {item.timestamp}</span>
                </div>

                {canDelete && (
                  <button
                    type="button"
                    onClick={() => onDeleteQuestion(item.id)}
                    className="text-xs text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 transition-colors shrink-0"
                  >
                    Excluir
                  </button>
                )}
              </div>

              <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 leading-snug">
                {item.question}
              </p>

              <div className="pl-3 border-l-2 border-blue-500/70 text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                {item.answer}
              </div>

              <div className="flex items-center justify-between pt-1">
                <button
                  type="button"
                  onClick={() => onToggleLikeQuestion(item.id)}
                  className={`inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-lg transition-colors ${
                    isLiked
                      ? 'bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400'
                      : 'text-slate-500 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-slate-700/60'
                  }`}
                >
                  <i className={isLiked ? 'fas fa-heart' : 'far fa-heart'}></i>
                  <span className="font-mono tabular-nums">{item.likes.length}</span>
                </button>
                {item.answeredAt && (
                  <span className="text-[11px] text-slate-400">Respondida {item.answeredAt}</span>
                )}
              </div>
            </div>
          );
        })}

        {answered.length === 0 && (
          <p className="text-slate-500 dark:text-slate-400 text-sm">
            Nenhuma pergunta respondida neste perfil ainda.
          </p>
        )}
      </div>
    </Card>
  );
};
