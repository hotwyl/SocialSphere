import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  WORDLE_PT_WORDS,
  evaluateWordleGuess,
  secureRandomInt,
  type WordLetterState,
} from '../../../domain/rules/games';

interface SocialWordGameProps {
  bestScore: number;
  onFinishScore: (score: number, meta?: { won?: boolean }) => void;
}

const KEYBOARD_ROWS = [
  ['Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P'],
  ['A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L'],
  ['ENTER', 'Z', 'X', 'C', 'V', 'B', 'N', 'M', 'BACK'],
];

/**
 * Palavras em Rede (Termo / Pinpoint) — Inspirado no LinkedIn Games e desafios virais no X/Bluesky.
 */
export const SocialWordGame: React.FC<SocialWordGameProps> = ({ bestScore, onFinishScore }) => {
  const [targetWord, setTargetWord] = useState(
    () => WORDLE_PT_WORDS[secureRandomInt(WORDLE_PT_WORDS.length)]
  );
  const [guesses, setGuesses] = useState<string[]>([]);
  const [currentGuess, setCurrentGuess] = useState('');
  const [statusMessage, setStatusMessage] = useState('');
  const [finishedState, setFinishedState] = useState<'playing' | 'won' | 'lost'>('playing');

  const keyStates = useMemo(() => {
    const map: Record<string, WordLetterState> = {};
    const priority: Record<WordLetterState, number> = { absent: 1, present: 2, correct: 3 };
    for (const g of guesses) {
      const states = evaluateWordleGuess(g, targetWord);
      states.forEach((st, idx) => {
        const ch = g[idx];
        if (!map[ch] || priority[st] > priority[map[ch]]) {
          map[ch] = st;
        }
      });
    }
    return map;
  }, [guesses, targetWord]);

  const submitGuess = useCallback(() => {
    if (finishedState !== 'playing') return;
    if (currentGuess.length !== 5) {
      setStatusMessage('Digite exatamente 5 letras para enviar sua tentativa.');
      return;
    }

    const nextGuesses = [...guesses, currentGuess];
    setGuesses(nextGuesses);
    setCurrentGuess('');
    setStatusMessage('');

    if (currentGuess === targetWord) {
      const pts = Math.max(150, (7 - nextGuesses.length) * 110);
      setFinishedState('won');
      setStatusMessage(`Palavra descoberta! +${pts} pts enviados ao ranking.`);
      onFinishScore(pts, { won: true });
      return;
    }

    if (nextGuesses.length >= 6) {
      setFinishedState('lost');
      setStatusMessage(`Fim das tentativas! A palavra era ${targetWord}.`);
      onFinishScore(60, { won: false });
    }
  }, [currentGuess, finishedState, guesses, onFinishScore, targetWord]);

  const handleKeyInput = useCallback(
    (key: string) => {
      if (finishedState !== 'playing') return;
      if (key === 'ENTER') {
        submitGuess();
      } else if (key === 'BACK' || key === 'BACKSPACE') {
        setCurrentGuess((prev) => prev.slice(0, -1));
        setStatusMessage('');
      } else if (/^[A-Z]$/.test(key) && currentGuess.length < 5) {
        setCurrentGuess((prev) => prev + key);
        setStatusMessage('');
      }
    },
    [currentGuess.length, finishedState, submitGuess]
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')) {
        return;
      }
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const key = e.key.toUpperCase();
      if (key === 'ENTER' || key === 'BACKSPACE' || /^[A-Z]$/.test(key)) {
        handleKeyInput(key);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleKeyInput]);

  const startNewWord = () => {
    setTargetWord(WORDLE_PT_WORDS[secureRandomInt(WORDLE_PT_WORDS.length)]);
    setGuesses([]);
    setCurrentGuess('');
    setStatusMessage('');
    setFinishedState('playing');
  };

  const rows = Array.from({ length: 6 }, (_, rowIdx) => {
    if (rowIdx < guesses.length) {
      return { word: guesses[rowIdx], evaluated: evaluateWordleGuess(guesses[rowIdx], targetWord) };
    }
    if (rowIdx === guesses.length && finishedState === 'playing') {
      return { word: currentGuess.padEnd(5, ' '), evaluated: null };
    }
    return { word: '     ', evaluated: null };
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="px-3 py-1 rounded-xl bg-sky-50 dark:bg-sky-950/60 text-xs font-mono font-bold text-sky-700 dark:text-sky-300">
            Tentativas: {guesses.length}/6
          </span>
          <span className="px-3 py-1 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-mono font-bold text-slate-800 dark:text-slate-100">
            Seu recorde: {bestScore}
          </span>
        </div>

        <button type="button" onClick={startNewWord} className="btn-brand px-3.5 py-1.5 text-xs">
          <i className="fas fa-rotate-right mr-1"></i>Nova Palavra
        </button>
      </div>

      {/* Grade 6x5 */}
      <div className="max-w-[280px] mx-auto grid grid-rows-6 gap-1.5">
        {rows.map((row, rIdx) => (
          <div key={rIdx} className="grid grid-cols-5 gap-1.5">
            {Array.from({ length: 5 }).map((_, cIdx) => {
              const ch = row.word[cIdx]?.trim() || '';
              const st = row.evaluated ? row.evaluated[cIdx] : null;
              let tileStyle =
                'bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100';
              if (st === 'correct') tileStyle = 'bg-emerald-500 border-emerald-600 text-white';
              else if (st === 'present') tileStyle = 'bg-amber-500 border-amber-600 text-white';
              else if (st === 'absent') tileStyle = 'bg-slate-500 dark:bg-slate-700 border-slate-600 text-white';
              else if (ch) tileStyle = 'bg-sky-50 dark:bg-sky-950/50 border-sky-500 text-slate-900 dark:text-slate-100';

              return (
                <div
                  key={`${rIdx}-${cIdx}`}
                  className={`aspect-square rounded-xl border-2 flex items-center justify-center font-display font-extrabold text-lg transition-colors ${tileStyle}`}
                >
                  {ch}
                </div>
              );
            })}
          </div>
        ))}
      </div>

      {statusMessage && (
        <p className="text-center text-xs font-bold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 px-3 py-2 rounded-xl">
          {statusMessage}
        </p>
      )}

      {/* Teclado virtual */}
      <div className="space-y-1.5 max-w-md mx-auto">
        {KEYBOARD_ROWS.map((row, idx) => (
          <div key={idx} className="flex justify-center gap-1">
            {row.map((key) => {
              const st = keyStates[key];
              const isAction = key === 'ENTER' || key === 'BACK';
              let keyStyle =
                'bg-slate-200/80 dark:bg-slate-800 text-slate-800 dark:text-slate-100 hover:bg-slate-300 dark:hover:bg-slate-700';
              if (st === 'correct') keyStyle = 'bg-emerald-500 text-white';
              else if (st === 'present') keyStyle = 'bg-amber-500 text-white';
              else if (st === 'absent') keyStyle = 'bg-slate-400 dark:bg-slate-700/60 text-white opacity-70';
              else if (key === 'ENTER') keyStyle = 'bg-blue-600 hover:bg-blue-700 text-white';

              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => handleKeyInput(key)}
                  className={`min-h-[40px] ${
                    isAction ? 'px-2.5 sm:px-3 text-[11px]' : 'flex-1 max-w-[36px] text-xs'
                  } rounded-lg font-bold transition-colors ${keyStyle}`}
                >
                  {key === 'ENTER' ? 'Enviar' : key === 'BACK' ? '⌫' : key}
                </button>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
};
