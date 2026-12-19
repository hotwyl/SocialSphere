import type {
  Community,
  ForumThread,
  JobOpportunity,
  JobOpportunityKind,
  MarketplaceItem,
  Post,
  ProfileQuestion,
  User,
  VideoPost,
} from '../types';
import { getJobKind } from './collections.ts';
import { getVoteScore } from './communityVoting.ts';

export interface PlatformAnalyticsInput {
  users: User[];
  posts: Post[];
  videos: VideoPost[];
  communities: Community[];
  forumThreads: ForumThread[];
  marketplaceItems: MarketplaceItem[];
  jobOpportunities: JobOpportunity[];
  profileQuestions?: ProfileQuestion[];
  currentUserId?: string;
}

export interface DistributionBar {
  label: string;
  count: number;
  percent: number;
  colorClass: string;
}

export interface EngagementMetricBar {
  label: string;
  value: number;
  percent: number;
  hint: string;
}

export interface CurrentUserAnalytics {
  postsCount: number;
  receivedLikes: number;
  receivedComments: number;
  videoViews: number;
  forumContributions: number;
  badgesCount: number;
  followerCount: number;
  estimatedReach: number;
  adsCount: number;
}

export interface PlatformMetrics {
  totals: {
    users: number;
    posts: number;
    reactionsAndLikes: number;
    commentsAndReplies: number;
    videoViews: number;
    communitiesCount: number;
    forumThreadsCount: number;
    activeMarketplace: number;
    auctionsAndTrades: number;
    empregosCount: number;
    freelancesCount: number;
    applicationsCount: number;
    totalInteractions: number;
  };
  currentUserStats: CurrentUserAnalytics | null;
  categoryDistribution: DistributionBar[];
  engagementBreakdown: EngagementMetricBar[];
}

export interface TopPostItem {
  post: Post;
  author?: User;
  likesCount: number;
  commentsCount: number;
  score: number;
}

export interface TopVideoItem {
  video: VideoPost;
  author?: User;
  views: number;
  likesCount: number;
  commentsCount: number;
  score: number;
}

export interface TopCreatorItem {
  user: User;
  followersCount: number;
  postsCount: number;
  totalLikes: number;
  totalViews: number;
  badgesCount: number;
  score: number;
}

export interface TopCommunityItem {
  community: Community;
  membersCount: number;
  topicsCount: number;
  repliesCount: number;
  score: number;
}

export interface TopForumThreadItem {
  thread: ForumThread;
  author?: User;
  voteScore: number;
  repliesCount: number;
  score: number;
}

export interface TopJobItem {
  job: JobOpportunity;
  author?: User;
  kind: JobOpportunityKind;
  applicantsCount: number;
  proposalsCount: number;
  score: number;
}

export interface TrendingTopicItem {
  topic: string;
  mentions: number;
  kind: 'hashtag' | 'forum';
}

function toUserMap(users: User[]): Map<string, User> {
  const map = new Map<string, User>();
  users.forEach((u) => map.set(u.id, u));
  return map;
}

