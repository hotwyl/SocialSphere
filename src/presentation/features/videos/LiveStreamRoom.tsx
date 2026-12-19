import React, { useState } from 'react';
import type { Community, LiveChatMessage, User } from '../../../domain/types';
import type { View } from '../../../domain/navigation';
import { CURATED_GALLERY } from '../../../infrastructure/data/seed';
import { Card } from '../../../shared/components/Card';
import { Avatar } from '../../../shared/components/Avatar';
import { SecurityFields } from '../../../shared/components/SecurityFields';
import { getCsrfToken, sanitizeText, validateSecureForm } from '../../../infrastructure/security/security';
import { normalizeBrlAmount } from '../../../domain/rules/socialFeatures';
import { useGuardedSubmit } from '../../../application/hooks/requestGuard';

interface LiveStreamRoomProps {
  users: User[];
  currentUser: User;
  liveCommunities: Community[];
  initialMessages: LiveChatMessage[];
  onNavigate: (view: View) => void;
  onNotifyToast?: (msg: string, tone?: 'info' | 'success' | 'warning') => void;
  onSecurityAlert?: (msg: string) => void;
}

interface FloatingHeart {
  id: number;
  leftPct: number;
  colorClass: string;
}

const HEART_COLORS = ['text-rose-400', 'text-pink-400', 'text-amber-400', 'text-sky-400'];

