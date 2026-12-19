import React, { useState, useRef, useEffect } from 'react';
import type { Conversation, User } from '../../types';
import type { View } from '../../navigation';
import { Avatar } from '../ui/Avatar';
import { SecurityFields } from '../ui/SecurityFields';
import { getCsrfToken, sanitizeText, validateSecureForm } from '../../utils/security';
import { useGuardedSubmit } from '../../utils/requestGuard';

interface ChatWindowProps {
  conversation: Conversation;
  currentUser: User;
  users: User[];
  onSendMessage: (conversationId: string, text: string, isNudge?: boolean) => void;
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
  onNudge,
  onNavigate,
  onBackMobile,
  onSecurityAlert,
}) => {
  const [newMessage, setNewMessage] = useState('');
  const [honeypot, setHoneypot] = useState('');
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const csrfToken = getCsrfToken();
  const guardedSubmit = useGuardedSubmit(500);
  const guardedNudge = useGuardedSubmit(2000);

  const otherUserId = conversation.participantIds.find((id) => id !== currentUser.id);
  const otherUser = users.find((user) => user.id === otherUserId);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [conversation.messages.length]);

  if (!otherUser) {
    return (
      <div className="flex items-center justify-center h-full">
        <p className="text-sm text-slate-500 dark:text-slate-400">Usuário não encontrado.</p>
      </div>
    );
  }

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
        onSendMessage(conversation.id, cleanMessage);
        setNewMessage('');
        setHoneypot('');
      },
      () => onSecurityAlert?.('Mensagem duplicada evitada. Aguarde um momento.')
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
        </div>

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

      {/* Messages */}
      <div className="flex-1 p-4 overflow-y-auto bg-slate-50 dark:bg-slate-950/60 space-y-3">
        {conversation.messages.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center text-slate-400 dark:text-slate-500">
            <i className="far fa-comments text-3xl mb-2"></i>
            <p className="text-sm font-medium text-slate-600 dark:text-slate-300">Comece uma conversa com {otherUser.name.split(' ')[0]}</p>
            <p className="text-xs mt-0.5">Envie uma mensagem ou use o clássico Chamar Atenção.</p>
          </div>
        ) : (
          conversation.messages.map((msg) => {
            const isCurrentUser = msg.senderId === currentUser.id;
            const sender = isCurrentUser ? currentUser : otherUser;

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
                className={`flex items-end gap-2 ${isCurrentUser ? 'justify-end' : 'justify-start'}`}
              >
                {!isCurrentUser && (
                  <Avatar src={sender.avatar} alt={sender.name} size="xs" bgClass={sender.avatarBg} />
                )}
                <div className={`max-w-[78%] ${isCurrentUser ? 'items-end' : 'items-start'} flex flex-col`}>
                  <div
                    className={`px-4 py-2.5 rounded-2xl text-sm leading-relaxed break-words ${
                      isCurrentUser
                        ? 'bg-blue-600 text-white rounded-br-sm'
                        : 'bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 rounded-bl-sm'
                    }`}
                  >
                    <p>{msg.text}</p>
                  </div>
                  <span className="text-[10px] text-slate-400 dark:text-slate-500 font-mono mt-1 px-1">{msg.timestamp}</span>
                </div>
              </div>
            );
          })
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Input */}
      <div className="p-3 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
        <form onSubmit={handleSend} autoComplete="off" className="flex items-center gap-2 relative">
          <SecurityFields csrfToken={csrfToken} honeypot={honeypot} onHoneypotChange={setHoneypot} />
          <input
            type="text"
            autoComplete="off"
            value={newMessage}
            onChange={(e) => setNewMessage(e.target.value)}
            placeholder="Digite uma mensagem..."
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
