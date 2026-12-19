import React, { useState } from 'react';
import type { Conversation, User } from '../../../domain/types';
import { Avatar } from '../../../shared/components/Avatar';
import { useDebounce } from '../../../application/hooks/requestGuard';

interface ConversationListProps {
  conversations: Conversation[];
  currentUser: User;
  users: User[];
  selectedConversationId: string | null;
  onSelectConversation: (id: string) => void;
  onStartChatWithUser: (userId: string) => void;
}

export const ConversationList: React.FC<ConversationListProps> = ({
  conversations,
  currentUser,
  users,
  selectedConversationId,
  onSelectConversation,
  onStartChatWithUser,
}) => {
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 250);
  const [showNewChatPicker, setShowNewChatPicker] = useState(false);

  const friendsNotInChat = users.filter((u) => {
    if (u.id === currentUser.id) return false;
    return !conversations.some(
      (c) => c.participantIds.includes(currentUser.id) && c.participantIds.includes(u.id)
    );
  });

  const filteredConversations = conversations.filter((convo) => {
    const otherId = convo.participantIds.find((id) => id !== currentUser.id);
    const otherUser = users.find((u) => u.id === otherId);
    if (!otherUser) return false;
    if (!debouncedSearch.trim()) return true;
    return otherUser.name.toLowerCase().includes(debouncedSearch.toLowerCase());
  });

  return (
    <div className="h-full flex flex-col">
      <div className="p-4 border-b border-slate-200 dark:border-slate-800 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-display font-bold text-slate-900 dark:text-slate-100">Conversas</h2>
          <button
            type="button"
            onClick={() => setShowNewChatPicker((prev) => !prev)}
            className="w-8 h-8 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-blue-50 dark:hover:bg-blue-950/60 hover:text-blue-600 dark:hover:text-blue-400 text-slate-600 dark:text-slate-300 flex items-center justify-center transition-colors"
            title="Nova conversa"
            aria-label="Iniciar nova conversa"
          >
            <i className={`fas ${showNewChatPicker ? 'fa-times' : 'fa-edit'} text-sm`}></i>
          </button>
        </div>

        <div className="flex items-center bg-slate-100 dark:bg-slate-800 rounded-xl px-3 py-1.5">
          <i className="fas fa-search text-slate-400 text-xs"></i>
          <input
            type="text"
            autoComplete="off"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filtrar chats..."
            className="bg-transparent ml-2 text-xs text-slate-800 dark:text-slate-100 placeholder-slate-400 focus:outline-none w-full"
          />
        </div>
      </div>

      {showNewChatPicker && (
        <div className="p-3 bg-blue-50/60 dark:bg-blue-950/40 border-b border-blue-100 dark:border-blue-900/50 space-y-2">
          <p className="text-xs font-semibold text-blue-800 dark:text-blue-300">Iniciar conversa com:</p>
          {friendsNotInChat.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400">Você já possui chat aberto com todos os usuários.</p>
          ) : (
            <div className="flex flex-wrap gap-1.5">
              {friendsNotInChat.map((u) => (
                <button
                  type="button"
                  key={u.id}
                  onClick={() => {
                    onStartChatWithUser(u.id);
                    setShowNewChatPicker(false);
                  }}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:border-blue-400 text-xs font-semibold text-slate-700 dark:text-slate-200"
                >
                  <span>{u.name.split(' ')[0]}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      <ul className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
        {filteredConversations.length === 0 ? (
          <li className="p-6 text-center text-xs text-slate-500 dark:text-slate-400">Nenhuma conversa encontrada.</li>
        ) : (
          filteredConversations.map((convo) => {
            const otherUserId = convo.participantIds.find((id) => id !== currentUser.id);
            const otherUser = users.find((user) => user.id === otherUserId);
            const lastMessage = convo.messages[convo.messages.length - 1];

            if (!otherUser) return null;

            const isSelected = convo.id === selectedConversationId;
            const hasUnread = Boolean(convo.unreadCount && convo.unreadCount > 0 && !isSelected);

            return (
              <li key={convo.id}>
                <button
                  type="button"
                  onClick={() => onSelectConversation(convo.id)}
                  className={`w-full flex items-center gap-3 p-3.5 text-left transition-colors ${
                    isSelected
                      ? 'bg-blue-50/80 dark:bg-blue-950/50'
                      : 'hover:bg-slate-50 dark:hover:bg-slate-800/60'
                  }`}
                >
                  <Avatar
                    src={otherUser.avatar}
                    alt={otherUser.name}
                    size="sm"
                    status={otherUser.status}
                    bgClass={otherUser.avatarBg}
                  />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-baseline justify-between gap-2">
                      <p className="font-bold text-slate-900 dark:text-slate-100 text-sm truncate">{otherUser.name}</p>
                      {lastMessage && (
                        <span className="text-[11px] text-slate-400 dark:text-slate-500 font-mono shrink-0">
                          {lastMessage.timestamp}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center justify-between gap-2 mt-0.5">
                      <p
                        className={`text-xs truncate ${
                          hasUnread
                            ? 'font-semibold text-slate-900 dark:text-slate-100'
                            : 'text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        {lastMessage
                          ? `${lastMessage.senderId === currentUser.id ? 'Você: ' : ''}${lastMessage.text}`
                          : 'Nenhuma mensagem ainda'}
                      </p>
                      {hasUnread && (
                        <span className="w-2 h-2 rounded-full bg-blue-600 shrink-0" aria-label="Não lida" />
                      )}
                    </div>
                  </div>
                </button>
              </li>
            );
          })
        )}
      </ul>
    </div>
  );
};
