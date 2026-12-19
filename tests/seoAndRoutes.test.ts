import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resolvePageSeo } from '../src/infrastructure/web/seo.ts';
import { isDuplicateRequest, registerRequest } from '../src/application/hooks/requestGuard.ts';
import type { Community, User } from '../src/domain/types.ts';
import type { View } from '../src/domain/navigation.ts';

const mockUsers: User[] = [
  {
    id: 'user-1',
    name: 'Alice Silva',
    handle: '@alicesilva',
    avatar: '',
    avatarBg: 'bg-blue-600',
    coverPhoto: '',
    status: 'Online' as User['status'],
    hasStory: true,
    friends: [],
    followers: 10,
    following: 5,
    bio: 'Designer',
    location: 'Florianópolis, SC',
    role: 'Product Designer',
  },
];

const mockCommunities: Community[] = [
  {
    id: 'comm-1',
    name: 'Fotografia Analógica',
    category: 'Arte',
    description: 'Grupo de fotografia em filme.',
    accentColor: 'bg-blue-600',
    ownerId: 'user-1',
    memberIds: ['user-1'],
    topics: [],
  },
];

test('SEO/GEO/AEO: resolve títulos, descrições pt-BR, caminhos e noIndex em todas as rotas', () => {
  const landing = resolvePageSeo({ hasEnteredApp: false, view: { type: 'feed' }, users: mockUsers, communities: mockCommunities });
  assert.equal(landing.pathSegment, '/');
  assert.equal(landing.noIndex, undefined);

  const views: View[] = [
    { type: 'feed' },
    { type: 'profile', userId: 'user-1' },
    { type: 'profile', userId: 'inexistente' },
    { type: 'communities' },
    { type: 'communities', communityId: 'comm-1' },
    { type: 'forum' },
    { type: 'friends' },
    { type: 'messages' },
    { type: 'marketplace' },
    { type: 'jobs' },
    { type: 'analytics' },
    { type: 'videos' },
    { type: 'games' },
    { type: 'games', gameId: 'duelo-liga4' },
    { type: 'settings' },
    { type: 'hashtag', tag: 'fotografia' },
    { type: 'search', query: 'Alice' },
    { type: 'error', code: 403 },
    { type: 'error', code: 404 },
    { type: 'error', code: 429 },
    { type: 'error', code: 500 },
  ];

  for (const view of views) {
    const seo = resolvePageSeo({ hasEnteredApp: true, view, users: mockUsers, communities: mockCommunities });
    assert.ok(seo.title.includes('SocialSphere'), `Título inválido para ${view.type}`);
    assert.ok(seo.description.length > 20, `Descrição curta para ${view.type}`);
    assert.ok(seo.pathSegment.startsWith('/'), `Caminho inválido para ${view.type}`);
    const expectedNoIndex = view.type === 'search' || view.type === 'error';
    assert.equal(Boolean(seo.noIndex), expectedNoIndex, `noIndex incorreto para ${view.type}`);
  }
});

test('RequestGuard: bloqueia reenvio idêntico dentro da janela de idempotência', () => {
  const store = new Map<string, string>();
  const prevStorage = (globalThis as { sessionStorage?: Storage }).sessionStorage;
  (globalThis as { sessionStorage: Storage }).sessionStorage = {
    get length() { return store.size; },
    clear() { store.clear(); },
    getItem(k: string) { return store.get(k) ?? null; },
    key(i: number) { return Array.from(store.keys())[i] ?? null; },
    removeItem(k: string) { store.delete(k); },
    setItem(k: string, v: string) { store.set(k, v); },
  };

  try {
    assert.equal(isDuplicateRequest('ask_question', 'Olá mundo'), false);
    registerRequest('ask_question', 'Olá mundo');
    assert.equal(isDuplicateRequest('ask_question', 'olá mundo  '), true);
    assert.equal(isDuplicateRequest('ask_question', 'Outra pergunta'), false);
  } finally {
    if (prevStorage) {
      (globalThis as { sessionStorage: Storage }).sessionStorage = prevStorage;
    } else {
      delete (globalThis as { sessionStorage?: Storage }).sessionStorage;
    }
  }
});

test('Performance SEO: 20 mil resoluções de rota abaixo de 500ms', () => {
  const start = performance.now();
  for (let i = 0; i < 20000; i++) {
    resolvePageSeo({
      hasEnteredApp: true,
      view: i % 2 === 0 ? { type: 'feed' } : { type: 'profile', userId: 'user-1' },
      users: mockUsers,
      communities: mockCommunities,
    });
  }
  const elapsed = performance.now() - start;
  assert.ok(elapsed < 500, `Demorou ${elapsed.toFixed(1)}ms`);
});
