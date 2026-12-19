import React, { lazy, Suspense, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useTranslations } from 'use-intl';
import { useDebounceValue } from 'usehooks-ts';
import { motion } from 'motion/react';
import { Icon } from '@iconify/react';
import type {
  Community,
  ForumThread,
  JobOpportunity,
  MarketplaceItem,
  Post,
  ProfileQuestion,
  User,
  VideoPost,
} from '../../../domain/types';
import type { View } from '../../../domain/navigation';
import { Card } from '../../../shared/components/Card';
import { Avatar } from '../../../shared/components/Avatar';
import { PageGuide } from '../../../shared/components/PageGuide';
import { Tooltip } from '../../../shared/components/Tooltip';
import {
  computePlatformMetrics,
  getTopCommunities,
  getTopCreators,
  getTopForumThreads,
  getTopJobs,
  getTopPosts,
  getTopVideos,
  getTrendingTopics,
} from '../../../domain/rules/analytics';
import { searchWithFuse } from '../../../application/search/fuzzySearch';
import { formatDatePtBr } from '../../../shared/utils/date';

const EngagementCharts = lazy(() =>
  import('./EngagementCharts').then((m) => ({ default: m.EngagementCharts }))
);

interface AnalyticsPageProps {
  users: User[];
  posts: Post[];
  videos: VideoPost[];
  communities: Community[];
  forumThreads: ForumThread[];
  marketplaceItems: MarketplaceItem[];
  jobOpportunities: JobOpportunity[];
  profileQuestions: ProfileQuestion[];
  currentUser: User;
  onNavigate: (view: View) => void;
}

type AnalyticsTab = 'overview' | 'posts' | 'videos' | 'creators' | 'communities';

const MEDAL_STYLES = [
  'bg-amber-400/20 text-amber-700 dark:text-amber-300 border-amber-300 dark:border-amber-600/60',
  'bg-slate-200/80 dark:bg-slate-700/80 text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-600',
  'bg-orange-200/60 dark:bg-orange-950/60 text-orange-800 dark:text-orange-300 border-orange-300 dark:border-orange-700/60',
];

function formatNumber(n: number): string {
  return n.toLocaleString('pt-BR');
}

