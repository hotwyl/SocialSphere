import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  computePlatformMetrics,
  getTopCommunities,
  getTopCreators,
  getTopForumThreads,
  getTopJobs,
  getTopPosts,
  getTopVideos,
  getTrendingTopics,
} from '../src/domain/rules/analytics.ts';
import {
  cancelJobApplication,
  deleteJobOpportunity,
  getJobKind,
  submitJobProposal,
} from '../src/domain/rules/collections.ts';
import type {
  Community,
  ForumThread,
  JobOpportunity,
  MarketplaceItem,
  Post,
  User,
  VideoPost,
} from '../src/domain/types.ts';

const users: User[] = [
  {
    id: 'u1',
    name: 'Alice Designer',
    handle: '@alice',
    avatar: '',
    avatarBg: 'bg-blue-600',
    coverPhoto: '',
    status: 'Online' as User['status'],
    hasStory: false,
    friends: ['u2'],
    followers: 420,
    following: 120,
    bio: 'Design & UI',
    location: 'Florianópolis, SC',
    role: 'Product Designer',
    unlockedBadges: ['early-adopter', 'founder-vitalicio'],
  },
  {
    id: 'u2',
    name: 'Bruno Dev',
    handle: '@bruno',
    avatar: '',
    avatarBg: 'bg-emerald-600',
    coverPhoto: '',
    status: 'Online' as User['status'],
    hasStory: false,
    friends: ['u1'],
    followers: 150,
    following: 80,
    bio: 'Full-Stack React',
    location: 'São Paulo, SP',
    role: 'Software Engineer',
  },
];

const posts: Post[] = [
  {
    id: 'p1',
    authorId: 'u2',
    content: 'Dica rápida de #React e #Performance!',
    timestamp: '2h',
    visibility: 'Public',
    likes: ['u1'],
    comments: [],
  },
  {
    id: 'p2',
    authorId: 'u1',
    content: 'Novo sistema visual publicado #DesignSystem #Performance',
    timestamp: '1h',
    visibility: 'Public',
    likes: ['u1', 'u2'],
    comments: [
      { id: 'c1', authorId: 'u2', text: 'Ficou excelente!', timestamp: '30min' },
      { id: 'c2', authorId: 'u1', text: 'Valeu!', timestamp: '10min' },
    ],
  },
];

const videos: VideoPost[] = [
  {
    id: 'v1',
    title: 'Short de UI Motion',
    description: 'Bastidores rápidos',
    authorId: 'u1',
    category: 'Design' as unknown as VideoPost['category'],
    duration: '0:42',
    views: 4200,
    thumbnail: '',
    timestamp: 'Hoje',
    likes: ['u1', 'u2'],
    comments: [],
    format: 'short',
  },
  {
    id: 'v2',
    title: 'Deploy React seguro',
    description: 'Guia completo',
    authorId: 'u2',
    category: 'Tecnologia',
    duration: '12:10',
    views: 900,
    thumbnail: '',
    timestamp: 'Ontem',
    likes: ['u2'],
    comments: [],
  },
];

const communities: Community[] = [
  {
    id: 'comm-a',
    name: 'Comunidade Menor',
    category: 'Geral',
    description: 'Grupo pequeno',
    accentColor: 'bg-blue-500',
    ownerId: 'u2',
    memberIds: ['u2'],
    topics: [],
  },
  {
    id: 'comm-b',
    name: 'Comunidade Em Alta Ao Vivo',
    category: 'Arte',
    description: 'Live ativa',
    accentColor: 'bg-rose-500',
    ownerId: 'u1',
    memberIds: ['u1', 'u2'],
    topics: [
      {
        id: 't1',
        title: 'Critique de layout',
        authorId: 'u1',
        content: 'Mandem seus links!',
        timestamp: 'Hoje',
        replies: [{ id: 'r1', authorId: 'u2', text: 'Bora!', timestamp: 'Hoje' }],
      },
    ],
    isLive: true,
  },
];

