export enum UserStatus {
  Online = 'Online',
  Away = 'Ausente',
  Offline = 'Offline',
}

export type ProfileThemeId = 'aurora' | 'sunset' | 'emerald' | 'midnight';
export type FriendCircle = 'Melhores Amigos' | 'Trabalho' | 'Turma';

export interface ProfileSong {
  title: string;
  artist: string;
}

export type ExternalLinkPlatform =
  | 'Portfólio'
  | 'GitHub'
  | 'LinkedIn'
  | 'Instagram'
  | 'YouTube'
  | 'Site Pessoal'
  | 'Outro';

export interface UserExternalLink {
  id: string;
  platform: ExternalLinkPlatform;
  label: string;
  url: string;
}

export interface UserInvite {
  id: string;
  code: string;
  inviterId: string;
  recipientEmail?: string;
  recipientName?: string;
  personalNote?: string;
  status: 'pending' | 'accepted';
  createdAt: string;
  acceptedAt?: string;
  joinedUserId?: string;
}

export interface UserSkill {
  name: string;
  endorsedBy: string[];
}

export interface User {
  id: string;
  name: string;
  handle: string;
  avatar: string;
  avatarBg: string;
  coverPhoto: string;
  status: UserStatus;
  hasStory: boolean;
  friends: string[];
  followers: number;
  following: number;
  bio: string;
  extendedBio?: string;
  contactPhone?: string;
  externalLinks?: UserExternalLink[];
  location: string;
  role: string;
  education?: string;
  skills?: UserSkill[];
  interests?: string[];
  fans?: string[];
  luvsCount?: number;
  luvsBy?: string[];
  profileTheme?: ProfileThemeId;
  profileSong?: ProfileSong;
  topFriends?: string[];
  friendCircles?: Record<string, FriendCircle>;
  isFounder?: boolean;
  unlockedBadges?: string[];
  equippedBadges?: string[];
  invitedBy?: string;
}

export interface ProfileBadge {
  id: string;
  name: string;
  description: string;
  icon: string;
  colorClass: string;
  rarity: 'Comum' | 'Raro' | 'Épico' | 'Lendário';
}

export interface ForumReply {
  id: string;
  authorId: string;
  text: string;
  timestamp: string;
  upvotes: string[];
  downvotes: string[];
}

export interface ForumThread {
  id: string;
  title: string;
  category: 'Geral' | 'Dúvidas & Ajuda' | 'Tecnologia' | 'Fotografia & Arte' | 'Mercado & Negócios';
  authorId: string;
  content: string;
  timestamp: string;
  upvotes: string[];
  downvotes: string[];
  bestReplyId?: string;
  replies: ForumReply[];
}

export type PostVisibility = 'Public' | 'Friends' | 'Private';

export interface Comment {
  id: string;
  authorId: string;
  text: string;
  timestamp: string;
}

export interface SharedPostRef {
  originalPostId: string;
  originalAuthorId: string;
  originalContent: string;
  originalImage?: string;
}

export interface PostPollOption {
  id: string;
  label: string;
  votes: string[];
}

export interface PostPoll {
  question: string;
  options: PostPollOption[];
}

export type ReactionType = 'like' | 'love' | 'haha' | 'wow' | 'sad' | 'angry';

export type PostMood =
  | 'café'
  | 'codando'
  | 'ouvindo'
  | 'fotografando'
  | 'pensando'
  | 'celebrando'
  | 'lançando';

export type PostPhotoFilter = 'original' | 'vintage' | 'bw' | 'sunset' | 'polaroid';

export interface CommunityNote {
  id: string;
  authorId: string;
  text: string;
  timestamp: string;
  helpfulVotes: string[];
  notHelpfulVotes: string[];
}

