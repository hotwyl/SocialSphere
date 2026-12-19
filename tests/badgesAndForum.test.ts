import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  BADGE_CATALOG,
  collectProfileBadge,
  getBadgeById,
  toggleEquipProfileBadge,
} from '../src/domain/rules/badges.ts';
import {
  createForumThread,
  markForumBestAnswer,
  replyForumThread,
  sortForumThreads,
  voteForumReply,
  voteForumThread,
} from '../src/domain/rules/forum.ts';
import type { User } from '../src/domain/types.ts';

test('Selos do Perfil: coleta sem duplicar e fixa até no máximo 3 selos no destaque', () => {
  let user = {
    id: 'u1',
    name: 'Alice',
    unlockedBadges: [],
    equippedBadges: [],
  } as unknown as User;

  assert.ok(BADGE_CATALOG.length >= 6);
  assert.ok(getBadgeById('badge-pioneer'));

  user = collectProfileBadge(user, 'badge-pioneer');
  user = collectProfileBadge(user, 'badge-pioneer');
  assert.deepEqual(user.unlockedBadges, ['badge-pioneer']);

  user = toggleEquipProfileBadge(user, 'badge-pioneer', 3);
  user = toggleEquipProfileBadge(user, 'badge-storyteller', 3);
  user = toggleEquipProfileBadge(user, 'badge-forum-sage', 3);
  user = toggleEquipProfileBadge(user, 'badge-legend', 3);

  assert.equal(user.equippedBadges?.length, 3);
  assert.ok(!user.equippedBadges?.includes('badge-pioneer'));
  assert.ok(user.equippedBadges?.includes('badge-legend'));
  assert.ok(user.unlockedBadges?.includes('badge-pioneer'));
});

test('Fórum Aberto: cria tópico, responde, vota, marca melhor resposta e ordena', () => {
  const t1 = createForumThread({
    id: 't1',
    title: 'Dúvida 1',
    category: 'Geral',
    authorId: 'u1',
    content: 'Conteúdo 1',
  });
  const t2 = createForumThread({
    id: 't2',
    title: 'Dúvida 2',
    category: 'Tecnologia',
    authorId: 'u2',
    content: 'Conteúdo 2',
  });

  let threads = [t1, t2];
  threads = replyForumThread(threads, 't1', 'u2', 'Aqui está a solução!', 'r1');
  threads = voteForumThread(threads, 't2', 'u1', 1);
  threads = voteForumReply(threads, 't1', 'r1', 'u1', 1);
  threads = markForumBestAnswer(threads, 't1', 'r1');

  assert.equal(threads[0].bestReplyId, 'r1');
  assert.equal(threads[0].replies[0].upvotes.length, 2);

  const unanswered = sortForumThreads(threads, 'unanswered');
  assert.deepEqual(unanswered.map((t) => t.id), ['t2']);

  const top = sortForumThreads(threads, 'top');
  assert.equal(top[0].id, 't2');
});

test('Estresse Fórum e Selos: 10 mil operações abaixo de 300ms', () => {
  const start = performance.now();
  let threads = [
    createForumThread({
      id: 't1',
      title: 'Carga',
      category: 'Geral',
      authorId: 'u1',
      content: 'Teste',
    }),
  ];
  for (let i = 0; i < 10000; i++) {
    threads = voteForumThread(threads, 't1', `u-${i % 25}`, i % 2 === 0 ? 1 : -1);
  }
  const elapsed = performance.now() - start;
  assert.ok(elapsed < 300, `Demorou ${elapsed.toFixed(1)}ms`);
});