const forumThreads: ForumThread[] = [
  {
    id: 'ft-low',
    title: 'Pergunta inicial',
    category: 'Geral',
    authorId: 'u2',
    content: 'Como começar?',
    timestamp: 'Ontem',
    upvotes: [],
    downvotes: [],
    replies: [],
  },
  {
    id: 'ft-high',
    title: 'Qual stack entrega melhor Core Web Vitals?',
    category: 'Tecnologia',
    authorId: 'u1',
    content: 'Compartilhem resultados reais',
    timestamp: 'Hoje',
    upvotes: ['u1', 'u2'],
    downvotes: [],
    bestReplyId: 'r10',
    replies: [{ id: 'r10', authorId: 'u2', text: 'Vite + lazy chunks!', timestamp: 'Agora', upvotes: ['u1'], downvotes: [] }],
  },
];

const marketplaceItems: MarketplaceItem[] = [
  {
    id: 'm1',
    title: 'Câmera Clássica',
    price: 1200,
    listingType: 'leilao',
    currentBid: 1350,
    bidCount: 3,
    category: 'Fotografia',
    condition: 'Seminovo',
    location: 'RJ',
    description: 'Lente inclusa',
    sellerId: 'u1',
    timestamp: 'Hoje',
    savedBy: ['u2'],
  },
];

const jobs: JobOpportunity[] = [
  {
    id: 'j1',
    title: 'Dev React Sênior',
    company: 'Tech BR',
    location: 'Remoto',
    modality: 'Remoto',
    level: 'Sênior',
    opportunityKind: 'emprego',
    budgetOrSalary: 'R$ 12.000/mês',
    description: 'Vaga CLT/PJ',
    authorId: 'u2',
    timestamp: 'Hoje',
    applicants: [],
  },
  {
    id: 'j2',
    title: 'Redesign Landing Page',
    company: 'Café Origem',
    location: 'Remoto',
    modality: 'Remoto',
    level: 'Projeto Fechado',
    opportunityKind: 'freelance',
    budgetOrSalary: 'R$ 3.000 / projeto',
    description: 'Entrega em Figma + React',
    authorId: 'u1',
    timestamp: 'Hoje',
    applicants: ['u2'],
    proposals: [{ id: 'pr1', userId: 'u2', message: 'Posso iniciar hoje.', proposedRate: 'R$ 2.900', timestamp: 'Hoje' }],
  },
];

test('Analytics: calcula métricas consolidadas e painéis por usuário corretamente', () => {
  const metrics = computePlatformMetrics({
    users,
    posts,
    videos,
    communities,
    forumThreads,
    marketplaceItems,
    jobOpportunities: jobs,
    currentUserId: 'u1',
  });

  assert.equal(metrics.totals.users, 2);
  assert.equal(metrics.totals.posts, 2);
  assert.equal(metrics.totals.videoViews, 5100);
  assert.equal(metrics.totals.empregosCount, 1);
  assert.equal(metrics.totals.freelancesCount, 1);
  assert.equal(metrics.totals.auctionsAndTrades, 1);
  assert.ok(metrics.currentUserStats);
  assert.equal(metrics.currentUserStats?.followerCount, 420);
  assert.equal(metrics.currentUserStats?.badgesCount, 2);
  assert.equal(metrics.currentUserStats?.adsCount, 2); // 1 marketplace + 1 job
  assert.equal(metrics.categoryDistribution.length, 5);
});

