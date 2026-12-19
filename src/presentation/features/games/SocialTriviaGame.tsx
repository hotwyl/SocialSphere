import React, { useCallback, useEffect, useState } from 'react';
import type { User } from '../../../domain/types';
import { secureRandomInt, simulateOpponentScore } from '../../../domain/rules/games';
import { Avatar } from '../../../shared/components/Avatar';

interface TriviaQuestion {
  category: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

const TRIVIA_POOL: TriviaQuestion[] = [
  {
    category: 'Redes Clássicas',
    question: 'Qual recurso ficou icônico no Orkut no Brasil para avaliar amigos com cubos, estrelas e corações?',
    options: ['Confiável, Legal e Sexy', 'Top Friends e MP3', 'Cutucar e Check-in', 'Super Likes e Boost'],
    correctIndex: 0,
    explanation: 'No Orkut, você distribuía notas de Confiável, Legal e Sexy aos seus contatos.',
  },
  {
    category: 'Tecnologia & Web',
    question: 'Qual técnica de segurança usa um campo oculto invisível para pegar robôs de spam?',
    options: ['Debounce', 'Honeypot', 'Canonical URL', 'Lazy Loading'],
    correctIndex: 1,
    explanation: 'Um campo Honeypot fica oculto para humanos; bots que preenchem tudo acabam bloqueados.',
  },
  {
    category: 'Cultura & Brasil',
    question: 'Qual dupla gravou a clássica versão de "Águas de Março" em 1974?',
    options: ['Caetano & Gil', 'Chico Buarque & Milton', 'Tom Jobim & Elis Regina', 'Vinicius & Toquinho'],
    correctIndex: 2,
    explanation: 'O dueto histórico de Elis Regina e Tom Jobim no disco Elis & Tom marcou a MPB.',
  },
  {
    category: 'Design UI/UX',
    question: 'Qual tendência visual combina fundo translúcido com efeito de desfoque (blur) e borda sutil?',
    options: ['Brutalismo', 'Glassmorphism', 'Pixel Art', 'Flat 1.0'],
    correctIndex: 1,
    explanation: 'Glassmorphism simula vidro fosco com transparência e backdrop-filter blur.',
  },
  {
    category: 'SEO & Busca',
    question: 'Para que serve o JSON-LD no cabeçalho de uma aplicação web moderna?',
    options: [
      'Comprimir imagens PNG',
      'Fornecer dados estruturados Schema.org para buscadores e IAs',
      'Substituir tokens CSRF',
      'Criar animações CSS 3D',
    ],
    correctIndex: 1,
    explanation: 'JSON-LD descreve a página para mecanismos de busca, GEO e AEO.',
  },
  {
    category: 'Privacidade',
    question: 'Qual lei brasileira garante direitos de acesso, portabilidade e eliminação de dados pessoais?',
    options: ['CCPA', 'POPIA', 'LGPD', 'HIPAA'],
    correctIndex: 2,
    explanation: 'A Lei Geral de Proteção de Dados (LGPD — Lei 13.709/2018) regula o tema no Brasil.',
  },
  {
    category: 'Games Sociais',
    question: 'Em qual rede profissional jogos rápidos diários como Queens e Pinpoint ganharam milhões de jogadores?',
    options: ['LinkedIn', 'Pinterest', 'Vimeo', 'SoundCloud'],
    correctIndex: 0,
    explanation: 'O LinkedIn lançou jogos lógicos diários com ranking entre conexões e empresas.',
  },
  {
    category: 'Engenharia Front-end',
    question: 'Qual técnica evita que múltiplos cliques rápidos ou digitação contínua disparem várias requisições iguais?',
    options: ['Honeypot', 'Debounce / Guarda de idempotência', 'Overflow', 'Shadow DOM'],
    correctIndex: 1,
    explanation: 'Debounce e guarda de idempotência seguram chamadas repetidas em janelas curtas.',
  },
];

function pickShuffledQuestions(count = 5): TriviaQuestion[] {
  const pool = [...TRIVIA_POOL];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = secureRandomInt(i + 1);
    const tmp = pool[i];
    pool[i] = pool[j];
    pool[j] = tmp;
  }
  return pool.slice(0, count);
}

interface SocialTriviaGameProps {
  currentUser: User;
  opponent: User | null;
  onlineCandidates: User[];
  onSelectOpponent: (userId: string) => void;
  onFinishMatch: (result: { score: number; won: boolean; opponentScore?: number }) => void;
}

/**
 * Perguntados Arena — Duelo rápido de trivia cronometrada com placar vs usuário online.
 */
