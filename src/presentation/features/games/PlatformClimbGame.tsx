import React, { useCallback, useEffect, useRef, useState } from 'react';
import { secureRandomInt } from '../../../domain/rules/games';

interface PlatformClimbGameProps {
  bestScore: number;
  onFinishScore: (score: number, meta?: { won?: boolean }) => void;
}

interface ClimbPlatform {
  x: number;
  y: number;
  w: number;
  kind: 'normal' | 'spring' | 'moving';
  dir: number;
}

const WIDTH = 420;
const HEIGHT = 360;
const PLAYER_W = 26;
const PLAYER_H = 26;

/**
 * Torre Celeste — Jogo de Plataforma Vertical com trampolins e plataformas móveis.
 */
export const PlatformClimbGame: React.FC<PlatformClimbGameProps> = ({
  bestScore,
  onFinishScore,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [status, setStatus] = useState<'idle' | 'playing' | 'gameover'>('idle');
  const [hudScore, setHudScore] = useState(0);

  const keysRef = useRef<{ left: boolean; right: boolean }>({ left: false, right: false });
  const stateRef = useRef({
    px: WIDTH / 2 - PLAYER_W / 2,
    py: HEIGHT - 70,
    vx: 0,
    vy: -9.5,
    altitude: 0,
    platforms: [] as ClimbPlatform[],
  });

  const buildInitialPlatforms = (): ClimbPlatform[] => {
    const list: ClimbPlatform[] = [
      { x: WIDTH / 2 - 48, y: HEIGHT - 28, w: 96, kind: 'normal', dir: 1 },
    ];
    for (let i = 1; i <= 7; i++) {
      const w = 78;
      list.push({
        x: 20 + secureRandomInt(WIDTH - w - 40),
        y: HEIGHT - 28 - i * 48,
        w,
        kind: i === 4 ? 'spring' : 'normal',
        dir: 1,
      });
    }
    return list;
  };

  const resetAndStart = useCallback(() => {
    keysRef.current = { left: false, right: false };
    stateRef.current = {
      px: WIDTH / 2 - PLAYER_W / 2,
      py: HEIGHT - 70,
      vx: 0,
      vy: -9.5,
      altitude: 0,
      platforms: buildInitialPlatforms(),
    };
    setHudScore(0);
    setStatus('playing');
  }, []);

  useEffect(() => {
    if (status !== 'playing') return;
    const onDown = (e: KeyboardEvent) => {
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
        e.preventDefault();
        keysRef.current.left = true;
      }
      if (e.code === 'ArrowRight' || e.code === 'KeyD') {
        e.preventDefault();
        keysRef.current.right = true;
      }
    };
    const onUp = (e: KeyboardEvent) => {
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') keysRef.current.left = false;
      if (e.code === 'ArrowRight' || e.code === 'KeyD') keysRef.current.right = false;
    };
    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);
    return () => {
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
    };
  }, [status]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;

    const drawScene = () => {
      const st = stateRef.current;

      const bg = ctx.createLinearGradient(0, 0, 0, HEIGHT);
      bg.addColorStop(0, '#042f2e');
      bg.addColorStop(1, '#0f172a');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, WIDTH, HEIGHT);

      st.platforms.forEach((p) => {
        ctx.fillStyle =
          p.kind === 'spring' ? '#facc15' : p.kind === 'moving' ? '#a855f7' : '#2dd4bf';
        ctx.beginPath();
        ctx.roundRect(p.x, p.y, p.w, 10, 5);
        ctx.fill();
      });

      const playerGrad = ctx.createLinearGradient(st.px, st.py, st.px + PLAYER_W, st.py + PLAYER_H);
      playerGrad.addColorStop(0, '#38bdf8');
      playerGrad.addColorStop(1, '#10b981');
      ctx.fillStyle = playerGrad;
      ctx.beginPath();
      ctx.roundRect(st.px, st.py, PLAYER_W, PLAYER_H, 8);
      ctx.fill();

      ctx.fillStyle = '#ffffff';
      ctx.fillRect(st.px + 6, st.py + 8, 4, 4);
      ctx.fillRect(st.px + 16, st.py + 8, 4, 4);
    };

    const tick = () => {
      const st = stateRef.current;

      if (status === 'playing') {
        if (keysRef.current.left && !keysRef.current.right) st.vx = -4.8;
        else if (keysRef.current.right && !keysRef.current.left) st.vx = 4.8;
        else st.vx *= 0.82;

        const prevBottom = st.py + PLAYER_H;
        st.px += st.vx;
        if (st.px < -PLAYER_W) st.px = WIDTH;
        if (st.px > WIDTH) st.px = -PLAYER_W;

        st.vy += 0.34;
        st.py += st.vy;

        // Mover plataformas móveis
        st.platforms.forEach((p) => {
          if (p.kind === 'moving') {
            p.x += p.dir * 1.9;
            if (p.x <= 8 || p.x + p.w >= WIDTH - 8) {
              p.dir *= -1;
            }
          }
        });

        // Colisão descendo com plataformas
        if (st.vy > 0) {
          for (const p of st.platforms) {
            const overlapX = st.px + PLAYER_W - 4 > p.x && st.px + 4 < p.x + p.w;
            const crossedTop = prevBottom <= p.y + 8 && st.py + PLAYER_H >= p.y;
            if (overlapX && crossedTop) {
              st.py = p.y - PLAYER_H;
              st.vy = p.kind === 'spring' ? -14.2 : -9.4;
              break;
            }
          }
        }

        // Scroll da câmera para cima
        if (st.py < HEIGHT * 0.44) {
          const lift = HEIGHT * 0.44 - st.py;
          st.py = HEIGHT * 0.44;
          st.altitude += Math.round(lift * 1.2);
          setHudScore(st.altitude);

          st.platforms.forEach((p) => {
            p.y += lift;
          });
          st.platforms = st.platforms.filter((p) => p.y < HEIGHT + 24);

          while (st.platforms.length < 8) {
            const highestY = Math.min(...st.platforms.map((p) => p.y));
            const w = Math.max(58, 84 - Math.floor(st.altitude / 300));
            const roll = secureRandomInt(100);
            const kind: ClimbPlatform['kind'] =
              roll < 16 ? 'spring' : roll < 38 ? 'moving' : 'normal';
            st.platforms.push({
              x: 16 + secureRandomInt(WIDTH - w - 32),
              y: highestY - (44 + secureRandomInt(14)),
              w,
              kind,
              dir: secureRandomInt(2) === 0 ? 1 : -1,
            });
          }
        }

        if (st.py > HEIGHT + 20) {
          drawScene();
          setHudScore(st.altitude);
          setStatus('gameover');
          onFinishScore(st.altitude, { won: st.altitude >= 400 });
          return;
        }
      }

      drawScene();
      if (status === 'playing') {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    drawScene();
    if (status === 'playing') {
      rafId = window.requestAnimationFrame(tick);
    }

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [onFinishScore, status]);

  const setMoveDir = (dir: 'left' | 'right', active: boolean) => {
    keysRef.current[dir] = active;
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="px-3 py-1 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-mono font-bold text-slate-800 dark:text-slate-100">
            Altitude: {hudScore} pts
          </span>
          <span className="px-3 py-1 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-xs font-mono font-bold text-emerald-700 dark:text-emerald-300">
            Seu recorde: {bestScore}
          </span>
        </div>
        <button
          type="button"
          onClick={resetAndStart}
          className="btn-brand px-4 py-2 text-xs inline-flex items-center gap-1.5"
        >
          <i className={`fas ${status === 'playing' ? 'fa-rotate-right' : 'fa-play'}`}></i>
          <span>{status === 'playing' ? 'Reiniciar Escalada' : 'Iniciar Escalada'}</span>
        </button>
      </div>

      <div className="relative rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-950 max-w-[420px] mx-auto">
        <canvas
          ref={canvasRef}
          width={WIDTH}
          height={HEIGHT}
          aria-label="Tela do jogo Torre Celeste"
          className="w-full aspect-[420/360] block select-none"
        />

        {status !== 'playing' && (
          <div className="absolute inset-0 bg-slate-950/65 backdrop-blur-[2px] flex flex-col items-center justify-center p-4 text-center text-white">
            <p className="text-base font-display font-bold">
              {status === 'gameover' ? `Queda na torre · ${hudScore} pts!` : 'Torre Celeste'}
            </p>
            <p className="text-xs text-slate-300 mt-1 max-w-xs">
              Mova para esquerda/direita, aproveite plataformas douradas (turbo) e suba ao topo do ranking.
            </p>
            <button
              type="button"
              onClick={resetAndStart}
              className="mt-3 btn-brand px-5 py-2 text-xs inline-flex items-center gap-2"
            >
              <i className="fas fa-play"></i>
              <span>{status === 'gameover' ? 'Escalar Novamente' : 'Começar'}</span>
            </button>
          </div>
        )}
      </div>

      <div className="grid grid-cols-2 gap-3 max-w-[420px] mx-auto">
        <button
          type="button"
          onPointerDown={() => setMoveDir('left', true)}
          onPointerUp={() => setMoveDir('left', false)}
          onPointerLeave={() => setMoveDir('left', false)}
          className="min-h-[44px] rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 font-bold text-sm flex items-center justify-center gap-2 select-none"
        >
          <i className="fas fa-arrow-left"></i> Esquerda (A)
        </button>
        <button
          type="button"
          onPointerDown={() => setMoveDir('right', true)}
          onPointerUp={() => setMoveDir('right', false)}
          onPointerLeave={() => setMoveDir('right', false)}
          className="min-h-[44px] rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 font-bold text-sm flex items-center justify-center gap-2 select-none"
        >
          Direita (D) <i className="fas fa-arrow-right"></i>
        </button>
      </div>
    </div>
  );
};
