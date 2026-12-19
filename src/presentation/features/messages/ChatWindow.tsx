import React, { useState, useRef, useEffect } from 'react';
import type { Conversation, Message, User } from '../../../domain/types';
import type { View } from '../../../domain/navigation';
import { Avatar } from '../../../shared/components/Avatar';
import { Tooltip } from '../../../shared/components/Tooltip';
import { SecurityFields } from '../../../shared/components/SecurityFields';
import { getCsrfToken, sanitizeText, validateSecureForm } from '../../../infrastructure/security/security';
import { useGuardedSubmit } from '../../../application/hooks/requestGuard';
import {
  CHAT_STICKERS,
  EPHEMERAL_DURATION_MS,
  formatRemainingSeconds,
  isMessageExpired,
} from '../../../domain/rules/messages';
import { formatCallDuration, normalizeBrlAmount } from '../../../domain/rules/socialFeatures';
import { splitBillPerParticipant } from '../../../domain/rules/socialExpansion';

const CHAT_QUICK_REACTIONS = ['👍', '❤️', '😂', '🔥'] as const;

interface ChatWindowProps {
  conversation: Conversation;
  currentUser: User;
  users: User[];
  onSendMessage: (
    conversationId: string,
    text: string,
    isNudge?: boolean,
    extra?: {
      replyTo?: Message['replyTo'];
      expiresAt?: number;
      sticker?: string;
      callSummary?: Message['callSummary'];
      payment?: Message['payment'];
      audioNote?: Message['audioNote'];
      poll?: Message['poll'];
    }
  ) => void;
  onReactMessage?: (conversationId: string, messageId: string, emoji: string) => void;
  onVoteChatPoll?: (conversationId: string, messageId: string, optionId: string) => void;
  onPinMessage?: (conversationId: string, messageId: string | undefined) => void;
  onNudge: () => void;
  onNavigate: (view: View) => void;
  onBackMobile?: () => void;
  onSecurityAlert?: (message: string) => void;
}

