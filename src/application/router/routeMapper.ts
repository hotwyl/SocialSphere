import type { View } from '../../domain/navigation.ts';
import { isValidGameId } from '../../domain/rules/games.ts';

/**
 * Converte uma `View` do SocialSphere no caminho URL compatível com React Router 7.
 */
export function viewToPath(view: View): string {
  switch (view.type) {
    case 'feed':
      return '/feed';
    case 'profile':
      return `/perfil/${encodeURIComponent(view.userId)}`;
    case 'messages':
      return view.conversationId
        ? `/mensagens?conversa=${encodeURIComponent(view.conversationId)}`
        : '/mensagens';
    case 'communities':
      return view.communityId
        ? `/comunidades/${encodeURIComponent(view.communityId)}`
        : '/comunidades';
    case 'forum':
      return '/forum';
    case 'friends':
      return '/amigos';
    case 'marketplace':
      return '/marketplace';
    case 'jobs':
      return '/empregos';
    case 'analytics':
      return '/analytics';
    case 'videos':
      return '/videos';
    case 'events':
      return '/eventos';
    case 'games':
      return view.gameId ? `/jogos/${encodeURIComponent(view.gameId)}` : '/jogos';
    case 'settings':
      return '/configuracoes';
    case 'hashtag':
      return `/hashtag/${encodeURIComponent(view.tag)}`;
    case 'search':
      return `/busca?q=${encodeURIComponent(view.query)}`;
    case 'error':
      return `/erro/${view.code}`;
    default:
      return '/feed';
  }
}

/**
 * Converte pathname + query string da URL em uma `View` segura e tipada.
 */
export function pathToView(pathname: string, search = ''): View {
  const cleanPath = pathname.replace(/\/+$/, '') || '/';
  const params = new URLSearchParams(search);

  if (cleanPath === '/' || cleanPath === '/feed') {
    return { type: 'feed' };
  }
  if (cleanPath.startsWith('/perfil/')) {
    const userId = decodeURIComponent(cleanPath.slice('/perfil/'.length));
    return userId ? { type: 'profile', userId } : { type: 'error', code: 404 };
  }
  if (cleanPath === '/mensagens') {
    const conversationId = params.get('conversa') || undefined;
    return { type: 'messages', conversationId };
  }
  if (cleanPath === '/comunidades') {
    return { type: 'communities' };
  }
  if (cleanPath.startsWith('/comunidades/')) {
    const communityId = decodeURIComponent(cleanPath.slice('/comunidades/'.length));
    return { type: 'communities', communityId: communityId || undefined };
  }
  if (cleanPath === '/forum') return { type: 'forum' };
  if (cleanPath === '/amigos') return { type: 'friends' };
  if (cleanPath === '/marketplace') return { type: 'marketplace' };
  if (cleanPath === '/empregos') return { type: 'jobs' };
  if (cleanPath === '/analytics') return { type: 'analytics' };
  if (cleanPath === '/videos') return { type: 'videos' };
  if (cleanPath === '/eventos') return { type: 'events' };
  if (cleanPath === '/jogos') return { type: 'games' };
  if (cleanPath.startsWith('/jogos/')) {
    const rawGameId = decodeURIComponent(cleanPath.slice('/jogos/'.length));
    return isValidGameId(rawGameId) ? { type: 'games', gameId: rawGameId } : { type: 'error', code: 404 };
  }
  if (cleanPath === '/configuracoes') return { type: 'settings' };
  if (cleanPath.startsWith('/hashtag/')) {
    const tag = decodeURIComponent(cleanPath.slice('/hashtag/'.length));
    return tag ? { type: 'hashtag', tag } : { type: 'feed' };
  }
  if (cleanPath === '/busca') {
    return { type: 'search', query: params.get('q') || '' };
  }
  if (cleanPath.startsWith('/erro/')) {
    const parsed = Number(cleanPath.slice('/erro/'.length));
    if (parsed === 403 || parsed === 404 || parsed === 429 || parsed === 500) {
      return { type: 'error', code: parsed };
    }
    return { type: 'error', code: 404 };
  }

  return { type: 'error', code: 404 };
}
