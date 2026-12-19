import type {
  GameChallenge,
  GameDefinition,
  GameId,
  GameScoreEntry,
  User,
} from '../types.ts';
import { sanitizeText } from '../../infrastructure/security/security.ts';

export const GAME_CATALOG: GameDefinition[] = [
  {
    id: 'plataforma-salto',
    title: 'Salto Aurora',
    subtitle: 'Plataforma Runner 2D · Ranking da Comunidade',
    description:
      'Corra pelas passarelas de luz, execute saltos duplos sobre barreiras, colete moedas solares e crave sua maior pontuação no pódio.',
    inspiredBy: 'Arcade Plataforma Clássico · HTML5 Canvas',
    category: 'plataforma',
    supportsOnlineDuel: true,
    controlsHint: 'Espaço / Seta ↑ / W ou toque em Pular (suporta duplo salto).',
    maxValidScore: 50000,
    icon: 'fas fa-person-running',
    gradientClass: 'from-blue-600 via-indigo-600 to-violet-600',
    badgeLabel: 'Plataforma 2D',
  },
  {
    id: 'plataforma-torre',
    title: 'Torre Celeste',
    subtitle: 'Escalada Vertical em Plataformas',
    description:
      'Salte de plataforma em plataforma rumo ao topo! Acerte trampolins dourados para ganhar turbo e multiplique combos de altitude.',
    inspiredBy: 'Icy Tower / Doodle Jump · Fórum & Orkut Arcade',
    category: 'plataforma',
    supportsOnlineDuel: true,
    controlsHint: 'Setas ← / → (ou A / D) ou botões laterais táteis na tela.',
    maxValidScore: 50000,
    icon: 'fas fa-rocket',
    gradientClass: 'from-emerald-500 via-teal-600 to-cyan-600',
    badgeLabel: 'Plataforma Vertical',
  },
  {
    id: 'duelo-liga4',
    title: 'Liga 4 Online',
    subtitle: 'Duelo 1v1 Estratégico em Tempo Real',
    description:
      'Desafie usuários online para conectar 4 fichas na horizontal, vertical ou diagonal antes do adversário.',
    inspiredBy: 'MSN Messenger Games · Facebook Messenger · GamePigeon',
    category: 'duelo',
    supportsOnlineDuel: true,
    controlsHint: 'Clique na coluna desejada para soltar sua ficha.',
    maxValidScore: 10000,
    icon: 'fas fa-chess-board',
    gradientClass: 'from-rose-600 via-pink-600 to-orange-500',
    badgeLabel: 'Duelo 1v1 Online',
  },
  {
    id: 'duelo-trivia',
    title: 'Perguntados Arena',
    subtitle: 'Batalha de Conhecimentos & Velocidade',
    description:
      'Responda 5 perguntas cronometradas sobre Tecnologia, Redes Clássicas, Cultura Brasileira e Design em duelos diretos contra amigos online.',
    inspiredBy: 'Perguntados · Discord Trivia · HQ Live',
    category: 'duelo',
    supportsOnlineDuel: true,
    controlsHint: 'Escolha a alternativa correta o mais rápido possível para multiplicar pontos.',
    maxValidScore: 5000,
    icon: 'fas fa-bolt',
    gradientClass: 'from-amber-500 via-orange-500 to-rose-600',
    badgeLabel: 'Trivia & Duelo',
  },
  {
    id: 'social-2048',
    title: '2048 Social',
    subtitle: 'Quebra-Cabeça Viral de Blocos',
    description:
      'Deslize os blocos numéricos pelo tabuleiro, combine potências iguais até alcançar 2048 e supere os pontos da sua rede.',
    inspiredBy: 'WeChat Mini Games · Telegram Gaming · Facebook Instant',
    category: 'redes-sociais',
    supportsOnlineDuel: true,
    controlsHint: 'Setas do teclado (↑ ↓ ← →), deslize no celular ou use os botões de direção.',
    maxValidScore: 100000,
    icon: 'fas fa-table-cells-large',
    gradientClass: 'from-purple-600 via-fuchsia-600 to-pink-500',
    badgeLabel: 'Popular nas Redes',
  },
  {
    id: 'social-termo',
    title: 'Palavras em Rede',
    subtitle: 'Desafio Diário de 5 Letras',
    description:
      'Descubra a palavra secreta de 5 letras em até 6 tentativas observando pistas de posição exata e letra presente.',
    inspiredBy: 'LinkedIn Games · X / Bluesky (Termo / Wordle)',
    category: 'redes-sociais',
    supportsOnlineDuel: true,
    controlsHint: 'Digite pelo teclado físico ou toque nas letras do teclado virtual e pressione Enviar.',
    maxValidScore: 5000,
    icon: 'fas fa-spell-check',
    gradientClass: 'from-sky-500 via-cyan-600 to-teal-600',
    badgeLabel: 'Viral LinkedIn & X',
  },
];