test('Analytics Em Alta: ordena corretamente Top Posts, Vídeos, Criadores, Comunidades, Fórum e Vagas', () => {
  const topPosts = getTopPosts(posts, users);
  assert.equal(topPosts[0].post.id, 'p2');

  const topVideos = getTopVideos(videos, users);
  assert.equal(topVideos[0].video.id, 'v1');

  const topCreators = getTopCreators(users, posts, videos, forumThreads);
  assert.equal(topCreators[0].user.id, 'u1');

  const topComms = getTopCommunities(communities);
  assert.equal(topComms[0].community.id, 'comm-b');

  const topThreads = getTopForumThreads(forumThreads, users);
  assert.equal(topThreads[0].thread.id, 'ft-high');

  const topJobs = getTopJobs(jobs, users);
  assert.equal(topJobs[0].job.id, 'j2');

  const topics = getTrendingTopics(posts, forumThreads);
  assert.ok(topics.some((t) => t.topic === '#performance' && t.mentions === 2));
});

test('Empregos & Freelances: fluxo de candidatura com proposta, cancelamento, exclusão e legado', () => {
  assert.equal(getJobKind(jobs[0]), 'emprego');
  assert.equal(getJobKind(jobs[1]), 'freelance');
  assert.equal(
    getJobKind({ ...jobs[0], opportunityKind: undefined, level: 'Freelancer' }),
    'freelance'
  );

  // Envia proposta em j1 e atualiza sem duplicar applicant
  const afterApply = submitJobProposal(jobs, 'j1', 'u1', 'Tenho 6 anos com React', 'R$ 11.500/mês', 'prop-new');
  const updated = submitJobProposal(afterApply, 'j1', 'u1', 'Proposta revisada', 'R$ 11.000/mês', 'prop-rev');
  const j1 = updated.find((j) => j.id === 'j1')!;
  assert.deepEqual(j1.applicants, ['u1']);
  assert.equal(j1.proposals?.length, 1);
  assert.equal(j1.proposals?.[0].message, 'Proposta revisada');
  assert.equal(j1.proposals?.[0].proposedRate, 'R$ 11.000/mês');

  // Cancela candidatura
  const afterCancel = cancelJobApplication(updated, 'j1', 'u1');
  const j1AfterCancel = afterCancel.find((j) => j.id === 'j1')!;
  assert.deepEqual(j1AfterCancel.applicants, []);
  assert.equal(j1AfterCancel.proposals?.length, 0);

  // Remove anúncio
  const afterDelete = deleteJobOpportunity(afterCancel, 'j1');
  assert.equal(afterDelete.length, 1);
  assert.equal(afterDelete[0].id, 'j2');
});

test('Estresse Analytics: processa 10 mil registros em < 150ms', () => {
  const bigPosts: Post[] = Array.from({ length: 5000 }, (_, i) => ({
    id: `bp-${i}`,
    authorId: i % 2 === 0 ? 'u1' : 'u2',
    content: `Post #${i} #socialsphere`,
    timestamp: 'Hoje',
    visibility: 'Public',
    likes: i % 5 === 0 ? ['u1', 'u2'] : ['u1'],
    comments: [],
  }));
  const bigJobs: JobOpportunity[] = Array.from({ length: 5000 }, (_, i) => ({
    id: `bj-${i}`,
    title: `Oportunidade ${i}`,
    company: 'Rede',
    location: 'Remoto',
    modality: 'Remoto',
    level: i % 2 === 0 ? 'Freelancer' : 'Pleno',
    description: 'Escopo detalhado',
    authorId: 'u1',
    timestamp: 'Hoje',
    applicants: i % 3 === 0 ? ['u2'] : [],
  }));

  const start = performance.now();
  const metrics = computePlatformMetrics({
    users,
    posts: bigPosts,
    videos,
    communities,
    forumThreads,
    marketplaceItems,
    jobOpportunities: bigJobs,
    currentUserId: 'u1',
  });
  const topPosts = getTopPosts(bigPosts, users, 5);
  const topJobs = getTopJobs(bigJobs, users, 5);
  const elapsed = performance.now() - start;

  assert.equal(metrics.totals.posts, 5000);
  assert.equal(metrics.totals.freelancesCount, 2500);
  assert.equal(topPosts.length, 5);
  assert.equal(topJobs.length, 5);
  assert.ok(elapsed < 150, `Analytics demorou ${elapsed.toFixed(1)}ms`);
});
