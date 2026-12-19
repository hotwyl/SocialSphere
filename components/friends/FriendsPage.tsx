import React, { useState } from 'react';
import type { User, FriendRequest } from '../../types';
import type { View } from '../../navigation';
import { Card } from '../ui/Card';
import { Avatar } from '../ui/Avatar';
import { PageGuide } from '../ui/PageGuide';
import { useDebounce } from '../../utils/requestGuard';

interface FriendsPageProps {
  users: User[];
  currentUser: User;
  friendRequests: FriendRequest[];
  onAcceptRequest: (requestId: string) => void;
  onDeclineRequest: (requestId: string) => void;
  onToggleFriend: (userId: string) => void;
  onStartChat: (userId: string) => void;
  onNavigate: (view: View) => void;
}

type FriendsTab = 'requests' | 'friends' | 'discover';

export const FriendsPage: React.FC<FriendsPageProps> = ({
  users,
  currentUser,
  friendRequests,
  onAcceptRequest,
  onDeclineRequest,
  onToggleFriend,
  onStartChat,
  onNavigate,
}) => {
  const incomingRequests = friendRequests.filter((r) => r.toUserId === currentUser.id);
  const [activeTab, setActiveTab] = useState<FriendsTab>(
    incomingRequests.length > 0 ? 'requests' : 'friends'
  );
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 250);

  const myFriends = users.filter((u) => currentUser.friends.includes(u.id));
  const pendingSenderIds = new Set(incomingRequests.map((r) => r.fromUserId));
  const discoverUsers = users.filter(
    (u) =>
      u.id !== currentUser.id &&
      !currentUser.friends.includes(u.id) &&
      !pendingSenderIds.has(u.id)
  );

  const filterBySearch = (list: User[]) => {
    if (!debouncedSearch.trim()) return list;
    const q = debouncedSearch.toLowerCase();
    return list.filter(
      (u) =>
        u.name.toLowerCase().includes(q) ||
        u.role.toLowerCase().includes(q) ||
        u.location.toLowerCase().includes(q)
    );
  };

  return (
    <div className="space-y-5">
      <PageGuide
        title="Gerencie suas conexões"
        description="Aceite solicitações de amizade, inicie conversas diretas e descubra novos membros da rede."
        example="Na aba 'Meus Amigos', busque por cidade (ex: São Paulo) ou clique em 'Mensagem' para abrir o chat."
        tips={[
          'Clique no nome ou foto de qualquer pessoa para visitar o perfil completo com recados e avaliações.',
          'A pesquisa aplica espera automática (debounce) para filtrar sem travamentos.',
        ]}
      />

      <Card>
        <h1 className="text-2xl font-display font-bold text-slate-900 dark:text-slate-100">Amigos e Conexões</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
          Gerencie suas solicitações, converse com amigos e descubra novas pessoas.
        </p>

        <div className="mt-5 flex flex-col sm:flex-row gap-3">
          <div className="inline-flex p-1 bg-slate-100 dark:bg-slate-800 rounded-xl shrink-0">
            <button
              type="button"
              onClick={() => setActiveTab('requests')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                activeTab === 'requests'
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              Solicitações ({incomingRequests.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('friends')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                activeTab === 'friends'
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              Meus Amigos ({myFriends.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('discover')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                activeTab === 'discover'
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              Descobrir ({discoverUsers.length})
            </button>
          </div>

          {activeTab !== 'requests' && (
            <div className="flex-1 flex items-center bg-slate-100 dark:bg-slate-800 rounded-xl px-3.5 py-2">
              <i className="fas fa-search text-slate-400 text-xs"></i>
              <input
                type="text"
                autoComplete="off"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar por nome, cidade ou profissão..."
                className="bg-transparent ml-2 text-sm text-slate-800 dark:text-slate-100 placeholder-slate-400 focus:outline-none w-full"
              />
            </div>
          )}
        </div>
      </Card>

      {activeTab === 'requests' && (
        <Card>
          <h2 className="text-base font-display font-bold text-slate-900 dark:text-slate-100 mb-4">Solicitações Recebidas</h2>
          {incomingRequests.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-slate-400 py-6 text-center">
              Você não possui solicitações pendentes no momento.
            </p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {incomingRequests.map((req) => {
                const sender = users.find((u) => u.id === req.fromUserId);
                if (!sender) return null;
                return (
                  <div key={req.id} className="py-4 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <button
                      type="button"
                      onClick={() => onNavigate({ type: 'profile', userId: sender.id })}
                      className="flex items-center gap-3.5 text-left min-w-0"
                    >
                      <Avatar src={sender.avatar} alt={sender.name} size="md" status={sender.status} bgClass={sender.avatarBg} />
                      <div className="min-w-0">
                        <p className="font-bold text-slate-900 dark:text-slate-100 text-sm hover:underline truncate">{sender.name}</p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 truncate">{sender.role} · {sender.location}</p>
                        <p className="text-xs text-slate-400 dark:text-slate-500 mt-0.5">
                          {req.mutualCount} amigos em comum · {req.timestamp}
                        </p>
                      </div>
                    </button>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => onAcceptRequest(req.id)}
                        className="px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 transition-colors"
                      >
                        Aceitar
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeclineRequest(req.id)}
                        className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
                      >
                        Recusar
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      )}

      {activeTab === 'friends' && (
        <div className="grid sm:grid-cols-2 gap-4">
          {filterBySearch(myFriends).length === 0 ? (
            <Card className="sm:col-span-2 text-center py-10">
              <p className="text-sm text-slate-500 dark:text-slate-400">Nenhum amigo encontrado para este filtro.</p>
            </Card>
          ) : (
            filterBySearch(myFriends).map((friend) => (
              <Card key={friend.id} className="p-4 flex flex-col justify-between gap-4">
                <button
                  type="button"
                  onClick={() => onNavigate({ type: 'profile', userId: friend.id })}
                  className="flex items-center gap-3 text-left"
                >
                  <Avatar src={friend.avatar} alt={friend.name} size="md" status={friend.status} bgClass={friend.avatarBg} />
                  <div className="min-w-0">
                    <p className="font-bold text-slate-900 dark:text-slate-100 text-sm hover:underline truncate">{friend.name}</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 truncate">{friend.role}</p>
                    <p className="text-xs text-slate-400 dark:text-slate-500 truncate">{friend.location}</p>
                  </div>
                </button>
                <div className="flex gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => onStartChat(friend.id)}
                    className="flex-1 py-2 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/60 text-xs font-semibold transition-colors"
                  >
                    <i className="fas fa-comment-dots mr-1.5"></i>Mensagem
                  </button>
                  <button
                    type="button"
                    onClick={() => onToggleFriend(friend.id)}
                    className="px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-rose-50 dark:hover:bg-rose-950/60 hover:text-rose-600 dark:hover:text-rose-400 text-xs font-semibold transition-colors"
                    title="Desfazer amizade"
                  >
                    Remover
                  </button>
                </div>
              </Card>
            ))
          )}
        </div>
      )}

      {activeTab === 'discover' && (
        <div className="grid sm:grid-cols-2 gap-4">
          {filterBySearch(discoverUsers).length === 0 ? (
            <Card className="sm:col-span-2 text-center py-10">
              <p className="text-sm text-slate-500 dark:text-slate-400">Você já está conectado com todas as pessoas listadas!</p>
            </Card>
          ) : (
            filterBySearch(discoverUsers).map((person) => {
              const mutuals = person.friends.filter((id) => currentUser.friends.includes(id)).length;
              return (
                <Card key={person.id} interactive className="p-4 flex flex-col justify-between gap-4">
                  <button
                    type="button"
                    onClick={() => onNavigate({ type: 'profile', userId: person.id })}
                    className="flex items-center gap-3 text-left"
                  >
                    <Avatar src={person.avatar} alt={person.name} size="md" status={person.status} bgClass={person.avatarBg} />
                    <div className="min-w-0">
                      <p className="font-bold text-slate-900 dark:text-slate-100 text-sm hover:underline truncate">{person.name}</p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate">{person.role}</p>
                      <p className="text-xs text-slate-400 dark:text-slate-500 mt-0.5">{mutuals} amigos em comum</p>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => onToggleFriend(person.id)}
                    className="w-full py-2 rounded-xl bg-blue-600 text-white hover:bg-blue-700 text-xs font-semibold transition-colors"
                  >
                    <i className="fas fa-user-plus mr-1.5"></i>Adicionar Amigo
                  </button>
                </Card>
              );
            })
          )}
        </div>
      )}
    </div>
  );
};
