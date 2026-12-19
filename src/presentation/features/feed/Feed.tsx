import React, { useState } from 'react';
import type { Post, User, Story, PostVisibility, PostPoll } from '../../../domain/types';
import { Stories } from './Stories';
import { CreatePost, type CreatePostExtra } from './CreatePost';
import { PostCard } from './PostCard';
import { EditPostModal } from './EditPostModal';
import { Card } from '../../../shared/components/Card';
import { PageGuide } from '../../../shared/components/PageGuide';
import { SecurityFields } from '../../../shared/components/SecurityFields';
import { getCsrfToken, sanitizeText, validateSecureForm } from '../../../infrastructure/security/security';
import { getAvailableBoards, getPostBoard } from '../../../domain/rules/collections';
import { canViewCirclePost } from '../../../domain/rules/socialFeatures';
import { getDailyFortune } from '../../../domain/rules/profileInteractions';
import { getPhotoFilterCss } from '../../../domain/rules/socialExpansion';
import type { View } from '../../../domain/navigation';

interface FeedProps {
  posts: Post[];
  stories: Story[];
  users: User[];
  currentUser: User;
  onNavigate: (view: View) => void;
  onAddPost: (
    content: string,
    visibility: PostVisibility,
    image?: string,
    poll?: PostPoll,
    extra?: CreatePostExtra
  ) => void;
  onUpdatePost: (postId: string, updates: { content: string; visibility: PostVisibility }) => void;
  onDeletePost: (postId: string) => void;
  onToggleLike: (postId: string) => void;
  onToggleSavePost: (postId: string) => void;
  onAssignPostBoard?: (postId: string, boardName: string) => void;
  onVotePoll: (postId: string, optionId: string) => void;
  onAddComment: (postId: string, text: string) => void;
  onDeleteComment: (postId: string, commentId: string) => void;
  onSharePost: (post: Post) => void;
  onQuotePost?: (post: Post, commentary: string) => void;
  onAddCommunityNote?: (postId: string, noteText: string) => void;
  onVoteCommunityNote?: (postId: string, noteId: string, helpful: boolean) => void;
  onAddStory: (story: { caption: string; imageUrl?: string; bgGradient?: string }) => void;
  onReplyStory: (recipientId: string, text: string) => void;
  onSecurityAlert: (msg: string) => void;
}

