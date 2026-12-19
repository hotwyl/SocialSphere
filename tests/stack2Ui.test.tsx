import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { IntlProvider } from 'use-intl';
import { MotionConfig } from 'motion/react';
import ptBRMessages from '../src/infrastructure/i18n/pt-BR.json';
import { AbilityProvider } from '@casl/react';
import { defineAbilitiesFor } from '../src/domain/rules/abilities';
import { JobsPage } from '../src/presentation/features/jobs/JobsPage';
import { AnalyticsPage } from '../src/presentation/features/analytics/AnalyticsPage';
import { NotificationSettingsPage } from '../src/presentation/features/settings/NotificationSettingsPage';
import { GamesPage } from '../src/presentation/features/games/GamesPage';
import { COMMUNITIES, DEFAULT_PRIVACY_PREFERENCES, FORUM_THREADS, GAME_CHALLENGES, GAME_SCORES, JOB_OPPORTUNITIES, MARKETPLACE_ITEMS, NOTIFICATION_SETTINGS, POSTS, PROFILE_QUESTIONS, USERS, VIDEO_POSTS } from '../src/infrastructure/data/seed';

const currentUser = USERS[0];

function renderWithStackProviders(ui: React.ReactElement) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const ability = defineAbilitiesFor(currentUser);
  return render(
    <IntlProvider locale="pt-BR" messages={ptBRMessages} timeZone="America/Sao_Paulo">
      <QueryClientProvider client={queryClient}>
        <MotionConfig reducedMotion="always">
          <AbilityProvider value={ability}>{ui}</AbilityProvider>
        </MotionConfig>
      </QueryClientProvider>
    </IntlProvider>
  );
}

describe('Stack 2 UI — Vitest + React Testing Library', () => {
  it('renderiza JobsPage, alterna filtro Freelances e exibe Tabela Comparativa (TanStack Table)', () => {
    renderWithStackProviders(
      <JobsPage
        jobs={JOB_OPPORTUNITIES}
        users={USERS}
        currentUser={currentUser}
        onAddJob={vi.fn()}
        onSubmitProposal={vi.fn()}
        onCancelApplication={vi.fn()}
        onDeleteJob={vi.fn()}
        onNavigate={vi.fn()}
      />
    );

    expect(screen.getByRole('heading', { level: 1, name: /Empregos & Freelances/i })).toBeInTheDocument();
    expect(screen.getByText(/Design de Landing Page \+ Identidade Visual/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Tabela Comparativa/i }));
    expect(screen.getByRole('table')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Remuneração/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Cartões/i }));
    fireEvent.click(screen.getByRole('button', { name: /^Freelances$/i }));
    expect(screen.queryByText(/Pessoa Desenvolvedora Front-end React/i)).not.toBeInTheDocument();
  });

  it('renderiza AnalyticsPage com KPIs reais, Painel Pessoal e alternância de abas Em Alta', () => {
    renderWithStackProviders(
      <AnalyticsPage
        users={USERS}
        posts={POSTS}
        videos={VIDEO_POSTS}
        communities={COMMUNITIES}
        forumThreads={FORUM_THREADS}
        marketplaceItems={MARKETPLACE_ITEMS}
        jobOpportunities={JOB_OPPORTUNITIES}
        profileQuestions={PROFILE_QUESTIONS}
        currentUser={currentUser}
        onNavigate={vi.fn()}
      />
    );

    expect(screen.getByRole('heading', { level: 1, name: /Analytics & Em Alta \(Os Tops\)/i })).toBeInTheDocument();
    expect(screen.getByText(/Total de Interações/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Top Criadores/i }));
    expect(screen.getAllByRole('button', { name: /Visitar/i }).length).toBeGreaterThan(0);
  });

  it('renderiza configuração de perfil, bios e links externos em NotificationSettingsPage', () => {
    const onUpdateUser = vi.fn();
    renderWithStackProviders(
      <NotificationSettingsPage
        settings={NOTIFICATION_SETTINGS}
        privacyPreferences={DEFAULT_PRIVACY_PREFERENCES}
        theme="light"
        currentUser={currentUser}
        onSave={vi.fn()}
        onSavePrivacy={vi.fn()}
        onUpdateUser={onUpdateUser}
        onNavigate={vi.fn()}
        onToggleTheme={vi.fn()}
        onExportData={vi.fn()}
        onAnonymizeAccount={vi.fn()}
        onResetDemo={vi.fn()}
        onOpenLegal={vi.fn()}
        onPreviewError={vi.fn()}
      />
    );

    expect(
      screen.getByRole('heading', { name: /Configuração do Perfil, Bios & Links Externos/i })
    ).toBeInTheDocument();
    expect(screen.getByText(/Portfólio Editorial 2026/i)).toBeInTheDocument();
  });

  it('renderiza Arena de Jogos com catálogo de plataforma, duelos online e ranking', () => {
    renderWithStackProviders(
      <GamesPage
        users={USERS}
        currentUser={currentUser}
        gameScores={GAME_SCORES}
        gameChallenges={GAME_CHALLENGES}
        onRecordScore={vi.fn()}
        onCreateChallenge={vi.fn()}
        onAcceptChallenge={vi.fn()}
        onDeclineChallenge={vi.fn()}
        onShareScorePost={vi.fn()}
        onNavigate={vi.fn()}
      />
    );

    expect(
      screen.getByRole('heading', { level: 1, name: /Jogos, Ranking & Desafios Online/i })
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Salto Aurora/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /2048 Social/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Desafios Online/i }));
    expect(screen.getByText(/Enviar Desafio para Usuário Online/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Ranking & Pódio/i }));
    expect(screen.getByText(/Pódio Geral da Comunidade/i)).toBeInTheDocument();
  });
});
