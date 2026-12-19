import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  applyVote,
  getUserVote,
  getVoteScore,
  sortTopicsByScore,
} from '../src/domain/rules/communityVoting.ts';
import {
  CHAT_STICKERS,
  EPHEMERAL_DURATION_MS,
  formatRemainingSeconds,
  isMessageExpired,
} from '../src/domain/rules/messages.ts';
import type { CommunityTopic, Message } from '../src/domain/types.ts';

test('Votos Reddit: upvote, troca para downvote e remoção ao repetir voto', () => {
  const step1 = applyVote([], [], 'u1', 1);
  assert.equal(getVoteScore(step1.upvotes, step1.downvotes), 1);
  assert.equal(getUserVote(step1.upvotes, step1.downvotes, 'u1'), 1);

  // Troca para negativo sem duplicar
  const step2 = applyVote(step1.upvotes, step1.downvotes, 'u1', -1);
  assert.equal(getVoteScore(step2.upvotes, step2.downvotes), -1);
  assert.equal(getUserVote(step2.upvotes, step2.downvotes, 'u1'), -1);
  assert.equal(step2.upvotes.length, 0);

  // Repetir voto negativo remove
  const step3 = applyVote(step2.upvotes, step2.downvotes, 'u1', -1);
  assert.equal(getVoteScore(step3.upvotes, step3.downvotes), 0);
  assert.equal(getUserVote(step3.upvotes, step3.downvotes, 'u1'), 0);
});

test('sortTopicsByScore ordena tópicos pelo saldo líquido de votos', () => {
  const topics: CommunityTopic[] = [
    { id: 't1', title: 'A', authorId: 'u1', content: 'x', timestamp: '', replies: [], upvotes: ['u1'], downvotes: [] },
    { id: 't2', title: 'B', authorId: 'u2', content: 'y', timestamp: '', replies: [], upvotes: ['u1', 'u2', 'u3'], downvotes: [] },
    { id: 't3', title: 'C', authorId: 'u3', content: 'z', timestamp: '', replies: [], upvotes: [], downvotes: ['u1'] },
  ];
  const sorted = sortTopicsByScore(topics);
  assert.deepEqual(sorted.map((t) => t.id), ['t2', 't1', 't3']);
});

test('Mensagens temporárias: expiração por timestamp e contagem regressiva', () => {
  const baseNow = 1000000;
  const ephemeral: Message = {
    id: 'm1',
    senderId: 'u1',
    text: 'Segredo temporário',
    timestamp: '10:00',
    expiresAt: baseNow + EPHEMERAL_DURATION_MS,
  };
  const regular: Message = { id: 'm2', senderId: 'u1', text: 'Normal', timestamp: '10:01' };

  assert.equal(isMessageExpired(regular, baseNow + 9999999), false);
  assert.equal(isMessageExpired(ephemeral, baseNow + 10000), false);
  assert.equal(formatRemainingSeconds(ephemeral.expiresAt!, baseNow + 10000), '20s');
  assert.equal(isMessageExpired(ephemeral, baseNow + EPHEMERAL_DURATION_MS), true);
  assert.ok(CHAT_STICKERS.length >= 6);
});

test('Carga de votação: 20 mil operações em menos de 300ms', () => {
  const start = performance.now();
  let up: string[] = [];
  let down: string[] = [];
  for (let i = 0; i < 20000; i++) {
    const res = applyVote(up, down, `u-${i % 100}`, i % 2 === 0 ? 1 : -1);
    up = res.upvotes;
    down = res.downvotes;
  }
  const elapsed = performance.now() - start;
  assert.ok(elapsed < 300, `Demorou ${elapsed.toFixed(1)}ms`);
});
