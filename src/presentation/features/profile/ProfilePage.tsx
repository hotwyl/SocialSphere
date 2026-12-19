import React, { useState } from 'react';
import type { Community, MarketplaceItem, Post, PostPoll, User, Scrap, Testimonial, ProfileQuestion, PostVisibility, OrkutRatings as OrkutRatingsType } from '../../../domain/types';
import type { View } from '../../../domain/navigation';
import { ProfileHeader } from './ProfileHeader';
import { CreatePost, type CreatePostExtra } from '../feed/CreatePost';
import { PostCard } from '../feed/PostCard';
import { PhotoGrid } from './PhotoGrid';
import { FriendsGrid } from './FriendsGrid';
import { OrkutRatings } from './OrkutRatings';
import { VisitorsSection } from './VisitorsSection';
import { ScrapsSection } from './ScrapsSection';
import { TestimonialsSection } from './TestimonialsSection';
import { QuestionsSection } from './QuestionsSection';
import { BadgesSection } from './BadgesSection';
import { UserListingsSection } from './UserListingsSection';
import { EditProfileModal } from './EditProfileModal';
import { EditPostModal } from '../feed/EditPostModal';
import { Card } from '../../../shared/components/Card';
import { PageGuide } from '../../../shared/components/PageGuide';

interface ProfilePageProps {
  user: User;
  currentUser: User;
  users: User[];
  communities?: Community[];
  posts: Post[];
  scraps: Scrap[];
  testimonials: Testimonial[];
  profileQuestions: ProfileQuestion[];
  userListings?: MarketplaceItem[];
  ratings: OrkutRatingsType;
  userVotes?: Partial<Record<keyof OrkutRatingsType, number>>;
  recentVisitorIds: string[];
  onNavigate: (view: View) => void;
  onUpdateUser: (updatedUser: User) => void;
  onToggleFriend: (userId: string) => void;
  onStartChat: (userId: string) => void;
  onToggleFan?: (targetUserId: string) => void;
  onSendLuv?: (targetUserId: string) => void;
  onAddSkill?: (skillName: string) => void;
  onRemoveSkill?: (skillName: string) => void;
  onEndorseSkill?: (targetUserId: string, skillName: string) => void;
  onVoteRating: (targetUserId: string, category: keyof OrkutRatingsType, stars: number) => void;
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
  onVotePoll: (postId: string, optionId: string) => void;
  onAddComment: (postId: string, text: string) => void;
  onDeleteComment: (postId: string, commentId: string) => void;
  onSharePost: (post: Post) => void;
  onQuotePost?: (post: Post, commentary: string) => void;
  onAddCommunityNote?: (postId: string, noteText: string) => void;
  onVoteCommunityNote?: (postId: string, noteId: string, helpful: boolean) => void;
  onAddScrap: (recipientId: string, text: string) => void;
  onDeleteScrap: (scrapId: string) => void;
  onAddTestimonial: (recipientId: string, text: string) => void;
  onDeleteTestimonial: (testimonialId: string) => void;
  onAskQuestion: (recipientId: string, question: string, isAnonymous: boolean) => void;
  onAnswerQuestion: (questionId: string, answer: string) => void;
  onDeleteQuestion: (questionId: string) => void;
  onToggleLikeQuestion: (questionId: string) => void;
  onToggleTopFriend?: (friendId: string) => void;
  onCollectBadge?: (badgeId: string) => void;
  onToggleEquipBadge?: (badgeId: string) => void;
  onContactSeller?: (sellerId: string, itemTitle: string) => void;
  onPlaceBid?: (itemId: string) => void;
  onDeleteListing?: (itemId: string) => void;
  onSecurityAlert: (msg: string) => void;
}

type ProfileTab = 'all' | 'posts' | 'scraps' | 'testimonials' | 'questions' | 'listings' | 'badges';