type FeedFilter = 'all' | 'friends' | 'photos' | 'journals' | 'polls' | 'saved';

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
  onAssignPostBoard,
  onVotePoll,
  onAddComment,
  onDeleteComment,
  onSharePost,
  onQuotePost,
  onAddCommunityNote,
  onVoteCommunityNote,
  onAddStory,
  onReplyStory,
  onSecurityAlert,
}) => {
  const [editingPost, setEditingPost] = useState<Post | null>(null);
  const [filter, setFilter] = useState<FeedFilter>('all');
  const [photoMosaic, setPhotoMosaic] = useState(false);
  const [fortuneOffset, setFortuneOffset] = useState(0);
  const [showFortune, setShowFortune] = useState(true);
  const [selectedBoard, setSelectedBoard] = useState<string>('Todas');
  const [customBoards, setCustomBoards] = useState<string[]>([]);
  const [newBoardName, setNewBoardName] = useState('');
  const [boardHoneypot, setBoardHoneypot] = useState('');
  const csrfToken = getCsrfToken();
  const fortune = getDailyFortune(currentUser.id, undefined, fortuneOffset);

  const availableBoards = Array.from(
    new Set([...getAvailableBoards(posts, currentUser.id), ...customBoards])
  );

  const visiblePosts = posts.filter((post) => {
    const author = users.find((u) => u.id === post.authorId);
    if (post.visibility === 'Private' && post.authorId !== currentUser.id) return false;
    if (
      post.visibility === 'Friends' &&
      post.authorId !== currentUser.id &&
      !currentUser.friends.includes(post.authorId)
    ) {
      return false;
    }
    if (!canViewCirclePost(post, author, currentUser.id)) return false;

    if (filter === 'friends') return currentUser.friends.includes(post.authorId);
    if (filter === 'photos') return Boolean(post.image || (post.images && post.images.length > 0) || post.sharedFrom?.originalImage);
    if (filter === 'journals') return post.postKind === 'journal' || Boolean(post.articleTitle);
    if (filter === 'polls') return Boolean(post.poll);
    if (filter === 'saved') {
      if (!post.savedBy?.includes(currentUser.id)) return false;
      if (selectedBoard !== 'Todas') {
        return getPostBoard(post, currentUser.id) === selectedBoard;
      }
      return true;
    }
    return true;
  });

  const handleCreateBoard = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newBoardName.trim()) return;
    const check = validateSecureForm({
      values: [newBoardName],
      csrfToken,
      honeypotValue: boardHoneypot,
    });
    if (!check.valid) {
      onSecurityAlert(check.reason || 'Nome de painel bloqueado por segurança.');
      return;
    }
    const clean = sanitizeText(newBoardName);
    if (!clean) return;
    setCustomBoards((prev) => (prev.includes(clean) ? prev : [...prev, clean]));
    setSelectedBoard(clean);
    setNewBoardName('');
    setBoardHoneypot('');
  };

  const filterTabs: { id: FeedFilter; label: string; icon: string }[] = [
    { id: 'all', label: 'Todos', icon: 'fas fa-layer-group' },
    { id: 'friends', label: 'Amigos', icon: 'fas fa-user-group' },
    { id: 'photos', label: 'Fotos', icon: 'fas fa-image' },
    { id: 'journals', label: 'Diários', icon: 'fas fa-book-open' },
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

      {showFortune && (
        <Card className="p-3.5 bg-gradient-to-r from-amber-50/90 via-white to-sky-50/80 dark:from-amber-950/30 dark:via-slate-900 dark:to-sky-950/30 border border-amber-200/80 dark:border-amber-800/50">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5 min-w-0">
              <span className="w-8 h-8 rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-300 flex items-center justify-center shrink-0">
                <i className="fas fa-clover text-sm"></i>
              </span>
              <div className="min-w-0">
                <p className="text-xs font-display font-bold text-slate-900 dark:text-slate-100">
                  Sorte do Dia (Orkut) · {fortune.title}
                </p>
                <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5 leading-relaxed">
                  "{fortune.message}" · Cor: <strong>{fortune.luckyColor}</strong> · Nº <strong className="font-mono">{fortune.luckyNumber}</strong>
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => setFortuneOffset((prev) => prev + 1)}
                aria-label="Nova inspiração da sorte"
                title="Nova inspiração"
                className="w-7 h-7 rounded-lg bg-white/80 dark:bg-slate-800 text-slate-500 hover:text-amber-600 flex items-center justify-center text-xs"
              >
                <i className="fas fa-rotate"></i>
              </button>
              <button
                type="button"
                onClick={() => setShowFortune(false)}
                aria-label="Ocultar sorte do dia"
                className="w-7 h-7 rounded-lg text-slate-400 hover:text-slate-600 flex items-center justify-center text-xs"
              >
                <i className="fas fa-xmark"></i>
              </button>
            </div>
          </div>
        </Card>
      )}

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
        <div className="flex items-center gap-2 shrink-0">
          {filter === 'photos' && (
            <button
              type="button"
              onClick={() => setPhotoMosaic((prev) => !prev)}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                photoMosaic
                  ? 'bg-slate-900 dark:bg-blue-600 text-white'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
              }`}
            >
              <i className={`fas ${photoMosaic ? 'fa-list' : 'fa-border-all'} mr-1`}></i>
              <span>{photoMosaic ? 'Lista' : 'Mosaico Fotolog'}</span>
            </button>
          )}
          <span className="text-xs text-slate-400 font-mono tabular-nums hidden sm:inline shrink-0">
            {visiblePosts.length} {visiblePosts.length === 1 ? 'post' : 'posts'}
          </span>
        </div>
      </div>

      {filter === 'photos' && photoMosaic && visiblePosts.length > 0 && (
        <Card className="p-3">
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            {visiblePosts.map((post) => {
              const photoUrl = post.images?.[0] || post.image || post.sharedFrom?.originalImage;
              const pAuthor = users.find((u) => u.id === post.authorId);
              if (!photoUrl) return null;
              return (
                <button
                  key={`mosaic-${post.id}`}
                  type="button"
                  onClick={() => pAuthor && onNavigate({ type: 'profile', userId: pAuthor.id })}
                  className="group relative aspect-square rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 text-left"
                >
                  <img
                    src={photoUrl}
                    alt={post.content}
                    referrerPolicy="no-referrer"
                    className={`w-full h-full object-cover group-hover:scale-105 transition-transform duration-300 ${getPhotoFilterCss(post.photoFilter)}`}
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent opacity-85" />
                  <div className="absolute bottom-2 left-2.5 right-2.5 text-white">
                    <p className="text-[11px] font-bold truncate">{pAuthor?.name || 'Membro'}</p>
                    <p className="text-[10px] text-white/80 line-clamp-1">{post.content}</p>
                  </div>
                </button>
              );
            })}
          </div>
        </Card>
      )}

      {filter === 'saved' && (
        <Card className="p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-display font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                <i className="fas fa-thumbtack text-rose-500"></i>
                <span>Coleções &amp; Painéis (Pinterest / Tumblr)</span>
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Organize suas publicações salvas em painéis temáticos.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {['Todas', ...availableBoards].map((board) => (
              <button
                key={board}
                type="button"
                onClick={() => setSelectedBoard(board)}
                className={`px-3 py-1 rounded-full text-xs font-semibold transition-colors ${
                  selectedBoard === board
                    ? 'bg-slate-900 dark:bg-blue-600 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                {board}
              </button>
            ))}
          </div>

          <form onSubmit={handleCreateBoard} autoComplete="off" className="flex gap-2 pt-1 relative">
            <SecurityFields csrfToken={csrfToken} honeypot={boardHoneypot} onHoneypotChange={setBoardHoneypot} />
            <input
              type="text"
              autoComplete="off"
              maxLength={40}
              value={newBoardName}
              onChange={(e) => setNewBoardName(e.target.value)}
              placeholder="Criar novo painel (ex: Referências)..."
              className="flex-1 bg-slate-100 dark:bg-slate-800 rounded-xl px-3 py-1.5 text-xs text-slate-800 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
            />
            <button
              type="submit"
              disabled={!newBoardName.trim()}
              className="btn-brand px-3.5 py-1.5 text-xs disabled:opacity-40"
            >
              Criar Painel
            </button>
          </form>
        </Card>
      )}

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
          const currentBoard = getPostBoard(post, currentUser.id);
          return (
            <div key={post.id} className="space-y-2">
              {filter === 'saved' && onAssignPostBoard && (
                <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200/70 dark:border-blue-900/60 text-xs">
                  <span className="font-semibold text-blue-700 dark:text-blue-300">
                    <i className="fas fa-folder-open mr-1.5"></i>
                    Painel: {currentBoard}
                  </span>
                  <select
                    aria-label="Mover publicação para painel"
                    value={currentBoard}
                    onChange={(e) => onAssignPostBoard(post.id, e.target.value)}
                    className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg px-2 py-1 text-xs text-slate-700 dark:text-slate-200"
                  >
                    {availableBoards.map((board) => (
                      <option key={board} value={board}>
                        {board}
                      </option>
                    ))}
                  </select>
                </div>
              )}
              <PostCard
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
                onQuotePost={onQuotePost}
                onAddCommunityNote={onAddCommunityNote}
                onVoteCommunityNote={onVoteCommunityNote}
                onSecurityAlert={onSecurityAlert}
              />
            </div>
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