/** Calcula métricas consolidadas da plataforma e do criador atual a partir dos dados reais. */
export function computePlatformMetrics(input: PlatformAnalyticsInput): PlatformMetrics {
  const {
    users,
    posts,
    videos,
    communities,
    forumThreads,
    marketplaceItems,
    jobOpportunities,
    profileQuestions = [],
    currentUserId,
  } = input;

  const reactionsAndLikes =
    posts.reduce((acc, p) => acc + p.likes.length, 0) +
    videos.reduce((acc, v) => acc + v.likes.length, 0) +
    profileQuestions.reduce((acc, q) => acc + q.likes.length, 0);

  const communityReplies = communities.reduce(
    (acc, c) => acc + c.topics.reduce((tAcc, t) => tAcc + t.replies.length, 0),
    0
  );
  const forumReplies = forumThreads.reduce((acc, f) => acc + f.replies.length, 0);
  const commentsAndReplies =
    posts.reduce((acc, p) => acc + p.comments.length, 0) +
    videos.reduce((acc, v) => acc + v.comments.length, 0) +
    communityReplies +
    forumReplies;

  const videoViews = videos.reduce((acc, v) => acc + v.views, 0);
  const auctionsAndTrades = marketplaceItems.filter(
    (item) => item.listingType === 'leilao' || item.listingType === 'troca' || item.listingType === 'doacao'
  ).length;

  let empregosCount = 0;
  let freelancesCount = 0;
  let applicationsCount = 0;
  jobOpportunities.forEach((job) => {
    if (getJobKind(job) === 'freelance') {
      freelancesCount += 1;
    } else {
      empregosCount += 1;
    }
    applicationsCount += job.applicants.length;
  });

  const forumVotes = forumThreads.reduce(
    (acc, t) => acc + (t.upvotes?.length || 0) + (t.downvotes?.length || 0),
    0
  );
  const marketplaceSavesAndBids = marketplaceItems.reduce(
    (acc, item) => acc + item.savedBy.length + (item.bidCount || 0),
    0
  );

  const totalInteractions =
    reactionsAndLikes + commentsAndReplies + forumVotes + applicationsCount + marketplaceSavesAndBids;

  let currentUserStats: CurrentUserAnalytics | null = null;
  if (currentUserId) {
    const me = users.find((u) => u.id === currentUserId);
    if (me) {
      const myPosts = posts.filter((p) => p.authorId === currentUserId);
      const myVideos = videos.filter((v) => v.authorId === currentUserId);
      const receivedLikes =
        myPosts.reduce((acc, p) => acc + p.likes.length, 0) +
        myVideos.reduce((acc, v) => acc + v.likes.length, 0);
      const receivedComments =
        myPosts.reduce((acc, p) => acc + p.comments.length, 0) +
        myVideos.reduce((acc, v) => acc + v.comments.length, 0);
      const myVideoViews = myVideos.reduce((acc, v) => acc + v.views, 0);
      const forumContributions =
        forumThreads.filter((f) => f.authorId === currentUserId).length +
        forumThreads.reduce(
          (acc, f) => acc + f.replies.filter((r) => r.authorId === currentUserId).length,
          0
        );
      const adsCount =
        marketplaceItems.filter((m) => m.sellerId === currentUserId).length +
        jobOpportunities.filter((j) => j.authorId === currentUserId).length;
      const followerCount = me.followers;
      currentUserStats = {
        postsCount: myPosts.length,
        receivedLikes,
        receivedComments,
        videoViews: myVideoViews,
        forumContributions,
        badgesCount: me.unlockedBadges?.length || 0,
        followerCount,
        estimatedReach: followerCount * 15 + myVideoViews + receivedLikes * 12 + receivedComments * 18,
        adsCount,
      };
    }
  }

  const rawContentBuckets = [
    { label: 'Feed & Reels', count: posts.length + videos.length, colorClass: 'bg-brand-500' },
    { label: 'Fórum & Debates', count: forumThreads.length + forumReplies, colorClass: 'bg-indigo-500' },
    {
      label: 'Comunidades',
      count: communities.reduce((acc, c) => acc + c.topics.length, 0) + communities.length,
      colorClass: 'bg-emerald-500',
    },
    { label: 'Marketplace', count: marketplaceItems.length, colorClass: 'bg-amber-500' },
    { label: 'Vagas & Freelances', count: jobOpportunities.length, colorClass: 'bg-rose-500' },
  ];
  const contentTotal = Math.max(
    1,
    rawContentBuckets.reduce((acc, bucket) => acc + bucket.count, 0)
  );
  const categoryDistribution: DistributionBar[] = rawContentBuckets.map((b) => ({
    ...b,
    percent: Math.round((b.count / contentTotal) * 100),
  }));

  const rawEngagements = [
    { label: 'Reações & Curtidas', value: reactionsAndLikes, hint: 'Feed, Vídeos e Pergunte-me' },
    { label: 'Comentários & Debates', value: commentsAndReplies, hint: 'Posts, Fórum e Comunidades' },
    { label: 'Votos no Fórum', value: forumVotes, hint: 'Upvotes e avaliações técnicas' },
    { label: 'Marketplace (Salvos & Lances)', value: marketplaceSavesAndBids, hint: 'Interesse comercial ativo' },
    { label: 'Candidaturas & Propostas', value: applicationsCount, hint: 'Empregos e projetos freelance' },
  ];
  const maxEng = Math.max(1, ...rawEngagements.map((e) => e.value));
  const engagementBreakdown: EngagementMetricBar[] = rawEngagements.map((e) => ({
    ...e,
    percent: Math.round((e.value / maxEng) * 100),
  }));

  return {
    totals: {
      users: users.length,
      posts: posts.length,
      reactionsAndLikes,
      commentsAndReplies,
      videoViews,
      communitiesCount: communities.length,
      forumThreadsCount: forumThreads.length,
      activeMarketplace: marketplaceItems.length,
      auctionsAndTrades,
      empregosCount,
      freelancesCount,
      applicationsCount,
      totalInteractions,
    },
    currentUserStats,
    categoryDistribution,
    engagementBreakdown,
  };
}

