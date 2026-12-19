import type { FriendCircle, Post, User } from '../types';

export const FRIEND_CIRCLES: FriendCircle[] = ['Melhores Amigos', 'Trabalho', 'Turma'];
export const INITIAL_FOUNDER_SLOTS = 100;

/** Concede o selo vitalício Criador Fundador e decrementa o contador de vagas. */
export function claimFounderBadge(
  users: User[],
  userId: string,
  slotsRemaining: number
): { users: User[]; slotsRemaining: number; claimedNow: boolean } {
  const target = users.find((u) => u.id === userId);
  if (!target || target.isFounder || slotsRemaining <= 0) {
    return { users, slotsRemaining, claimedNow: false };
  }
  return {
    users: users.map((u) => (u.id === userId ? { ...u, isFounder: true } : u)),
    slotsRemaining: Math.max(0, slotsRemaining - 1),
    claimedNow: true,
  };
}

/** Remove partes vazias e limita o fio a no máximo 4 blocos adicionais. */
export function normalizeThreadParts(parts: string[]): string[] {
  return parts.map((p) => p.trim()).filter(Boolean).slice(0, 4);
}

/** Atribui ou remove um círculo (estilo Google+ / Path) de um amigo. */
export function assignFriendCircle(
  circles: Record<string, FriendCircle> = {},
  friendId: string,
  circle: FriendCircle | ''
): Record<string, FriendCircle> {
  const next = { ...circles };
  if (!circle) {
    delete next[friendId];
  } else {
    next[friendId] = circle;
  }
  return next;
}

/** Verifica se o visualizador pertence ao círculo definido no post (Google+ / Path). */
export function canViewCirclePost(
  post: Post,
  author: User | undefined,
  viewerId: string
): boolean {
  if (!post.circleFilter) return true;
  if (post.authorId === viewerId) return true;
  return author?.friendCircles?.[viewerId] === post.circleFilter;
}

/** Formata duração em segundos para MM:SS (chamadas de voz/vídeo). */
export function formatCallDuration(totalSeconds: number): string {
  const clamped = Math.max(0, Math.floor(totalSeconds));
  const mins = String(Math.floor(clamped / 60)).padStart(2, '0');
  const secs = String(clamped % 60).padStart(2, '0');
  return `${mins}:${secs}`;
}

const BRL_FORMATTER = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
});

/** Valida e formata valor monetário em BRL (ex.: "45,50" -> "R$ 45,50"). */
export function normalizeBrlAmount(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed || /^-/.test(trimmed)) return null;
  const cleaned = trimmed.replace(/^R\$\s*/i, '').replace(',', '.');
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) return null;
  const num = Number.parseFloat(cleaned);
  if (!Number.isFinite(num) || num <= 0 || num > 50000) return null;
  return BRL_FORMATTER.format(num);
}
