import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  assignFriendCircle,
  canViewCirclePost,
  formatCallDuration,
  normalizeBrlAmount,
  normalizeThreadParts,
} from '../src/domain/rules/socialFeatures.ts';
import type { Post, User } from '../src/domain/types.ts';

test('normalizeThreadParts remove vazios e limita partes adicionais do fio', () => {
  const result = normalizeThreadParts(['  parte 2 ', '', 'parte 3', 'parte 4', 'parte 5', 'parte 6']);
  assert.deepEqual(result, ['parte 2', 'parte 3', 'parte 4', 'parte 5']);
});

test('Círculos (Google+ / Path): atribui, remove e restringe visualização de posts', () => {
  const author: User = {
    id: 'u1',
    name: 'Alice',
    handle: '@alice',
    avatar: '',
    avatarBg: 'bg-blue-600',
    coverPhoto: '',
    status: 'Online' as User['status'],
    hasStory: false,
    friends: ['u2', 'u3'],
    followers: 0,
    following: 0,
    bio: '',
    location: '',
    role: '',
    friendCircles: assignFriendCircle({}, 'u2', 'Melhores Amigos'),
  };

  const circlePost: Post = {
    id: 'p1',
    authorId: 'u1',
    content: 'Somente melhores amigos',
    timestamp: 'Agora',
    visibility: 'Friends',
    circleFilter: 'Melhores Amigos',
    likes: [],
    comments: [],
  };

  assert.equal(canViewCirclePost(circlePost, author, 'u1'), true);
  assert.equal(canViewCirclePost(circlePost, author, 'u2'), true);
  assert.equal(canViewCirclePost(circlePost, author, 'u3'), false);

  author.friendCircles = assignFriendCircle(author.friendCircles, 'u2', '');
  assert.equal(canViewCirclePost(circlePost, author, 'u2'), false);
});

test('formatCallDuration e normalizeBrlAmount validam chamadas e pagamentos WeChat Pay', () => {
  assert.equal(formatCallDuration(0), '00:00');
  assert.equal(formatCallDuration(65), '01:05');

  const valid = normalizeBrlAmount('45,50');
  assert.ok(valid && valid.includes('45,50'));
  assert.equal(normalizeBrlAmount('0'), null);
  assert.equal(normalizeBrlAmount('-5'), null);
  assert.equal(normalizeBrlAmount('99999'), null);
  assert.equal(normalizeBrlAmount('abc'), null);
});

test('Estresse: 20 mil verificações de círculo e valores monetários abaixo de 300ms', () => {
  const start = performance.now();
  const post: Post = {
    id: 'p1',
    authorId: 'u1',
    content: 'x',
    timestamp: '',
    visibility: 'Friends',
    circleFilter: 'Trabalho',
    likes: [],
    comments: [],
  };
  const author = {
    id: 'u1',
    friendCircles: { u2: 'Trabalho' },
  } as unknown as User;

  for (let i = 0; i < 20000; i++) {
    assert.equal(canViewCirclePost(post, author, 'u2'), true);
    assert.ok(normalizeBrlAmount('19,90'));
  }
  const elapsed = performance.now() - start;
  assert.ok(elapsed < 300, `Demorou ${elapsed.toFixed(1)}ms`);
});