export interface Post {
  id: string;
  authorId: string;
  content: string;
  image?: string;
  images?: string[];
  photoFilter?: PostPhotoFilter;
  mood?: PostMood;
  postKind?: 'standard' | 'journal';
  articleTitle?: string;
  timestamp: string;
  visibility: PostVisibility;
  likes: string[];
  reactions?: Record<string, ReactionType>;
  comments: Comment[];
  edited?: boolean;
  sharedFrom?: SharedPostRef;
  poll?: PostPoll;
  savedBy?: string[];
  savedBoards?: Record<string, string>;
  threadParts?: string[];
  circleFilter?: FriendCircle;
  communityNotes?: CommunityNote[];
}

export interface Story {
  id: string;
  authorId: string;
  imageUrl?: string;
  caption: string;
  bgGradient?: string;
  timestamp: string;
}

export interface Message {
  id: string;
  senderId: string;
  text: string;
  timestamp: string;
  isNudge?: boolean;
  replyTo?: {
    id: string;
    senderName: string;
    text: string;
  };
  expiresAt?: number;
  sticker?: string;
  callSummary?: {
    kind: 'voice' | 'video';
    duration: string;
  };
  payment?: {
    amount: string;
    note: string;
  };
  audioNote?: {
    duration: string;
    waveform: number[];
  };
  reactions?: Record<string, string[]>;
  poll?: PostPoll;
  readBy?: string[];
}

export interface Conversation {
  id: string;
  participantIds: string[];
  messages: Message[];
  unreadCount?: number;
  isGroup?: boolean;
  groupName?: string;
  groupAvatarBg?: string;
  pinnedMessageId?: string;
}

export interface Scrap {
  id: string;
  authorId: string;
  recipientId: string;
  text: string;
  timestamp: string;
}

export interface Testimonial {
  id: string;
  authorId: string;
  recipientId: string;
  text: string;
  timestamp: string;
}

export interface ProfileQuestion {
  id: string;
  recipientId: string;
  authorId?: string;
  isAnonymous: boolean;
  question: string;
  answer?: string;
  timestamp: string;
  answeredAt?: string;
  likes: string[];
}

export interface NotificationSettings {
  newMessages: boolean;
  friendRequests: boolean;
  postLikes: boolean;
  postComments: boolean;
  newFollowers: boolean;
  communityUpdates: boolean;
}

export interface PrivacyPreferences {
  essentialCookies: boolean;
  preferenceCookies: boolean;
  analyticsConsent: boolean;
  doNotSellOrShare: boolean; // CCPA / CPRA
  restrictProcessing: boolean; // GDPR / POPIA
  acceptedPolicyVersion: string;
}

export interface OrkutRatings {
  trustworthy: number;
  cool: number;
  sexy: number;
}

export interface CommunityReply {
  id: string;
  authorId: string;
  text: string;
  timestamp: string;
  upvotes?: string[];
  downvotes?: string[];
}

export interface CommunityTopic {
  id: string;
  title: string;
  authorId: string;
  content: string;
  timestamp: string;
  replies: CommunityReply[];
  upvotes?: string[];
  downvotes?: string[];
}

export interface CommunityChatMessage {
  id: string;
  authorId: string;
  text: string;
  timestamp: string;
  reactions?: Record<string, string[]>;
}

export interface Community {
  id: string;
  name: string;
  category: string;
  description: string;
  coverImage?: string;
  accentColor: string;
  ownerId: string;
  memberIds: string[];
  topics: CommunityTopic[];
  isLive?: boolean;
  liveTitle?: string;
  isChannel?: boolean;
  communityChat?: CommunityChatMessage[];
  voiceParticipantIds?: string[];
}

export interface CommunityEvent {
  id: string;
  title: string;
  description: string;
  dateLabel: string;
  timeLabel: string;
  location: string;
  modality: 'Presencial' | 'Online';
  category: 'Encontro' | 'Workshop' | 'Live & Talk' | 'Reencontro de Turma' | 'Cultural';
  organizerId: string;
  communityId?: string;
  coverImage?: string;
  goingIds: string[];
  interestedIds: string[];
  timestamp: string;
}

export interface LocalWhisperReply {
  id: string;
  text: string;
  timestamp: string;
}

export interface LocalWhisper {
  id: string;
  city: string;
  text: string;
  topicTag?: string;
  timestamp: string;
  upvotes: string[];
  downvotes: string[];
  replies: LocalWhisperReply[];
}

