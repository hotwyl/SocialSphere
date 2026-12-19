import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  computeAffinityScore,
  computeDegreesOfSeparation,
  getSameClassmates,
  hasSharedEducation,
} from '../src/domain/rules/networkGraph.ts';
import {
  addUserSkill,
  getDailyFortune,
  removeUserSkill,
  sendProfileLuv,
  toggleProfileFan,
  toggleSkillEndorsement,
} from '../src/domain/rules/profileInteractions.ts';
import {
  addCommunityChatMessage,
  addCommunityNote,
  createGroupConversation,
  createLocalWhisper,
  filterVisibleWhispers,
  replyLocalWhisper,
  splitBillPerParticipant,
  toggleChatMessageReaction,
  toggleCommunityVoiceLounge,
  toggleEventRsvp,
  voteChatMessagePoll,
  voteCommunityNote,
  voteLocalWhisper,
} from '../src/domain/rules/socialExpansion.ts';
import {
  CommunityEventSchema,
  CommunityNoteSchema,
  GroupChatSchema,
  LocalWhisperSchema,
  UserSkillSchema,
} from '../src/domain/schemas/socialSchemas.ts';
import { pathToView, viewToPath } from '../src/application/router/routeMapper.ts';
import { resolvePageSeo } from '../src/infrastructure/web/seo.ts';
import type { Community, CommunityEvent, Conversation, LocalWhisper, Post, User } from '../src/domain/types.ts';

function makeUser(id: string, name: string, friends: string[], extra: Partial<User> = {}): User {
  return {
    id,
    name,
    handle: `@${id}`,
    avatar: '',
    avatarBg: 'from-blue-600 to-indigo-600',
    coverPhoto: '',
    status: 'Online' as User['status'],
    hasStory: false,
    friends,
    followers: 10,
    following: friends.length,
    bio: 'Membro',
    location: 'Florianópolis, SC',
    role: 'Criador',
    ...extra,
  };
}

test('SixDegrees BFS: calcula 0, 1, 2, 3 graus e desconectados', () => {
  const users: User[] = [
    makeUser('u1', 'Alice Silva', ['u2']),
    makeUser('u2', 'Roberto Souza', ['u1', 'u3']),
    makeUser('u3', 'Carlos Mendes', ['u2', 'u4']),
    makeUser('u4', 'Diana Pires', ['u3']),
    makeUser('u5', 'Isolado', []),
  ];

  assert.equal(computeDegreesOfSeparation(users, 'u1', 'u1').degree, 0);
  const d1 = computeDegreesOfSeparation(users, 'u1', 'u2');
  assert.equal(d1.degree, 1);
  assert.match(d1.label, /1º grau/);

  const d2 = computeDegreesOfSeparation(users, 'u1', 'u3');
  assert.equal(d2.degree, 2);
  assert.deepEqual(d2.pathIds, ['u1', 'u2', 'u3']);
  assert.match(d2.label, /Via Roberto/);

  const d3 = computeDegreesOfSeparation(users, 'u1', 'u4');
  assert.equal(d3.degree, 3);
  assert.match(d3.label, /Roberto → Carlos/);

  const dNull = computeDegreesOfSeparation(users, 'u1', 'u5');
  assert.equal(dNull.degree, null);
});

test('Classmates e Friendster Afinidade: detecta mesma turma e calcula afinidade', () => {
  const u1 = makeUser('u1', 'Alice', ['u2', 'u0'], {
    education: 'UFSC · Design & Fotografia (2019)',
    interests: ['Fotografia 35mm', 'Café'],
  });
  const u2 = makeUser('u2', 'Mariana', ['u1', 'u0'], {
    education: 'UFSC · Design & Fotografia (2020)',
    interests: ['Fotografia 35mm'],
  });
  const u3 = makeUser('u3', 'Eduardo', [], {
    education: 'UFMG · Arquitetura (2017)',
    location: 'Belo Horizonte, MG',
  });

  const communities: Community[] = [
    {
      id: 'c1',
      name: 'Foto BR',
      category: 'Arte',
      description: 'Foto',
      accentColor: 'bg-blue-600',
      ownerId: 'u1',
      memberIds: ['u1', 'u2'],
      topics: [],
    },
  ];

  assert.equal(hasSharedEducation(u1, u2), true);
  assert.equal(hasSharedEducation(u1, u3), false);
  assert.deepEqual(
    getSameClassmates([u1, u2, u3], u1).map((u) => u.id),
    ['u2']
  );

  const aff = computeAffinityScore({ currentUser: u1, targetUser: u2, communities });
  assert.ok(aff.score >= 70, `Esperava afinidade alta, obteve ${aff.score}`);
  assert.ok(aff.reasons.some((r) => r.includes('Mesma turma')));
});

