import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  acceptGameChallenge,
  canMove2048,
  checkConnect4Winner,
  chooseConnect4BotColumn,
  clampValidGameScore,
  createEmptyConnect4Board,
  createGameChallenge,
  declineGameChallenge,
  dropConnect4Piece,
  evaluateWordleGuess,
  getGlobalArenaLeaderboard,
  getLeaderboardForGame,
  getOnlineCandidates,
  move2048Grid,
  recordGameScore,
  resolveGameChallenge,
} from '../src/domain/rules/games.ts';
import { GameChallengeSchema } from '../src/domain/schemas/socialSchemas.ts';
import type { GameScoreEntry, User } from '../src/domain/types.ts';

const mockUsers: User[] = [
  {
    id: 'u1',
    name: 'Alice',
    handle: '@alice',
    avatar: '',
    avatarBg: 'from-blue-600 to-indigo-600',
    coverPhoto: '',
    status: 'Online' as User['status'],
    hasStory: false,
    friends: [],
    followers: 100,
    following: 50,
    bio: '',
    location: 'SP',
    role: 'Design',
  },
  {
    id: 'u2',
    name: 'Roberto',
    handle: '@roberto',
    avatar: '',
    avatarBg: 'from-slate-600 to-slate-800',
    coverPhoto: '',
    status: 'Offline' as User['status'],
    hasStory: false,
    friends: [],
    followers: 90,
    following: 20,
    bio: '',
    location: 'RJ',
    role: 'Dev',
  },
  {
    id: 'u3',
    name: 'Diana',
    handle: '@diana',
    avatar: '',
    avatarBg: 'from-rose-600 to-pink-600',
    coverPhoto: '',
    status: 'Online' as User['status'],
    hasStory: false,
    friends: [],
    followers: 250,
    following: 40,
    bio: '',
    location: 'BA',
    role: 'Curadora',
  },
];

test('Jogos: clampValidGameScore bloqueia valores negativos/NaN e aplica teto anti-trapaça', () => {
  assert.equal(clampValidGameScore('plataforma-salto', -50), 0);
  assert.equal(clampValidGameScore('plataforma-salto', Number.NaN), 0);
  assert.equal(clampValidGameScore('plataforma-salto', 9999999), 50000);
  assert.equal(clampValidGameScore('duelo-trivia', 640), 640);
});

test('Jogos: recordGameScore preserva maior recorde e ordena ranking por jogo e pódio geral', () => {
  let scores: GameScoreEntry[] = [];
  scores = recordGameScore(scores, { gameId: 'plataforma-salto', userId: 'u1', score: 300, won: true });
  scores = recordGameScore(scores, { gameId: 'plataforma-salto', userId: 'u1', score: 120, won: false });
  scores = recordGameScore(scores, { gameId: 'plataforma-salto', userId: 'u3', score: 540, won: true });
  scores = recordGameScore(scores, { gameId: 'social-2048', userId: 'u1', score: 900, won: true });

  const runnerBoard = getLeaderboardForGame(scores, mockUsers, 'plataforma-salto');
  assert.equal(runnerBoard.length, 2);
  assert.equal(runnerBoard[0].user.id, 'u3');
  assert.equal(runnerBoard[0].bestScore, 540);
  assert.equal(runnerBoard[1].bestScore, 300);
  assert.equal(runnerBoard[1].matchesPlayed, 2);

  const globalBoard = getGlobalArenaLeaderboard(scores, mockUsers);
  assert.equal(globalBoard[0].user.id, 'u1');
  assert.equal(globalBoard[0].totalPoints, 1200);
  assert.equal(globalBoard[1].user.id, 'u3');
});

