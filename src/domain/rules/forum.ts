import type { ForumThread } from '../types';
import { applyVote, getVoteScore, type VoteDirection } from './communityVoting.ts';

export const FORUM_CATEGORIES: ForumThread['category'][] = [
  'Geral',
  'Dúvidas & Ajuda',
  'Tecnologia',
  'Fotografia & Arte',
  'Mercado & Negócios',
];

export function createForumThread(params: {
  title: string;
  category: ForumThread['category'];
  authorId: string;
  content: string;
  id?: string;
  timestamp?: string;
}): ForumThread {
  return {
    id: params.id || `ft-${Date.now()}`,
    title: params.title.trim(),
    category: params.category,
    authorId: params.authorId,
    content: params.content.trim(),
    timestamp: params.timestamp || 'Agora mesmo',
    upvotes: [params.authorId],
    downvotes: [],
    replies: [],
  };
}

export function replyForumThread(
  threads: ForumThread[],
  threadId: string,
  authorId: string,
  text: string,
  replyId?: string
): ForumThread[] {
  const clean = text.trim();
  if (!clean) return threads;
  return threads.map((t) =>
    t.id === threadId
      ? {
          ...t,
          replies: [
            ...t.replies,
            {
              id: replyId || `fr-${Date.now()}`,
              authorId,
              text: clean,
              timestamp: 'Agora mesmo',
              upvotes: [authorId],
              downvotes: [],
            },
          ],
        }
      : t
  );
}

export function voteForumThread(
  threads: ForumThread[],
  threadId: string,
  userId: string,
  vote: VoteDirection
): ForumThread[] {
  return threads.map((t) =>
    t.id === threadId ? { ...t, ...applyVote(t.upvotes, t.downvotes, userId, vote) } : t
  );
}

export function voteForumReply(
  threads: ForumThread[],
  threadId: string,
  replyId: string,
  userId: string,
  vote: VoteDirection
): ForumThread[] {
  return threads.map((t) =>
    t.id === threadId
      ? {
          ...t,
          replies: t.replies.map((r) =>
            r.id === replyId ? { ...r, ...applyVote(r.upvotes, r.downvotes, userId, vote) } : r
          ),
        }
      : t
  );
}

export function markForumBestAnswer(
  threads: ForumThread[],
  threadId: string,
  replyId: string
): ForumThread[] {
  return threads.map((t) =>
    t.id === threadId
      ? { ...t, bestReplyId: t.bestReplyId === replyId ? undefined : replyId }
      : t
  );
}

export function sortForumThreads(
  threads: ForumThread[],
  mode: 'top' | 'recent' | 'unanswered'
): ForumThread[] {
  if (mode === 'unanswered') {
    return threads.filter((t) => t.replies.length === 0);
  }
  if (mode === 'recent') {
    return [...threads];
  }
  return [...threads].sort(
    (a, b) => getVoteScore(b.upvotes, b.downvotes) - getVoteScore(a.upvotes, a.downvotes)
  );
}