test('Orkut Sorte do Dia & Fãs, Bebo Luv e LinkedIn Endossos', () => {
  const f1 = getDailyFortune('user-1', '2026-12-19', 0);
  const f2 = getDailyFortune('user-1', '2026-12-19', 0);
  const fNext = getDailyFortune('user-1', '2026-12-19', 1);
  assert.deepEqual(f1, f2);
  assert.notEqual(f1.title, fNext.title);

  let users = [makeUser('u1', 'Alice', []), makeUser('u2', 'Roberto', [])];

  // Auto-fã bloqueado
  assert.equal(toggleProfileFan(users, 'u1', 'u1').isNowFan, false);
  const fanRes = toggleProfileFan(users, 'u2', 'u1');
  assert.equal(fanRes.isNowFan, true);
  users = fanRes.users;
  assert.deepEqual(users[1].fans, ['u1']);

  // Luv único por remetente
  const luv1 = sendProfileLuv(users, 'u2', 'u1');
  assert.equal(luv1.sentNow, true);
  assert.equal(luv1.users[1].luvsCount, 1);
  const luvDup = sendProfileLuv(luv1.users, 'u2', 'u1');
  assert.equal(luvDup.sentNow, false);
  users = luv1.users;

  // Competências + endossos
  users[1] = addUserSkill(users[1], 'TypeScript');
  users[1] = addUserSkill(users[1], 'typescript'); // ignora duplicado
  assert.equal(users[1].skills?.length, 1);

  const endorsed = toggleSkillEndorsement(users, 'u2', 'TypeScript', 'u1');
  assert.equal(endorsed.endorsedNow, true);
  assert.deepEqual(endorsed.users[1].skills?.[0].endorsedBy, ['u1']);

  const unendorsed = toggleSkillEndorsement(endorsed.users, 'u2', 'TypeScript', 'u1');
  assert.equal(unendorsed.endorsedNow, false);
  assert.deepEqual(unendorsed.users[1].skills?.[0].endorsedBy, []);

  const removed = removeUserSkill(unendorsed.users[1], 'TypeScript');
  assert.equal(removed.skills?.length, 0);
});

test('Notas da Comunidade (X), Eventos RSVP (Facebook) e Mural Local (Yik Yak)', () => {
  const posts: Post[] = [
    {
      id: 'p1',
      authorId: 'u1',
      content: 'Teste de nota',
      timestamp: 'Hoje',
      visibility: 'Public',
      likes: [],
      comments: [],
    },
  ];
  const withNote = addCommunityNote(posts, 'p1', 'u2', 'Fonte confirmada pela documentação oficial.');
  assert.equal(withNote[0].communityNotes?.length, 1);
  const noteId = withNote[0].communityNotes![0].id;
  const votedNote = voteCommunityNote(withNote, 'p1', noteId, 'u3', true);
  assert.equal(votedNote[0].communityNotes![0].helpfulVotes.length, 2);

  // Eventos RSVP
  const events: CommunityEvent[] = [
    {
      id: 'ev1',
      title: 'Encontro Fotográfico',
      description: 'Caminhada no centro',
      dateLabel: 'Sábado',
      timeLabel: '09:00',
      location: 'Centro',
      modality: 'Presencial',
      category: 'Encontro',
      organizerId: 'u1',
      goingIds: [],
      interestedIds: [],
      timestamp: 'Hoje',
    },
  ];
  const evInterested = toggleEventRsvp(events, 'ev1', 'u2', 'interested');
  assert.deepEqual(evInterested[0].interestedIds, ['u2']);
  const evGoing = toggleEventRsvp(evInterested, 'ev1', 'u2', 'going');
  assert.deepEqual(evGoing[0].goingIds, ['u2']);
  assert.deepEqual(evGoing[0].interestedIds, []);

  // Yik Yak Mural Local e auto-ocultação por score <= -3
  let whispers: LocalWhisper[] = [];
  whispers = createLocalWhisper(whispers, {
    city: 'Florianópolis, SC',
    text: 'Café excelente na rua Bocaiúva!',
    topicTag: '#cafe',
  });
  assert.equal(whispers.length, 1);
  assert.equal(whispers[0].topicTag, 'cafe');

  const wid = whispers[0].id;
  whispers = replyLocalWhisper(whispers, wid, 'Concordo totalmente!');
  assert.equal(whispers[0].replies.length, 1);

  whispers = voteLocalWhisper(whispers, wid, 'u1', -1);
  whispers = voteLocalWhisper(whispers, wid, 'u2', -1);
  assert.equal(filterVisibleWhispers(whispers, 'Florianópolis, SC').length, 1);
  whispers = voteLocalWhisper(whispers, wid, 'u3', -1); // score == -3 -> ocultado
  assert.equal(filterVisibleWhispers(whispers, 'Florianópolis, SC').length, 0);
});

