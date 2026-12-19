import type { Post, ReactionType } from '../types';

export const REACTIONS: { type: ReactionType; emoji: string; label: string }[] = [
  { type: 'like', emoji: '👍', label: 'Curtir' },
  { type: 'love', emoji: '❤️', label: 'Amei' },
  { type: 'haha', emoji: '😂', label: 'Haha' },
  { type: 'wow', emoji: '😮', label: 'Uau' },
  { type: 'sad', emoji: '😢', label: 'Triste' },
  { type: 'angry', emoji: '😡', label: 'Grr' },
];

export const getReaction = (type?: ReactionType) => REACTIONS.find((r) => r.type === type);

/** Retorna a reação do usuário; curtidas antigas (sem reação) contam como "like". */
export function getUserReaction(post: Post, userId: string): ReactionType | null {
  if (post.reactions?.[userId]) return post.reactions[userId];
  return post.likes.includes(userId) ? 'like' : null;
}

/** Reações mais usadas no post, da mais frequente para a menos. */
export function topReactions(post: Post, limit = 3): ReactionType[] {
  const counts = new Map<ReactionType, number>();
  post.likes.forEach((id) => {
    const type = post.reactions?.[id] ?? 'like';
    counts.set(type, (counts.get(type) ?? 0) + 1);
  });
  return [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, limit).map(([type]) => type);
}

/** Aplica ou remove a reação de um usuário, mantendo `likes` e `reactions` coerentes. */
export function applyReaction(post: Post, userId: string, type: ReactionType): Post {
  const current = getUserReaction(post, userId);
  const reactions = { ...(post.reactions ?? {}) };
  if (current === type) {
    delete reactions[userId];
    return { ...post, likes: post.likes.filter((id) => id !== userId), reactions };
  }
  reactions[userId] = type;
  return { ...post, likes: post.likes.includes(userId) ? post.likes : [...post.likes, userId], reactions };
}