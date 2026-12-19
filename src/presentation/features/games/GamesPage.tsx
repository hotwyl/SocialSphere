import React, { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import type { z } from 'zod';
import type {
  GameCategory,
  GameChallenge,
  GameId,
  GameScoreEntry,
  User,
} from '../../../domain/types';
import { UserStatus } from '../../../domain/types';
import type { View } from '../../../domain/navigation';
import { GameChallengeSchema } from '../../../domain/schemas/socialSchemas';
import {
  GAME_CATALOG,
  getGameById,
  getGlobalArenaLeaderboard,
  getLeaderboardForGame,
  getOnlineCandidates,
} from '../../../domain/rules/games';
import { getCsrfToken, validateSecureForm } from '../../../infrastructure/security/security';
import { useGuardedSubmit } from '../../../application/hooks/requestGuard';
import { Card } from '../../../shared/components/Card';
import { Avatar } from '../../../shared/components/Avatar';
import { Tooltip } from '../../../shared/components/Tooltip';
import { PageGuide } from '../../../shared/components/PageGuide';
import { SecurityFields } from '../../../shared/components/SecurityFields';
import { PlatformRunnerGame } from './PlatformRunnerGame';
import { PlatformClimbGame } from './PlatformClimbGame';
import { ConnectFourDuelGame } from './ConnectFourDuelGame';
import { SocialTriviaGame } from './SocialTriviaGame';
import { Social2048Game } from './Social2048Game';
import { SocialWordGame } from './SocialWordGame';

type GameChallengeFormValues = z.infer<typeof GameChallengeSchema>;

interface GamesPageProps {
  initialGameId?: GameId;
  users: User[];
  currentUser: User;
  gameScores: GameScoreEntry[];
  gameChallenges: GameChallenge[];
  onRecordScore: (params: {
    gameId: GameId;
    score: number;
    won?: boolean;
    challengeId?: string;
    opponentSimulatedScore?: number;
  }) => void;
  onCreateChallenge: (data: {
    gameId: GameId;
    opponentId: string;
    stakeLabel: string;
    message: string;
  }) => void;
  onAcceptChallenge: (challengeId: string) => void;
  onDeclineChallenge: (challengeId: string) => void;
  onShareScorePost: (content: string) => void;
  onNavigate: (view: View) => void;
  onSecurityAlert?: (msg: string) => void;
}

type ArenaTab = 'play' | 'challenges' | 'ranking';
type CategoryFilter = 'all' | GameCategory;

const MEDAL_BADGES = [
  'bg-amber-400/20 text-amber-700 dark:text-amber-300 border-amber-300 dark:border-amber-600/70',
  'bg-slate-200/80 dark:bg-slate-700 text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-600',
  'bg-orange-200/60 dark:bg-orange-950/60 text-orange-800 dark:text-orange-300 border-orange-300 dark:border-orange-700/60',
];

const CATEGORY_LABELS: Record<CategoryFilter, string> = {
  all: 'Todos (6)',
  plataforma: 'Plataforma & Ranking',
  duelo: 'Duelos Online',
  'redes-sociais': 'Sucessos das Redes',
};

export const GamesPage: React.FC<GamesPageProps> = ({
  initialGameId,
  users,
  currentUser,
  gameScores,
  gameChallenges,
  onRecordScore,
  onCreateChallenge,
  onAcceptChallenge,
  onDeclineChallenge,
  onShareScorePost,
  onNavigate,
  onSecurityAlert,
}) => {
  const [activeTab, setActiveTab] = useState<ArenaTab>('play');
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('all');
  const [selectedGameId, setSelectedGameId] = useState<GameId>(initialGameId || 'plataforma-salto');
  const [rankingGameId, setRankingGameId] = useState<GameId>(initialGameId || 'plataforma-salto');
  const [activeChallengeId, setActiveChallengeId] = useState<string | null>(null);
  const activeGameId = initialGameId ?? selectedGameId;
  const [lastMatchBanner, setLastMatchBanner] = useState<{
    gameTitle: string;
    score: number;
    won?: boolean;
  } | null>(null);
  const [honeypot, setHoneypot] = useState('');

  const csrfToken = getCsrfToken();
  const guardedSubmit = useGuardedSubmit(800);

  const onlineCandidates = useMemo(
    () => getOnlineCandidates(users, currentUser.id),
    [currentUser.id, users]
  );

  const [selectedOpponentId, setSelectedOpponentId] = useState<string>(
    () => onlineCandidates[0]?.id || ''
  );

  const challengeForm = useForm<GameChallengeFormValues>({
    resolver: zodResolver(GameChallengeSchema),
    defaultValues: {
      gameId: activeGameId,
      opponentId: onlineCandidates[0]?.id || '',
      stakeLabel: 'Duelo pelo Topo do Ranking',
      message: 'Estou na Arena agora! Aceita bater meu placar nessa partida?',
    },
  });

  const activeGame = getGameById(activeGameId) || GAME_CATALOG[0];
  const filteredGames = useMemo(
    () =>
      categoryFilter === 'all'
        ? GAME_CATALOG
        : GAME_CATALOG.filter((g) => g.category === categoryFilter),
    [categoryFilter]
  );

  const globalRanking = useMemo(
    () => getGlobalArenaLeaderboard(gameScores, users),
    [gameScores, users]
  );

  const gameRanking = useMemo(
    () => getLeaderboardForGame(gameScores, users, activeGameId),
    [activeGameId, gameScores, users]
  );

  const myBestForActive = useMemo(() => {
    const entry = gameScores.find(
      (s) => s.gameId === activeGameId && s.userId === currentUser.id
    );
    return entry?.score ?? 0;
  }, [activeGameId, currentUser.id, gameScores]);

  const pendingIncomingCount = gameChallenges.filter(
    (c) => c.opponentId === currentUser.id && c.status === 'pending'
  ).length;

  const selectedOpponent =
    users.find((u) => u.id === selectedOpponentId) ?? onlineCandidates[0] ?? null;

  const activeChallenge = activeChallengeId
    ? gameChallenges.find((c) => c.id === activeChallengeId) ?? null
    : null;

  const handleSelectGame = (gameId: GameId) => {
    setSelectedGameId(gameId);
    setRankingGameId(gameId);
    setActiveChallengeId(null);
    setActiveTab('play');
    onNavigate({ type: 'games', gameId });
  };

  const handleFinishAnyGame = (
    score: number,
    meta?: { won?: boolean; opponentScore?: number }
  ) => {
    onRecordScore({
      gameId: activeGameId,
      score,
      won: meta?.won,
      challengeId: activeChallengeId || undefined,
      opponentSimulatedScore: meta?.opponentScore,
    });
    setLastMatchBanner({
      gameTitle: activeGame.title,
      score,
      won: meta?.won,
    });
    if (activeChallengeId) {
      setActiveChallengeId(null);
    }
  };

  const handleSubmitChallenge = challengeForm.handleSubmit((values) => {
    guardedSubmit(
      'create_game_challenge',
      `${values.gameId}|${values.opponentId}|${values.stakeLabel}|${values.message}`,
      () => {
        const check = validateSecureForm({
          values: [values.stakeLabel, values.message, values.opponentId],
          csrfToken,
          honeypotValue: honeypot,
        });
        if (!check.valid) {
          onSecurityAlert?.(check.reason || 'Desafio bloqueado pela segurança.');
          return;
        }
        onCreateChallenge({
          gameId: values.gameId,
          opponentId: values.opponentId,
          stakeLabel: values.stakeLabel,
          message: values.message,
        });
        challengeForm.reset({
          ...values,
          message: 'Bora jogar outra partida agora na Arena SocialSphere!',
        });
      },
      () => onSecurityAlert?.('Aguarde alguns segundos antes de enviar um desafio idêntico.')
    );
  });

  const handleAcceptAndLaunch = (challenge: GameChallenge) => {
    onAcceptChallenge(challenge.id);
    setSelectedGameId(challenge.gameId);
    setRankingGameId(challenge.gameId);
    const otherId =
      challenge.challengerId === currentUser.id ? challenge.opponentId : challenge.challengerId;
    setSelectedOpponentId(otherId);
    setActiveChallengeId(challenge.id);
    setActiveTab('play');
    onNavigate({ type: 'games', gameId: challenge.gameId });
  };

  return (
    <div className="space-y-5">
      <PageGuide
        title="Arena de Jogos, Plataforma & Duelos Online"
        description="Divirta-se com jogos de plataforma com ranking geral entre membros, desafie usuários online em duelos 1v1 ao vivo e jogue sucessos populares das redes sociais."
        example='Escolha "Salto Aurora" ou "Torre Celeste" para disputar pontuações, ou vá na aba "Desafios Online" para desafiar um amigo online.'
        tips={[
          'Jogue partidas completas para desbloquear automaticamente o selo colecionável "Campeão da Arena" no seu perfil.',
          'Cada pontuação registrada atualiza o Ranking por Jogo e o Pódio Geral da comunidade em tempo real.',
        ]}
      />

      {/* Cabeçalho da Arena */}
      <Card>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-fuchsia-500/10 text-fuchsia-600 dark:text-fuchsia-300 text-[11px] font-bold uppercase tracking-wider">
                <i className="fas fa-gamepad"></i> Arena Oficial SocialSphere
              </span>
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 text-[11px] font-bold">
                <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
                {onlineCandidates.filter((u) => u.status === UserStatus.Online).length} oponentes online
              </span>
            </div>
            <h1 className="text-2xl font-display font-bold text-slate-900 dark:text-slate-100 mt-1">
              Jogos, Ranking &amp; Desafios Online
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
              Plataformas 2D, duelos em tempo real contra membros online e sucessos de outras redes sociais.
            </p>
          </div>
        </div>

        {/* Abas principais */}
        <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('play')}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-all inline-flex items-center gap-1.5 ${
              activeTab === 'play'
                ? 'btn-brand shadow-sm'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
            }`}
          >
            <i className="fas fa-joystick"></i>
            <span>Jogar Agora (6 jogos)</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('challenges')}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-all inline-flex items-center gap-1.5 ${
              activeTab === 'challenges'
                ? 'btn-brand shadow-sm'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
            }`}
          >
            <i className="fas fa-swords"></i>
            <span>Desafios Online</span>
            {pendingIncomingCount > 0 && (
              <span className="px-1.5 py-0.5 rounded-full bg-rose-600 text-white text-[10px] font-bold">
                {pendingIncomingCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('ranking')}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-all inline-flex items-center gap-1.5 ${
              activeTab === 'ranking'
                ? 'btn-brand shadow-sm'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
            }`}
          >
            <i className="fas fa-trophy"></i>
            <span>Ranking &amp; Pódio</span>
          </button>
        </div>
      </Card>

      {/* ABA 1: EXPLORAR E JOGAR */}
      {activeTab === 'play' && (
        <div className="space-y-5">
          {/* Seletor por categoria */}
          <div className="flex flex-wrap items-center gap-2">
            {(Object.keys(CATEGORY_LABELS) as CategoryFilter[]).map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-colors ${
                  categoryFilter === cat
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'bg-white/80 dark:bg-slate-900/80 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                {CATEGORY_LABELS[cat]}
              </button>
            ))}
          </div>

          {/* Grade de seleção dos jogos */}
          <div className="grid sm:grid-cols-2 gap-3">
            {filteredGames.map((game) => {
              const isSelected = game.id === activeGameId;
              const leader = getLeaderboardForGame(gameScores, users, game.id)[0];
              return (
                <button
                  key={game.id}
                  type="button"
                  onClick={() => handleSelectGame(game.id)}
                  className={`text-left p-4 rounded-2xl border transition-all flex items-start gap-3 ${
                    isSelected
                      ? 'glass-surface border-blue-500 ring-2 ring-blue-500/20 shadow-md'
                      : 'bg-white/75 dark:bg-slate-900/75 border-slate-200/80 dark:border-slate-800 hover:border-blue-400'
                  }`}
                >
                  <div
                    className={`w-11 h-11 rounded-2xl bg-gradient-to-br ${game.gradientClass} text-white flex items-center justify-center clay-tile shrink-0`}
                  >
                    <i className={`${game.icon} text-base`}></i>
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-display font-bold text-sm text-slate-900 dark:text-slate-100 truncate">
                        {game.title}
                      </p>
                      <span className="px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-[10px] font-bold text-slate-600 dark:text-slate-300 shrink-0">
                        {game.badgeLabel}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-2">
                      {game.inspiredBy}
                    </p>
                    {leader && (
                      <p className="text-[11px] text-amber-600 dark:text-amber-400 font-semibold mt-1.5">
                        <i className="fas fa-crown mr-1"></i>
                        Líder: {leader.user.name.split(' ')[0]} ({leader.bestScore} pts)
                      </p>
                    )}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Palco do Jogo Ativo */}
          <Card className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-3">
                <div
                  className={`w-11 h-11 rounded-2xl bg-gradient-to-br ${activeGame.gradientClass} text-white flex items-center justify-center clay-tile shrink-0`}
                >
                  <i className={`${activeGame.icon} text-base`}></i>
                </div>
                <div>
                  <h2 className="text-lg font-display font-bold text-slate-900 dark:text-slate-100">
                    {activeGame.title}
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {activeGame.inspiredBy}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Tooltip content="Abrir aba para desafiar um membro online neste jogo">
                  <button
                    type="button"
                    onClick={() => {
                      challengeForm.setValue('gameId', activeGame.id);
                      setActiveTab('challenges');
                    }}
                    className="px-3 py-1.5 rounded-xl bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800 text-xs font-bold hover:bg-rose-100 dark:hover:bg-rose-900/50 transition-colors"
                  >
                    <i className="fas fa-bolt mr-1"></i>Desafiar Online
                  </button>
                </Tooltip>
              </div>
            </div>

            {activeChallenge && (
              <div className="p-3 rounded-2xl bg-fuchsia-50/80 dark:bg-fuchsia-950/30 border border-fuchsia-200 dark:border-fuchsia-800 flex flex-wrap items-center justify-between gap-2 text-xs">
                <p className="font-semibold text-fuchsia-900 dark:text-fuchsia-200">
                  <i className="fas fa-swords mr-1.5"></i>
                  Partida valendo pelo desafio <strong>{activeChallenge.stakeLabel}</strong>
                  {typeof activeChallenge.challengerScore === 'number'
                    ? ` (Meta a bater: ${activeChallenge.challengerScore} pts)`
                    : ''}
                </p>
                <button
                  type="button"
                  onClick={() => setActiveChallengeId(null)}
                  className="text-fuchsia-700 dark:text-fuchsia-300 hover:underline font-semibold"
                >
                  Sair do desafio
                </button>
              </div>
            )}

            <p className="text-xs text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-800/70 px-3.5 py-2.5 rounded-xl">
              <strong>Como jogar:</strong> {activeGame.controlsHint}
            </p>

            {/* Renderiza o motor do jogo escolhido */}
            {activeGameId === 'plataforma-salto' && (
              <PlatformRunnerGame
                bestScore={myBestForActive}
                onFinishScore={(score, meta) => handleFinishAnyGame(score, meta)}
              />
            )}
            {activeGameId === 'plataforma-torre' && (
              <PlatformClimbGame
                bestScore={myBestForActive}
                onFinishScore={(score, meta) => handleFinishAnyGame(score, meta)}
              />
            )}
            {activeGameId === 'duelo-liga4' && (
              <ConnectFourDuelGame
                currentUser={currentUser}
                opponent={selectedOpponent}
                onlineCandidates={onlineCandidates}
                onSelectOpponent={setSelectedOpponentId}
                onFinishMatch={(res) => handleFinishAnyGame(res.score, { won: res.won, opponentScore: res.opponentScore })}
              />
            )}
            {activeGameId === 'duelo-trivia' && (
              <SocialTriviaGame
                currentUser={currentUser}
                opponent={selectedOpponent}
                onlineCandidates={onlineCandidates}
                onSelectOpponent={setSelectedOpponentId}
                onFinishMatch={(res) => handleFinishAnyGame(res.score, { won: res.won, opponentScore: res.opponentScore })}
              />
            )}
            {activeGameId === 'social-2048' && (
              <Social2048Game
                bestScore={myBestForActive}
                onFinishScore={(score, meta) => handleFinishAnyGame(score, meta)}
              />
            )}
            {activeGameId === 'social-termo' && (
              <SocialWordGame
                bestScore={myBestForActive}
                onFinishScore={(score, meta) => handleFinishAnyGame(score, meta)}
              />
            )}

            {lastMatchBanner && (
              <div className="p-3.5 rounded-2xl bg-blue-50 dark:bg-blue-950/50 border border-blue-200 dark:border-blue-800 flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs sm:text-sm font-semibold text-blue-900 dark:text-blue-200">
                  <i className="fas fa-award text-amber-500 mr-1.5"></i>
                  Resultado salvo em <strong>{lastMatchBanner.gameTitle}</strong>:{' '}
                  <strong className="font-mono">{lastMatchBanner.score} pts</strong>!
                </p>
                <button
                  type="button"
                  onClick={() => {
                    onShareScorePost(
                      `Acabei de marcar ${lastMatchBanner.score} pontos no jogo ${lastMatchBanner.gameTitle} na Arena SocialSphere! Quem topa bater esse recorde? #jogos #ranking`
                    );
                    setLastMatchBanner(null);
                  }}
                  className="btn-brand px-3.5 py-1.5 text-xs"
                >
                  <i className="fas fa-share-nodes mr-1.5"></i>Publicar no Feed
                </button>
              </div>
            )}
          </Card>

          {/* Mini Ranking Rápido do Jogo Atual */}
          <Card className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-display font-bold text-slate-900 dark:text-slate-100">
                Ranking Atual — {activeGame.title}
              </h3>
              <button
                type="button"
                onClick={() => setActiveTab('ranking')}
                className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline"
              >
                Ver Pódio Geral
              </button>
            </div>
            {gameRanking.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Seja o primeiro a registrar pontuação neste jogo!
              </p>
            ) : (
              <ul className="space-y-2">
                {gameRanking.slice(0, 5).map((row) => (
                  <li
                    key={row.user.id}
                    className="flex items-center justify-between gap-3 p-2.5 rounded-xl bg-slate-50/90 dark:bg-slate-800/60"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={`w-6 h-6 rounded-lg border text-xs font-mono font-bold flex items-center justify-center shrink-0 ${
                          MEDAL_BADGES[row.rank - 1] ||
                          'bg-white dark:bg-slate-900 text-slate-500 border-slate-200 dark:border-slate-700'
                        }`}
                      >
                        {row.rank}
                      </span>
                      <Avatar src={row.user.avatar} alt={row.user.name} size="xs" status={row.user.status} bgClass={row.user.avatarBg} />
                      <button
                        type="button"
                        onClick={() => onNavigate({ type: 'profile', userId: row.user.id })}
                        className="text-xs font-bold text-slate-800 dark:text-slate-100 hover:underline truncate"
                      >
                        {row.user.name}
                      </button>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-mono font-extrabold text-xs text-blue-600 dark:text-blue-400">
                        {row.bestScore} pts
                      </span>
                      {row.user.id !== currentUser.id && (
                        <button
                          type="button"
                          onClick={() => {
                            challengeForm.setValue('opponentId', row.user.id);
                            challengeForm.setValue('gameId', activeGame.id);
                            setActiveTab('challenges');
                          }}
                          className="px-2 py-1 rounded-lg bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-300 text-[11px] font-bold hover:bg-rose-100"
                        >
                          Desafiar
                        </button>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      )}

      {/* ABA 2: DESAFIOS ONLINE ENTRE USUÁRIOS */}
      {activeTab === 'challenges' && (
        <div className="space-y-5">
          {/* Formulário protegido para desafiar usuário online */}
          <Card className="space-y-4">
            <h2 className="text-base font-display font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <i className="fas fa-bolt text-rose-500"></i>
              <span>Enviar Desafio para Usuário Online</span>
            </h2>

            <form onSubmit={handleSubmitChallenge} autoComplete="off" className="space-y-3">
              <SecurityFields csrfToken={csrfToken} honeypot={honeypot} onHoneypotChange={setHoneypot} />

              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Oponente (Prioridade Online)
                  </label>
                  <select
                    {...challengeForm.register('opponentId')}
                    className="w-full px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    {onlineCandidates.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.name} · {u.status} ({u.handle})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Jogo da Partida
                  </label>
                  <select
                    {...challengeForm.register('gameId')}
                    className="w-full px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    {GAME_CATALOG.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.title} ({g.badgeLabel})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Título da Disputa
                </label>
                <input
                  type="text"
                  autoComplete="off"
                  {...challengeForm.register('stakeLabel')}
                  className="w-full px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
                {challengeForm.formState.errors.stakeLabel && (
                  <p className="text-[11px] text-rose-500 mt-1">
                    {challengeForm.formState.errors.stakeLabel.message}
                  </p>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Recado para o Oponente
                </label>
                <textarea
                  rows={2}
                  autoComplete="off"
                  {...challengeForm.register('message')}
                  className="w-full px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
                {challengeForm.formState.errors.message && (
                  <p className="text-[11px] text-rose-500 mt-1">
                    {challengeForm.formState.errors.message.message}
                  </p>
                )}
              </div>

              <button type="submit" className="btn-brand px-5 py-2.5 text-xs">
                <i className="fas fa-paper-plane mr-1.5"></i>Lançar Desafio Online
              </button>
            </form>
          </Card>

          {/* Lista de Desafios */}
          <Card className="space-y-3">
            <h3 className="text-sm font-display font-bold text-slate-900 dark:text-slate-100">
              Partidas e Desafios ({gameChallenges.length})
            </h3>
            {gameChallenges.length === 0 ? (
              <p className="text-xs text-slate-500">Nenhum desafio registrado ainda.</p>
            ) : (
              <ul className="space-y-3">
                {gameChallenges.map((ch) => {
                  const challenger = users.find((u) => u.id === ch.challengerId);
                  const opponentUser = users.find((u) => u.id === ch.opponentId);
                  const game = getGameById(ch.gameId);
                  const winnerUser = ch.winnerId ? users.find((u) => u.id === ch.winnerId) : null;
                  const canRespond =
                    ch.opponentId === currentUser.id && ch.status === 'pending';

                  return (
                    <li
                      key={ch.id}
                      className="p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 space-y-2"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="px-2.5 py-0.5 rounded-full bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 text-[11px] font-bold">
                            {game?.title || ch.gameId}
                          </span>
                          <span className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate">
                            {ch.stakeLabel}
                          </span>
                        </div>
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                            ch.status === 'completed'
                              ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                              : ch.status === 'declined'
                              ? 'bg-slate-200 dark:bg-slate-800 text-slate-500'
                              : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                          }`}
                        >
                          {ch.status === 'pending'
                            ? 'Aguardando'
                            : ch.status === 'accepted'
                            ? 'Aceito'
                            : ch.status === 'completed'
                            ? 'Finalizado'
                            : 'Recusado'}
                        </span>
                      </div>

                      <p className="text-xs text-slate-600 dark:text-slate-300">
                        <strong>{challenger?.name}</strong> ({challenger?.status}) desafiou{' '}
                        <strong>{opponentUser?.name}</strong> ({opponentUser?.status}) — “{ch.message}”
                      </p>

                      {ch.status === 'completed' && (
                        <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                          Placar: {ch.challengerScore ?? 0} vs {ch.opponentScore ?? 0} ·{' '}
                          {winnerUser ? `Vitória de ${winnerUser.name}` : 'Empate técnico'}
                        </p>
                      )}

                      <div className="flex flex-wrap gap-2 pt-1">
                        {(canRespond || ch.status === 'accepted' || (ch.challengerId === currentUser.id && ch.status === 'pending')) && (
                          <button
                            type="button"
                            onClick={() => handleAcceptAndLaunch(ch)}
                            className="btn-brand px-3.5 py-1.5 text-xs"
                          >
                            <i className="fas fa-play mr-1"></i>
                            {canRespond ? 'Aceitar e Jogar Agora' : 'Disputar Partida'}
                          </button>
                        )}
                        {canRespond && (
                          <button
                            type="button"
                            onClick={() => onDeclineChallenge(ch.id)}
                            className="px-3 py-1.5 rounded-xl bg-slate-200 dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-300"
                          >
                            Recusar
                          </button>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>
        </div>
      )}

      {/* ABA 3: RANKING GERAL & PÓDIO */}
      {activeTab === 'ranking' && (
        <div className="space-y-5">
          <Card className="space-y-4">
            <div>
              <h2 className="text-lg font-display font-bold text-slate-900 dark:text-slate-100">
                Pódio Geral da Comunidade
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Soma dos maiores recordes conquistados em todos os jogos da Arena SocialSphere.
              </p>
            </div>

            <div className="space-y-2">
              {globalRanking.map((row) => (
                <div
                  key={row.user.id}
                  className="flex items-center justify-between gap-3 p-3 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white/75 dark:bg-slate-900/75"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={`w-8 h-8 rounded-xl border text-xs font-mono font-extrabold flex items-center justify-center shrink-0 ${
                        MEDAL_BADGES[row.rank - 1] ||
                        'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      #{row.rank}
                    </span>
                    <Avatar src={row.user.avatar} alt={row.user.name} size="sm" status={row.user.status} bgClass={row.user.avatarBg} />
                    <div className="min-w-0">
                      <button
                        type="button"
                        onClick={() => onNavigate({ type: 'profile', userId: row.user.id })}
                        className="text-sm font-bold text-slate-900 dark:text-slate-100 hover:underline truncate block text-left"
                      >
                        {row.user.name}
                      </button>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        {row.totalWins} vitórias · {row.gamesPlayed} jogos ativos · {row.user.status}
                      </p>
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <p className="font-mono font-extrabold text-sm text-blue-600 dark:text-blue-400">
                      {row.totalPoints.toLocaleString('pt-BR')} pts
                    </p>
                    {row.user.id !== currentUser.id && (
                      <button
                        type="button"
                        onClick={() => {
                          challengeForm.setValue('opponentId', row.user.id);
                          setActiveTab('challenges');
                        }}
                        className="text-[11px] font-bold text-rose-600 dark:text-rose-400 hover:underline"
                      >
                        Desafiar
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </Card>

          <Card className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-display font-bold text-slate-900 dark:text-slate-100">
                Ranking Detalhado por Jogo
              </h3>
              <select
                aria-label="Escolher jogo para ver ranking"
                value={rankingGameId}
                onChange={(e) => setRankingGameId(e.target.value as GameId)}
                className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-semibold text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-slate-700"
              >
                {GAME_CATALOG.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.title}
                  </option>
                ))}
              </select>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                    <th className="py-2 pr-3">Pos.</th>
                    <th className="py-2 pr-3">Jogador</th>
                    <th className="py-2 pr-3">Vitórias</th>
                    <th className="py-2 pr-3">Partidas</th>
                    <th className="py-2 text-right">Recorde</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {getLeaderboardForGame(gameScores, users, rankingGameId).map((row) => (
                    <tr key={row.user.id}>
                      <td className="py-2.5 pr-3 font-mono font-bold">#{row.rank}</td>
                      <td className="py-2.5 pr-3 font-semibold text-slate-800 dark:text-slate-100">
                        {row.user.name}
                      </td>
                      <td className="py-2.5 pr-3 font-mono">{row.wins}</td>
                      <td className="py-2.5 pr-3 font-mono">{row.matchesPlayed}</td>
                      <td className="py-2.5 text-right font-mono font-extrabold text-blue-600 dark:text-blue-400">
                        {row.bestScore}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
};