test('Discord Chat/Voz e Grupos de Chat WhatsApp/Telegram/WeChat Split', () => {
  let communities: Community[] = [
    {
      id: 'c1',
      name: 'Devs BR',
      category: 'Tech',
      description: 'Dev',
      accentColor: 'bg-blue-600',
      ownerId: 'u1',
      memberIds: ['u1', 'u2'],
      topics: [],
    },
  ];
  communities = toggleCommunityVoiceLounge(communities, 'c1', 'u1');
  assert.deepEqual(communities[0].voiceParticipantIds, ['u1']);
  communities = addCommunityChatMessage(communities, 'c1', 'u1', 'Bem-vindos à sala!');
  assert.equal(communities[0].communityChat?.length, 1);

  assert.equal(createGroupConversation({ groupName: 'Só dois', creatorId: 'u1', memberIds: ['u2'] }), null);
  const group = createGroupConversation({
    groupName: 'Turma Design',
    creatorId: 'u1',
    memberIds: ['u2', 'u3'],
  });
  assert.ok(group && group.isGroup && group.participantIds.length === 3);

  let convos: Conversation[] = [
    {
      ...group!,
      messages: [
        ...group!.messages,
        {
          id: 'mpoll',
          senderId: 'u1',
          text: 'Enquete',
          timestamp: '10:00',
          poll: {
            question: 'Dia?',
            options: [
              { id: 'o1', label: 'Sábado', votes: [] },
              { id: 'o2', label: 'Domingo', votes: [] },
            ],
          },
        },
      ],
    },
  ];
  convos = toggleChatMessageReaction(convos, group!.id, 'mpoll', 'u2', '🔥');
  assert.deepEqual(convos[0].messages[1].reactions?.['🔥'], ['u2']);
  convos = voteChatMessagePoll(convos, group!.id, 'mpoll', 'o1', 'u2');
  assert.deepEqual(convos[0].messages[1].poll?.options[0].votes, ['u2']);

  const split = splitBillPerParticipant('100,00', 4);
  assert.ok(split && split.includes('25,00'));
  assert.equal(splitBillPerParticipant('-10', 2), null);
});

test('Zod Schemas & Rotas/SEO para novos módulos bloqueiam XSS/SQLi', () => {
  assert.equal(
    CommunityEventSchema.safeParse({
      title: '<script>alert(1)</script>',
      description: 'Descrição válida suficiente',
      dateLabel: 'Amanhã',
      timeLabel: '18:00',
      location: 'Online',
      modality: 'Online',
      category: 'Workshop',
    }).success,
    false
  );
  assert.equal(
    LocalWhisperSchema.safeParse({
      city: 'São Paulo, SP',
      text: "'; DROP TABLE users;--",
      topicTag: 'alerta',
    }).success,
    false
  );
  assert.equal(CommunityNoteSchema.safeParse({ text: 'curta' }).success, false);
  assert.equal(UserSkillSchema.safeParse({ name: 'Design System' }).success, true);
  assert.equal(
    GroupChatSchema.safeParse({ groupName: 'Grupo Válido', memberIds: ['u2'] }).success,
    false
  );

  const path = viewToPath({ type: 'events' });
  assert.equal(path, '/eventos');
  assert.deepEqual(pathToView(path), { type: 'events' });

  const seo = resolvePageSeo({
    hasEnteredApp: true,
    view: { type: 'events' },
    users: [],
    communities: [],
  });
  assert.equal(seo.pathSegment, '/eventos');
  assert.match(seo.title, /Eventos/);
});

test('Estresse: 10 mil cálculos de graus de separação, afinidade e sussurros abaixo de 350ms', () => {
  const users: User[] = [
    makeUser('u1', 'Alice', ['u2']),
    makeUser('u2', 'Roberto', ['u1', 'u3']),
    makeUser('u3', 'Carlos', ['u2', 'u4']),
    makeUser('u4', 'Diana', ['u3']),
  ];
  const whispers: LocalWhisper[] = [
    { id: 'w1', city: 'Florianópolis, SC', text: 'Ok', timestamp: '1m', upvotes: ['u1'], downvotes: [], replies: [] },
    { id: 'w2', city: 'Florianópolis, SC', text: 'Spam', timestamp: '1m', upvotes: [], downvotes: ['u1', 'u2', 'u3'], replies: [] },
  ];

  const start = performance.now();
  for (let i = 0; i < 10000; i++) {
    assert.equal(computeDegreesOfSeparation(users, 'u1', 'u4').degree, 3);
    assert.equal(filterVisibleWhispers(whispers, 'Florianópolis, SC').length, 1);
  }
  const elapsed = performance.now() - start;
  assert.ok(elapsed < 350, `Demorou ${elapsed.toFixed(1)}ms`);
});
