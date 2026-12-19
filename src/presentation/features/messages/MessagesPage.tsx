import React, { useState, useEffect } from 'react';
import type { Conversation, Message, User } from '../../../domain/types';
import type { View } from '../../../domain/navigation';
import { ConversationList } from './ConversationList';
import { ChatWindow } from './ChatWindow';
import { Card } from '../../../shared/components/Card';
import { PageGuide } from '../../../shared/components/PageGuide';

interface MessagesPageProps {
  conversations: Conversation[];
  currentUser: User;
  users: User[];
  initialConversationId?: string;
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
  onStartChatWithUser: (userId: string) => string;
  onCreateGroup?: (groupName: string, memberIds: string[]) => string | null;
  onReactMessage?: (conversationId: string, messageId: string, emoji: string) => void;
  onVoteChatPoll?: (conversationId: string, messageId: string, optionId: string) => void;
  onPinMessage?: (conversationId: string, messageId: string | undefined) => void;
  onMarkConversationRead: (conversationId: string) => void;
  onNavigate: (view: View) => void;
  onSecurityAlert?: (message: string) => void;
}

export const MessagesPage: React.FC<MessagesPageProps> = ({
  conversations,
  currentUser,
  users,
  initialConversationId,
  onSendMessage,
  onStartChatWithUser,
  onCreateGroup,
  onReactMessage,
  onVoteChatPoll,
  onPinMessage,
  onMarkConversationRead,
  onNavigate,
  onSecurityAlert,
}) => {
  const [selectedConversationId, setSelectedConversationId] = useState<string | null>(
    initialConversationId || conversations[0]?.id || null
  );
  const [isNudged, setIsNudged] = useState(false);
  const [mobileShowChat, setMobileShowChat] = useState(Boolean(initialConversationId));

  useEffect(() => {
    if (initialConversationId) {
      onMarkConversationRead(initialConversationId);
    }
  }, [initialConversationId, onMarkConversationRead]);

  const selectedConversation = conversations.find((c) => c.id === selectedConversationId) || null;

  const handleSelectConversation = (id: string) => {
    setSelectedConversationId(id);
    setMobileShowChat(true);
    onMarkConversationRead(id);
  };

  const handleStartChat = (userId: string) => {
    const convoId = onStartChatWithUser(userId);
    setSelectedConversationId(convoId);
    setMobileShowChat(true);
  };

  const handleCreateGroup = (groupName: string, memberIds: string[]) => {
    if (!onCreateGroup) return;
    const newId = onCreateGroup(groupName, memberIds);
    if (newId) {
      setSelectedConversationId(newId);
      setMobileShowChat(true);
    }
  };

  const handleNudge = () => {
    if (!isNudged) {
      setIsNudged(true);
      setTimeout(() => setIsNudged(false), 820);
    }
  };

  return (
    <div className="space-y-4">
      <PageGuide
        asH1
        title="Mensagens Instantâneas (estilo MSN)"
        description="Converse em tempo real com seus amigos, inicie novas conversas ou use o clássico botão Chamar Atenção."
        example="Clique no ícone de edição ao lado de 'Conversas' para abrir um chat com qualquer contato."
        tips={[
          'Use "Chamar Atenção" com moderação — há um intervalo de segurança entre envios consecutivos.',
          'Suas mensagens são protegidas contra códigos maliciosos e envios duplicados.',
        ]}
      />

      <Card className={`flex h-[calc(100vh-220px)] min-h-[500px] p-0 overflow-hidden ${isNudged ? 'shake' : ''}`}>
        <div
          className={`w-full md:w-1/3 md:min-w-[230px] border-r border-slate-200 dark:border-slate-800 ${
            mobileShowChat ? 'hidden md:block' : 'block'
          }`}
        >
          <ConversationList
            conversations={conversations}
            currentUser={currentUser}
            users={users}
            selectedConversationId={selectedConversationId}
            onSelectConversation={handleSelectConversation}
            onStartChatWithUser={handleStartChat}
            onCreateGroup={onCreateGroup ? handleCreateGroup : undefined}
            onSecurityAlert={onSecurityAlert}
          />
        </div>

        <div className={`w-full md:w-2/3 ${mobileShowChat ? 'block' : 'hidden md:block'}`}>
          {selectedConversation ? (
            <ChatWindow
              key={selectedConversation.id}
              conversation={selectedConversation}
              currentUser={currentUser}
              users={users}
              onSendMessage={onSendMessage}
              onReactMessage={onReactMessage}
              onVoteChatPoll={onVoteChatPoll}
              onPinMessage={onPinMessage}
              onNudge={handleNudge}
              onNavigate={onNavigate}
              onBackMobile={() => setMobileShowChat(false)}
              onSecurityAlert={onSecurityAlert}
            />
          ) : (
            <div className="flex flex-col items-center justify-center h-full text-center p-6">
              <i className="far fa-comment-dots text-4xl text-slate-300 dark:text-slate-600 mb-3"></i>
              <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">Selecione uma conversa</p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">Escolha um contato à esquerda ou inicie um novo chat.</p>
            </div>
          )}
        </div>
      </Card>
    </div>
  );
};
