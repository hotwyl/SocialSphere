import type { CommunityTopic } from '../types';

export type VoteDirection = 1 | -1;

/** Alterna voto estilo Reddit: clicar no mesmo voto remove; clicar no oposto substitui. */
export function applyVote(
  upvotes: string[] = [],
  downvotes: string[] = [],
  userId: string,
  vote: VoteDirection
): { upvotes: string[]; downvotes: string[] } {
  const cleanUp = upvotes.filter((id) => id !== userId);
  const cleanDown = downvotes.filter((id) => id !== userId);

  if (vote === 1) {
    const alreadyUp = upvotes.includes(userId);
    return { upvotes: alreadyUp ? cleanUp : [...cleanUp, userId], downvotes: cleanDown };
  }
  const alreadyDown = downvotes.includes(userId);
  return { upvotes: cleanUp, downvotes: alreadyDown ? cleanDown : [...cleanDown, userId] };
}

/** Calcula pontuação líquida de um tópico ou resposta. */
export function getVoteScore(upvotes: string[] = [], downvotes: string[] = []): number {
  return upvotes.length - downvotes.length;
}

/** Retorna o voto atual do usuário (1, -1 ou 0). */
export function getUserVote(
  upvotes: string[] = [],
  downvotes: string[] = [],
  userId: string
): VoteDirection | 0 {
  if (upvotes.includes(userId)) return 1;
  if (downvotes.includes(userId)) return -1;
  return 0;
}

/** Ordena tópicos do fórum por saldo de votos decrescente, preservando ordem original em empates. */
export function sortTopicsByScore(topics: CommunityTopic[]): CommunityTopic[] {
  return [...topics].sort(
    (a, b) => getVoteScore(b.upvotes, b.downvotes) - getVoteScore(a.upvotes, a.downvotes)
  );
}
