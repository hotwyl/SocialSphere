import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  canMove2048,
  createInitial2048Grid,
  move2048Grid,
  spawnRandom2048Tile,
  type Direction2048,
  type Grid2048,
} from '../../../domain/rules/games';

interface Social2048GameProps {
  bestScore: number;
  onFinishScore: (score: number, meta?: { won?: boolean }) => void;
}

const TILE_COLORS: Record<number, string> = {
  0: 'bg-slate-200/70 dark:bg-slate-800/70 text-transparent',
  2: 'bg-slate-100 dark:bg-slate-700 text-slate-800 dark:text-slate-100',
  4: 'bg-amber-100 dark:bg-amber-900/60 text-amber-900 dark:text-amber-100',
  8: 'bg-orange-400 text-white',
  16: 'bg-orange-500 text-white',
  32: 'bg-rose-500 text-white',
  64: 'bg-rose-600 text-white',
  128: 'bg-amber-400 text-slate-900',
  256: 'bg-amber-500 text-white',
  512: 'bg-emerald-500 text-white',
  1024: 'bg-indigo-600 text-white',
  2048: 'bg-gradient-to-br from-fuchsia-600 to-amber-500 text-white ring-2 ring-amber-300',
};

/**
 * 2048 Social — Quebra-cabeça popular do WeChat, Telegram e Facebook Instant Games.
 */
export const Social2048Game: React.FC<Social2048GameProps> = ({ bestScore, onFinishScore }) => {
  const [grid, setGrid] = useState<Grid2048>(() => createInitial2048Grid());
  const [score, setScore] = useState(0);
  const [gameOver, setGameOver] = useState(false);
  const [savedScore, setSavedScore] = useState(false);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);

  const handleMove = useCallback(
    (dir: Direction2048) => {
      if (gameOver) return;
      const { nextGrid, gained, moved } = move2048Grid(grid, dir);
      if (!moved) return;
      const withSpawn = spawnRandom2048Tile(nextGrid);
      const nextScore = score + gained;
      setGrid(withSpawn);
      setScore(nextScore);
      setSavedScore(false);

      if (!canMove2048(withSpawn)) {
        setGameOver(true);
        const reached2048 = withSpawn.some((row) => row.some((v) => v >= 2048));
        onFinishScore(nextScore, { won: reached2048 || nextScore >= 600 });
        setSavedScore(true);
      }
    },
    [gameOver, grid, onFinishScore, score]
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')) {
        return;
      }
      if (e.code === 'ArrowLeft') {
        e.preventDefault();
        handleMove('left');
      } else if (e.code === 'ArrowRight') {
        e.preventDefault();
        handleMove('right');
      } else if (e.code === 'ArrowUp') {
        e.preventDefault();
        handleMove('up');
      } else if (e.code === 'ArrowDown') {
        e.preventDefault();
        handleMove('down');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleMove]);

  const restart = () => {
    setGrid(createInitial2048Grid());
    setScore(0);
    setGameOver(false);
    setSavedScore(false);
  };

  const handleSaveNow = () => {
    if (score <= 0) return;
    const reached2048 = grid.some((row) => row.some((v) => v >= 2048));
    onFinishScore(score, { won: reached2048 || score >= 600 });
    setSavedScore(true);
  };

  const highestTile = Math.max(...grid.flat());

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="px-3 py-1 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-mono font-bold text-slate-800 dark:text-slate-100">
            Pontos: {score}
          </span>
          <span className="px-3 py-1 rounded-xl bg-purple-50 dark:bg-purple-950/60 text-xs font-mono font-bold text-purple-700 dark:text-purple-300">
            Maior bloco: {highestTile}
          </span>
          <span className="px-3 py-1 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-xs font-mono font-bold text-blue-700 dark:text-blue-300">
            Recorde: {bestScore}
          </span>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={score <= 0 || savedScore}
            onClick={handleSaveNow}
            className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-semibold transition-colors"
          >
            <i className="fas fa-ranking-star mr-1"></i>
            {savedScore ? 'Salvo no Ranking!' : 'Enviar ao Ranking'}
          </button>
          <button
            type="button"
            onClick={restart}
            className="btn-brand px-3.5 py-1.5 text-xs"
          >
            <i className="fas fa-rotate-right mr-1"></i>Novo Jogo
          </button>
        </div>
      </div>

      <div
        onTouchStart={(e) => {
          const t = e.touches[0];
          touchStartRef.current = { x: t.clientX, y: t.clientY };
        }}
        onTouchEnd={(e) => {
          const start = touchStartRef.current;
          if (!start) return;
          const t = e.changedTouches[0];
          const dx = t.clientX - start.x;
          const dy = t.clientY - start.y;
          if (Math.abs(dx) < 20 && Math.abs(dy) < 20) return;
          if (Math.abs(dx) > Math.abs(dy)) handleMove(dx > 0 ? 'right' : 'left');
          else handleMove(dy > 0 ? 'down' : 'up');
          touchStartRef.current = null;
        }}
        className="max-w-[340px] mx-auto p-3 rounded-2xl bg-slate-300/80 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 touch-none select-none"
      >
        <div className="grid grid-cols-4 gap-2">
          {grid.map((row, rIdx) =>
            row.map((val, cIdx) => {
              const style =
                TILE_COLORS[val] || 'bg-fuchsia-700 text-white';
              return (
                <div
                  key={`${rIdx}-${cIdx}`}
                  className={`aspect-square rounded-xl flex items-center justify-center font-display font-extrabold text-base sm:text-lg transition-all shadow-sm ${style}`}
                >
                  {val > 0 ? val : ''}
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Controles direcionais acessíveis no mouse e mobile */}
      <div className="max-w-[220px] mx-auto grid grid-cols-3 gap-2">
        <div />
        <button
          type="button"
          onClick={() => handleMove('up')}
          aria-label="Mover blocos para cima"
          className="min-h-[44px] rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-100 flex items-center justify-center"
        >
          <i className="fas fa-arrow-up"></i>
        </button>
        <div />
        <button
          type="button"
          onClick={() => handleMove('left')}
          aria-label="Mover blocos para esquerda"
          className="min-h-[44px] rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-100 flex items-center justify-center"
        >
          <i className="fas fa-arrow-left"></i>
        </button>
        <button
          type="button"
          onClick={() => handleMove('down')}
          aria-label="Mover blocos para baixo"
          className="min-h-[44px] rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-100 flex items-center justify-center"
        >
          <i className="fas fa-arrow-down"></i>
        </button>
        <button
          type="button"
          onClick={() => handleMove('right')}
          aria-label="Mover blocos para direita"
          className="min-h-[44px] rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-100 flex items-center justify-center"
        >
          <i className="fas fa-arrow-right"></i>
        </button>
      </div>

      {gameOver && (
        <p className="text-center text-xs font-bold text-rose-600 dark:text-rose-400">
          Sem movimentos disponíveis! Pontuação final de {score} pts registrada no ranking.
        </p>
      )}
    </div>
  );
};
