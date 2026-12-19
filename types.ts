export enum UserStatus {
  Online = 'Online',
  Away = 'Ausente',
  Offline = 'Offline',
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
  location: string;
  role: string;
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

export interface Post {
  id: string;
  authorId: string;
  content: string;
  image?: string;
  timestamp: string;
  visibility: PostVisibility;
  likes: string[];
  comments: Comment[];
  edited?: boolean;
  sharedFrom?: SharedPostRef;
  poll?: PostPoll;
  savedBy?: string[];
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
}

export interface CommunityTopic {
  id: string;
  title: string;
  authorId: string;
  content: string;
  timestamp: string;
  replies: CommunityReply[];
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
}

export interface MarketplaceItem {
  id: string;
  title: string;
  price: number;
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
}

export interface FriendRequest {
  id: string;
  fromUserId: string;
  toUserId: string;
  timestamp: string;
  mutualCount: number;
}

export type NotificationType = 'like' | 'comment' | 'scrap' | 'testimonial' | 'friend_request' | 'community' | 'message';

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