export const ChatWindow: React.FC<ChatWindowProps> = ({
  conversation,
  currentUser,
  users,
  onSendMessage,
  onReactMessage,
  onVoteChatPoll,
  onPinMessage,
  onNudge,
  onNavigate,
  onBackMobile,
  onSecurityAlert,
}) => {
  const [newMessage, setNewMessage] = useState('');
  const [honeypot, setHoneypot] = useState('');
  const [ephemeralMode, setEphemeralMode] = useState(false);
  const [replyingTo, setReplyingTo] = useState<Message['replyTo'] | null>(null);
  const [showStickers, setShowStickers] = useState(false);
  const [showPaymentBox, setShowPaymentBox] = useState(false);
  const [showPollBox, setShowPollBox] = useState(false);
  const [chatPollQuestion, setChatPollQuestion] = useState('');
  const [chatPollOpt1, setChatPollOpt1] = useState('');
  const [chatPollOpt2, setChatPollOpt2] = useState('');
  const [pollHoneypot, setPollHoneypot] = useState('');
  const [isRecordingAudio, setIsRecordingAudio] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [playingAudioId, setPlayingAudioId] = useState<string | null>(null);
  const [payAmount, setPayAmount] = useState('25,00');
  const [payNote, setPayNote] = useState('');
  const [payHoneypot, setPayHoneypot] = useState('');
  const [activeCall, setActiveCall] = useState<{
    kind: 'voice' | 'video';
    seconds: number;
    muted: boolean;
    camOff: boolean;
  } | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const csrfToken = getCsrfToken();
  const guardedSubmit = useGuardedSubmit(500);
  const guardedNudge = useGuardedSubmit(2000);

  const isGroup = Boolean(conversation.isGroup);
  const otherUserId = conversation.participantIds.find((id) => id !== currentUser.id);
  const otherUser = users.find((user) => user.id === otherUserId);
  const groupMembers = conversation.participantIds
    .map((id) => users.find((u) => u.id === id))
    .filter((u): u is User => Boolean(u));
  const visibleMessages = conversation.messages.filter((m) => !isMessageExpired(m, now));
  const hasActiveEphemeral = visibleMessages.some((m) => typeof m.expiresAt === 'number');
  const pinnedMessage = conversation.pinnedMessageId
    ? visibleMessages.find((m) => m.id === conversation.pinnedMessageId)
    : undefined;

  useEffect(() => {
    if (typeof messagesEndRef.current?.scrollIntoView === 'function') {
      messagesEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [visibleMessages.length]);

  useEffect(() => {
    if (!hasActiveEphemeral) return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [hasActiveEphemeral]);

  const isCallActive = Boolean(activeCall);

  useEffect(() => {
    if (!isCallActive) return;
    const timer = window.setInterval(() => {
      setActiveCall((prev) => (prev ? { ...prev, seconds: prev.seconds + 1 } : null));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [isCallActive]);

  useEffect(() => {
    if (!isRecordingAudio) return;
    const timer = window.setInterval(() => {
      setRecordSeconds((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [isRecordingAudio]);

  if (!isGroup && !otherUser) {
    return (
      <div className="flex items-center justify-center h-full">
        <p className="text-sm text-slate-500 dark:text-slate-400">Usuário não encontrado.</p>
      </div>
    );
  }

  const chatTitle = isGroup
    ? conversation.groupName || 'Grupo SocialSphere'
    : otherUser?.name || 'Contato';
  const splitPreview = isGroup
    ? splitBillPerParticipant(payAmount, conversation.participantIds.length)
    : null;

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMessage.trim()) return;

    const check = validateSecureForm({
      values: [newMessage],
      csrfToken,
      honeypotValue: honeypot,
    });
    if (!check.valid) {
      onSecurityAlert?.(check.reason || 'Mensagem bloqueada por segurança.');
      return;
    }

    const cleanMessage = sanitizeText(newMessage);
    if (!cleanMessage) return;

    guardedSubmit(
      `chat_msg_${conversation.id}`,
      cleanMessage,
      () => {
        onSendMessage(conversation.id, cleanMessage, false, {
          replyTo: replyingTo || undefined,
          expiresAt: ephemeralMode ? Date.now() + EPHEMERAL_DURATION_MS : undefined,
        });
        setNewMessage('');
        setReplyingTo(null);
        setHoneypot('');
      },
      () => onSecurityAlert?.('Mensagem duplicada evitada. Aguarde um momento.')
    );
  };

  const handleSendSticker = (emoji: string, label: string) => {
    guardedSubmit(
      `chat_stk_${conversation.id}`,
      `${emoji}|${label}`,
      () => {
        onSendMessage(conversation.id, label, false, {
          sticker: emoji,
          replyTo: replyingTo || undefined,
          expiresAt: ephemeralMode ? Date.now() + EPHEMERAL_DURATION_MS : undefined,
        });
        setShowStickers(false);
        setReplyingTo(null);
      },
      () => onSecurityAlert?.('Figurinha repetida em sequência ignorada.')
    );
  };

  const handleEndCall = () => {
    if (!activeCall) return;
    const duration = formatCallDuration(activeCall.seconds);
    const label = activeCall.kind === 'video' ? 'Chamada de vídeo' : 'Chamada de voz';
    onSendMessage(conversation.id, `${label} encerrada (${duration})`, false, {
      callSummary: { kind: activeCall.kind, duration },
    });
    setActiveCall(null);
  };

  const handleSendPayment = (e: React.FormEvent) => {
    e.preventDefault();
    const check = validateSecureForm({
      values: [payAmount, payNote],
      csrfToken,
      honeypotValue: payHoneypot,
    });
    if (!check.valid) {
      onSecurityAlert?.(check.reason || 'Pagamento bloqueado por segurança.');
      return;
    }

    const formatted = normalizeBrlAmount(payAmount);
    if (!formatted) {
      onSecurityAlert?.('Informe um valor válido entre R$ 0,01 e R$ 50.000,00.');
      return;
    }

    const cleanNote = sanitizeText(payNote) || 'Transferência rápida';
    guardedSubmit(
      `chat_pay_${conversation.id}`,
      `${formatted}|${cleanNote}`,
      () => {
        onSendMessage(conversation.id, `${formatted} · ${cleanNote}`, false, {
          payment: { amount: formatted, note: cleanNote },
        });
        setPayNote('');
        setPayHoneypot('');
        setShowPaymentBox(false);
      },
      () => onSecurityAlert?.('Transferência repetida em sequência bloqueada.')
    );
  };

  const handleNudgeClick = () => {
    guardedNudge(
      `chat_nudge_${conversation.id}`,
      'nudge',
      () => {
        onNudge();
        onSendMessage(conversation.id, 'Chamou sua atenção!', true);
      },
      () => onSecurityAlert?.('Aguarde alguns segundos antes de chamar atenção novamente.')
    );
  };

  const handleSendVoiceNote = () => {
    const secs = Math.max(3, recordSeconds);
    const dur = formatCallDuration(secs);
    setIsRecordingAudio(false);
    setRecordSeconds(0);
    onSendMessage(conversation.id, `Nota de voz (${dur})`, false, {
      audioNote: {
        duration: dur,
        waveform: [30, 65, 85, 45, 92, 60, 40, 80, 95, 55, 38, 70],
      },
      expiresAt: ephemeralMode ? Date.now() + EPHEMERAL_DURATION_MS : undefined,
    });
  };

  const handleSendChatPoll = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatPollQuestion.trim() || !chatPollOpt1.trim() || !chatPollOpt2.trim()) return;
    const check = validateSecureForm({
      values: [chatPollQuestion, chatPollOpt1, chatPollOpt2],
      csrfToken,
      honeypotValue: pollHoneypot,
    });
    if (!check.valid) {
      onSecurityAlert?.(check.reason || 'Enquete bloqueada por segurança.');
      return;
    }
    const q = sanitizeText(chatPollQuestion);
    const o1 = sanitizeText(chatPollOpt1);
    const o2 = sanitizeText(chatPollOpt2);
    if (!q || !o1 || !o2) return;

    guardedSubmit(
      `chat_poll_${conversation.id}`,
      `${q}|${o1}|${o2}`,
      () => {
        onSendMessage(conversation.id, `Enquete: ${q}`, false, {
          poll: {
            question: q,
            options: [
              { id: `cp-1-${Date.now()}`, label: o1, votes: [] },
              { id: `cp-2-${Date.now()}`, label: o2, votes: [] },
            ],
          },
        });
        setChatPollQuestion('');
        setChatPollOpt1('');
        setChatPollOpt2('');
        setPollHoneypot('');
        setShowPollBox(false);
      },
      () => onSecurityAlert?.('Enquete duplicada evitada.')
    );
  };

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="flex items-center justify-between p-3.5 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
        <div className="flex items-center gap-3 min-w-0">
          {onBackMobile && (
            <button
              type="button"
              onClick={onBackMobile}
              className="md:hidden w-8 h-8 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center text-slate-600 dark:text-slate-300"
              aria-label="Voltar às conversas"
            >
              <i className="fas fa-arrow-left text-sm"></i>
            </button>
          )}
          {isGroup ? (
            <div className="flex items-center gap-3 min-w-0">
              <span className={`w-9 h-9 rounded-full bg-gradient-to-br ${conversation.groupAvatarBg || 'from-indigo-600 to-cyan-600'} text-white flex items-center justify-center shrink-0`}>
                <i className="fas fa-users text-xs"></i>
              </span>
              <div className="min-w-0">
                <p className="font-bold text-slate-900 dark:text-slate-100 text-sm truncate">{chatTitle}</p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                  {groupMembers.length} membros · {groupMembers.map((m) => m.name.split(' ')[0]).join(', ')}
                </p>
              </div>
            </div>
          ) : otherUser ? (
            <button
              type="button"
              onClick={() => onNavigate({ type: 'profile', userId: otherUser.id })}
              className="flex items-center gap-3 min-w-0 text-left"
            >
              <Avatar
                src={otherUser.avatar}
                alt={otherUser.name}
                size="sm"
                status={otherUser.status}
                bgClass={otherUser.avatarBg}
              />
              <div className="min-w-0">
                <p className="font-bold text-slate-900 dark:text-slate-100 text-sm hover:underline truncate">{otherUser.name}</p>
                <p className="text-xs text-slate-500 dark:text-slate-400">{otherUser.status}</p>
              </div>
            </button>
          ) : null}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <Tooltip content="Iniciar chamada de voz (WhatsApp / Discord)">
            <button
              type="button"
              onClick={() => setActiveCall({ kind: 'voice', seconds: 0, muted: false, camOff: true })}
              aria-label="Chamada de voz"
              className="w-8 h-8 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300 flex items-center justify-center transition-colors"
            >
              <i className="fas fa-phone text-xs"></i>
            </button>
          </Tooltip>
          <Tooltip content="Iniciar chamada de vídeo">
            <button
              type="button"
              onClick={() => setActiveCall({ kind: 'video', seconds: 0, muted: false, camOff: false })}
              aria-label="Chamada de vídeo"
              className="w-8 h-8 rounded-xl bg-blue-50 dark:bg-blue-950/60 hover:bg-blue-100 dark:hover:bg-blue-900/60 text-blue-700 dark:text-blue-300 flex items-center justify-center transition-colors"
            >
              <i className="fas fa-video text-xs"></i>
            </button>
          </Tooltip>
          <Tooltip content="Mensagens somem automaticamente após 30 segundos (Snapchat/WhatsApp)">
            <button
              type="button"
              onClick={() => setEphemeralMode((prev) => !prev)}
              aria-pressed={ephemeralMode}
              className={`px-2.5 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors ${
                ephemeralMode
                  ? 'bg-indigo-600 text-white'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              <i className="fas fa-hourglass-half"></i>
              <span className="hidden sm:inline">{ephemeralMode ? 'Temp 30s ON' : 'Temp 30s'}</span>
            </button>
          </Tooltip>

        <button
            type="button"
            onClick={handleNudgeClick}
            className="px-3 py-1.5 rounded-xl bg-amber-50 dark:bg-amber-950/60 hover:bg-amber-100 dark:hover:bg-amber-900/60 text-amber-700 dark:text-amber-300 text-xs font-semibold flex items-center gap-1.5 transition-colors shrink-0"
            title="Chamar atenção (estilo MSN)"
          >
            <i className="fas fa-hand-rock"></i>
            <span className="hidden sm:inline">Chamar Atenção</span>
          </button>
        </div>
      </div>

      {activeCall && (
        <div className="px-4 py-2.5 bg-gradient-to-r from-emerald-600 to-teal-600 text-white flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2.5">
            <span className="w-2.5 h-2.5 rounded-full bg-white animate-ping"></span>
            <span className="font-bold">
              {activeCall.kind === 'video' ? 'Vídeo com' : 'Voz com'} {chatTitle.split(' ')[0]}
            </span>
            <span className="font-mono tabular-nums bg-black/20 px-2 py-0.5 rounded-full">
              {formatCallDuration(activeCall.seconds)}
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setActiveCall((prev) => (prev ? { ...prev, muted: !prev.muted } : null))}
              aria-label={activeCall.muted ? 'Ativar microfone' : 'Silenciar microfone'}
              className={`px-2.5 py-1 rounded-lg font-semibold ${
                activeCall.muted ? 'bg-amber-400 text-slate-950' : 'bg-white/20 hover:bg-white/30'
              }`}
            >
              <i className={`fas ${activeCall.muted ? 'fa-microphone-slash' : 'fa-microphone'}`}></i>
            </button>
            {activeCall.kind === 'video' && (
              <button
                type="button"
                onClick={() => setActiveCall((prev) => (prev ? { ...prev, camOff: !prev.camOff } : null))}
                aria-label={activeCall.camOff ? 'Ligar câmera' : 'Desligar câmera'}
                className={`px-2.5 py-1 rounded-lg font-semibold ${
                  activeCall.camOff ? 'bg-amber-400 text-slate-950' : 'bg-white/20 hover:bg-white/30'
                }`}
              >
                <i className={`fas ${activeCall.camOff ? 'fa-video-slash' : 'fa-video'}`}></i>
              </button>
            )}
            <button
              type="button"
              onClick={handleEndCall}
              className="px-3 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 font-bold"
            >
              Encerrar
            </button>
          </div>
        </div>
      )}

      {pinnedMessage && (
        <div className="px-3.5 py-2 bg-blue-50/90 dark:bg-blue-950/40 border-b border-blue-200 dark:border-blue-900/60 flex items-center justify-between gap-2 text-xs">
          <div className="min-w-0 flex items-center gap-2">
            <i className="fas fa-thumbtack text-blue-600 dark:text-blue-400 shrink-0"></i>
            <span className="font-semibold text-blue-800 dark:text-blue-200 truncate">
              Fixada: {pinnedMessage.text}
            </span>
          </div>
          {onPinMessage && (
            <button
              type="button"
              onClick={() => onPinMessage(conversation.id, undefined)}
              className="text-blue-600 dark:text-blue-300 hover:underline shrink-0 text-[11px] font-semibold"
            >
              Desafixar
            </button>
          )}
        </div>
      )}

      {/* Messages */}
      <div className="flex-1 p-4 overflow-y-auto bg-slate-50 dark:bg-slate-950/60 space-y-3">
        {visibleMessages.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center text-slate-400 dark:text-slate-500">
            <i className="far fa-comments text-3xl mb-2"></i>
            <p className="text-sm font-medium text-slate-600 dark:text-slate-300">
              Comece uma conversa com {chatTitle.split(' ')[0]}
            </p>
            <p className="text-xs mt-0.5">Envie texto, nota de voz, figurinha, enquete ou ative o modo 30s.</p>
          </div>
        ) : (
          visibleMessages.map((msg) => {
            const isCurrentUser = msg.senderId === currentUser.id;
            const sender =
              users.find((u) => u.id === msg.senderId) ||
              otherUser ||
              currentUser;

            if (msg.isNudge) {
              return (
                <div key={msg.id} className="text-center py-1">
                  <span className="text-xs font-semibold text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-800 px-3 py-1 rounded-full">
                    {isCurrentUser ? 'Você chamou a atenção!' : `${sender.name} chamou sua atenção!`} · {msg.timestamp}
                  </span>
                </div>
              );
            }

            return (
              <div
                key={msg.id}
                className={`group flex items-end gap-2 ${isCurrentUser ? 'justify-end' : 'justify-start'}`}
              >
                {!isCurrentUser && (
                  <Avatar src={sender.avatar} alt={sender.name} size="xs" bgClass={sender.avatarBg} />
                )}
                <div className={`max-w-[78%] ${isCurrentUser ? 'items-end' : 'items-start'} flex flex-col`}>
                  <div
                    className={`px-4 py-2.5 rounded-2xl text-sm leading-relaxed break-words ${
                      msg.sticker
                        ? 'bg-transparent px-1 py-1 text-slate-800 dark:text-slate-100'
                        : isCurrentUser
                        ? 'bg-blue-600 text-white rounded-br-sm'
                        : 'bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 rounded-bl-sm'
                    }`}
                  >
                    {isGroup && !isCurrentUser && (
                      <p className="text-[11px] font-bold text-blue-600 dark:text-blue-400 mb-1">
                        {sender.name}
                      </p>
                    )}
                    {msg.replyTo && (
                      <div
                        className={`mb-1.5 pl-2.5 border-l-2 text-[11px] rounded py-0.5 ${
                          isCurrentUser && !msg.sticker
                            ? 'border-blue-200 text-blue-100 bg-blue-700/40'
                            : 'border-blue-500 text-slate-500 dark:text-slate-300 bg-slate-100 dark:bg-slate-700/60'
                        }`}
                      >
                        <p className="font-bold truncate">{msg.replyTo.senderName}</p>
                        <p className="truncate">{msg.replyTo.text}</p>
                      </div>
                    )}
                    {msg.sticker ? (
                      <div className="flex flex-col items-center bg-white/80 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-2xl px-4 py-2">
                        <span className="text-4xl leading-none">{msg.sticker}</span>
                        <span className="text-[11px] font-semibold mt-1 text-slate-600 dark:text-slate-300">{msg.text}</span>
                      </div>
                    ) : msg.audioNote ? (
                      <div className="flex items-center gap-2.5 min-w-[180px]">
                        <button
                          type="button"
                          onClick={() => setPlayingAudioId(playingAudioId === msg.id ? null : msg.id)}
                          aria-label={playingAudioId === msg.id ? 'Pausar nota de voz' : 'Ouvir nota de voz'}
                          className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${
                            isCurrentUser
                              ? 'bg-white/20 text-white hover:bg-white/30'
                              : 'bg-blue-600 text-white hover:bg-blue-700'
                          }`}
                        >
                          <i className={`fas ${playingAudioId === msg.id ? 'fa-pause' : 'fa-play ml-0.5'} text-xs`}></i>
                        </button>
                        <div className="flex items-end gap-0.5 h-6 flex-1" aria-hidden="true">
                          {msg.audioNote.waveform.map((h, i) => (
                            <span
                              key={i}
                              style={{ height: `${Math.max(20, h)}%` }}
                              className={`w-1 rounded-full transition-all ${
                                playingAudioId === msg.id ? 'animate-pulse' : ''
                              } ${isCurrentUser ? 'bg-white/85' : 'bg-blue-500/80'}`}
                            />
                          ))}
                        </div>
                        <span className="text-[11px] font-mono tabular-nums shrink-0">{msg.audioNote.duration}</span>
                      </div>
                    ) : msg.poll ? (
                      <div className="min-w-[210px] space-y-2">
                        <p className="text-xs font-bold">{msg.poll.question}</p>
                        <div className="space-y-1.5">
                          {msg.poll.options.map((opt) => {
                            const voted = opt.votes.includes(currentUser.id);
                            return (
                              <button
                                key={opt.id}
                                type="button"
                                onClick={() => onVoteChatPoll?.(conversation.id, msg.id, opt.id)}
                                className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                                  isCurrentUser
                                    ? voted
                                      ? 'bg-white text-blue-700 border-white'
                                      : 'bg-blue-700/50 text-white border-blue-400/50 hover:bg-blue-700'
                                    : voted
                                    ? 'bg-blue-50 dark:bg-blue-950/60 border-blue-500 text-blue-700 dark:text-blue-300'
                                    : 'bg-slate-100 dark:bg-slate-700 border-transparent text-slate-700 dark:text-slate-100'
                                }`}
                              >
                                <span className="truncate">{opt.label}</span>
                                <span className="font-mono text-[11px] shrink-0">{opt.votes.length}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    ) : msg.payment ? (
                      <div className="bg-emerald-600 text-white rounded-xl p-2.5 space-y-1 min-w-[175px]">
                        <p className="text-[10px] uppercase tracking-wider font-bold text-emerald-100 flex items-center gap-1">
                          <i className="fas fa-wallet"></i>Pagamento Enviado
                        </p>
                        <p className="text-base font-display font-extrabold font-mono">{msg.payment.amount}</p>
                        <p className="text-xs text-emerald-100">{msg.payment.note}</p>
                      </div>
                    ) : msg.callSummary ? (
                      <p className="inline-flex items-center gap-2 font-semibold">
                        <i className={`fas ${msg.callSummary.kind === 'video' ? 'fa-video' : 'fa-phone'}`}></i>
                        <span>{msg.text}</span>
                      </p>
                    ) : (
                      <p>{msg.text}</p>
                    )}
                    {msg.reactions && Object.keys(msg.reactions).length > 0 && (
                      <div className="flex flex-wrap gap-1 mt-1.5">
                        {Object.entries(msg.reactions).map(([emoji, userIds]) => (
                          <button
                            key={emoji}
                            type="button"
                            onClick={() => onReactMessage?.(conversation.id, msg.id, emoji)}
                            className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[10px] font-mono ${
                              isCurrentUser && !msg.sticker
                                ? 'bg-white/20 text-white'
                                : 'bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200'
                            }`}
                          >
                            <span>{emoji}</span>
                            <span>{userIds.length}</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-2 mt-1 px-1">
                    <span className="text-[10px] text-slate-400 dark:text-slate-500 font-mono">
                      {msg.timestamp}
                      {isCurrentUser && ' · ✓✓'}
                      {msg.expiresAt ? ` · ⏱ ${formatRemainingSeconds(msg.expiresAt, now)}` : ''}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setReplyingTo({
                          id: msg.id,
                          senderName: sender.name.split(' ')[0],
                          text: msg.sticker ? `${msg.sticker} ${msg.text}` : msg.text,
                        })
                      }
                      aria-label="Responder mensagem"
                      className="text-[10px] font-semibold text-slate-400 hover:text-blue-600 dark:hover:text-blue-400 opacity-70 sm:opacity-0 group-hover:opacity-100 transition-opacity"
                    >
                      Responder
                    </button>
                    {onPinMessage && (
                      <button
                        type="button"
                        onClick={() =>
                          onPinMessage(
                            conversation.id,
                            conversation.pinnedMessageId === msg.id ? undefined : msg.id
                          )
                        }
                        className="text-[10px] font-semibold text-slate-400 hover:text-blue-600 opacity-70 sm:opacity-0 group-hover:opacity-100 transition-opacity"
                      >
                        {conversation.pinnedMessageId === msg.id ? 'Desafixar' : 'Fixar'}
                      </button>
                    )}
                    {onReactMessage && (
                      <span className="inline-flex items-center gap-0.5 opacity-70 sm:opacity-0 group-hover:opacity-100 transition-opacity">
                        {CHAT_QUICK_REACTIONS.map((emoji) => (
                          <button
                            key={emoji}
                            type="button"
                            onClick={() => onReactMessage(conversation.id, msg.id, emoji)}
                            aria-label={`Reagir com ${emoji}`}
                            className="text-xs hover:scale-125 transition-transform px-0.5"
                          >
                            {emoji}
                          </button>
                        ))}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            );
          })
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Input */}
      <div className="p-3 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-2 relative">
        {ephemeralMode && (
          <div className="text-[11px] text-indigo-700 dark:text-indigo-300 bg-indigo-50 dark:bg-indigo-950/50 px-3 py-1.5 rounded-lg flex items-center justify-between">
            <span>
              <i className="fas fa-hourglass-half mr-1.5"></i>
              Modo Temporário ativo: mensagens desaparecem após 30 segundos.
            </span>
            <button type="button" onClick={() => setEphemeralMode(false)} className="font-bold hover:underline">
              Desativar
            </button>
          </div>
        )}

        {replyingTo && (
          <div className="text-xs bg-slate-100 dark:bg-slate-800 px-3 py-1.5 rounded-lg flex items-center justify-between gap-2 border-l-2 border-blue-600">
            <div className="min-w-0">
              <span className="font-bold text-slate-700 dark:text-slate-200">Respondendo a {replyingTo.senderName}: </span>
              <span className="text-slate-500 dark:text-slate-400 truncate">{replyingTo.text}</span>
            </div>
            <button
              type="button"
              onClick={() => setReplyingTo(null)}
              aria-label="Cancelar resposta"
              className="text-slate-400 hover:text-slate-700 dark:hover:text-white"
            >
              <i className="fas fa-xmark"></i>
            </button>
          </div>
        )}

        {showStickers && (
          <div className="grid grid-cols-4 gap-1.5 p-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 animate-fade-in">
            {CHAT_STICKERS.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => handleSendSticker(s.emoji, s.label)}
                className="flex flex-col items-center gap-0.5 p-2 rounded-lg hover:bg-white dark:hover:bg-slate-700 transition-colors"
              >
                <span className="text-2xl">{s.emoji}</span>
                <span className="text-[10px] font-medium text-slate-600 dark:text-slate-300">{s.label}</span>
              </button>
            ))}
          </div>
        )}

        {showPaymentBox && (
          <form
            onSubmit={handleSendPayment}
            autoComplete="off"
            className="p-3 rounded-xl bg-emerald-50/90 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 space-y-2 animate-fade-in relative"
          >
            <SecurityFields csrfToken={csrfToken} honeypot={payHoneypot} onHoneypotChange={setPayHoneypot} />
            <div className="flex items-center justify-between text-xs font-bold text-emerald-800 dark:text-emerald-200">
              <span>
                <i className="fas fa-wallet mr-1.5"></i>Enviar Pagamento (WeChat Pay / Pix)
              </span>
              <button
                type="button"
                onClick={() => setShowPaymentBox(false)}
                className="text-emerald-700 dark:text-emerald-300 hover:underline"
              >
                Fechar
              </button>
            </div>
            {splitPreview && (
              <p className="text-[11px] text-emerald-700 dark:text-emerald-300">
                <i className="fas fa-calculator mr-1"></i>
                Divisão para {conversation.participantIds.length} pessoas no grupo: <strong>{splitPreview}</strong> cada
              </p>
            )}
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                autoComplete="off"
                value={payAmount}
                onChange={(e) => setPayAmount(e.target.value)}
                placeholder="Valor (ex: 45,00)"
                className="sm:w-32 bg-white dark:bg-slate-900 rounded-lg px-3 py-1.5 text-xs font-mono text-slate-900 dark:text-slate-100 border border-emerald-200 dark:border-emerald-800"
              />
              <input
                type="text"
                autoComplete="off"
                maxLength={60}
                value={payNote}
                onChange={(e) => setPayNote(e.target.value)}
                placeholder="Descrição (ex: Racha do café)"
                className="flex-1 bg-white dark:bg-slate-900 rounded-lg px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100 border border-emerald-200 dark:border-emerald-800"
              />
              <button type="submit" className="px-3.5 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 shrink-0">
                Transferir
              </button>
            </div>
          </form>
        )}

        {showPollBox && (
          <form
            onSubmit={handleSendChatPoll}
            autoComplete="off"
            className="p-3 rounded-xl bg-indigo-50/90 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800 space-y-2 animate-fade-in relative"
          >
            <SecurityFields csrfToken={csrfToken} honeypot={pollHoneypot} onHoneypotChange={setPollHoneypot} />
            <div className="flex items-center justify-between text-xs font-bold text-indigo-800 dark:text-indigo-200">
              <span>
                <i className="fas fa-square-poll-horizontal mr-1.5"></i>Enquete Rápida no Chat (WhatsApp / Telegram)
              </span>
              <button type="button" onClick={() => setShowPollBox(false)} className="hover:underline">
                Fechar
              </button>
            </div>
            <input
              type="text"
              autoComplete="off"
              maxLength={100}
              value={chatPollQuestion}
              onChange={(e) => setChatPollQuestion(e.target.value)}
              placeholder="Pergunta da enquete..."
              className="w-full bg-white dark:bg-slate-900 rounded-lg px-3 py-1.5 text-xs border border-indigo-200 dark:border-indigo-800"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                autoComplete="off"
                maxLength={50}
                value={chatPollOpt1}
                onChange={(e) => setChatPollOpt1(e.target.value)}
                placeholder="Opção 1"
                className="bg-white dark:bg-slate-900 rounded-lg px-3 py-1.5 text-xs border border-indigo-200 dark:border-indigo-800"
              />
              <input
                type="text"
                autoComplete="off"
                maxLength={50}
                value={chatPollOpt2}
                onChange={(e) => setChatPollOpt2(e.target.value)}
                placeholder="Opção 2"
                className="bg-white dark:bg-slate-900 rounded-lg px-3 py-1.5 text-xs border border-indigo-200 dark:border-indigo-800"
              />
            </div>
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={!chatPollQuestion.trim() || !chatPollOpt1.trim() || !chatPollOpt2.trim()}
                className="px-3.5 py-1.5 rounded-lg bg-indigo-600 text-white text-xs font-semibold disabled:opacity-40"
              >
                Enviar Enquete
              </button>
            </div>
          </form>
        )}

        {isRecordingAudio && (
          <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 flex items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-rose-700 dark:text-rose-300 flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-rose-600 animate-ping"></span>
              Gravando nota de voz · <strong className="font-mono">{formatCallDuration(recordSeconds)}</strong>
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setIsRecordingAudio(false);
                  setRecordSeconds(0);
                }}
                className="px-2.5 py-1 rounded-lg bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-semibold"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleSendVoiceNote}
                className="px-3 py-1 rounded-lg bg-rose-600 text-white font-semibold hover:bg-rose-700"
              >
                Enviar Áudio
              </button>
            </div>
          </div>
        )}

        <form onSubmit={handleSend} autoComplete="off" className="flex items-center gap-1.5 relative">
          <SecurityFields csrfToken={csrfToken} honeypot={honeypot} onHoneypotChange={setHoneypot} />
          <Tooltip content="Enviar figurinha">
            <button
              type="button"
              onClick={() => {
                setShowStickers((prev) => !prev);
                setShowPaymentBox(false);
                setShowPollBox(false);
              }}
              aria-label="Abrir figurinhas"
              className={`shrink-0 w-9 h-9 rounded-xl flex items-center justify-center transition-colors ${
                showStickers
                  ? 'bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              <i className="far fa-face-smile text-base"></i>
            </button>
          </Tooltip>
          <Tooltip content="Enviar pagamento no chat (WeChat Pay)">
            <button
              type="button"
              onClick={() => {
                setShowPaymentBox((prev) => !prev);
                setShowStickers(false);
                setShowPollBox(false);
              }}
              aria-label="Enviar pagamento"
              className={`shrink-0 w-9 h-9 rounded-xl flex items-center justify-center transition-colors ${
                showPaymentBox
                  ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-emerald-600 dark:hover:text-emerald-400'
              }`}
            >
              <i className="fas fa-wallet text-sm"></i>
            </button>
          </Tooltip>
          <Tooltip content="Criar enquete no chat">
            <button
              type="button"
              onClick={() => {
                setShowPollBox((prev) => !prev);
                setShowStickers(false);
                setShowPaymentBox(false);
              }}
              aria-label="Criar enquete no chat"
              className={`shrink-0 w-9 h-9 rounded-xl flex items-center justify-center transition-colors ${
                showPollBox
                  ? 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-indigo-600 dark:hover:text-indigo-400'
              }`}
            >
              <i className="fas fa-square-poll-horizontal text-sm"></i>
            </button>
          </Tooltip>
          <Tooltip content="Gravar nota de voz (WhatsApp / Telegram / LINE)">
            <button
              type="button"
              onClick={() => setIsRecordingAudio((prev) => !prev)}
              aria-label="Gravar nota de voz"
              className={`shrink-0 w-9 h-9 rounded-xl flex items-center justify-center transition-colors ${
                isRecordingAudio
                  ? 'bg-rose-600 text-white'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-rose-600 dark:hover:text-rose-400'
              }`}
            >
              <i className="fas fa-microphone text-sm"></i>
            </button>
          </Tooltip>
          <input
            type="text"
            autoComplete="off"
            value={newMessage}
            onChange={(e) => setNewMessage(e.target.value)}
            placeholder={ephemeralMode ? 'Mensagem temporária (30s)...' : 'Digite uma mensagem...'}
            maxLength={1000}
            className="flex-1 bg-slate-100 dark:bg-slate-800 rounded-xl px-4 py-2.5 text-sm text-slate-800 dark:text-slate-100 placeholder-slate-400 border border-transparent focus:bg-white dark:focus:bg-slate-950 focus:border-blue-400 focus:outline-none transition-colors"
          />
          <button
            type="submit"
            disabled={!newMessage.trim()}
            className="shrink-0 w-10 h-10 bg-blue-600 text-white rounded-xl hover:bg-blue-700 disabled:opacity-40 flex items-center justify-center transition-colors"
            aria-label="Enviar mensagem"
          >
            <i className="fas fa-paper-plane text-sm"></i>
          </button>
        </form>
      </div>
    </div>
  );
};
