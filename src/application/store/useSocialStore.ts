import { create } from 'zustand';
import type { ForumThread, JobOpportunity, MarketplaceItem, Post, User } from '../../domain/types';

interface SocialUiStoreState {
  activeToastMessage: string | null;
  searchRecentQueries: string[];
  preferredAnalyticsChart: 'apex' | 'echarts';
  jobsViewMode: 'cards' | 'table';
  selectedFeedCategory: string;
  setPreferredAnalyticsChart: (engine: 'apex' | 'echarts') => void;
  setJobsViewMode: (mode: 'cards' | 'table') => void;
  setSelectedFeedCategory: (category: string) => void;
  pushSearchHistory: (query: string) => void;
  setActiveToastMessage: (msg: string | null) => void;
}

/**
 * Store global Zustand para preferências reativas da interface Stack 2
 * (Analytics, modo tabela/cartões em Empregos, histórico de busca fuzzy e UI).
 */
export const useSocialStore = create<SocialUiStoreState>((set) => ({
  activeToastMessage: null,
  searchRecentQueries: [],
  preferredAnalyticsChart: 'apex',
  jobsViewMode: 'cards',
  selectedFeedCategory: 'Todas',
  setPreferredAnalyticsChart: (preferredAnalyticsChart) => set({ preferredAnalyticsChart }),
  setJobsViewMode: (jobsViewMode) => set({ jobsViewMode }),
  setSelectedFeedCategory: (selectedFeedCategory) => set({ selectedFeedCategory }),
  pushSearchHistory: (query) =>
    set((state) => {
      const clean = query.trim();
      if (!clean) return state;
      const next = [clean, ...state.searchRecentQueries.filter((q) => q !== clean)].slice(0, 6);
      return { searchRecentQueries: next };
    }),
  setActiveToastMessage: (activeToastMessage) => set({ activeToastMessage }),
}));

export interface SocialQuerySnapshot {
  usersCount: number;
  postsCount: number;
  jobsCount: number;
  forumCount: number;
  marketplaceCount: number;
}

export function buildSnapshotSummary(params: {
  users: User[];
  posts: Post[];
  jobs: JobOpportunity[];
  forumThreads: ForumThread[];
  marketplaceItems: MarketplaceItem[];
}): SocialQuerySnapshot {
  return {
    usersCount: params.users.length,
    postsCount: params.posts.length,
    jobsCount: params.jobs.length,
    forumCount: params.forumThreads.length,
    marketplaceCount: params.marketplaceItems.length,
  };
}
