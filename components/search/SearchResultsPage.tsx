import React, { useState } from 'react';
import type { Post, User, Community, MarketplaceItem, PostVisibility } from '../../types';
import type { View } from '../../navigation';
import { Card } from '../ui/Card';
import { Avatar } from '../ui/Avatar';
import { PageGuide } from '../ui/PageGuide';
import { PostCard } from '../feed/PostCard';
import { EditPostModal } from '../feed/EditPostModal';

interface SearchResultsPageProps {
  query: string;
  users: User[];
  posts: Post[];
  communities: Community[];
  marketplaceItems: MarketplaceItem[];
  currentUser: User;
  onNavigate: (view: View) => void;
  onToggleFriend: (userId: string) => void;
  onToggleCommunityMembership: (communityId: string) => void;
  onToggleLike: (postId: string) => void;
  onToggleSavePost: (postId: string) => void;
  onVotePoll: (postId: string, optionId: string) => void;
  onUpdatePost: (postId: string, updates: { content: string; visibility: PostVisibility }) => void;
  onDeletePost: (postId: string) => void;
  onAddComment: (postId: string, text: string) => void;
  onDeleteComment: (postId: string, commentId: string) => void;
  onSharePost: (post: Post) => void;
  onSecurityAlert: (msg: string) => void;
}

type FilterTab = 'all' | 'people' | 'posts' | 'communities' | 'marketplace';