export const SocialTriviaGame: React.FC<SocialTriviaGameProps> = ({
  currentUser,
  opponent,
  onlineCandidates,
  onSelectOpponent,
  onFinishMatch,
}) => {
  const [phase, setPhase] = useState<'ready' | 'playing' | 'finished'>('ready');
  const [questions, setQuestions] = useState<TriviaQuestion[]>(() => pickShuffledQuestions(5));
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [timeLeft, setTimeLeft] = useState(15);
  const [myScore, setMyScore] = useState(0);
  const [oppScore, setOppScore] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);

  const activeOpponent = opponent ?? onlineCandidates[0] ?? null;

  const startRound = () => {
    setQuestions(pickShuffledQuestions(5));
    setCurrentIndex(0);
    setSelectedOption(null);
    setTimeLeft(15);
    setMyScore(0);
    setOppScore(0);
    setCorrectCount(0);
    setPhase('playing');
  };

  const finalizeRound = useCallback(
    (finalMy: number, finalOpp: number) => {
      setPhase('finished');
      onFinishMatch({
        score: finalMy,
        won: finalMy >= finalOpp,
        opponentScore: finalOpp,
      });
    },
    [onFinishMatch]
  );

  const handleChooseOption = useCallback(
    (idx: number) => {
      if (selectedOption !== null || phase !== 'playing') return;
      const q = questions[currentIndex];
      const isRight = idx === q.correctIndex;
      const gained = isRight ? 80 + timeLeft * 6 : 0;
      const oppDelta = secureRandomInt(100) < 68 ? 70 + secureRandomInt(55) : 0;

      const nextMy = myScore + gained;
      const nextOpp = oppScore + oppDelta;
      setSelectedOption(idx);
      setMyScore(nextMy);
      setOppScore(nextOpp);
      if (isRight) setCorrectCount((c) => c + 1);

      window.setTimeout(() => {
        if (currentIndex + 1 < questions.length) {
          setCurrentIndex((i) => i + 1);
          setSelectedOption(null);
          setTimeLeft(15);
        } else {
          const calibratedOpp = activeOpponent
            ? nextOpp || simulateOpponentScore('duelo-trivia', nextMy)
            : nextOpp;
          setOppScore(calibratedOpp);
          finalizeRound(nextMy, calibratedOpp);
        }
      }, 950);
    },
    [activeOpponent, currentIndex, finalizeRound, myScore, oppScore, phase, questions, selectedOption, timeLeft]
  );

  useEffect(() => {
    if (phase !== 'playing' || selectedOption !== null || timeLeft <= 0) return;
    const id = window.setTimeout(() => {
      if (timeLeft <= 1) {
        handleChooseOption(-1);
      } else {
        setTimeLeft((t) => t - 1);
      }
    }, 1000);
    return () => window.clearTimeout(id);
  }, [handleChooseOption, phase, selectedOption, timeLeft]);

  const currentQuestion = questions[currentIndex];

  return (
    <div className="space-y-4">
      {/* Barra de Duelo */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="flex items-center justify-between p-3 rounded-2xl border border-amber-200 dark:border-amber-800/70 bg-amber-50/60 dark:bg-amber-950/30">
          <div className="flex items-center gap-2.5 min-w-0">
            <Avatar src={currentUser.avatar} alt={currentUser.name} size="sm" status={currentUser.status} bgClass={currentUser.avatarBg} />
            <div className="min-w-0">
              <p className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">{currentUser.name}</p>
              <p className="text-[11px] text-amber-700 dark:text-amber-300 font-semibold">Você</p>
            </div>
          </div>
          <span className="font-mono font-extrabold text-base text-amber-700 dark:text-amber-300">{myScore}</span>
        </div>

        <div className="flex items-center justify-between p-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/60">
          {activeOpponent ? (
            <div className="flex items-center gap-2.5 min-w-0 flex-1 mr-2">
              <Avatar src={activeOpponent.avatar} alt={activeOpponent.name} size="sm" status={activeOpponent.status} bgClass={activeOpponent.avatarBg} />
              <div className="min-w-0 flex-1">
                <select
                  aria-label="Selecionar rival para duelo de trivia"
                  disabled={phase === 'playing'}
                  value={activeOpponent.id}
                  onChange={(e) => onSelectOpponent(e.target.value)}
                  className="w-full bg-transparent text-xs font-bold text-slate-900 dark:text-slate-100 focus:outline-none truncate"
                >
                  {onlineCandidates.map((u) => (
                    <option key={u.id} value={u.id} className="bg-white dark:bg-slate-900">
                      {u.name} ({u.status})
                    </option>
                  ))}
                </select>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">Adversário do Duelo</p>
              </div>
            </div>
          ) : (
            <span className="text-xs font-semibold text-slate-500">Modo Solo</span>
          )}
          <span className="font-mono font-extrabold text-base text-slate-700 dark:text-slate-200">{oppScore}</span>
        </div>
      </div>

      {phase === 'ready' && (
        <div className="p-6 rounded-2xl bg-slate-50/90 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-amber-500 to-rose-600 text-white mx-auto flex items-center justify-center clay-tile">
            <i className="fas fa-bolt text-lg"></i>
          </div>
          <h3 className="font-display font-bold text-slate-900 dark:text-slate-100">
            Rodada de 5 Perguntas · Duelo Cronometrado
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
            Quanto mais rápido você acertar, maior o bônus de velocidade. Escolha seu oponente acima e clique abaixo para iniciar!
          </p>
          <button type="button" onClick={startRound} className="btn-brand px-6 py-2.5 text-xs">
            <i className="fas fa-play mr-1.5"></i>Iniciar Duelo Trivia
          </button>
        </div>
      )}

      {phase === 'playing' && currentQuestion && (
        <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="px-2.5 py-1 rounded-full bg-amber-500/10 text-amber-700 dark:text-amber-300 font-bold">
              Pergunta {currentIndex + 1}/{questions.length} · {currentQuestion.category}
            </span>
            <span
              className={`font-mono font-bold px-2.5 py-1 rounded-full ${
                timeLeft <= 5
                  ? 'bg-rose-500/15 text-rose-600 dark:text-rose-400'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200'
              }`}
            >
              <i className="fas fa-clock mr-1"></i> {timeLeft}s
            </span>
          </div>

          <h3 className="text-sm sm:text-base font-display font-bold text-slate-900 dark:text-slate-100 leading-snug">
            {currentQuestion.question}
          </h3>

          <div className="grid grid-cols-1 gap-2">
            {currentQuestion.options.map((opt, idx) => {
              const isSelected = selectedOption === idx;
              const isRight = idx === currentQuestion.correctIndex;
              let btnStyle =
                'bg-slate-50 dark:bg-slate-800/80 border-slate-200 dark:border-slate-700 hover:border-blue-500 text-slate-800 dark:text-slate-100';
              if (selectedOption !== null) {
                if (isRight) {
                  btnStyle = 'bg-emerald-500/15 border-emerald-500 text-emerald-800 dark:text-emerald-200 font-bold';
                } else if (isSelected) {
                  btnStyle = 'bg-rose-500/15 border-rose-500 text-rose-700 dark:text-rose-300';
                }
              }
              return (
                <button
                  key={opt}
                  type="button"
                  disabled={selectedOption !== null}
                  onClick={() => handleChooseOption(idx)}
                  className={`min-h-[44px] w-full text-left px-4 py-2.5 rounded-xl border text-xs sm:text-sm transition-all flex items-center justify-between gap-2 ${btnStyle}`}
                >
                  <span>{opt}</span>
                  {selectedOption !== null && isRight && <i className="fas fa-circle-check text-emerald-500"></i>}
                  {selectedOption !== null && isSelected && !isRight && <i className="fas fa-circle-xmark text-rose-500"></i>}
                </button>
              );
            })}
          </div>

          {selectedOption !== null && (
            <p className="text-xs text-slate-600 dark:text-slate-300 bg-slate-100/80 dark:bg-slate-800/80 px-3 py-2 rounded-xl">
              <i className="fas fa-lightbulb text-amber-500 mr-1.5"></i>
              {currentQuestion.explanation}
            </p>
          )}
        </div>
      )}

      {phase === 'finished' && (
        <div className="p-5 rounded-2xl bg-gradient-to-br from-amber-50 to-orange-50 dark:from-amber-950/30 dark:to-slate-900 border border-amber-200 dark:border-amber-800 text-center space-y-3">
          <p className="text-lg font-display font-extrabold text-slate-900 dark:text-slate-100">
            {myScore >= oppScore ? 'Vitória no Duelo Trivia!' : 'Fim da Rodada!'}
          </p>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300">
            Você acertou <strong>{correctCount}/{questions.length}</strong> perguntas e somou{' '}
            <strong className="font-mono text-amber-700 dark:text-amber-300">{myScore} pts</strong> contra{' '}
            <strong className="font-mono">{oppScore} pts</strong> de{' '}
            <strong>{activeOpponent?.name || 'Oponente'}</strong>.
          </p>
          <button type="button" onClick={startRound} className="btn-brand px-5 py-2 text-xs">
            <i className="fas fa-rotate-right mr-1.5"></i>Nova Batalha de Quiz
          </button>
        </div>
      )}
    </div>
  );
};