export const AnalyticsPage: React.FC<AnalyticsPageProps> = ({
  users,
  posts,
  videos,
  communities,
  forumThreads,
  marketplaceItems,
  jobOpportunities,
  profileQuestions,
  currentUser,
  onNavigate,
}) => {
  const t = useTranslations('analytics');
  const [activeTab, setActiveTab] = useState<AnalyticsTab>('overview');
  const [filterText, setFilterText] = useState('');
  const [debouncedFilter] = useDebounceValue(filterText, 250);
  const cleanQuery = debouncedFilter.trim();

  const metricsInput = useMemo(
    () => ({
      users,
      posts,
      videos,
      communities,
      forumThreads,
      marketplaceItems,
      jobOpportunities,
      profileQuestions,
      currentUserId: currentUser.id,
    }),
    [
      users,
      posts,
      videos,
      communities,
      forumThreads,
      marketplaceItems,
      jobOpportunities,
      profileQuestions,
      currentUser.id,
    ]
  );

  const fallbackMetrics = useMemo(() => computePlatformMetrics(metricsInput), [metricsInput]);
  const { data: metrics = fallbackMetrics } = useQuery({
    queryKey: [
      'socialsphere-analytics',
      users.length,
      posts.length,
      videos.length,
      communities.length,
      forumThreads.length,
      marketplaceItems.length,
      jobOpportunities.length,
      profileQuestions.length,
      currentUser.id,
    ],
    queryFn: () => computePlatformMetrics(metricsInput),
    initialData: fallbackMetrics,
  });

  const topPosts = useMemo(() => getTopPosts(posts, users, 8), [posts, users]);
  const topVideos = useMemo(() => getTopVideos(videos, users, 8), [videos, users]);
  const topCreators = useMemo(
    () => getTopCreators(users, posts, videos, forumThreads, 8),
    [users, posts, videos, forumThreads]
  );
  const topCommunities = useMemo(() => getTopCommunities(communities, 6), [communities]);
  const topForum = useMemo(() => getTopForumThreads(forumThreads, users, 6), [forumThreads, users]);
  const topJobs = useMemo(() => getTopJobs(jobOpportunities, users, 5), [jobOpportunities, users]);
  const trendingTopics = useMemo(
    () => getTrendingTopics(posts, forumThreads, 8),
    [posts, forumThreads]
  );

  const filteredPosts = useMemo(
    () =>
      cleanQuery
        ? searchWithFuse(topPosts, cleanQuery, ['post.content', 'author.name'])
        : topPosts,
    [topPosts, cleanQuery]
  );

  const filteredVideos = useMemo(
    () =>
      cleanQuery
        ? searchWithFuse(topVideos, cleanQuery, ['video.title', 'video.category', 'author.name'])
        : topVideos,
    [topVideos, cleanQuery]
  );

  const filteredCreators = useMemo(
    () =>
      cleanQuery
        ? searchWithFuse(topCreators, cleanQuery, ['user.name', 'user.role', 'user.handle'])
        : topCreators,
    [topCreators, cleanQuery]
  );

  const tabs: { id: AnalyticsTab; label: string; icon: string }[] = [
    { id: 'overview', label: t('tabs.overview'), icon: 'fa-chart-pie' },
    { id: 'posts', label: t('tabs.posts'), icon: 'fa-fire' },
    { id: 'videos', label: t('tabs.videos'), icon: 'fa-circle-play' },
    { id: 'creators', label: t('tabs.creators'), icon: 'fa-crown' },
    { id: 'communities', label: t('tabs.communities'), icon: 'fa-trophy' },
  ];

  const myStats = metrics.currentUserStats;
  const snapshotDateLabel = formatDatePtBr(new Date());

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2 }}
      className="space-y-5"
    >
      <PageGuide
        title="Painel de Analytics & Em Alta (Os Tops)"
        description="Acompanhe em tempo real os indicadores de engajamento da rede, o desempenho do seu perfil e os rankings dos conteúdos e criadores em alta."
        example='Alterne entre "Top Posts", "Top Vídeos" e "Top Criadores" ou clique em qualquer item do pódio para abrir o perfil ou comunidade correspondente.'
        tips={[
          'Gráficos ApexCharts + ECharts e métricas TanStack Query são recalculados instantaneamente a partir dos dados da rede.',
          'Use a busca difusa (Fuse.js) para localizar autores e temas mesmo com variações de digitação.',
        ]}
      />

      {/* Cabeçalho e Navegação por Abas */}
      <Card>
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-rose-500/10 text-rose-600 dark:text-rose-400 text-[11px] font-bold uppercase tracking-wider">
                <Icon icon="lucide:zap" className="w-3.5 h-3.5" /> Tempo Real · {snapshotDateLabel}
              </span>
              <Tooltip content="Métricas em cache inteligente (TanStack Query) calculadas sobre todas as interações.">
                <span className="text-xs text-slate-400 dark:text-slate-500 cursor-help inline-flex items-center gap-1">
                  <i className="fas fa-circle-info"></i> Como calculamos?
                </span>
              </Tooltip>
            </div>
            <h1 className="text-2xl font-display font-bold text-slate-900 dark:text-slate-100 mt-1">
              {t('title')}
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">{t('subtitle')}</p>
          </div>

          <div className="w-full lg:w-72 relative">
            <i className="fas fa-magnifying-glass absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 text-xs"></i>
            <input
              type="text"
              autoComplete="off"
              value={filterText}
              onChange={(e) => setFilterText(e.target.value)}
              placeholder="Filtrar rankings por nome ou tema..."
              aria-label="Filtrar rankings"
              className="w-full pl-9 pr-8 py-2 rounded-xl bg-slate-100 dark:bg-slate-800/90 text-xs text-slate-800 dark:text-slate-100 border border-transparent focus:border-brand-500 focus:outline-none"
            />
            {filterText && (
              <button
                type="button"
                onClick={() => setFilterText('')}
                aria-label="Limpar filtro"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 text-xs"
              >
                <i className="fas fa-xmark"></i>
              </button>
            )}
          </div>
        </div>

        <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap gap-2">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-all inline-flex items-center gap-1.5 ${
                activeTab === tab.id
                  ? 'btn-brand shadow-sm'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              <i className={`fas ${tab.icon}`}></i>
              <span>{tab.label}</span>
            </button>
          ))}
        </div>
      </Card>

      {activeTab === 'overview' && (
        <div className="space-y-5">
          {/* KPIs Globais */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
            <Card interactive className="p-4">
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                <span>Total de Interações</span>
                <span className="w-8 h-8 rounded-xl bg-brand-500/10 text-brand-600 dark:text-brand-400 flex items-center justify-center">
                  <i className="fas fa-chart-line"></i>
                </span>
              </div>
              <p className="text-2xl font-display font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-2">
                {formatNumber(metrics.totals.totalInteractions)}
              </p>
              <p className="text-[11px] text-emerald-600 dark:text-emerald-400 mt-1 font-medium">
                {formatNumber(metrics.totals.reactionsAndLikes)} reações ·{' '}
                {formatNumber(metrics.totals.commentsAndReplies)} respostas
              </p>
            </Card>

            <Card interactive className="p-4">
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                <span>Views em Vídeos &amp; Shorts</span>
                <span className="w-8 h-8 rounded-xl bg-rose-500/10 text-rose-600 dark:text-rose-400 flex items-center justify-center">
                  <i className="fas fa-play"></i>
                </span>
              </div>
              <p className="text-2xl font-display font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-2">
                {formatNumber(metrics.totals.videoViews)}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                {videos.length} produções no catálogo
              </p>
            </Card>

            <Card interactive className="p-4">
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                <span>Marketplace &amp; Negócios</span>
                <span className="w-8 h-8 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center">
                  <i className="fas fa-store"></i>
                </span>
              </div>
              <p className="text-2xl font-display font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-2">
                {formatNumber(metrics.totals.activeMarketplace)}
              </p>
              <p className="text-[11px] text-amber-600 dark:text-amber-400 mt-1 font-medium">
                {metrics.totals.auctionsAndTrades} em leilão, troca ou doação
              </p>
            </Card>

            <Card interactive className="p-4">
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                <span>Vagas &amp; Freelances</span>
                <span className="w-8 h-8 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                  <i className="fas fa-briefcase"></i>
                </span>
              </div>
              <p className="text-2xl font-display font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-2">
                {formatNumber(metrics.totals.empregosCount + metrics.totals.freelancesCount)}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                {metrics.totals.empregosCount} empregos · {metrics.totals.freelancesCount}{' '}
                freelances · {metrics.totals.applicationsCount} candidaturas
              </p>
            </Card>
          </div>

          {/* Meu Desempenho Pessoal */}
          {myStats && (
            <Card className="bg-gradient-to-br from-brand-50/70 via-white to-indigo-50/70 dark:from-slate-900 dark:via-slate-900 dark:to-indigo-950/30 border border-brand-200/70 dark:border-brand-800/40">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
                <div className="flex items-center gap-3">
                  <Avatar
                    src={currentUser.avatar}
                    alt={currentUser.name}
                    size="md"
                    status={currentUser.status}
                    bgClass={currentUser.avatarBg}
                  />
                  <div>
                    <h2 className="text-base font-display font-bold text-slate-900 dark:text-slate-100">
                      Seu Painel de Desempenho ({currentUser.name})
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Resumo do seu alcance, contribuições no fórum e selos conquistados.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate({ type: 'profile', userId: currentUser.id })}
                  className="px-3.5 py-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-brand-500 transition-colors self-start"
                >
                  <i className="fas fa-user mr-1.5 text-brand-500"></i>Ver Perfil &amp; Selos
                </button>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
                {[
                  {
                    label: 'Alcance Est.',
                    value: formatNumber(myStats.estimatedReach),
                    icon: 'fa-eye text-indigo-500',
                  },
                  {
                    label: 'Seguidores',
                    value: formatNumber(myStats.followerCount),
                    icon: 'fa-users text-brand-500',
                  },
                  {
                    label: 'Curtidas Recebidas',
                    value: formatNumber(myStats.receivedLikes),
                    icon: 'fa-heart text-rose-500',
                  },
                  {
                    label: 'Views em Vídeo',
                    value: formatNumber(myStats.videoViews),
                    icon: 'fa-video text-amber-500',
                  },
                  {
                    label: 'Fórum / Respostas',
                    value: formatNumber(myStats.forumContributions),
                    icon: 'fa-comments text-emerald-500',
                  },
                  {
                    label: 'Anúncios Ativos',
                    value: formatNumber(myStats.adsCount),
                    icon: 'fa-bullhorn text-purple-500',
                  },
                ].map((item) => (
                  <div
                    key={item.label}
                    className="rounded-xl bg-white/80 dark:bg-slate-900/80 border border-slate-200/70 dark:border-slate-800 p-3"
                  >
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                      <i className={`fas ${item.icon}`}></i>
                      <span className="truncate">{item.label}</span>
                    </p>
                    <p className="text-lg font-display font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-1">
                      {item.value}
                    </p>
                  </div>
                ))}
              </div>
            </Card>
          )}

          {/* Gráficos ApexCharts & ECharts (Lazy Loaded) */}
          <Suspense
            fallback={
              <Card className="py-10 text-center text-xs text-slate-500">
                Carregando gráficos interativos...
              </Card>
            }
          >
            <EngagementCharts
              distribution={metrics.categoryDistribution}
              engagement={metrics.engagementBreakdown}
            />
          </Suspense>

          {/* Resumo Visual + Barras de Distribuição */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <Card>
              <h2 className="text-sm font-display font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2 mb-3">
                <i className="fas fa-layer-group text-brand-500"></i>
                <span>Distribuição de Conteúdo na Rede</span>
              </h2>
              <div className="space-y-3">
                {metrics.categoryDistribution.map((bar) => (
                  <div key={bar.label} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-700 dark:text-slate-300">
                        {bar.label}
                      </span>
                      <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
                        {bar.count} itens ({bar.percent}%)
                      </span>
                    </div>
                    <div className="h-2.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className={`h-full rounded-full ${bar.colorClass} transition-all duration-500`}
                        style={{ width: `${Math.max(bar.percent, bar.count > 0 ? 5 : 0)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </Card>

            <Card>
              <h2 className="text-sm font-display font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2 mb-3">
                <i className="fas fa-bolt text-amber-500"></i>
                <span>Origens do Engajamento</span>
              </h2>
              <div className="space-y-3">
                {metrics.engagementBreakdown.map((item) => (
                  <div key={item.label} className="space-y-1">
                    <div className="flex items-center justify-between text-xs gap-2">
                      <span className="font-medium text-slate-700 dark:text-slate-300 truncate">
                        {item.label}
                      </span>
                      <span className="font-mono tabular-nums font-semibold text-slate-800 dark:text-slate-200 shrink-0">
                        {formatNumber(item.value)}
                      </span>
                    </div>
                    <div className="h-2.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-brand-500 to-indigo-500 transition-all duration-500"
                        style={{ width: `${Math.max(item.percent, item.value > 0 ? 6 : 0)}%` }}
                      />
                    </div>
                    <p className="text-[11px] text-slate-400 dark:text-slate-500">{item.hint}</p>
                  </div>
                ))}
              </div>
            </Card>
          </div>

          {/* Tópicos em Alta + Pódio Resumido */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <Card className="lg:col-span-1">
              <h2 className="text-sm font-display font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2 mb-3">
                <i className="fas fa-hashtag text-rose-500"></i>
                <span>Assuntos Em Alta</span>
              </h2>
              <div className="flex flex-wrap gap-2">
                {trendingTopics.map((item, idx) => (
                  <button
                    key={item.topic}
                    type="button"
                    onClick={() =>
                      item.kind === 'hashtag'
                        ? onNavigate({ type: 'hashtag', tag: item.topic.replace('#', '') })
                        : onNavigate({ type: 'forum' })
                    }
                    className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-brand-50 dark:hover:bg-brand-950/60 border border-slate-200/70 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 transition-colors inline-flex items-center gap-1.5"
                  >
                    <span className="text-[10px] font-mono text-rose-500">#{idx + 1}</span>
                    <span>{item.topic}</span>
                    <span className="text-[10px] text-slate-400 font-mono">({item.mentions})</span>
                  </button>
                ))}
              </div>
            </Card>

            <Card className="lg:col-span-2">
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-sm font-display font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                  <i className="fas fa-trophy text-amber-500"></i>
                  <span>Líderes Em Alta Agora (#1 por Categoria)</span>
                </h2>
                <button
                  type="button"
                  onClick={() => setActiveTab('creators')}
                  className="text-xs font-semibold text-brand-600 dark:text-brand-400 hover:underline"
                >
                  Ver todos os tops
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {topCreators[0] && (
                  <button
                    type="button"
                    onClick={() => onNavigate({ type: 'profile', userId: topCreators[0].user.id })}
                    className="p-3 rounded-xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-800/40 text-left hover:border-amber-400 transition-colors"
                  >
                    <span className="text-[10px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300">
                      #1 Top Criador
                    </span>
                    <p className="text-sm font-bold text-slate-900 dark:text-slate-100 mt-0.5 truncate">
                      {topCreators[0].user.name}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {topCreators[0].followersCount} seguidores · {topCreators[0].score} pts
                    </p>
                  </button>
                )}

                {topVideos[0] && (
                  <button
                    type="button"
                    onClick={() => onNavigate({ type: 'videos' })}
                    className="p-3 rounded-xl bg-rose-50/70 dark:bg-rose-950/30 border border-rose-200/80 dark:border-rose-800/40 text-left hover:border-rose-400 transition-colors"
                  >
                    <span className="text-[10px] font-bold uppercase tracking-wider text-rose-700 dark:text-rose-300">
                      #1 Top Vídeo / Short
                    </span>
                    <p className="text-sm font-bold text-slate-900 dark:text-slate-100 mt-0.5 truncate">
                      {topVideos[0].video.title}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {formatNumber(topVideos[0].views)} visualizações
                    </p>
                  </button>
                )}

                {topCommunities[0] && (
                  <button
                    type="button"
                    onClick={() =>
                      onNavigate({ type: 'communities', communityId: topCommunities[0].community.id })
                    }
                    className="p-3 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/80 dark:border-emerald-800/40 text-left hover:border-emerald-400 transition-colors"
                  >
                    <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
                      #1 Top Comunidade
                    </span>
                    <p className="text-sm font-bold text-slate-900 dark:text-slate-100 mt-0.5 truncate">
                      {topCommunities[0].community.name}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {topCommunities[0].membersCount} membros · {topCommunities[0].topicsCount}{' '}
                      tópicos
                    </p>
                  </button>
                )}

                {topJobs[0] && (
                  <button
                    type="button"
                    onClick={() => onNavigate({ type: 'jobs' })}
                    className="p-3 rounded-xl bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200/80 dark:border-blue-800/40 text-left hover:border-blue-400 transition-colors"
                  >
                    <span className="text-[10px] font-bold uppercase tracking-wider text-blue-700 dark:text-blue-300">
                      #1 Vaga / Freelance em Alta
                    </span>
                    <p className="text-sm font-bold text-slate-900 dark:text-slate-100 mt-0.5 truncate">
                      {topJobs[0].job.title}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {topJobs[0].applicantsCount} candidatos ·{' '}
                      {topJobs[0].kind === 'freelance' ? 'Freelance' : 'Emprego'}
                    </p>
                  </button>
                )}
              </div>
            </Card>
          </div>
        </div>
      )}

      {activeTab === 'posts' && (
        <div className="space-y-3">
          {filteredPosts.length === 0 ? (
            <Card className="text-center py-10">
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Nenhum post encontrado para este filtro.
              </p>
            </Card>
          ) : (
            filteredPosts.map((item, idx) => (
              <Card key={item.post.id} interactive className="p-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0">
                    <span
                      className={`w-8 h-8 rounded-xl border text-xs font-bold font-mono flex items-center justify-center shrink-0 ${
                        MEDAL_STYLES[idx] ||
                        'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      #{idx + 1}
                    </span>
                    {item.author && (
                      <Avatar
                        src={item.author.avatar}
                        alt={item.author.name}
                        size="sm"
                        bgClass={item.author.avatarBg}
                      />
                    )}
                    <div className="min-w-0">
                      <button
                        type="button"
                        onClick={() =>
                          item.author && onNavigate({ type: 'profile', userId: item.author.id })
                        }
                        className="text-xs font-bold text-slate-900 dark:text-slate-100 hover:underline"
                      >
                        {item.author?.name || 'Membro da Rede'}
                      </button>
                      <p className="text-sm text-slate-700 dark:text-slate-300 line-clamp-2 mt-0.5">
                        {item.post.content}
                      </p>
                      <div className="flex flex-wrap items-center gap-3 mt-2 text-xs text-slate-500 dark:text-slate-400">
                        <span>
                          <i className="fas fa-heart text-rose-500 mr-1"></i>
                          {item.likesCount} reações
                        </span>
                        <span>
                          <i className="fas fa-comment text-brand-500 mr-1"></i>
                          {item.commentsCount} comentários
                        </span>
                        <span className="font-mono font-semibold text-amber-600 dark:text-amber-400">
                          {item.score} pts de destaque
                        </span>
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigate({ type: 'feed' })}
                    className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-brand-600 hover:text-white text-xs font-semibold text-slate-700 dark:text-slate-200 transition-colors shrink-0 self-start sm:self-center"
                  >
                    Ver no Feed
                  </button>
                </div>
              </Card>
            ))
          )}
        </div>
      )}

      {activeTab === 'videos' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredVideos.length === 0 ? (
            <Card className="col-span-full text-center py-10">
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Nenhum vídeo encontrado para este filtro.
              </p>
            </Card>
          ) : (
            filteredVideos.map((item, idx) => (
              <Card key={item.video.id} interactive className="p-4 flex gap-3.5 items-start">
                <div className="relative w-28 h-20 rounded-xl overflow-hidden shrink-0 bg-slate-200 dark:bg-slate-800">
                  <img
                    src={item.video.thumbnail}
                    alt={item.video.title}
                    className="w-full h-full object-cover"
                    loading="lazy"
                  />
                  <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded-md bg-slate-900/80 text-white text-[10px] font-bold font-mono">
                    #{idx + 1}
                  </span>
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span className="px-2 py-0.5 rounded-full bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 text-[10px] font-semibold">
                      {item.video.format === 'short' ? 'Short 9:16' : item.video.category}
                    </span>
                    <span className="text-[11px] font-mono text-slate-400">{item.video.duration}</span>
                  </div>
                  <h3 className="text-sm font-display font-bold text-slate-900 dark:text-slate-100 mt-1 line-clamp-1">
                    {item.video.title}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                    por {item.author?.name || 'Criador'}
                  </p>
                  <div className="flex items-center justify-between gap-2 mt-2">
                    <span className="text-xs font-mono text-slate-600 dark:text-slate-300">
                      <i className="fas fa-eye mr-1 text-brand-500"></i>
                      {formatNumber(item.views)} views · {item.likesCount} curtidas
                    </span>
                    <button
                      type="button"
                      onClick={() => onNavigate({ type: 'videos' })}
                      className="text-xs font-semibold text-brand-600 dark:text-brand-400 hover:underline shrink-0"
                    >
                      Assistir
                    </button>
                  </div>
                </div>
              </Card>
            ))
          )}
        </div>
      )}

      {activeTab === 'creators' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredCreators.length === 0 ? (
            <Card className="col-span-full text-center py-10">
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Nenhum criador encontrado.
              </p>
            </Card>
          ) : (
            filteredCreators.map((item, idx) => (
              <Card key={item.user.id} interactive className="p-4 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    className={`w-8 h-8 rounded-xl border text-xs font-bold font-mono flex items-center justify-center shrink-0 ${
                      MEDAL_STYLES[idx] ||
                      'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    #{idx + 1}
                  </span>
                  <Avatar
                    src={item.user.avatar}
                    alt={item.user.name}
                    size="md"
                    status={item.user.status}
                    bgClass={item.user.avatarBg}
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <p className="text-sm font-display font-bold text-slate-900 dark:text-slate-100 truncate">
                        {item.user.name}
                      </p>
                      {item.user.isFounder && (
                        <span className="px-1.5 py-0.5 rounded-full bg-amber-400/20 text-amber-700 dark:text-amber-300 text-[10px] font-bold">
                          Fundador
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                      {item.user.role}
                    </p>
                    <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400 mt-1">
                      {item.followersCount} seguidores · {item.totalLikes} curtidas ·{' '}
                      {item.badgesCount} selos
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate({ type: 'profile', userId: item.user.id })}
                  className="btn-brand px-3 py-1.5 text-xs shrink-0"
                >
                  Visitar
                </button>
              </Card>
            ))
          )}
        </div>
      )}

      {activeTab === 'communities' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <Card>
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-base font-display font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                <i className="fas fa-users text-emerald-500"></i>
                <span>Top Comunidades</span>
              </h2>
              <button
                type="button"
                onClick={() => onNavigate({ type: 'communities' })}
                className="text-xs font-semibold text-brand-600 dark:text-brand-400 hover:underline"
              >
                Explorar todas
              </button>
            </div>
            <div className="space-y-2.5">
              {topCommunities.map((item, idx) => (
                <button
                  key={item.community.id}
                  type="button"
                  onClick={() => onNavigate({ type: 'communities', communityId: item.community.id })}
                  className="w-full p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 hover:bg-emerald-50/70 dark:hover:bg-emerald-950/30 border border-slate-200/70 dark:border-slate-700/70 flex items-center justify-between gap-3 text-left transition-colors"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-mono font-bold text-emerald-600 dark:text-emerald-400">
                        #{idx + 1}
                      </span>
                      <span className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                        {item.community.name}
                      </span>
                      {item.community.isLive && (
                        <span className="px-1.5 py-0.5 rounded-full bg-rose-500 text-white text-[10px] font-bold">
                          AO VIVO
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      {item.membersCount} membros · {item.topicsCount} tópicos · {item.repliesCount}{' '}
                      respostas
                    </p>
                  </div>
                  <span className="text-xs font-mono font-semibold text-slate-600 dark:text-slate-300 shrink-0">
                    {item.score} pts
                  </span>
                </button>
              ))}
            </div>
          </Card>

          <Card>
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-base font-display font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                <i className="fas fa-comments text-indigo-500"></i>
                <span>Top Debates do Fórum</span>
              </h2>
              <button
                type="button"
                onClick={() => onNavigate({ type: 'forum' })}
                className="text-xs font-semibold text-brand-600 dark:text-brand-400 hover:underline"
              >
                Abrir Fórum
              </button>
            </div>
            <div className="space-y-2.5">
              {topForum.map((item, idx) => (
                <button
                  key={item.thread.id}
                  type="button"
                  onClick={() => onNavigate({ type: 'forum' })}
                  className="w-full p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 hover:bg-indigo-50/70 dark:hover:bg-indigo-950/30 border border-slate-200/70 dark:border-slate-700/70 flex items-center justify-between gap-3 text-left transition-colors"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-mono font-bold text-indigo-600 dark:text-indigo-400">
                        #{idx + 1}
                      </span>
                      <span className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                        {item.thread.title}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      {item.thread.category} · {item.repliesCount} respostas · saldo{' '}
                      {item.voteScore >= 0 ? `+${item.voteScore}` : item.voteScore}
                    </p>
                  </div>
                  <span className="text-xs font-mono font-semibold text-slate-600 dark:text-slate-300 shrink-0">
                    {item.score} pts
                  </span>
                </button>
              ))}
            </div>
          </Card>
        </div>
      )}
    </motion.div>
  );
};
