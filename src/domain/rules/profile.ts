import type { ExternalLinkPlatform, ProfileThemeId, User, UserExternalLink } from '../types';
import { sanitizeText, sanitizeUrl } from '../../infrastructure/security/security.ts';

export const EXTERNAL_LINK_PLATFORMS: ExternalLinkPlatform[] = [
  'Portfólio',
  'GitHub',
  'LinkedIn',
  'Instagram',
  'YouTube',
  'Site Pessoal',
  'Outro',
];

export const PROFILE_THEMES: Record<
  ProfileThemeId,
  { label: string; bannerClass: string; badgeClass: string; borderClass: string }
> = {
  aurora: {
    label: 'Aurora Azul',
    bannerClass: 'from-blue-700 via-indigo-700 to-sky-500',
    badgeClass: 'bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300',
    borderClass: 'ring-2 ring-blue-500/20',
  },
  sunset: {
    label: 'Pôr do Sol',
    bannerClass: 'from-rose-600 via-amber-500 to-orange-500',
    badgeClass: 'bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300',
    borderClass: 'ring-2 ring-amber-500/25',
  },
  emerald: {
    label: 'Verde Floresta',
    bannerClass: 'from-emerald-700 via-teal-600 to-cyan-500',
    badgeClass: 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300',
    borderClass: 'ring-2 ring-emerald-500/25',
  },
  midnight: {
    label: 'Meia-Noite',
    bannerClass: 'from-slate-900 via-indigo-950 to-slate-800',
    badgeClass: 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300',
    borderClass: 'ring-2 ring-indigo-500/25',
  },
};

/** Fixa ou remove um amigo da lista Top Amigos (máximo 8, estilo MySpace). */
export function toggleTopFriend(
  topFriends: string[] = [],
  friendId: string,
  max = 8
): string[] {
  if (topFriends.includes(friendId)) {
    return topFriends.filter((id) => id !== friendId);
  }
  if (topFriends.length >= max) {
    return [...topFriends.slice(1), friendId];
  }
  return [...topFriends, friendId];
}

/** Ordena amigos colocando os Top Amigos fixados primeiro. */
export function orderFriendsWithTop(friends: User[], topIds: string[] = []): User[] {
  const topSet = new Set(topIds);
  const pinned = friends.filter((f) => topSet.has(f.id));
  const rest = friends.filter((f) => !topSet.has(f.id));
  return [...pinned, ...rest];
}

/** Sanitiza e normaliza lista de links externos do perfil (somente HTTP/HTTPS). */
export function normalizeExternalLinks(links: UserExternalLink[], maxLinks = 8): UserExternalLink[] {
  const result: UserExternalLink[] = [];
  const seenUrls = new Set<string>();

  for (const item of links) {
    const safeUrl = sanitizeUrl(item.url || '');
    const safeLabel = sanitizeText(item.label || '').slice(0, 60);
    if (!safeUrl || !safeLabel) continue;
    const dedupKey = safeUrl.toLowerCase();
    if (seenUrls.has(dedupKey)) continue;
    seenUrls.add(dedupKey);
    result.push({
      id: item.id || `lnk-${Date.now()}-${result.length + 1}`,
      platform: item.platform || 'Outro',
      label: safeLabel,
      url: safeUrl,
    });
    if (result.length >= maxLinks) break;
  }

  return result;
}
