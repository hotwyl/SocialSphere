import type { ProfileQuestion } from '../types';

/** Cria uma nova pergunta (anônima ou identificada) para um perfil. */
export function createProfileQuestion(params: {
  recipientId: string;
  authorId: string;
  question: string;
  isAnonymous: boolean;
  id?: string;
  timestamp?: string;
}): ProfileQuestion {
  return {
    id: params.id || `pq-${Date.now()}`,
    recipientId: params.recipientId,
    authorId: params.isAnonymous ? undefined : params.authorId,
    isAnonymous: params.isAnonymous,
    question: params.question.trim(),
    timestamp: params.timestamp || 'Agora mesmo',
    likes: [],
  };
}

/** Registra ou atualiza a resposta de uma pergunta existente. */
export function answerProfileQuestion(
  questions: ProfileQuestion[],
  questionId: string,
  answer: string,
  answeredAt = 'Agora mesmo'
): ProfileQuestion[] {
  const clean = answer.trim();
  if (!clean) return questions;
  return questions.map((q) =>
    q.id === questionId ? { ...q, answer: clean, answeredAt } : q
  );
}

/** Alterna curtida em uma pergunta respondida. */
export function toggleQuestionLike(
  questions: ProfileQuestion[],
  questionId: string,
  userId: string
): ProfileQuestion[] {
  return questions.map((q) => {
    if (q.id !== questionId) return q;
    const exists = q.likes.includes(userId);
    return {
      ...q,
      likes: exists ? q.likes.filter((id) => id !== userId) : [...q.likes, userId],
    };
  });
}

/** Separa perguntas pendentes e respondidas de um perfil específico. */
export function partitionProfileQuestions(
  questions: ProfileQuestion[],
  recipientId: string
): { pending: ProfileQuestion[]; answered: ProfileQuestion[] } {
  const profileQuestions = questions.filter((q) => q.recipientId === recipientId);
  return {
    pending: profileQuestions.filter((q) => !q.answer),
    answered: profileQuestions.filter((q) => Boolean(q.answer)),
  };
}
