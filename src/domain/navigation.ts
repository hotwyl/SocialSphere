import type { GameId } from './types.ts';

export type View =
  | { type: 'feed' }
  | { type: 'profile'; userId: string }
  | { type: 'messages'; conversationId?: string }
  | { type: 'hashtag'; tag: string }
  | { type: 'search'; query: string }
  | { type: 'settings' }
  | { type: 'communities'; communityId?: string }
  | { type: 'forum' }
  | { type: 'friends' }
  | { type: 'marketplace' }
  | { type: 'jobs' }
  | { type: 'analytics' }
  | { type: 'videos' }
  | { type: 'events' }
  | { type: 'games'; gameId?: GameId }
  | { type: 'error'; code: 403 | 404 | 429 | 500; message?: string };