export function isValidGameId(value: string): value is GameId {
  return GAME_CATALOG.some((g) => g.id === value);
}

export function getGameById(gameId: GameId): GameDefinition | undefined {
  return GAME_CATALOG.find((g) => g.id === gameId);
}

export function getOnlineCandidates(users: User[], currentUserId: string): User[] {
  const rankStatus: Record<string, number> = {
    Online: 0,
    Ausente: 1,
    Offline: 2,
  };
  return users
    .filter((u) => u.id !== currentUserId)
    .slice()
    .sort((a, b) => (rankStatus[a.status] ?? 3) - (rankStatus[b.status] ?? 3) || b.followers - a.followers);
}

export function clampValidGameScore(gameId: GameId, rawScore: number): number {
  const game = getGameById(gameId);
  const max = game?.maxValidScore ?? 10000;
  if (!Number.isFinite(rawScore) || rawScore <= 0) return 0;
  return Math.min(max, Math.round(rawScore));
}

export function recordGameScore(
  scores: GameScoreEntry[],
  params: {
    gameId: GameId;
    userId: string;
    score: number;
    won?: boolean;
    updatedAt?: string;
  }
): GameScoreEntry[] {
  const validScore = clampValidGameScore(params.gameId, params.score);
  const wonIncrement = params.won ? 1 : 0;
  const timestamp = params.updatedAt || 'Agora mesmo';
  const existingIdx = scores.findIndex(
    (s) => s.gameId === params.gameId && s.userId === params.userId
  );

  if (existingIdx === -1) {
    return [
      ...scores,
      {
        id: `gs-${params.gameId}-${params.userId}`,
        gameId: params.gameId,
        userId: params.userId,
        score: validScore,
        wins: wonIncrement,
        matchesPlayed: 1,
        updatedAt: timestamp,
      },
    ];
  }

  return scores.map((entry, idx) => {
    if (idx !== existingIdx) return entry;
    return {
      ...entry,
      score: Math.max(entry.score, validScore),
      wins: entry.wins + wonIncrement,
      matchesPlayed: entry.matchesPlayed + 1,
      updatedAt: timestamp,
    };
  });
}

export interface GameRankingRow {
  rank: number;
  user: User;
  bestScore: number;
  wins: number;
  matchesPlayed: number;
  updatedAt: string;
}

export function getLeaderboardForGame(
  scores: GameScoreEntry[],
  users: User[],
  gameId: GameId
): GameRankingRow[] {
  const userMap = new Map(users.map((u) => [u.id, u]));
  return scores
    .filter((entry) => entry.gameId === gameId && userMap.has(entry.userId))
    .slice()
    .sort((a, b) => b.score - a.score || b.wins - a.wins)
    .map((entry, index) => ({
      rank: index + 1,
      user: userMap.get(entry.userId)!,
      bestScore: entry.score,
      wins: entry.wins,
      matchesPlayed: entry.matchesPlayed,
      updatedAt: entry.updatedAt,
    }));
}

export interface GlobalArenaRow {
  rank: number;
  user: User;
  totalPoints: number;
  totalWins: number;
  totalMatches: number;
  gamesPlayed: number;
}