/** Retorna as publicações em alta ordenadas por reações + comentários. */
export function getTopPosts(posts: Post[], users: User[], limit = 5): TopPostItem[] {
  const userMap = toUserMap(users);
  return posts
    .map((post) => {
      const likesCount = post.likes.length;
      const commentsCount = post.comments.length;
      return {
        post,
        author: userMap.get(post.authorId),
        likesCount,
        commentsCount,
        score: likesCount * 2 + commentsCount * 3,
      };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}

/** Retorna os vídeos e Shorts/Reels com maior alcance e engajamento. */
export function getTopVideos(videos: VideoPost[], users: User[], limit = 5): TopVideoItem[] {
  const userMap = toUserMap(users);
  return videos
    .map((video) => {
      const likesCount = video.likes.length;
      const commentsCount = video.comments.length;
      return {
        video,
        author: userMap.get(video.authorId),
        views: video.views,
        likesCount,
        commentsCount,
        score: video.views + likesCount * 25 + commentsCount * 40,
      };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}

/** Retorna o ranking dos criadores em destaque na rede. */
export function getTopCreators(
  users: User[],
  posts: Post[],
  videos: VideoPost[],
  forumThreads: ForumThread[],
  limit = 5
): TopCreatorItem[] {
  const postsByUser = new Map<string, Post[]>();
  posts.forEach((p) => {
    const arr = postsByUser.get(p.authorId);
    if (arr) arr.push(p);
    else postsByUser.set(p.authorId, [p]);
  });

  const videosByUser = new Map<string, VideoPost[]>();
  videos.forEach((v) => {
    const arr = videosByUser.get(v.authorId);
    if (arr) arr.push(v);
    else videosByUser.set(v.authorId, [v]);
  });

  const threadsByUser = new Map<string, number>();
  forumThreads.forEach((t) => {
    threadsByUser.set(t.authorId, (threadsByUser.get(t.authorId) || 0) + 1);
  });

  return users
    .map((user) => {
      const uPosts = postsByUser.get(user.id) || [];
      const uVideos = videosByUser.get(user.id) || [];
      const totalLikes =
        uPosts.reduce((acc, p) => acc + p.likes.length, 0) +
        uVideos.reduce((acc, v) => acc + v.likes.length, 0);
      const totalViews = uVideos.reduce((acc, v) => acc + v.views, 0);
      const followersCount = user.followers;
      const badgesCount = user.unlockedBadges?.length || 0;
      const threadsAuthored = threadsByUser.get(user.id) || 0;
      const score =
        followersCount * 2 +
        totalLikes * 4 +
        Math.round(totalViews / 20) +
        badgesCount * 15 +
        threadsAuthored * 8;

      return {
        user,
        followersCount,
        postsCount: uPosts.length,
        totalLikes,
        totalViews,
        badgesCount,
        score,
      };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}

/** Retorna as comunidades mais ativas por membros, tópicos e transmissões ao vivo. */
export function getTopCommunities(communities: Community[], limit = 5): TopCommunityItem[] {
  return communities
    .map((community) => {
      const membersCount = community.memberIds.length;
      const topicsCount = community.topics.length;
      const repliesCount = community.topics.reduce((acc, t) => acc + t.replies.length, 0);
      const score =
        membersCount * 3 + topicsCount * 8 + repliesCount * 4 + (community.isLive ? 25 : 0);
      return {
        community,
        membersCount,
        topicsCount,
        repliesCount,
        score,
      };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}

/** Retorna os debates do fórum em alta com base em pontuação líquida e respostas. */
export function getTopForumThreads(
  threads: ForumThread[],
  users: User[],
  limit = 5
): TopForumThreadItem[] {
  const userMap = toUserMap(users);
  return threads
    .map((thread) => {
      const voteScore = getVoteScore(thread.upvotes, thread.downvotes);
      const repliesCount = thread.replies.length;
      const score = voteScore * 4 + repliesCount * 3 + (thread.bestReplyId ? 5 : 0);
      return {
        thread,
        author: userMap.get(thread.authorId),
        voteScore,
        repliesCount,
        score,
      };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}

/** Retorna as vagas e projetos freelance mais disputados no momento. */
export function getTopJobs(jobs: JobOpportunity[], users: User[], limit = 5): TopJobItem[] {
  const userMap = toUserMap(users);
  return jobs
    .map((job) => {
      const applicantsCount = job.applicants.length;
      const proposalsCount = job.proposals?.length || 0;
      return {
        job,
        author: userMap.get(job.authorId),
        kind: getJobKind(job),
        applicantsCount,
        proposalsCount,
        score: applicantsCount * 5 + proposalsCount * 8,
      };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}

/** Extrai hashtags de posts e categorias do fórum para exibir assuntos em alta. */
export function getTrendingTopics(
  posts: Post[],
  forumThreads: ForumThread[],
  limit = 6
): TrendingTopicItem[] {
  const counts = new Map<string, { mentions: number; kind: 'hashtag' | 'forum' }>();

  posts.forEach((post) => {
    const matches: string[] = post.content.match(/#[a-zA-Z0-9_\u00C0-\u017F]+/g) || [];
    matches.forEach((tag) => {
      const normalized = tag.toLowerCase();
      const prev = counts.get(normalized);
      counts.set(normalized, {
        mentions: (prev?.mentions || 0) + 1,
        kind: 'hashtag',
      });
    });
  });

  forumThreads.forEach((thread) => {
    const key = thread.category;
    const prev = counts.get(key);
    counts.set(key, {
      mentions: (prev?.mentions || 0) + 1 + thread.replies.length,
      kind: 'forum',
    });
  });

  return [...counts.entries()]
    .map(([topic, data]) => ({ topic, mentions: data.mentions, kind: data.kind }))
    .sort((a, b) => b.mentions - a.mentions)
    .slice(0, limit);
}
