import React, { useEffect, useState } from 'react';
import type { User } from '../../../domain/types';
import {
  CONNECT4_COLS,
  checkConnect4Winner,
  chooseConnect4BotColumn,
  createEmptyConnect4Board,
  dropConnect4Piece,
  isConnect4Draw,
  type Connect4Board,
} from '../../../domain/rules/games';
import { Avatar } from '../../../shared/components/Avatar';

interface ConnectFourDuelGameProps {
  currentUser: User;
  opponent: User | null;
  onSelectOpponent: (userId: string) => void;
  onlineCandidates: User[];
  onFinishMatch: (result: { score: number; won: boolean; opponentScore?: number }) => void;
}

/**
 * Liga 4 Online — Duelo estratégico 7x6 inspirado no MSN Games e Facebook Messenger.
 */
export const ConnectFourDuelGame: React.FC<ConnectFourDuelGameProps> = ({
  currentUser,
  opponent,
  onSelectOpponent,
  onlineCandidates,
  onFinishMatch,
}) => {
  const [board, setBoard] = useState<Connect4Board>(() => createEmptyConnect4Board());
  const [turn, setTurn] = useState<1 | 2>(1);
  const [duelMode, setDuelMode] = useState<'online' | 'local'>('online');
  const [winner, setWinner] = useState<1 | 2 | 'draw' | null>(null);
  const [winningCells, setWinningCells] = useState<[number, number][]>([]);

  const resetMatch = (nextMode?: 'online' | 'local') => {
    if (nextMode) setDuelMode(nextMode);
    setBoard(createEmptyConnect4Board());
    setTurn(1);
    setWinner(null);
    setWinningCells([]);
  };

  useEffect(() => {
    if (duelMode !== 'online' || turn !== 2 || winner !== null) return;
    const timer = window.setTimeout(() => {
      const col = chooseConnect4BotColumn(board, 2);
      if (col < 0) return;
      const move = dropConnect4Piece(board, col, 2);
      if (!move) return;
      setBoard(move.nextBoard);
      const check = checkConnect4Winner(move.nextBoard);
      if (check.winner === 2) {
        setWinner(2);
        setWinningCells(check.winningCells);
        onFinishMatch({ score: 80, won: false, opponentScore: 400 });
        return;
      }
      if (isConnect4Draw(move.nextBoard)) {
        setWinner('draw');
        onFinishMatch({ score: 180, won: false, opponentScore: 180 });
        return;
      }
      setTurn(1);
    }, 450);

    return () => window.clearTimeout(timer);
  }, [board, duelMode, onFinishMatch, turn, winner]);

  const handleColumnClick = (col: number) => {
    if (winner !== null) return;
    if (duelMode === 'online' && turn === 2) return;

    const move = dropConnect4Piece(board, col, turn);
    if (!move) return;

    setBoard(move.nextBoard);
    const check = checkConnect4Winner(move.nextBoard);
    if (check.winner) {
      setWinner(check.winner);
      setWinningCells(check.winningCells);
      if (duelMode === 'online') {
        const won = check.winner === 1;
        onFinishMatch({
          score: won ? 420 : 80,
          won,
          opponentScore: won ? 120 : 400,
        });
      } else {
        onFinishMatch({ score: 260, won: check.winner === 1 });
      }
      return;
    }

    if (isConnect4Draw(move.nextBoard)) {
      setWinner('draw');
      onFinishMatch({ score: 180, won: false, opponentScore: 180 });
      return;
    }

    setTurn(turn === 1 ? 2 : 1);
  };

  const isWinningCell = (r: number, c: number) =>
    winningCells.some(([wr, wc]) => wr === r && wc === c);

  const activeOpponent = opponent ?? onlineCandidates[0] ?? null;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => resetMatch('online')}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors ${
              duelMode === 'online'
                ? 'btn-brand'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
            }`}
          >
            <i className="fas fa-globe mr-1.5"></i>Duelo vs Usuário Online
          </button>
          <button
            type="button"
            onClick={() => resetMatch('local')}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors ${
              duelMode === 'local'
                ? 'btn-brand'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
            }`}
          >
            <i className="fas fa-user-friends mr-1.5"></i>2 Jogadores Local
          </button>
        </div>

        <button
          type="button"
          onClick={() => resetMatch()}
          className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700"
        >
          <i className="fas fa-rotate-right mr-1"></i>Reiniciar Tabuleiro
        </button>
      </div>

      {/* Placar / Versus */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div
          className={`flex items-center gap-3 p-3 rounded-2xl border transition-all ${
            winner === 1 || (winner === null && turn === 1)
              ? 'border-blue-500 bg-blue-50/70 dark:bg-blue-950/40'
              : 'border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/50'
          }`}
        >
          <Avatar src={currentUser.avatar} alt={currentUser.name} size="sm" status={currentUser.status} bgClass={currentUser.avatarBg} />
          <div className="min-w-0 flex-1">
            <p className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
              {currentUser.name} (Fichas Azuis)
            </p>
            <p className="text-[11px] text-blue-600 dark:text-blue-400 font-semibold">
              {winner === 1 ? 'Vitória na partida!' : turn === 1 && winner === null ? 'Sua vez de jogar' : 'Aguardando'}
            </p>
          </div>
          <span className="w-4 h-4 rounded-full bg-blue-600 shrink-0 shadow"></span>
        </div>

        <div
          className={`flex items-center gap-3 p-3 rounded-2xl border transition-all ${
            winner === 2 || (winner === null && turn === 2)
              ? 'border-rose-500 bg-rose-50/70 dark:bg-rose-950/40'
              : 'border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/50'
          }`}
        >
          {duelMode === 'online' && activeOpponent ? (
            <>
              <Avatar src={activeOpponent.avatar} alt={activeOpponent.name} size="sm" status={activeOpponent.status} bgClass={activeOpponent.avatarBg} />
              <div className="min-w-0 flex-1">
                <select
                  aria-label="Selecionar oponente online"
                  value={activeOpponent.id}
                  onChange={(e) => {
                    onSelectOpponent(e.target.value);
                    resetMatch('online');
                  }}
                  className="w-full bg-transparent text-xs font-bold text-slate-900 dark:text-slate-100 focus:outline-none truncate"
                >
                  {onlineCandidates.map((u) => (
                    <option key={u.id} value={u.id} className="bg-white dark:bg-slate-900">
                      {u.name} ({u.status})
                    </option>
                  ))}
                </select>
                <p className="text-[11px] text-rose-600 dark:text-rose-400 font-semibold">
                  {winner === 2 ? 'Venceu este duelo' : turn === 2 && winner === null ? 'Pensando na jogada...' : 'Fichas Rosa'}
                </p>
              </div>
            </>
          ) : (
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold text-slate-900 dark:text-slate-100">
                Jogador 2 (Local)
              </p>
              <p className="text-[11px] text-rose-600 dark:text-rose-400 font-semibold">
                {winner === 2 ? 'Jogador 2 venceu!' : turn === 2 && winner === null ? 'Vez do Jogador 2' : 'Fichas Rosa'}
              </p>
            </div>
          )}
          <span className="w-4 h-4 rounded-full bg-rose-500 shrink-0 shadow"></span>
        </div>
      </div>

      {/* Tabuleiro 7x6 */}
      <div className="p-3 sm:p-4 rounded-3xl bg-gradient-to-br from-indigo-700 to-blue-900 shadow-inner max-w-[440px] mx-auto">
        <div className="grid grid-cols-7 gap-1.5 sm:gap-2 mb-2">
          {Array.from({ length: CONNECT4_COLS }).map((_, colIdx) => (
            <button
              key={`drop-${colIdx}`}
              type="button"
              disabled={winner !== null || (duelMode === 'online' && turn === 2)}
              onClick={() => handleColumnClick(colIdx)}
              aria-label={`Soltar ficha na coluna ${colIdx + 1}`}
              className="min-h-[34px] rounded-lg bg-white/15 hover:bg-white/30 disabled:opacity-40 text-white text-xs font-bold flex items-center justify-center transition-colors"
            >
              <i className="fas fa-arrow-down"></i>
            </button>
          ))}
        </div>

        <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
          {board.map((row, rIdx) =>
            row.map((cell, cIdx) => {
              const highlight = isWinningCell(rIdx, cIdx);
              return (
                <button
                  key={`${rIdx}-${cIdx}`}
                  type="button"
                  disabled={winner !== null || (duelMode === 'online' && turn === 2)}
                  onClick={() => handleColumnClick(cIdx)}
                  aria-label={`Coluna ${cIdx + 1}, linha ${rIdx + 1}`}
                  className={`aspect-square rounded-full transition-all flex items-center justify-center ${
                    cell === 0
                      ? 'bg-slate-900/80 hover:bg-slate-800/90'
                      : cell === 1
                      ? 'bg-gradient-to-br from-sky-400 to-blue-600 shadow-md'
                      : 'bg-gradient-to-br from-rose-400 to-pink-600 shadow-md'
                  } ${highlight ? 'ring-4 ring-amber-300 scale-105' : ''}`}
                />
              );
            })
          )}
        </div>
      </div>

      {winner !== null && (
        <div className="p-3 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs sm:text-sm font-bold text-emerald-800 dark:text-emerald-200">
            {winner === 'draw'
              ? 'Empate equilibrado (+180 pts registrados no ranking).'
              : winner === 1
              ? 'Parabéns! Você alinhou 4 fichas e somou +420 pts no ranking!'
              : `${duelMode === 'online' && activeOpponent ? activeOpponent.name : 'Jogador 2'} conectou 4 primeiro!`}
          </p>
          <button
            type="button"
            onClick={() => resetMatch()}
            className="btn-brand px-4 py-1.5 text-xs"
          >
            Revanche Imediata
          </button>
        </div>
      )}
    </div>
  );
};