export function getGlobalArenaLeaderboard(
  scores: GameScoreEntry[],
  users: User[]
): GlobalArenaRow[] {
  const summary = new Map<
    string,
    { totalPoints: number; totalWins: number; totalMatches: number; gameIds: Set<GameId> }
  >();

  for (const entry of scores) {
    const prev = summary.get(entry.userId) ?? {
      totalPoints: 0,
      totalWins: 0,
      totalMatches: 0,
      gameIds: new Set<GameId>(),
    };
    prev.totalPoints += entry.score;
    prev.totalWins += entry.wins;
    prev.totalMatches += entry.matchesPlayed;
    prev.gameIds.add(entry.gameId);
    summary.set(entry.userId, prev);
  }

  return users
    .map((user) => {
      const agg = summary.get(user.id);
      return {
        rank: 0,
        user,
        totalPoints: agg?.totalPoints ?? 0,
        totalWins: agg?.totalWins ?? 0,
        totalMatches: agg?.totalMatches ?? 0,
        gamesPlayed: agg?.gameIds.size ?? 0,
      };
    })
    .filter((row) => row.totalMatches > 0)
    .sort((a, b) => b.totalPoints - a.totalPoints || b.totalWins - a.totalWins)
    .map((row, index) => ({ ...row, rank: index + 1 }));
}

export function createGameChallenge(
  challenges: GameChallenge[],
  params: {
    gameId: GameId;
    challengerId: string;
    opponentId: string;
    stakeLabel: string;
    message: string;
  }
): { next: GameChallenge[]; created: GameChallenge | null; error?: string } {
  if (params.challengerId === params.opponentId) {
    return { next: challenges, created: null, error: 'Escolha outro usuário para desafiar.' };
  }
  const cleanStake = sanitizeText(params.stakeLabel).trim().slice(0, 60);
  const cleanMessage = sanitizeText(params.message).trim().slice(0, 240);
  if (!cleanStake || !cleanMessage) {
    return { next: challenges, created: null, error: 'Preencha o título e a mensagem do desafio.' };
  }

  const created: GameChallenge = {
    id: `gch-${Date.now()}-${secureRandomInt(999)}`,
    gameId: params.gameId,
    challengerId: params.challengerId,
    opponentId: params.opponentId,
    stakeLabel: cleanStake,
    message: cleanMessage,
    status: 'pending',
    createdAt: 'Agora mesmo',
  };

  return {
    next: [created, ...challenges],
    created,
  };
}

export function acceptGameChallenge(
  challenges: GameChallenge[],
  challengeId: string
): GameChallenge[] {
  return challenges.map((ch) =>
    ch.id === challengeId && ch.status === 'pending' ? { ...ch, status: 'accepted' } : ch
  );
}

export function declineGameChallenge(
  challenges: GameChallenge[],
  challengeId: string
): GameChallenge[] {
  return challenges.map((ch) =>
    ch.id === challengeId && (ch.status === 'pending' || ch.status === 'accepted')
      ? { ...ch, status: 'declined' }
      : ch
  );
}

export function resolveGameChallenge(
  challenges: GameChallenge[],
  params: {
    challengeId: string;
    playerId: string;
    playerScore: number;
    opponentSimulatedScore?: number;
  }
): { next: GameChallenge[]; completed?: GameChallenge } {
  let completed: GameChallenge | undefined;

  const next = challenges.map((ch) => {
    if (ch.id !== params.challengeId) return ch;
    const isChallenger = ch.challengerId === params.playerId;
    const validPlayerScore = clampValidGameScore(ch.gameId, params.playerScore);

    let challengerScore: number;
    let opponentScore: number;

    if (isChallenger) {
      challengerScore = validPlayerScore;
      opponentScore =
        typeof params.opponentSimulatedScore === 'number'
          ? clampValidGameScore(ch.gameId, params.opponentSimulatedScore)
          : ch.opponentScore || simulateOpponentScore(ch.gameId, validPlayerScore);
    } else {
      opponentScore = validPlayerScore;
      challengerScore = ch.challengerScore ?? simulateOpponentScore(ch.gameId, validPlayerScore);
    }

    const winnerId =
      challengerScore === opponentScore
        ? undefined
        : challengerScore > opponentScore
        ? ch.challengerId
        : ch.opponentId;

    completed = {
      ...ch,
      status: 'completed',
      challengerScore,
      opponentScore,
      winnerId,
      completedAt: 'Agora mesmo',
    };
    return completed;
  });

  return { next, completed };
}

/** PRNG criptográfico uniforme [0, maxExclusive). */
export function secureRandomInt(maxExclusive: number): number {
  if (maxExclusive <= 1) return 0;
  const buf = new Uint32Array(1);
  globalThis.crypto.getRandomValues(buf);
  return buf[0] % maxExclusive;
}

