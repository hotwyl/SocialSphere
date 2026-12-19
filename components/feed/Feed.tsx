import React, { useState } from 'react';
import type { Post, User, Story, PostVisibility, PostPoll } from '../../types';
import { Stories } from './Stories';
import { CreatePost } from './CreatePost';
import { PostCard } from './PostCard';
import { EditPostModal } from './EditPostModal';
import { Card } from '../ui/Card';
import { PageGuide } from '../ui/PageGuide';
import type { View } from '../../navigation';

interface FeedProps {
  posts: Post[];
  stories: Story[];
  users: User[];
  currentUser: User;
  onNavigate: (view: View) => void;
  onAddPost: (content: string, visibility: PostVisibility, image?: string, poll?: PostPoll) => void;
  onUpdatePost: (postId: string, updates: { content: string; visibility: PostVisibility }) => void;
  onDeletePost: (postId: string) => void;
  onToggleLike: (postId: string) => void;
  onToggleSavePost: (postId: string) => void;
  onVotePoll: (postId: string, optionId: string) => void;
  onAddComment: (postId: string, text: string) => void;
  onDeleteComment: (postId: string, commentId: string) => void;
  onSharePost: (post: Post) => void;
  onAddStory: (story: { caption: string; imageUrl?: string; bgGradient?: string }) => void;
  onReplyStory: (recipientId: string, text: string) => void;
  onSecurityAlert: (msg: string) => void;
}

type FeedFilter = 'all' | 'friends' | 'photos' | 'polls' | 'saved';

export const Feed: React.FC<FeedProps> = ({
  posts,
  stories,
  users,
  currentUser,
  onNavigate,
  onAddPost,
  onUpdatePost,
  onDeletePost,
  onToggleLike,
  onToggleSavePost,
  onVotePoll,
  onAddComment,
  onDeleteComment,
  onSharePost,
  onAddStory,
  onReplyStory,
  onSecurityAlert,
}) => {
  const [editingPost, setEditingPost] = useState<Post | null>(null);
  const [filter, setFilter] = useState<FeedFilter>('all');

  const visiblePosts = posts.filter((post) => {
    if (post.visibility === 'Private' && post.authorId !== currentUser.id) return false;
    if (
      post.visibility === 'Friends' &&
      post.authorId !== currentUser.id &&
      !currentUser.friends.includes(post.authorId)
    ) {
      return false;
    }

    if (filter === 'friends') return currentUser.friends.includes(post.authorId);
    if (filter === 'photos') return Boolean(post.image || post.sharedFrom?.originalImage);
    if (filter === 'polls') return Boolean(post.poll);
    if (filter === 'saved') return Boolean(post.savedBy?.includes(currentUser.id));
    return true;
  });

  const filterTabs: { id: FeedFilter; label: string; icon: string }[] = [
    { id: 'all', label: 'Todos', icon: 'fas fa-layer-group' },
    { id: 'friends', label: 'Amigos', icon: 'fas fa-user-group' },
    { id: 'photos', label: 'Fotos', icon: 'fas fa-image' },
    { id: 'polls', label: 'Enquetes', icon: 'fas fa-square-poll-horizontal' },
    { id: 'saved', label: 'Salvos', icon: 'fas fa-bookmark' },
  ];

  return (
    <div className="space-y-5">
      <PageGuide
        asH1
        title="Feed da Comunidade"
        description="Acompanhe publicações cronológicas, vote em enquetes ao vivo, salve seus posts favoritos e compartilhe stories."
        example='Escreva "Explorando novos cafés em Floripa #cafe #fotografia" ou clique em "Enquete" para criar uma votação.'
        tips={[
          'Clique em qualquer #hashtag para abrir todas as publicações sobre o mesmo tema.',
          'Salve publicações importantes no ícone de marcador e encontre-as rapidamente na aba "Salvos".',
          'Clique nas imagens dos posts para abri-las ampliadas em tela cheia.',
        ]}
      />

      <Stories
        stories={stories}
        users={users}
        currentUser={currentUser}
        onAddStory={onAddStory}
        onReplyStory={onReplyStory}
        onNavigate={onNavigate}
        onSecurityAlert={onSecurityAlert}
      />

      <CreatePost currentUser={currentUser} onAddPost={onAddPost} onSecurityAlert={onSecurityAlert} />

      <div className="flex items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1 p-1 surface-card rounded-xl overflow-x-auto max-w-full">
          {filterTabs.map((tab) => (
            <button
              type="button"
              key={tab.id}
              onClick={() => setFilter(tab.id)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-all ${
                filter === tab.id
                  ? 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white clay-tile'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <i className={`${tab.icon} text-[11px]`}></i>
              <span>{tab.label}</span>
            </button>
          ))}
        </div>
        <span className="text-xs text-slate-400 font-mono tabular-nums hidden sm:inline shrink-0">
          {visiblePosts.length} {visiblePosts.length === 1 ? 'post' : 'posts'}
        </span>
      </div>

      {visiblePosts.length === 0 ? (
        <Card className="text-center py-12">
          <i className="fas fa-stream text-3xl text-slate-300 dark:text-slate-600 mb-3"></i>
          <p className="font-semibold text-slate-700 dark:text-slate-200">Nenhuma publicação neste filtro.</p>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Crie uma nova publicação acima ou altere o filtro do feed.
          </p>
        </Card>
      ) : (
        visiblePosts.map((post) => {
          const author = users.find((user) => user.id === post.authorId);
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
        })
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