export interface LiveChatMessage {
  id: string;
  authorId: string;
  text: string;
  timestamp: string;
  tipAmount?: string;
}

export type MarketplaceListingType = 'venda' | 'doacao' | 'troca' | 'leilao';

export interface MarketplaceItem {
  id: string;
  title: string;
  price: number;
  listingType?: MarketplaceListingType;
  tradeWish?: string;
  currentBid?: number;
  bidCount?: number;
  highestBidderId?: string;
  category: 'Eletrônicos' | 'Fotografia' | 'Música' | 'Livros' | 'Design' | 'Outros';
  condition: 'Novo' | 'Seminovo' | 'Usado';
  location: string;
  description: string;
  sellerId: string;
  image?: string;
  timestamp: string;
  savedBy: string[];
}

export interface VideoPost {
  id: string;
  title: string;
  description: string;
  authorId: string;
  category: 'Fotografia' | 'Tecnologia' | 'Arte' | 'Viagens';
  duration: string;
  views: number;
  thumbnail: string;
  timestamp: string;
  likes: string[];
  comments: Comment[];
  format?: 'landscape' | 'short';
  musicTrack?: string;
  duetFromVideoId?: string;
  duetFromTitle?: string;
  loopSixSeconds?: boolean;
}

export interface FriendRequest {
  id: string;
  fromUserId: string;
  toUserId: string;
  timestamp: string;
  mutualCount: number;
}

export type JobOpportunityKind = 'emprego' | 'freelance';

export interface JobProposal {
  id: string;
  userId: string;
  message: string;
  proposedRate?: string;
  timestamp: string;
}

export interface JobReferral {
  id: string;
  referrerId: string;
  candidateUserId?: string;
  candidateName: string;
  candidateContact?: string;
  note: string;
  timestamp: string;
}

export interface JobOpportunity {
  id: string;
  title: string;
  company: string;
  location: string;
  modality: 'Remoto' | 'Híbrido' | 'Presencial';
  level: string;
  opportunityKind?: JobOpportunityKind;
  budgetOrSalary?: string;
  category?: string;
  skills?: string[];
  description: string;
  authorId: string;
  timestamp: string;
  applicants: string[];
  proposals?: JobProposal[];
  referrals?: JobReferral[];
}

export type GameId =
  | 'plataforma-salto'
  | 'plataforma-torre'
  | 'duelo-liga4'
  | 'duelo-trivia'
  | 'social-2048'
  | 'social-termo';

export type GameCategory = 'plataforma' | 'duelo' | 'redes-sociais';

export interface GameDefinition {
  id: GameId;
  title: string;
  subtitle: string;
  description: string;
  inspiredBy: string;
  category: GameCategory;
  supportsOnlineDuel: boolean;
  controlsHint: string;
  maxValidScore: number;
  icon: string;
  gradientClass: string;
  badgeLabel: string;
}

export interface GameScoreEntry {
  id: string;
  gameId: GameId;
  userId: string;
  score: number;
  wins: number;
  matchesPlayed: number;
  updatedAt: string;
}

export type GameChallengeStatus = 'pending' | 'accepted' | 'completed' | 'declined';

export interface GameChallenge {
  id: string;
  gameId: GameId;
  challengerId: string;
  opponentId: string;
  message: string;
  stakeLabel: string;
  status: GameChallengeStatus;
  challengerScore?: number;
  opponentScore?: number;
  winnerId?: string;
  createdAt: string;
  completedAt?: string;
}

export type NotificationType =
  | 'like'
  | 'comment'
  | 'scrap'
  | 'testimonial'
  | 'question'
  | 'friend_request'
  | 'community'
  | 'message'
  | 'game_challenge'
  | 'event';

export interface NotificationItem {
  id: string;
  type: NotificationType;
  actorId: string;
  text: string;
  timestamp: string;
  read: boolean;
  targetView: 'feed' | 'profile' | 'messages' | 'communities' | 'friends' | 'games' | 'events';
  targetId?: string;
}