export function simulateOpponentScore(gameId: GameId, baselineScore: number): number {
  const game = getGameById(gameId);
  const max = game?.maxValidScore ?? 10000;
  const factor = 0.72 + (secureRandomInt(48) / 100); // 0.72 .. 1.19
  return Math.min(max, Math.max(50, Math.round(baselineScore * factor)));
}

/* ============================================================================
 * LIGA 4 (CONNECT-4) — Motor Puro
 * ========================================================================== */

export const CONNECT4_ROWS = 6;
export const CONNECT4_COLS = 7;
export type Connect4Cell = 0 | 1 | 2;
export type Connect4Board = Connect4Cell[][];

export function createEmptyConnect4Board(): Connect4Board {
  return Array.from({ length: CONNECT4_ROWS }, () =>
    Array<Connect4Cell>(CONNECT4_COLS).fill(0)
  );
}

export function dropConnect4Piece(
  board: Connect4Board,
  col: number,
  player: 1 | 2
): { nextBoard: Connect4Board; row: number } | null {
  if (col < 0 || col >= CONNECT4_COLS) return null;
  for (let row = CONNECT4_ROWS - 1; row >= 0; row--) {
    if (board[row][col] === 0) {
      const nextBoard = board.map((r, idx) =>
        idx === row ? r.map((c, cIdx) => (cIdx === col ? player : c)) : r
      );
      return { nextBoard, row };
    }
  }
  return null;
}

export function checkConnect4Winner(
  board: Connect4Board
): { winner: 1 | 2 | null; winningCells: [number, number][] } {
  const directions: [number, number][] = [
    [0, 1],
    [1, 0],
    [1, 1],
    [1, -1],
  ];

  for (let r = 0; r < CONNECT4_ROWS; r++) {
    for (let c = 0; c < CONNECT4_COLS; c++) {
      const cell = board[r][c];
      if (cell === 0) continue;
      for (const [dr, dc] of directions) {
        const line: [number, number][] = [[r, c]];
        for (let step = 1; step < 4; step++) {
          const nr = r + dr * step;
          const nc = c + dc * step;
          if (
            nr < 0 ||
            nr >= CONNECT4_ROWS ||
            nc < 0 ||
            nc >= CONNECT4_COLS ||
            board[nr][nc] !== cell
          ) {
            break;
          }
          line.push([nr, nc]);
        }
        if (line.length === 4) {
          return { winner: cell, winningCells: line };
        }
      }
    }
  }
  return { winner: null, winningCells: [] };
}

export function isConnect4Draw(board: Connect4Board): boolean {
  return board[0].every((cell) => cell !== 0);
}

/** Escolhe jogada tática para o adversário no Liga 4 (vencer > bloquear > centro > aleatória). */
export function chooseConnect4BotColumn(board: Connect4Board, botPlayer: 1 | 2 = 2): number {
  const humanPlayer: 1 | 2 = botPlayer === 2 ? 1 : 2;
  const validCols: number[] = [];
  for (let c = 0; c < CONNECT4_COLS; c++) {
    if (board[0][c] === 0) validCols.push(c);
  }
  if (validCols.length === 0) return -1;

  for (const col of validCols) {
    const res = dropConnect4Piece(board, col, botPlayer);
    if (res && checkConnect4Winner(res.nextBoard).winner === botPlayer) return col;
  }

  for (const col of validCols) {
    const res = dropConnect4Piece(board, col, humanPlayer);
    if (res && checkConnect4Winner(res.nextBoard).winner === humanPlayer) return col;
  }

  if (validCols.includes(3) && secureRandomInt(100) < 60) return 3;
  return validCols[secureRandomInt(validCols.length)];
}

/* ============================================================================
 * 2048 SOCIAL — Motor Puro
 * ========================================================================== */

export type Grid2048 = number[][];
export type Direction2048 = 'left' | 'right' | 'up' | 'down';

export function createInitial2048Grid(): Grid2048 {
  const grid = Array.from({ length: 4 }, () => [0, 0, 0, 0]);
  return spawnRandom2048Tile(spawnRandom2048Tile(grid));
}