export const SearchResultsPage: React.FC<SearchResultsPageProps> = ({
  query,
  users,
  posts,
  communities,
  marketplaceItems,
  currentUser,
  onNavigate,
  onToggleFriend,
  onToggleCommunityMembership,
  onToggleLike,
  onToggleSavePost,
  onVotePoll,
  onUpdatePost,
  onDeletePost,
  onAddComment,
  onDeleteComment,
  onSharePost,
  onSecurityAlert,
}) => {
  const [activeTab, setActiveTab] = useState<FilterTab>('all');
  const [editingPost, setEditingPost] = useState<Post | null>(null);
  const q = query.trim().toLowerCase();

  const matchedUsers = users.filter(
    (u) =>
      u.name.toLowerCase().includes(q) ||
      u.handle.toLowerCase().includes(q) ||
      u.bio.toLowerCase().includes(q) ||
      u.location.toLowerCase().includes(q)
  );

  const matchedPosts = posts.filter((p) => p.content.toLowerCase().includes(q));

  const matchedCommunities = communities.filter(
    (c) =>
      c.name.toLowerCase().includes(q) ||
      c.description.toLowerCase().includes(q) ||
      c.category.toLowerCase().includes(q)
  );

  const matchedItems = marketplaceItems.filter(
    (item) =>
      item.title.toLowerCase().includes(q) ||
      item.description.toLowerCase().includes(q) ||
      item.category.toLowerCase().includes(q)
  );

  const totalCount =
    matchedUsers.length + matchedPosts.length + matchedCommunities.length + matchedItems.length;

  const tabs: { id: FilterTab; label: string; count: number }[] = [
    { id: 'all', label: 'Tudo', count: totalCount },
    { id: 'people', label: 'Pessoas', count: matchedUsers.length },
    { id: 'posts', label: 'Posts', count: matchedPosts.length },
    { id: 'communities', label: 'Comunidades', count: matchedCommunities.length },
    { id: 'marketplace', label: 'Mercado', count: matchedItems.length },
  ];

  return (
    <div className="space-y-5">
      <PageGuide
        title="Busca Unificada"
        description="Pesquise simultaneamente em perfis, publicações, comunidades e itens do Marketplace."
        example='Digite "fotografia", "São Paulo" ou "#natureza" na barra de busca superior.'
      />

      <Card>
        <h1 className="text-2xl font-display font-bold text-slate-900 dark:text-slate-100">
          Resultados para "{query}"
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1 font-mono tabular-nums">
          {totalCount} {totalCount === 1 ? 'resultado encontrado' : 'resultados encontrados'}
        </p>

        <div className="flex flex-wrap gap-1.5 mt-4 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl">
          {tabs.map((tab) => (
            <button
              type="button"
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                activeTab === tab.id
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {tab.label} <span className="font-mono tabular-nums opacity-70">({tab.count})</span>
            </button>
          ))}
        </div>
      </Card>

      {totalCount === 0 && (
        <Card className="text-center py-12">
          <i className="fas fa-search text-3xl text-slate-300 dark:text-slate-600 mb-3"></i>
          <p className="font-semibold text-slate-700 dark:text-slate-200">
            Nenhum resultado encontrado para "{query}".
          </p>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Tente buscar por outro nome, cidade, comunidade ou #hashtag.
          </p>
        </Card>
      )}

      {(activeTab === 'all' || activeTab === 'people') && matchedUsers.length > 0 && (
        <Card>
          <h2 className="text-base font-display font-bold text-slate-900 dark:text-slate-100 mb-4">Pessoas</h2>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {matchedUsers.map((user) => {
              const isFriend = currentUser.friends.includes(user.id);
              const isSelf = user.id === currentUser.id;
              return (
                <div key={user.id} className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => onNavigate({ type: 'profile', userId: user.id })}
                    className="flex items-center gap-3 min-w-0 text-left"
                  >
                    <Avatar src={user.avatar} alt={user.name} size="md" status={user.status} bgClass={user.avatarBg} />
                    <div className="min-w-0">
                      <p className="font-bold text-slate-900 dark:text-slate-100 text-sm hover:underline truncate">
                        {user.name}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                        {user.role} · {user.location}
                      </p>
                    </div>
                  </button>
                  {!isSelf && (
                    <button
                      type="button"
                      onClick={() => onToggleFriend(user.id)}
                      className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                        isFriend
                          ? 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-rose-50 dark:hover:bg-rose-950/50 hover:text-rose-600'
                          : 'bg-blue-600 text-white hover:bg-blue-700'
                      }`}
                    >
                      {isFriend ? 'Amigos' : 'Adicionar'}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </Card>
      )}

      {(activeTab === 'all' || activeTab === 'communities') && matchedCommunities.length > 0 && (
        <Card>
          <h2 className="text-base font-display font-bold text-slate-900 dark:text-slate-100 mb-4">Comunidades</h2>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {matchedCommunities.map((comm) => {
              const isMember = comm.memberIds.includes(currentUser.id);
              return (
                <div key={comm.id} className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => onNavigate({ type: 'communities', communityId: comm.id })}
                    className="min-w-0 text-left"
                  >
                    <p className="font-bold text-slate-900 dark:text-slate-100 text-sm hover:text-blue-600 dark:hover:text-blue-400 truncate">
                      {comm.name}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                      {comm.category} · {comm.memberIds.length} membros · {comm.topics.length} tópicos
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => onToggleCommunityMembership(comm.id)}
                    className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                      isMember
                        ? 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700'
                        : 'bg-blue-600 text-white hover:bg-blue-700'
                    }`}
                  >
                    {isMember ? 'Participando' : 'Participar'}
                  </button>
                </div>
              );
            })}
          </div>
        </Card>
      )}

      {(activeTab === 'all' || activeTab === 'marketplace') && matchedItems.length > 0 && (
        <Card>
          <h2 className="text-base font-display font-bold text-slate-900 dark:text-slate-100 mb-4">Marketplace</h2>
          <div className="grid sm:grid-cols-2 gap-3">
            {matchedItems.map((item) => (
              <button
                type="button"
                key={item.id}
                onClick={() => onNavigate({ type: 'marketplace' })}
                className="flex items-center gap-3 p-3 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-blue-400 text-left transition-colors"
              >
                {item.image && (
                  <img
                    src={item.image}
                    alt={item.title}
                    referrerPolicy="no-referrer"
                    className="w-16 h-16 rounded-lg object-cover shrink-0"
                  />
                )}
                <div className="min-w-0">
                  <p className="font-semibold text-sm text-slate-900 dark:text-slate-100 truncate">{item.title}</p>
                  <p className="text-sm font-mono font-bold text-blue-600 dark:text-blue-400 mt-0.5">
                    R$ {item.price.toLocaleString('pt-BR')}
                  </p>
                  <p className="text-xs text-slate-400 truncate">{item.location}</p>
                </div>
              </button>
            ))}
          </div>
        </Card>
      )}

      {(activeTab === 'all' || activeTab === 'posts') && matchedPosts.length > 0 && (
        <div className="space-y-4">
          {matchedPosts.map((post) => {
            const author = users.find((u) => u.id === post.authorId);
            if (!author) return null;
            return (
              <PostCard
                key={post.id}
                post={post}
                author={author}
                currentUser={currentUser}
                users={users}
                onNavigate={onNavigate}
                onToggleLike={() => onToggleLike(post.id)}
                onToggleSave={() => onToggleSavePost(post.id)}
                onVotePoll={(optionId) => onVotePoll(post.id, optionId)}
                onEdit={() => setEditingPost(post)}
                onDelete={() => onDeletePost(post.id)}
                onAddComment={onAddComment}
                onDeleteComment={onDeleteComment}
                onShare={() => onSharePost(post)}
                onSecurityAlert={onSecurityAlert}
              />
            );
          })}
        </div>
      )}

      {editingPost && (
        <EditPostModal
          post={editingPost}
          onClose={() => setEditingPost(null)}
          onSecurityAlert={onSecurityAlert}
          onSave={(updates) => {
            onUpdatePost(editingPost.id, updates);
            setEditingPost(null);
          }}
        />
      )}
    </div>
  );
};
