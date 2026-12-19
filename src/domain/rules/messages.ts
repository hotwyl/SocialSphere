import type { Message } from '../types';

export const CHAT_STICKERS: { id: string; emoji: string; label: string }[] = [
  { id: 'stk-wave', emoji: '👋', label: 'Oi!' },
  { id: 'stk-fire', emoji: '🔥', label: 'Top!' },
  { id: 'stk-party', emoji: '🎉', label: 'Parabéns!' },
  { id: 'stk-coffee', emoji: '☕', label: 'Cafezinho?' },
  { id: 'stk-heart', emoji: '❤️', label: 'Valeu!' },
  { id: 'stk-laugh', emoji: '😂', label: 'Rindo muito' },
  { id: 'stk-rocket', emoji: '🚀', label: 'Bora!' },
  { id: 'stk-cam', emoji: '📸', label: 'Foto incrível!' },
];

export const EPHEMERAL_DURATION_MS = 30000;

export function isMessageExpired(msg: Message, now = Date.now()): boolean {
  return typeof msg.expiresAt === 'number' && msg.expiresAt <= now;
}

export function formatRemainingSeconds(expiresAt: number, now = Date.now()): string {
  const seconds = Math.max(1, Math.ceil((expiresAt - now) / 1000));
  return `${seconds}s`;
}
