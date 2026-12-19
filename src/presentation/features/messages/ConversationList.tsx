import React, { useState } from 'react';
import type { Conversation, User } from '../../../domain/types';
import { Avatar } from '../../../shared/components/Avatar';
import { SecurityFields } from '../../../shared/components/SecurityFields';
import { useDebounce } from '../../../application/hooks/requestGuard';
import { getCsrfToken, sanitizeText, validateSecureForm } from '../../../infrastructure/security/security';
import { GroupChatSchema } from '../../../domain/schemas/socialSchemas';

interface ConversationListProps {
  conversations: Conversation[];
  currentUser: User;
  users: User[];
  selectedConversationId: string | null;
  onSelectConversation: (id: string) => void;
  onStartChatWithUser: (userId: string) => void;
  onCreateGroup?: (groupName: string, memberIds: string[]) => void;
  onSecurityAlert?: (msg: string) => void;
}

export const ConversationList: React.FC<ConversationListProps> = ({
  conversations,
  currentUser,
  users,
  selectedConversationId,
  onSelectConversation,
  onStartChatWithUser,
  onCreateGroup,
  onSecurityAlert,
}) => {
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 250);
  const [showNewChatPicker, setShowNewChatPicker] = useState(false);
  const [showGroupBuilder, setShowGroupBuilder] = useState(false);
  const [groupName, setGroupName] = useState('');
  const [groupMembers, setGroupMembers] = useState<string[]>([]);
  const [groupHoneypot, setGroupHoneypot] = useState('');
  const csrfToken = getCsrfToken();

  const friendsNotInChat = users.filter((u) => {
    if (u.id === currentUser.id) return false;
    return !conversations.some(
      (c) => !c.isGroup && c.participantIds.includes(currentUser.id) && c.participantIds.includes(u.id)
    );
  });

  const otherUsers = users.filter((u) => u.id !== currentUser.id);

  const filteredConversations = conversations.filter((convo) => {
    if (convo.isGroup) {
      if (!debouncedSearch.trim()) return true;
      return (convo.groupName || 'Grupo').toLowerCase().includes(debouncedSearch.toLowerCase());
    }
    const otherId = convo.participantIds.find((id) => id !== currentUser.id);
    const otherUser = users.find((u) => u.id === otherId);
    if (!otherUser) return false;
    if (!debouncedSearch.trim()) return true;
    return otherUser.name.toLowerCase().includes(debouncedSearch.toLowerCase());
  });

  const handleToggleGroupMember = (userId: string) => {
    setGroupMembers((prev) =>
      prev.includes(userId) ? prev.filter((id) => id !== userId) : [...prev, userId]
    );
  };

  const handleCreateGroupSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!onCreateGroup) return;
    const check = validateSecureForm({
      values: [groupName],
      csrfToken,
      honeypotValue: groupHoneypot,
    });
    if (!check.valid) {
      onSecurityAlert?.(check.reason || 'Nome de grupo bloqueado por segurança.');
      return;
    }
    const parsed = GroupChatSchema.safeParse({
      groupName,
      memberIds: groupMembers,
    });
    if (!parsed.success) {
      onSecurityAlert?.(parsed.error.issues[0]?.message || 'Selecione ao menos 2 amigos e dê um nome.');
      return;
    }
    onCreateGroup(sanitizeText(parsed.data.groupName), parsed.data.memberIds);
    setGroupName('');
    setGroupMembers([]);
    setGroupHoneypot('');
    setShowGroupBuilder(false);
  };

  return (
    <div className="h-full flex flex-col">
      <div className="p-4 border-b border-slate-200 dark:border-slate-800 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-lg font-display font-bold text-slate-900 dark:text-slate-100">Conversas</h2>
          <div className="flex items-center gap-1">
            {onCreateGroup && (
              <button
                type="button"
                onClick={() => {
                  setShowGroupBuilder((prev) => !prev);
                  setShowNewChatPicker(false);
                }}
                className={`px-2 py-1 rounded-lg text-[11px] font-semibold flex items-center gap-1 transition-colors ${
                  showGroupBuilder
                    ? 'bg-indigo-600 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 hover:bg-indigo-50 dark:hover:bg-indigo-950/60 text-slate-600 dark:text-slate-300'
                }`}
                title="Criar grupo (WhatsApp / Telegram)"
              >
                <i className="fas fa-users"></i>
                <span>Grupo</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setShowNewChatPicker((prev) => !prev);
                setShowGroupBuilder(false);
              }}
              className="w-8 h-8 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-blue-50 dark:hover:bg-blue-950/60 hover:text-blue-600 dark:hover:text-blue-400 text-slate-600 dark:text-slate-300 flex items-center justify-center transition-colors"
              title="Nova conversa"
              aria-label="Iniciar nova conversa"
            >
              <i className={`fas ${showNewChatPicker ? 'fa-times' : 'fa-edit'} text-sm`}></i>
            </button>
          </div>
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

      {showGroupBuilder && onCreateGroup && (
        <form
          onSubmit={handleCreateGroupSubmit}
          autoComplete="off"
          className="p-3 bg-indigo-50/70 dark:bg-indigo-950/40 border-b border-indigo-100 dark:border-indigo-900/50 space-y-2 relative"
        >
          <SecurityFields csrfToken={csrfToken} honeypot={groupHoneypot} onHoneypotChange={setGroupHoneypot} />
          <p className="text-xs font-bold text-indigo-800 dark:text-indigo-200">
            Novo Grupo (WhatsApp · Telegram · QQ)
          </p>
          <input
            type="text"
            autoComplete="off"
            maxLength={60}
            value={groupName}
            onChange={(e) => setGroupName(e.target.value)}
            placeholder="Nome do grupo..."
            className="w-full bg-white dark:bg-slate-900 border border-indigo-200 dark:border-indigo-800 rounded-lg px-2.5 py-1.5 text-xs"
          />
          <div className="flex flex-wrap gap-1">
            {otherUsers.map((u) => {
              const selected = groupMembers.includes(u.id);
              return (
                <button
                  key={u.id}
                  type="button"
                  onClick={() => handleToggleGroupMember(u.id)}
                  className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border transition-colors ${
                    selected
                      ? 'bg-indigo-600 text-white border-indigo-600'
                      : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                  }`}
                >
                  {selected ? '✓ ' : '+ '}
                  {u.name.split(' ')[0]}
                </button>
              );
            })}
          </div>
          <button
            type="submit"
            disabled={!groupName.trim() || groupMembers.length < 2}
            className="w-full py-1.5 rounded-lg bg-indigo-600 text-white text-xs font-semibold disabled:opacity-40"
          >
            Criar Grupo ({groupMembers.length} selecionados)
          </button>
        </form>
      )}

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
            const lastMessage = convo.messages[convo.messages.length - 1];
            const isSelected = convo.id === selectedConversationId;
            const hasUnread = Boolean(convo.unreadCount && convo.unreadCount > 0 && !isSelected);

            if (convo.isGroup) {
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
                    <span className={`w-10 h-10 rounded-full bg-gradient-to-br ${convo.groupAvatarBg || 'from-indigo-600 to-cyan-600'} text-white flex items-center justify-center shrink-0 shadow-xs`}>
                      <i className="fas fa-users text-sm"></i>
                    </span>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-baseline justify-between gap-2">
                        <p className="font-bold text-slate-900 dark:text-slate-100 text-sm truncate">
                          {convo.groupName || 'Grupo SocialSphere'}
                        </p>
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
                          {convo.participantIds.length} membros ·{' '}
                          {lastMessage ? lastMessage.text : 'Grupo criado'}
                        </p>
                        {hasUnread && (
                          <span className="w-2 h-2 rounded-full bg-blue-600 shrink-0" aria-label="Não lida" />
                        )}
                      </div>
                    </div>
                  </button>
                </li>
              );
            }

            const otherUserId = convo.participantIds.find((id) => id !== currentUser.id);
            const otherUser = users.find((user) => user.id === otherUserId);

            if (!otherUser) return null;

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