export function spawnRandom2048Tile(grid: Grid2048): Grid2048 {
  const empty: [number, number][] = [];
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      if (grid[r][c] === 0) empty.push([r, c]);
    }
  }
  if (empty.length === 0) return grid;
  const [rr, cc] = empty[secureRandomInt(empty.length)];
  const value = secureRandomInt(10) === 0 ? 4 : 2;
  return grid.map((row, rIdx) =>
    rIdx === rr ? row.map((cell, cIdx) => (cIdx === cc ? value : cell)) : row
  );
}

function slideLineLeft(line: number[]): { next: number[]; gained: number } {
  const compact = line.filter((n) => n !== 0);
  const merged: number[] = [];
  let gained = 0;

  for (let i = 0; i < compact.length; i++) {
    if (i + 1 < compact.length && compact[i] === compact[i + 1]) {
      const doubled = compact[i] * 2;
      merged.push(doubled);
      gained += doubled;
      i++;
    } else {
      merged.push(compact[i]);
    }
  }

  while (merged.length < 4) merged.push(0);
  return { next: merged, gained };
}

export function move2048Grid(
  grid: Grid2048,
  direction: Direction2048
): { nextGrid: Grid2048; gained: number; moved: boolean } {
  let gained = 0;
  let moved = false;
  const result = Array.from({ length: 4 }, () => [0, 0, 0, 0]);

  for (let i = 0; i < 4; i++) {
    let line: number[];
    if (direction === 'left') line = grid[i];
    else if (direction === 'right') line = [...grid[i]].reverse();
    else if (direction === 'up') line = [grid[0][i], grid[1][i], grid[2][i], grid[3][i]];
    else line = [grid[3][i], grid[2][i], grid[1][i], grid[0][i]];

    const slid = slideLineLeft(line);
    gained += slid.gained;
    const restored =
      direction === 'right' || direction === 'down' ? [...slid.next].reverse() : slid.next;

    for (let j = 0; j < 4; j++) {
      if (direction === 'left' || direction === 'right') {
        result[i][j] = restored[j];
        if (result[i][j] !== grid[i][j]) moved = true;
      } else {
        result[j][i] = restored[j];
        if (result[j][i] !== grid[j][i]) moved = true;
      }
    }
  }

  return { nextGrid: result, gained, moved };
}

export function canMove2048(grid: Grid2048): boolean {
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      if (grid[r][c] === 0) return true;
      if (c + 1 < 4 && grid[r][c] === grid[r][c + 1]) return true;
      if (r + 1 < 4 && grid[r][c] === grid[r + 1][c]) return true;
    }
  }
  return false;
}

/* ============================================================================
 * PALAVRAS EM REDE (TERMO / WORDLE PT-BR) — Motor Puro
 * ========================================================================== */

export const WORDLE_PT_WORDS = [
  'REDES',
  'SINAL',
  'LINKS',
  'MURAL',
  'CHATS',
  'DADOS',
  'JOGOS',
  'AMIGO',
  'PRAIA',
  'TERMO',
  'NUVEM',
  'PORTA',
  'TEXTO',
  'IDEIA',
  'LIVRO',
  'FOTOS',
  'SOMAR',
  'VALOR',
  'TEMPO',
  'SALTO',
  'FORUM',
  'PLANO',
  'CORES',
].filter((w) => w.length === 5);

export type WordLetterState = 'correct' | 'present' | 'absent';

export function evaluateWordleGuess(guessRaw: string, targetRaw: string): WordLetterState[] {
  const guess = guessRaw.toUpperCase().slice(0, 5);
  const target = targetRaw.toUpperCase().slice(0, 5);
  const result: WordLetterState[] = Array(5).fill('absent');
  const remaining: Record<string, number> = {};

  for (let i = 0; i < 5; i++) {
    if (guess[i] === target[i]) {
      result[i] = 'correct';
    } else {
      const ch = target[i];
      remaining[ch] = (remaining[ch] || 0) + 1;
    }
  }

  for (let i = 0; i < 5; i++) {
    if (result[i] === 'correct') continue;
    const ch = guess[i];
    if (remaining[ch] && remaining[ch] > 0) {
      result[i] = 'present';
      remaining[ch] -= 1;
    }
  }

  return result;
}
