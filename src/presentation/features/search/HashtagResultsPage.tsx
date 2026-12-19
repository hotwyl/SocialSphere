import React, { useState } from 'react';
import type { Post, User, PostVisibility } from '../../../domain/types';
import { PostCard } from '../feed/PostCard';
import { EditPostModal } from '../feed/EditPostModal';
import { Card } from '../../../shared/components/Card';
import { PageGuide } from '../../../shared/components/PageGuide';
import type { View } from '../../../domain/navigation';

interface HashtagResultsPageProps {
  hashtag: string;
  posts: Post[];
  users: User[];
  currentUser: User;
  onNavigate: (view: View) => void;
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

export const HashtagResultsPage: React.FC<HashtagResultsPageProps> = ({
  hashtag,
  posts,
  users,
  currentUser,
  onNavigate,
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
  const [editingPost, setEditingPost] = useState<Post | null>(null);

  const normalizedTag = hashtag.replace(/^#+/, '').toLowerCase();
  const filteredPosts = posts.filter((post) =>
    post.content.toLowerCase().includes(`#${normalizedTag}`)
  );

  return (
    <div className="space-y-5">
      <PageGuide
        title={`Explorando #${normalizedTag}`}
        description="Aqui aparecem todas as publicações que mencionam esta hashtag."
        example={`Para aparecer nesta lista, inclua #${normalizedTag} ao escrever um post no feed.`}
      />

      <Card>
        <div className="flex items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-display font-bold text-slate-900 dark:text-slate-100">
              #{normalizedTag}
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1 font-mono tabular-nums">
              {filteredPosts.length}{' '}
              {filteredPosts.length === 1 ? 'publicação encontrada' : 'publicações encontradas'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate({ type: 'feed' })}
            className="px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
          >
            Voltar ao Feed
          </button>
        </div>
      </Card>

      {filteredPosts.length > 0 ? (
        filteredPosts.map((post) => {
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
      ) : (
        <Card className="text-center py-12">
          <i className="fas fa-hashtag text-3xl text-slate-300 dark:text-slate-600 mb-3"></i>
          <p className="text-slate-700 dark:text-slate-200 font-semibold">
            Nenhuma publicação com #{normalizedTag}
          </p>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Seja a primeira pessoa a publicar usando esta tag no feed.
          </p>
          <button
            type="button"
            onClick={() => onNavigate({ type: 'feed' })}
            className="mt-4 px-4 py-2 bg-blue-600 text-white text-sm font-semibold rounded-xl hover:bg-blue-700 transition-colors"
          >
            Ir para o Feed
          </button>
        </Card>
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