export const ProfilePage: React.FC<ProfilePageProps> = ({
  user,
  currentUser,
  users,
  communities = [],
  posts,
  scraps,
  testimonials,
  profileQuestions,
  userListings = [],
  ratings,
  userVotes,
  recentVisitorIds,
  onNavigate,
  onUpdateUser,
  onToggleFriend,
  onStartChat,
  onToggleFan,
  onSendLuv,
  onAddSkill,
  onRemoveSkill,
  onEndorseSkill,
  onVoteRating,
  onAddPost,
  onUpdatePost,
  onDeletePost,
  onToggleLike,
  onToggleSavePost,
  onVotePoll,
  onAddComment,
  onDeleteComment,
  onSharePost,
  onQuotePost,
  onAddCommunityNote,
  onVoteCommunityNote,
  onAddScrap,
  onDeleteScrap,
  onAddTestimonial,
  onDeleteTestimonial,
  onAskQuestion,
  onAnswerQuestion,
  onDeleteQuestion,
  onToggleLikeQuestion,
  onToggleTopFriend,
  onCollectBadge,
  onToggleEquipBadge,
  onContactSeller,
  onPlaceBid,
  onDeleteListing,
  onSecurityAlert,
}) => {
  const isCurrentUserProfile = user.id === currentUser.id;
  const isFriend = currentUser.friends.includes(user.id);
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [editingPost, setEditingPost] = useState<Post | null>(null);
  const [activeTab, setActiveTab] = useState<ProfileTab>('all');

  const visiblePosts = posts.filter((post) => {
    if (isCurrentUserProfile) return true;
    if (post.visibility === 'Private') return false;
    if (post.visibility === 'Friends' && !isFriend) return false;
    return true;
  });

  const visitors = recentVisitorIds
    .map((id) => users.find((u) => u.id === id))
    .filter((u): u is User => Boolean(u && u.id !== user.id))
    .slice(0, 6);

  const answeredQuestionsCount = profileQuestions.filter(
    (q) => q.recipientId === user.id && Boolean(q.answer)
  ).length;
  const pendingQuestionsCount = isCurrentUserProfile
    ? profileQuestions.filter((q) => q.recipientId === user.id && !q.answer).length
    : 0;

  const tabs: { id: ProfileTab; label: string; count?: number; badge?: number }[] = [
    { id: 'all', label: 'Visão Geral' },
    { id: 'posts', label: 'Posts', count: visiblePosts.length },
    { id: 'scraps', label: 'Recados', count: scraps.length },
    { id: 'testimonials', label: 'Depoimentos', count: testimonials.length },
    {
      id: 'questions',
      label: 'Pergunte-me',
      count: answeredQuestionsCount,
      badge: pendingQuestionsCount,
    },
    { id: 'listings', label: 'Anúncios', count: userListings.length },
    { id: 'badges', label: 'Selos', count: (user.unlockedBadges || []).length },
  ];

  return (
    <div className="space-y-5">
      <PageGuide
        title={isCurrentUserProfile ? 'Seu Perfil' : `Perfil de ${user.name}`}
        description={
          isCurrentUserProfile
            ? 'Personalize sua foto de capa, biografia e status MSN, além de gerenciar seus posts, recados e depoimentos.'
            : 'Interaja com este perfil enviando um recado, escrevendo um depoimento, avaliando atributos ou abrindo um chat.'
        }
        tips={
          isCurrentUserProfile
            ? ['Clique em "Editar Perfil" para alterar sua biografia, cidade e capa.', 'Use as abas abaixo para organizar a visualização entre Posts, Recados e Depoimentos.']
            : ['Clique nos ícones de Avaliações para votar em Confiável, Legal e Sexy.', 'Use "Mensagem" para iniciar uma conversa privada instantaneamente.']
        }
      />

      <ProfileHeader
        user={user}
        currentUser={currentUser}
        users={users}
        communities={communities}
        isCurrentUser={isCurrentUserProfile}
        isFriend={isFriend}
        onEdit={() => setIsEditingProfile(true)}
        onOpenSettings={() => onNavigate({ type: 'settings' })}
        onToggleFriend={() => onToggleFriend(user.id)}
        onMessage={() => onStartChat(user.id)}
        onToggleFan={onToggleFan ? () => onToggleFan(user.id) : undefined}
        onSendLuv={onSendLuv ? () => onSendLuv(user.id) : undefined}
        onAddSkill={onAddSkill}
        onRemoveSkill={onRemoveSkill}
        onEndorseSkill={onEndorseSkill ? (skill) => onEndorseSkill(user.id, skill) : undefined}
        onSecurityAlert={onSecurityAlert}
      />

      <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl">
        {tabs.map((tab) => (
          <button
            type="button"
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
              activeTab === tab.id
                ? 'bg-slate-900 dark:bg-blue-600 text-white'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            {tab.label}
            {typeof tab.count === 'number' && (
              <span className="ml-1 font-mono tabular-nums opacity-75">({tab.count})</span>
            )}
            {tab.badge && tab.badge > 0 ? (
              <span className="ml-1.5 inline-flex items-center justify-center px-1.5 py-0.5 rounded-full bg-indigo-600 text-white text-[10px] font-mono tabular-nums">
                +{tab.badge}
              </span>
            ) : null}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <div className="xl:col-span-5 space-y-5">
          <OrkutRatings
            ratings={ratings}
            canVote={!isCurrentUserProfile}
            userVotes={userVotes}
            onVote={(category, stars) => onVoteRating(user.id, category, stars)}
          />
          <PhotoGrid posts={visiblePosts} />
          <FriendsGrid
            friendIds={user.friends}
            topFriendIds={user.topFriends}
            canPinTopFriends={isCurrentUserProfile}
            users={users}
            onToggleTopFriend={onToggleTopFriend}
            onNavigate={onNavigate}
          />
          <VisitorsSection users={visitors} onNavigate={onNavigate} />
          <BadgesSection
            profileOwner={user}
            isOwnProfile={isCurrentUserProfile}
            onCollectBadge={onCollectBadge}
            onToggleEquipBadge={onToggleEquipBadge}
          />
        </div>

        <div className="xl:col-span-7 space-y-5">
          {isCurrentUserProfile && (activeTab === 'all' || activeTab === 'posts') && (
            <CreatePost currentUser={currentUser} onAddPost={onAddPost} onSecurityAlert={onSecurityAlert} />
          )}

          {(activeTab === 'all' || activeTab === 'listings') && (
            <UserListingsSection
              items={userListings}
              profileOwner={user}
              currentUser={currentUser}
              onContactSeller={(sellerId, title) => onContactSeller?.(sellerId, title)}
              onPlaceBid={onPlaceBid}
              onDeleteItem={onDeleteListing}
              onNavigate={onNavigate}
            />
          )}

          {activeTab === 'badges' && (
            <BadgesSection
              profileOwner={user}
              isOwnProfile={isCurrentUserProfile}
              onCollectBadge={onCollectBadge}
              onToggleEquipBadge={onToggleEquipBadge}
            />
          )}

          {(activeTab === 'all' || activeTab === 'scraps') && (
            <ScrapsSection
              scraps={scraps}
              users={users}
              profileOwner={user}
              currentUser={currentUser}
              onAddScrap={(text) => onAddScrap(user.id, text)}
              onDeleteScrap={onDeleteScrap}
              onNavigate={onNavigate}
              onSecurityAlert={onSecurityAlert}
            />
          )}

          {(activeTab === 'all' || activeTab === 'testimonials') && (
            <TestimonialsSection
              testimonials={testimonials}
              users={users}
              profileOwner={user}
              currentUser={currentUser}
              onAddTestimonial={onAddTestimonial}
              onDeleteTestimonial={onDeleteTestimonial}
              onNavigate={onNavigate}
              onSecurityAlert={onSecurityAlert}
            />
          )}

          {(activeTab === 'all' || activeTab === 'questions') && (
            <QuestionsSection
              questions={profileQuestions}
              users={users}
              profileOwner={user}
              currentUser={currentUser}
              onAskQuestion={onAskQuestion}
              onAnswerQuestion={onAnswerQuestion}
              onDeleteQuestion={onDeleteQuestion}
              onToggleLikeQuestion={onToggleLikeQuestion}
              onNavigate={onNavigate}
              onSecurityAlert={onSecurityAlert}
            />
          )}

          {(activeTab === 'all' || activeTab === 'posts') && (
            <>
              {visiblePosts.length === 0 ? (
                <Card className="text-center py-10">
                  <p className="text-sm text-slate-500 dark:text-slate-400">
                    Nenhuma publicação visível neste perfil.
                  </p>
                </Card>
              ) : (
                visiblePosts.map((post) => {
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
                      onQuotePost={onQuotePost}
                      onAddCommunityNote={onAddCommunityNote}
                      onVoteCommunityNote={onVoteCommunityNote}
                      onSecurityAlert={onSecurityAlert}
                    />
                  );
                })
              )}
            </>
          )}
        </div>
      </div>

      {isEditingProfile && (
        <EditProfileModal
          user={user}
          onClose={() => setIsEditingProfile(false)}
          onSecurityAlert={onSecurityAlert}
          onSave={(updatedUser) => {
            onUpdateUser(updatedUser);
            setIsEditingProfile(false);
          }}
        />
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
