import React, { useCallback, useEffect, useRef, useState } from 'react';
import { secureRandomInt } from '../../../domain/rules/games';

interface PlatformRunnerGameProps {
  bestScore: number;
  onFinishScore: (score: number, meta?: { won?: boolean }) => void;
}

interface Obstacle {
  x: number;
  w: number;
  h: number;
}

interface FloatingPlatform {
  x: number;
  y: number;
  w: number;
}

interface Coin {
  x: number;
  y: number;
  collected: boolean;
}

const WIDTH = 560;
const HEIGHT = 260;
const GROUND_Y = 212;
const PLAYER_SIZE = 28;

/**
 * Salto Aurora — Jogo de Plataforma 2D com duplo salto, plataformas suspensas e moedas.
 */
export const PlatformRunnerGame: React.FC<PlatformRunnerGameProps> = ({
  bestScore,
  onFinishScore,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [status, setStatus] = useState<'idle' | 'playing' | 'gameover'>('idle');
  const [hudScore, setHudScore] = useState(0);
  const [hudCoins, setHudCoins] = useState(0);

  const stateRef = useRef({
    y: GROUND_Y - PLAYER_SIZE,
    vy: 0,
    jumpsLeft: 2,
    speed: 4.1,
    score: 0,
    coinsCollected: 0,
    frame: 0,
    obstacles: [] as Obstacle[],
    platforms: [] as FloatingPlatform[],
    coins: [] as Coin[],
  });

  const resetAndStart = useCallback(() => {
    stateRef.current = {
      y: GROUND_Y - PLAYER_SIZE,
      vy: 0,
      jumpsLeft: 2,
      speed: 4.1,
      score: 0,
      coinsCollected: 0,
      frame: 0,
      obstacles: [{ x: WIDTH + 60, w: 22, h: 32 }],
      platforms: [{ x: WIDTH + 170, y: 146, w: 88 }],
      coins: [{ x: WIDTH + 206, y: 118, collected: false }],
    };
    setHudScore(0);
    setHudCoins(0);
    setStatus('playing');
  }, []);

  const triggerJump = useCallback(() => {
    if (status !== 'playing') {
      resetAndStart();
      return;
    }
    const st = stateRef.current;
    if (st.jumpsLeft > 0) {
      st.vy = st.jumpsLeft === 2 ? -10.8 : -9.4;
      st.jumpsLeft -= 1;
    }
  }, [resetAndStart, status]);

  useEffect(() => {
    if (status !== 'playing') return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
        e.preventDefault();
        triggerJump();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [status, triggerJump]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;

    const drawScene = () => {
      const st = stateRef.current;

      // Fundo Aurora
      const sky = ctx.createLinearGradient(0, 0, WIDTH, HEIGHT);
      sky.addColorStop(0, '#0f172a');
      sky.addColorStop(0.6, '#1e1b4b');
      sky.addColorStop(1, '#312e81');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, WIDTH, HEIGHT);

      // Brilho de fundo decorativo
      ctx.fillStyle = 'rgba(56, 189, 248, 0.14)';
      ctx.beginPath();
      ctx.arc(440, 62, 54, 0, Math.PI * 2);
      ctx.fill();

      // Solo
      ctx.fillStyle = '#020617';
      ctx.fillRect(0, GROUND_Y, WIDTH, HEIGHT - GROUND_Y);
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(0, GROUND_Y, WIDTH, 3);

      // Plataformas suspensas
      st.platforms.forEach((plat) => {
        ctx.fillStyle = '#14b8a6';
        ctx.beginPath();
        ctx.roundRect(plat.x, plat.y, plat.w, 10, 5);
        ctx.fill();
      });

      // Moedas
      st.coins.forEach((coin) => {
        if (coin.collected) return;
        ctx.fillStyle = '#facc15';
        ctx.beginPath();
        ctx.arc(coin.x, coin.y, 9, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#fef08a';
        ctx.lineWidth = 2;
        ctx.stroke();
      });

      // Obstáculos
      st.obstacles.forEach((obs) => {
        ctx.fillStyle = '#f43f5e';
        ctx.beginPath();
        ctx.roundRect(obs.x, GROUND_Y - obs.h, obs.w, obs.h, 5);
        ctx.fill();
      });

      // Jogador
      const px = 76;
      const grad = ctx.createLinearGradient(px, st.y, px + PLAYER_SIZE, st.y + PLAYER_SIZE);
      grad.addColorStop(0, '#60a5fa');
      grad.addColorStop(1, '#a855f7');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.roundRect(px, st.y, PLAYER_SIZE, PLAYER_SIZE, 8);
      ctx.fill();

      ctx.fillStyle = '#ffffff';
      ctx.fillRect(px + 17, st.y + 8, 5, 5);
    };

    const tick = () => {
      const st = stateRef.current;

      if (status === 'playing') {
        st.frame += 1;
        st.speed = Math.min(8.6, 4.1 + st.frame * 0.0022);

        const prevY = st.y;
        st.vy += 0.56;
        st.y += st.vy;

        // Pouso no solo
        if (st.y >= GROUND_Y - PLAYER_SIZE) {
          st.y = GROUND_Y - PLAYER_SIZE;
          st.vy = 0;
          st.jumpsLeft = 2;
        }

        // Pouso em plataformas suspensas
        const px = 76;
        st.platforms.forEach((plat) => {
          plat.x -= st.speed;
          const withinX = px + PLAYER_SIZE - 4 > plat.x && px + 4 < plat.x + plat.w;
          const wasAbove = prevY + PLAYER_SIZE <= plat.y + 6;
          const nowTouching = st.y + PLAYER_SIZE >= plat.y && st.y + PLAYER_SIZE <= plat.y + 18;
          if (withinX && st.vy >= 0 && wasAbove && nowTouching) {
            st.y = plat.y - PLAYER_SIZE;
            st.vy = 0;
            st.jumpsLeft = 2;
          }
        });

        // Mover obstáculos e moedas
        st.obstacles.forEach((obs) => {
          obs.x -= st.speed;
        });
        st.coins.forEach((coin) => {
          coin.x -= st.speed;
          if (!coin.collected) {
            const dx = px + PLAYER_SIZE / 2 - coin.x;
            const dy = st.y + PLAYER_SIZE / 2 - coin.y;
            if (dx * dx + dy * dy < 24 * 24) {
              coin.collected = true;
              st.coinsCollected += 1;
              st.score += 25;
              setHudCoins(st.coinsCollected);
            }
          }
        });

        // Limpar entidades fora da tela e gerar novas
        st.obstacles = st.obstacles.filter((o) => o.x + o.w > -20);
        st.platforms = st.platforms.filter((p) => p.x + p.w > -20);
        st.coins = st.coins.filter((c) => c.x > -20 && !c.collected);

        const lastObs = st.obstacles[st.obstacles.length - 1];
        if (!lastObs || lastObs.x < WIDTH - (180 + secureRandomInt(125))) {
          st.obstacles.push({
            x: WIDTH + 30 + secureRandomInt(70),
            w: 20 + secureRandomInt(14),
            h: 28 + secureRandomInt(24),
          });
        }

        const lastPlat = st.platforms[st.platforms.length - 1];
        if (!lastPlat || lastPlat.x < WIDTH - 230) {
          const py = 115 + secureRandomInt(45);
          const pw = 76 + secureRandomInt(40);
          const pxSpawn = WIDTH + 45 + secureRandomInt(90);
          st.platforms.push({ x: pxSpawn, y: py, w: pw });
          st.coins.push({ x: pxSpawn + pw / 2, y: py - 24, collected: false });
        }

        if (st.frame % 6 === 0) {
          st.score += 2;
          setHudScore(st.score);
        }

        // Verificar colisão com obstáculos
        const hit = st.obstacles.some((obs) => {
          const pad = 4;
          return (
            px + PLAYER_SIZE - pad > obs.x &&
            px + pad < obs.x + obs.w &&
            st.y + PLAYER_SIZE - pad > GROUND_Y - obs.h
          );
        });

        if (hit) {
          drawScene();
          setHudScore(st.score);
          setStatus('gameover');
          onFinishScore(st.score, { won: st.score >= 300 });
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

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="px-3 py-1 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-mono font-bold text-slate-800 dark:text-slate-100">
            Pontos: {hudScore}
          </span>
          <span className="px-3 py-1 rounded-xl bg-amber-50 dark:bg-amber-950/60 text-xs font-mono font-bold text-amber-700 dark:text-amber-300">
            <i className="fas fa-coins mr-1"></i> {hudCoins} moedas
          </span>
          <span className="px-3 py-1 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-xs font-mono font-bold text-blue-700 dark:text-blue-300">
            Seu recorde: {bestScore}
          </span>
        </div>

        <button
          type="button"
          onClick={resetAndStart}
          className="btn-brand px-4 py-2 text-xs inline-flex items-center gap-1.5"
        >
          <i className={`fas ${status === 'playing' ? 'fa-rotate-right' : 'fa-play'}`}></i>
          <span>{status === 'playing' ? 'Reiniciar Corrida' : status === 'gameover' ? 'Jogar Novamente' : 'Começar Corrida'}</span>
        </button>
      </div>

      <div className="relative rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-950">
        <canvas
          ref={canvasRef}
          width={WIDTH}
          height={HEIGHT}
          onClick={triggerJump}
          aria-label="Tela do jogo de plataforma Salto Aurora"
          className="w-full aspect-[560/260] block cursor-pointer select-none touch-manipulation"
        />

        {status !== 'playing' && (
          <div className="absolute inset-0 bg-slate-950/65 backdrop-blur-[2px] flex flex-col items-center justify-center p-4 text-center text-white">
            <p className="text-base sm:text-lg font-display font-bold">
              {status === 'gameover' ? `Fim de corrida · ${hudScore} pontos!` : 'Salto Aurora'}
            </p>
            <p className="text-xs text-slate-300 mt-1 max-w-sm">
              {status === 'gameover'
                ? 'Pontuação registrada automaticamente no Ranking da Comunidade.'
                : 'Salte barreiras vermelhas, suba nas passarelas turquesa e pegue moedas (+25 pts).'}
            </p>
            <button
              type="button"
              onClick={resetAndStart}
              className="mt-3 btn-brand px-5 py-2 text-xs inline-flex items-center gap-2"
            >
              <i className="fas fa-play"></i>
              <span>{status === 'gameover' ? 'Tentar Novo Recorde' : 'Iniciar Partida'}</span>
            </button>
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={triggerJump}
          className="min-h-[44px] flex-1 sm:flex-none px-6 py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 to-blue-600 text-white font-bold text-sm shadow-md active:scale-[0.98] transition-transform"
        >
          <i className="fas fa-arrow-up mr-2"></i>
          Pular / Duplo Salto (Espaço ou W)
        </button>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Dica: você pode pular uma segunda vez no ar para alcançar plataformas altas.
        </p>
      </div>
    </div>
  );
};