test('Jogos Online: prioriza usuários Online e executa fluxo completo de desafio 1v1', () => {
  const candidates = getOnlineCandidates(mockUsers, 'u1');
  assert.equal(candidates[0].id, 'u3'); // Diana está Online
  assert.equal(candidates[1].id, 'u2'); // Roberto está Offline

  const selfChallenge = createGameChallenge([], {
    gameId: 'duelo-liga4',
    challengerId: 'u1',
    opponentId: 'u1',
    stakeLabel: 'Duelo',
    message: 'Teste',
  });
  assert.equal(selfChallenge.created, null);

  const validChallenge = createGameChallenge([], {
    gameId: 'duelo-liga4',
    challengerId: 'u1',
    opponentId: 'u3',
    stakeLabel: 'Liderança da Semana',
    message: 'Vamos jogar uma melhor de 1!',
  });
  assert.ok(validChallenge.created);
  const id = validChallenge.created!.id;

  const accepted = acceptGameChallenge(validChallenge.next, id);
  assert.equal(accepted[0].status, 'accepted');

  const resolved = resolveGameChallenge(accepted, {
    challengeId: id,
    playerId: 'u1',
    playerScore: 420,
    opponentSimulatedScore: 180,
  });
  assert.equal(resolved.completed?.status, 'completed');
  assert.equal(resolved.completed?.winnerId, 'u1');

  const second = createGameChallenge([], {
    gameId: 'social-termo',
    challengerId: 'u3',
    opponentId: 'u1',
    stakeLabel: 'Desafio Palavras',
    message: 'Consegue acertar rápido?',
  });
  const declined = declineGameChallenge(second.next, second.created!.id);
  assert.equal(declined[0].status, 'declined');
});

test('Motores Puros: Liga 4, 2048 Social e Palavras em Rede funcionam corretamente', () => {
  // Liga 4
  let board = createEmptyConnect4Board();
  for (let c = 0; c < 4; c++) {
    const move = dropConnect4Piece(board, c, 1);
    assert.ok(move);
    board = move!.nextBoard;
  }
  const win = checkConnect4Winner(board);
  assert.equal(win.winner, 1);
  assert.equal(win.winningCells.length, 4);

  // Bot bloqueia linha quase formada pelo jogador 1
  let blockBoard = createEmptyConnect4Board();
  for (let c = 0; c < 3; c++) {
    blockBoard = dropConnect4Piece(blockBoard, c, 1)!.nextBoard;
  }
  const botCol = chooseConnect4BotColumn(blockBoard, 2);
  assert.equal(botCol, 3);

  // 2048 Social
  const grid = [
    [2, 2, 4, 0],
    [0, 0, 0, 0],
    [0, 0, 0, 0],
    [0, 0, 0, 0],
  ];
  const moved = move2048Grid(grid, 'left');
  assert.equal(moved.moved, true);
  assert.equal(moved.gained, 4);
  assert.deepEqual(moved.nextGrid[0], [4, 4, 0, 0]);
  assert.equal(canMove2048(moved.nextGrid), true);

  // Palavras em Rede (letras repetidas e deslocadas)
  assert.deepEqual(evaluateWordleGuess('ARARA', 'AMORA'), [
    'correct',
    'absent',
    'absent',
    'correct',
    'correct',
  ]);
  assert.deepEqual(evaluateWordleGuess('AROMA', 'AMORA'), [
    'correct',
    'present',
    'correct',
    'present',
    'correct',
  ]);
});

test('Segurança e Estresse Jogos: bloqueia XSS/SQLi em desafios e suporta 10 mil registros', () => {
  const xssCheck = GameChallengeSchema.safeParse({
    gameId: 'duelo-liga4',
    opponentId: 'u3',
    stakeLabel: '<script>alert(1)</script>',
    message: 'Mensagem normal válida.',
  });
  assert.equal(xssCheck.success, false);

  const sqliCheck = GameChallengeSchema.safeParse({
    gameId: 'duelo-liga4',
    opponentId: 'u3',
    stakeLabel: 'Partida Amistosa',
    message: "' OR 1=1; DROP TABLE users;--",
  });
  assert.equal(sqliCheck.success, false);

  const t0 = performance.now();
  let scores: GameScoreEntry[] = [];
  for (let i = 0; i < 10000; i++) {
    scores = recordGameScore(scores, {
      gameId: 'plataforma-salto',
      userId: i % 2 === 0 ? 'u1' : 'u3',
      score: i % 950,
      won: i % 3 === 0,
    });
  }
  const ranking = getLeaderboardForGame(scores, mockUsers, 'plataforma-salto');
  const elapsed = performance.now() - t0;
  assert.equal(ranking.length, 2);
  assert.ok(elapsed < 250, `Ranking lento: ${elapsed.toFixed(1)}ms`);
});