export const LiveStreamRoom: React.FC<LiveStreamRoomProps> = ({
  users,
  currentUser,
  liveCommunities,
  initialMessages,
  onNavigate,
  onNotifyToast,
  onSecurityAlert,
}) => {
  const featuredLive = liveCommunities[0];
  const host =
    (featuredLive && users.find((u) => u.id === featuredLive.ownerId)) ||
    users[0];

  const [messages, setMessages] = useState<LiveChatMessage[]>(initialMessages);
  const [chatDraft, setChatDraft] = useState('');
  const [tipAmount, setTipAmount] = useState('');
  const [showTipInput, setShowTipInput] = useState(false);
  const [honeypot, setHoneypot] = useState('');
  const [heartCount, setHeartCount] = useState(148);
  const [hearts, setHearts] = useState<FloatingHeart[]>([]);
  const [pollVotes, setPollVotes] = useState<Record<string, '35mm' | '50mm'>>({
    'user-2': '35mm',
    'user-4': '50mm',
  });
  const [isFollowingHost, setIsFollowingHost] = useState(false);

  const csrfToken = getCsrfToken();
  const guardedSubmit = useGuardedSubmit(400);

  const handleSendHeart = () => {
    setHeartCount((prev) => prev + 1);
    const id = Date.now() + Math.floor(Math.random() * 1000);
    const leftPct = 68 + Math.floor(Math.random() * 24);
    const colorClass = HEART_COLORS[id % HEART_COLORS.length];
    setHearts((prev) => [...prev.slice(-10), { id, leftPct, colorClass }]);
    window.setTimeout(() => {
      setHearts((prev) => prev.filter((h) => h.id !== id));
    }, 1200);
  };

  const handleSendChat = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatDraft.trim()) return;

    const check = validateSecureForm({
      values: [chatDraft, tipAmount],
      csrfToken,
      honeypotValue: honeypot,
    });
    if (!check.valid) {
      onSecurityAlert?.(check.reason || 'Mensagem bloqueada por segurança.');
      return;
    }

    let formattedTip: string | undefined;
    if (showTipInput && tipAmount.trim()) {
      const normalized = normalizeBrlAmount(tipAmount);
      if (!normalized) {
        onSecurityAlert?.('Informe um valor de apoio válido entre R$ 0,01 e R$ 50.000,00.');
        return;
      }
      formattedTip = normalized;
    }

    const cleanText = sanitizeText(chatDraft).slice(0, 240);
    if (!cleanText) return;

    guardedSubmit(
      'live_chat_msg',
      `${cleanText}|${formattedTip || ''}`,
      () => {
        const created: LiveChatMessage = {
          id: `lc-${Date.now()}`,
          authorId: currentUser.id,
          text: cleanText,
          timestamp: new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }),
          tipAmount: formattedTip,
        };
        setMessages((prev) => [...prev, created]);
        setChatDraft('');
        setTipAmount('');
        setShowTipInput(false);
        setHoneypot('');
        if (formattedTip) {
          onNotifyToast?.(`Apoio de ${formattedTip} destacado no chat ao vivo!`, 'success');
        }
      },
      () => onSecurityAlert?.('Mensagem repetida em sequência bloqueada.')
    );
  };

  const totalVotes = Object.keys(pollVotes).length;
  const votes35 = Object.values(pollVotes).filter((v) => v === '35mm').length;
  const votes50 = totalVotes - votes35;
  const myPollVote = pollVotes[currentUser.id];

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        {/* Palco Principal da Transmissão */}
        <Card className="xl:col-span-7 p-0 overflow-hidden">
          <div className="relative aspect-video bg-slate-950 overflow-hidden">
            <img
              src={featuredLive?.coverImage || CURATED_GALLERY[4].url}
              alt={featuredLive?.liveTitle || 'Transmissão ao vivo SocialSphere'}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover brightness-90"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/20 to-black/45" />

            <div className="absolute top-3 left-3 right-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="px-2.5 py-1 rounded-full bg-rose-600 text-white text-[11px] font-extrabold uppercase tracking-wider flex items-center gap-1.5 shadow">
                  <span className="w-2 h-2 rounded-full bg-white animate-ping"></span>
                  AO VIVO
                </span>
                <span className="px-2.5 py-1 rounded-full bg-black/55 backdrop-blur-md text-white text-[11px] font-mono tabular-nums">
                  <i className="fas fa-eye mr-1 text-rose-400"></i>
                  {Math.max(42, (featuredLive?.memberIds.length || 4) * 14)} assistindo
                </span>
              </div>
              <span className="px-2.5 py-1 rounded-full bg-black/55 backdrop-blur-md text-white text-[11px] font-semibold">
                Twitch · YouTube · Periscope
              </span>
            </div>

            {/* Corações Flutuantes (Periscope) */}
            <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
              {hearts.map((h) => (
                <span
                  key={h.id}
                  style={{ left: `${h.leftPct}%`, bottom: '18%' }}
                  className={`absolute text-xl animate-bounce ${h.colorClass}`}
                >
                  <i className="fas fa-heart drop-shadow"></i>
                </span>
              ))}
            </div>

            <div className="absolute bottom-3 left-3 right-3 flex items-end justify-between gap-3 text-white">
              <div className="min-w-0">
                <p className="text-[11px] text-rose-300 font-bold uppercase tracking-wide">
                  {featuredLive?.name || 'Estúdio SocialSphere'}
                </p>
                <h2 className="text-base sm:text-lg font-display font-bold leading-snug truncate">
                  {featuredLive?.liveTitle || 'Ao vivo: Escolha de lentes e luz natural para retratos urbanos'}
                </h2>
              </div>
              <button
                type="button"
                onClick={handleSendHeart}
                className="shrink-0 px-3.5 py-2 rounded-full bg-rose-600/90 hover:bg-rose-600 text-white text-xs font-bold shadow-lg flex items-center gap-1.5 transition-transform active:scale-95"
              >
                <i className="fas fa-heart"></i>
                <span className="font-mono tabular-nums">{heartCount}</span>
              </button>
            </div>
          </div>

          <div className="p-4 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              {host && (
                <button
                  type="button"
                  onClick={() => onNavigate({ type: 'profile', userId: host.id })}
                  className="flex items-center gap-2.5 text-left"
                >
                  <Avatar src={host.avatar} alt={host.name} size="sm" status={host.status} bgClass={host.avatarBg} />
                  <div>
                    <p className="text-sm font-bold text-slate-900 dark:text-slate-100 hover:underline">{host.name}</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">{host.role}</p>
                  </div>
                </button>
              )}
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsFollowingHost((prev) => !prev)}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-colors ${
                    isFollowingHost
                      ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                      : 'btn-brand'
                  }`}
                >
                  <i className={`fas ${isFollowingHost ? 'fa-bell' : 'fa-plus'} mr-1.5`}></i>
                  {isFollowingHost ? 'Seguindo Canal' : 'Seguir Canal'}
                </button>
                {featuredLive && (
                  <button
                    type="button"
                    onClick={() => onNavigate({ type: 'communities', communityId: featuredLive.id })}
                    className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-200"
                  >
                    Abrir Comunidade
                  </button>
                )}
              </div>
            </div>

            {/* Enquete instantânea da Live (Twitch) */}
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-slate-800 dark:text-slate-100">
                  <i className="fas fa-poll text-indigo-500 mr-1.5"></i>
                  Enquete ao Vivo: Qual lente testamos primeiro?
                </span>
                <span className="font-mono text-[11px] text-slate-400">{totalVotes} votos</span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {(['35mm', '50mm'] as const).map((opt) => {
                  const count = opt === '35mm' ? votes35 : votes50;
                  const pct = totalVotes > 0 ? Math.round((count / totalVotes) * 100) : 0;
                  const active = myPollVote === opt;
                  return (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => setPollVotes((prev) => ({ ...prev, [currentUser.id]: opt }))}
                      className={`px-3 py-2 rounded-xl border text-left text-xs font-semibold transition-colors ${
                        active
                          ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300'
                          : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span>Lente {opt}</span>
                        <span className="font-mono">{pct}%</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </Card>

        {/* Chat da Live + SuperChat */}
        <Card className="xl:col-span-5 p-4 flex flex-col justify-between min-h-[380px]">
          <div className="pb-2.5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
            <h3 className="text-sm font-display font-bold text-slate-900 dark:text-slate-100">
              Chat da Transmissão
            </h3>
            <span className="text-[11px] font-mono text-emerald-600 dark:text-emerald-400">
              <i className="fas fa-circle text-[7px] mr-1 align-middle"></i>Conectado
            </span>
          </div>

          <div className="flex-1 overflow-y-auto max-h-72 py-3 space-y-2.5">
            {messages.map((msg) => {
              const author = users.find((u) => u.id === msg.authorId);
              return (
                <div
                  key={msg.id}
                  className={`p-2.5 rounded-xl text-xs ${
                    msg.tipAmount
                      ? 'bg-gradient-to-r from-amber-500/15 to-rose-500/15 border border-amber-400/50'
                      : 'bg-slate-50 dark:bg-slate-800/70'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-slate-900 dark:text-slate-100">
                      {author?.name.split(' ')[0] || 'Espectador'}
                      {msg.tipAmount && (
                        <span className="ml-2 px-1.5 py-0.5 rounded-full bg-amber-500 text-slate-950 text-[10px] font-extrabold font-mono">
                          SuperApoio {msg.tipAmount}
                        </span>
                      )}
                    </span>
                    <span className="text-[10px] text-slate-400 font-mono">{msg.timestamp}</span>
                  </div>
                  <p className="text-slate-700 dark:text-slate-300 mt-0.5">{msg.text}</p>
                </div>
              );
            })}
          </div>

          <form onSubmit={handleSendChat} autoComplete="off" className="pt-2.5 border-t border-slate-100 dark:border-slate-800 space-y-2 relative">
            <SecurityFields csrfToken={csrfToken} honeypot={honeypot} onHoneypotChange={setHoneypot} />
            {showTipInput && (
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  autoComplete="off"
                  value={tipAmount}
                  onChange={(e) => setTipAmount(e.target.value)}
                  placeholder="Valor apoio (ex: 15,00)"
                  className="flex-1 bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-700 rounded-lg px-2.5 py-1.5 text-xs font-mono"
                />
                <button
                  type="button"
                  onClick={() => {
                    setShowTipInput(false);
                    setTipAmount('');
                  }}
                  className="text-xs text-slate-400 hover:text-rose-500"
                >
                  Remover
                </button>
              </div>
            )}
            <div className="flex gap-1.5">
              <button
                type="button"
                onClick={() => setShowTipInput((prev) => !prev)}
                title="Enviar SuperApoio no chat (YouTube/Twitch)"
                aria-label="Destacar mensagem com SuperApoio"
                className={`px-2.5 py-2 rounded-xl text-xs font-semibold transition-colors ${
                  showTipInput
                    ? 'bg-amber-500 text-slate-950'
                    : 'bg-slate-100 dark:bg-slate-800 text-amber-600 dark:text-amber-400'
                }`}
              >
                <i className="fas fa-coins"></i>
              </button>
              <input
                type="text"
                autoComplete="off"
                maxLength={240}
                value={chatDraft}
                onChange={(e) => setChatDraft(e.target.value)}
                placeholder="Comentar ao vivo..."
                className="flex-1 bg-slate-100 dark:bg-slate-800 rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              />
              <button
                type="submit"
                disabled={!chatDraft.trim()}
                className="btn-brand px-3.5 py-2 text-xs disabled:opacity-40"
              >
                Enviar
              </button>
            </div>
          </form>
        </Card>
      </div>
    </div>
  );
};
