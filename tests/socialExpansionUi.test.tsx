import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { IntlProvider } from 'use-intl';
import { MotionConfig } from 'motion/react';
import ptBRMessages from '../src/infrastructure/i18n/pt-BR.json';
import { AbilityProvider } from '@casl/react';
import { defineAbilitiesFor } from '../src/domain/rules/abilities';
import { EventsAndLocalPage } from '../src/presentation/features/events/EventsAndLocalPage';
import { VideosPage } from '../src/presentation/features/videos/VideosPage';
import { CommunityPage } from '../src/presentation/features/community/CommunityPage';
import { ProfileHeader } from '../src/presentation/features/profile/ProfileHeader';
import { MessagesPage } from '../src/presentation/features/messages/MessagesPage';
import {
  COMMUNITIES,
  COMMUNITY_EVENTS,
  CONVERSATIONS,
  LOCAL_WHISPERS,
  USERS,
  VIDEO_POSTS,
} from '../src/infrastructure/data/seed';

const currentUser = USERS[0];

function renderWithProviders(ui: React.ReactElement) {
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

describe('Expansão SocialSphere — UI Vitest', () => {
  it('renderiza EventsAndLocalPage com RSVP e Mural Local Anônimo (Yik Yak)', () => {
    const onToggleRsvp = vi.fn();
    const onCreateWhisper = vi.fn();
    renderWithProviders(
      <EventsAndLocalPage
        events={COMMUNITY_EVENTS}
        whispers={LOCAL_WHISPERS}
        users={USERS}
        currentUser={currentUser}
        onToggleRsvp={onToggleRsvp}
        onCreateEvent={vi.fn()}
        onCreateWhisper={onCreateWhisper}
        onVoteWhisper={vi.fn()}
        onReplyWhisper={vi.fn()}
        onNavigate={vi.fn()}
      />
    );

    expect(screen.getByRole('heading', { level: 1, name: /Eventos & Mural Local/i })).toBeInTheDocument();
    const goingBtns = screen.getAllByRole('button', { name: /Eu vou|Confirmado/i });
    fireEvent.click(goingBtns[0]);
    expect(onToggleRsvp).toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: /^Mural Local Anônimo/i }));
    expect(screen.getByText(/Publicar Sussurro Anônimo Local/i)).toBeInTheDocument();
    expect(screen.getByText(/rua Bocaiúva/i)).toBeInTheDocument();
  });

  it('renderiza VideosPage com sala Ao Vivo (Periscope/Twitch) e controles de Shorts/Duetos', () => {
    renderWithProviders(
      <VideosPage
        videos={VIDEO_POSTS}
        users={USERS}
        communities={COMMUNITIES}
        currentUser={currentUser}
        onToggleLikeVideo={vi.fn()}
        onAddVideoComment={vi.fn()}
        onIncrementView={vi.fn()}
        onAddVideo={vi.fn()}
        onNavigate={vi.fn()}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: /Shorts & Reels/i }));
    expect(screen.getByRole('button', { name: /Loop Vine/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Fazer Dueto/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Ao Vivo/i }));
    expect(screen.getByText(/Chat da Transmissão/i)).toBeInTheDocument();
    const heartBtn = screen.getByRole('button', { name: /148/i });
    fireEvent.click(heartBtn);
    expect(screen.getByRole('button', { name: /149/i })).toBeInTheDocument();
  });

  it('renderiza CommunityPage com Canal de Chat e Sala de Voz (Discord)', () => {
    const onToggleVoice = vi.fn();
    renderWithProviders(
      <CommunityPage
        communities={COMMUNITIES}
        users={USERS}
        currentUser={currentUser}
        initialCommunityId="comm-2"
        onToggleMembership={vi.fn()}
        onCreateCommunity={vi.fn()}
        onCreateTopic={vi.fn()}
        onReplyTopic={vi.fn()}
        onToggleVoiceLounge={onToggleVoice}
        onSendCommunityChat={vi.fn()}
        onNavigate={vi.fn()}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: /Canal de Chat/i }));
    expect(screen.getByText(/# chat-geral/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Sala de Voz/i }));
    expect(screen.getByText(/Discord Voice Lounge/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Entrar na Sala de Voz/i }));
    expect(onToggleVoice).toHaveBeenCalledWith('comm-2');
  });

  it('renderiza ProfileHeader com Graus de Separação, Fãs, Luvs e Endossos de Competências', () => {
    const onToggleFan = vi.fn();
    const onSendLuv = vi.fn();
    const onEndorseSkill = vi.fn();
    renderWithProviders(
      <ProfileHeader
        user={USERS[5]} // Mariana Costa (UFSC - mesma turma)
        currentUser={currentUser}
        users={USERS}
        communities={COMMUNITIES}
        isCurrentUser={false}
        isFriend={false}
        onEdit={vi.fn()}
        onToggleFriend={vi.fn()}
        onMessage={vi.fn()}
        onToggleFan={onToggleFan}
        onSendLuv={onSendLuv}
        onEndorseSkill={onEndorseSkill}
      />
    );

    expect(screen.getByText(/2º grau/i)).toBeInTheDocument();
    expect(screen.getByText(/Mesma Turma/i)).toBeInTheDocument();
    expect(screen.getByText(/Design Systems/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Virar Fã/i }));
    expect(onToggleFan).toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: /Enviar Luv/i }));
    expect(onSendLuv).toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: /Recomendar Design Systems/i }));
    expect(onEndorseSkill).toHaveBeenCalledWith('Design Systems');
  });

  it('renderiza MessagesPage com Grupos, Mensagem Fixada, Nota de Voz e Enquete no Chat', () => {
    renderWithProviders(
      <MessagesPage
        conversations={CONVERSATIONS}
        currentUser={currentUser}
        users={USERS}
        initialConversationId="grp-design-br"
        onSendMessage={vi.fn()}
        onStartChatWithUser={() => 'convo-1'}
        onCreateGroup={vi.fn()}
        onReactMessage={vi.fn()}
        onVoteChatPoll={vi.fn()}
        onPinMessage={vi.fn()}
        onMarkConversationRead={vi.fn()}
        onNavigate={vi.fn()}
      />
    );

    expect(screen.getAllByText(/Turma Design & Foto BR/i).length).toBeGreaterThan(0);
    expect(screen.getByText(/Fixada:/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Ouvir nota de voz/i })).toBeInTheDocument();
    expect(screen.getByText(/Horário do passeio fotográfico de sábado/i)).toBeInTheDocument();
  });
});
