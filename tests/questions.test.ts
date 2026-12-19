import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  createProfileQuestion,
  answerProfileQuestion,
  toggleQuestionLike,
  partitionProfileQuestions,
} from '../src/domain/rules/questions.ts';

test('Pergunta anônima oculta authorId e pergunta identificada mantém autor', () => {
  const anon = createProfileQuestion({
    id: 'q1',
    recipientId: 'user-2',
    authorId: 'user-1',
    question: 'Qual sua lente favorita?',
    isAnonymous: true,
  });
  assert.equal(anon.isAnonymous, true);
  assert.equal(anon.authorId, undefined);

  const open = createProfileQuestion({
    id: 'q2',
    recipientId: 'user-2',
    authorId: 'user-1',
    question: 'Vamos fotografar sábado?',
    isAnonymous: false,
  });
  assert.equal(open.isAnonymous, false);
  assert.equal(open.authorId, 'user-1');
});

test('Responder pergunta move de pendente para respondida e ignora resposta vazia', () => {
  const q1 = createProfileQuestion({
    id: 'q1',
    recipientId: 'user-1',
    authorId: 'user-2',
    question: 'Dica de livro?',
    isAnonymous: true,
  });
  const ignored = answerProfileQuestion([q1], 'q1', '   ');
  assert.equal(partitionProfileQuestions(ignored, 'user-1').pending.length, 1);

  const answered = answerProfileQuestion([q1], 'q1', 'Design do Dia a Dia!', 'Hoje');
  const partitioned = partitionProfileQuestions(answered, 'user-1');
  assert.equal(partitioned.pending.length, 0);
  assert.equal(partitioned.answered.length, 1);
  assert.equal(partitioned.answered[0].answer, 'Design do Dia a Dia!');
  assert.equal(partitioned.answered[0].answeredAt, 'Hoje');
});

test('Curtir pergunta alterna curtida sem duplicar usuário', () => {
  const q1 = createProfileQuestion({
    id: 'q1',
    recipientId: 'user-1',
    authorId: 'user-2',
    question: 'Café ou chá?',
    isAnonymous: true,
  });
  const liked = toggleQuestionLike([q1], 'q1', 'user-3');
  assert.deepEqual(liked[0].likes, ['user-3']);
  const unliked = toggleQuestionLike(liked, 'q1', 'user-3');
  assert.deepEqual(unliked[0].likes, []);
});

test('Estresse: particionar e curtir 10 mil perguntas em tempo hábil', () => {
  const list = Array.from({ length: 10000 }, (_, i) =>
    createProfileQuestion({
      id: `q-${i}`,
      recipientId: i % 2 === 0 ? 'user-1' : 'user-2',
      authorId: 'user-3',
      question: `Pergunta ${i}`,
      isAnonymous: i % 3 === 0,
    })
  );
  const start = performance.now();
  const updated = answerProfileQuestion(list, 'q-0', 'Respondida!');
  const liked = toggleQuestionLike(updated, 'q-0', 'user-4');
  const part = partitionProfileQuestions(liked, 'user-1');
  const elapsed = performance.now() - start;

  assert.equal(part.answered.length, 1);
  assert.equal(part.pending.length, 4999);
  assert.ok(elapsed < 500, `Demorou ${elapsed.toFixed(1)}ms`);
});
