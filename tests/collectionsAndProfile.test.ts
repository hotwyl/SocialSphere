import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  PROFILE_THEMES,
  orderFriendsWithTop,
  toggleTopFriend,
} from '../src/domain/rules/profile.ts';
import {
  assignPostToBoard,
  getAvailableBoards,
  getPostBoard,
  toggleJobApplication,
} from '../src/domain/rules/collections.ts';
import type { JobOpportunity, Post, User } from '../src/domain/types.ts';

test('Top Amigos (MySpace): fixa, remove e respeita o limite máximo de 8', () => {
  let list: string[] = [];
  for (let i = 1; i <= 9; i++) {
    list = toggleTopFriend(list, `u${i}`, 8);
  }
  assert.equal(list.length, 8);
  assert.ok(!list.includes('u1'));
  assert.ok(list.includes('u9'));

  list = toggleTopFriend(list, 'u9', 8);
  assert.equal(list.length, 7);
  assert.ok(!list.includes('u9'));
});

test('orderFriendsWithTop coloca Top Amigos em primeiro mantendo demais na sequência', () => {
  const mk = (id: string): User => ({
    id,
    name: id,
    handle: `@${id}`,
    avatar: '',
    avatarBg: 'bg-blue-600',
    coverPhoto: '',
    status: 'Online' as User['status'],
    hasStory: false,
    friends: [],
    followers: 0,
    following: 0,
    bio: '',
    location: '',
    role: '',
  });
  const ordered = orderFriendsWithTop([mk('u1'), mk('u2'), mk('u3')], ['u3']);
  assert.deepEqual(ordered.map((u) => u.id), ['u3', 'u1', 'u2']);
  assert.equal(Object.keys(PROFILE_THEMES).length, 4);
});

test('Coleções (Pinterest): atribui painel ao post salvo e lista painéis disponíveis', () => {
  const posts: Post[] = [
    {
      id: 'p1',
      authorId: 'u2',
      content: 'Referência visual',
      timestamp: '1h',
      visibility: 'Public',
      likes: [],
      comments: [],
    },
  ];
  const updated = assignPostToBoard(posts, 'p1', 'u1', 'Referências 2026');
  assert.ok(updated[0].savedBy?.includes('u1'));
  assert.equal(getPostBoard(updated[0], 'u1'), 'Referências 2026');
  assert.ok(getAvailableBoards(updated, 'u1').includes('Referências 2026'));
});

test('Oportunidades (LinkedIn): candidatura alterna estado sem duplicar e suporta carga', () => {
  const baseJob: JobOpportunity = {
    id: 'j1',
    title: 'Dev React',
    company: 'Tech',
    location: 'Remoto',
    modality: 'Remoto',
    level: 'Pleno',
    description: 'TypeScript',
    authorId: 'u2',
    timestamp: 'Hoje',
    applicants: [],
  };
  const applied = toggleJobApplication([baseJob], 'j1', 'u1');
  assert.deepEqual(applied[0].applicants, ['u1']);
  const cancelled = toggleJobApplication(applied, 'j1', 'u1');
  assert.deepEqual(cancelled[0].applicants, []);

  const start = performance.now();
  let jobs = [baseJob];
  for (let i = 0; i < 10000; i++) {
    jobs = toggleJobApplication(jobs, 'j1', `u-${i % 50}`);
  }
  const elapsed = performance.now() - start;
  assert.ok(elapsed < 300, `Demorou ${elapsed.toFixed(1)}ms`);
});
