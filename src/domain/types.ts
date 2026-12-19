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

export interface Post {
  id: string;
  authorId: string;
  content: string;
  image?: string;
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
}

export interface Conversation {
  id: string;
  participantIds: string[];
  messages: Message[];
  unreadCount?: number;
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

export type NotificationType = 'like' | 'comment' | 'scrap' | 'testimonial' | 'question' | 'friend_request' | 'community' | 'message';

export interface NotificationItem {
  id: string;
  type: NotificationType;
  actorId: string;
  text: string;
  timestamp: string;
  read: boolean;
  targetView: 'feed' | 'profile' | 'messages' | 'communities' | 'friends';
  targetId?: string;
}
