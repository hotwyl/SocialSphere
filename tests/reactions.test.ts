import { test } from 'node:test';
import assert from 'node:assert/strict';
import { applyReaction, getUserReaction, topReactions } from '../src/domain/rules/reactions.ts';

const base = { id: 'p1', authorId: 'a', content: 'x', timestamp: '', visibility: 'Public', likes: ['u9'], comments: [] } as any;

test('curtida antiga conta como "like"', () => {
  assert.equal(getUserReaction(base, 'u9'), 'like');
  assert.equal(getUserReaction(base, 'u1'), null);
});

test('reagir adiciona em likes e reactions', () => {
  const p = applyReaction(base, 'u1', 'love');
  assert.ok(p.likes.includes('u1'));
  assert.equal(p.reactions.u1, 'love');
});

test('repetir a mesma reação remove; trocar mantém uma única curtida', () => {
  const a = applyReaction(base, 'u1', 'love');
  const b = applyReaction(a, 'u1', 'haha');
  assert.equal(b.likes.filter((i: string) => i === 'u1').length, 1);
  assert.equal(b.reactions.u1, 'haha');
  const c = applyReaction(b, 'u1', 'haha');
  assert.ok(!c.likes.includes('u1'));
  assert.equal(c.reactions.u1, undefined);
});

test('topReactions ordena por frequência', () => {
  let p = base;
  p = applyReaction(p, 'u1', 'love');
  p = applyReaction(p, 'u2', 'love');
  assert.equal(topReactions(p)[0], 'love');
});
