import type {
  Community,
  CommunityEvent,
  CommunityNote,
  Conversation,
  LocalWhisper,
  Message,
  Post,
  PostMood,
  PostPhotoFilter,
} from '../types.ts';
import { sanitizeText } from '../../infrastructure/security/security.ts';

export const POST_MOODS: { id: PostMood; emoji: string; label: string }[] = [
  { id: 'café', emoji: '☕', label: 'Tomando café' },
  { id: 'codando', emoji: '💻', label: 'Codando' },
  { id: 'ouvindo', emoji: '🎧', label: 'Ouvindo música' },
  { id: 'fotografando', emoji: '📸', label: 'Fotografando' },
  { id: 'pensando', emoji: '💭', label: 'Pensando' },
  { id: 'celebrando', emoji: '🎉', label: 'Celebrando' },
  { id: 'lançando', emoji: '🚀', label: 'Lançando projeto' },
];

export const PHOTO_FILTERS: { id: PostPhotoFilter; label: string; cssClass: string }[] = [
  { id: 'original', label: 'Original', cssClass: '' },
  { id: 'vintage', label: 'Vintage 35mm', cssClass: 'sepia-[.35] contrast-110 brightness-95 saturate-110' },
  { id: 'bw', label: 'P&B Editorial', cssClass: 'grayscale contrast-125' },
  { id: 'sunset', label: 'Pôr do Sol', cssClass: 'saturate-150 contrast-105 hue-rotate-[-8deg]' },
  { id: 'polaroid', label: 'Polaroid Frio', cssClass: 'contrast-95 brightness-105 saturate-90 hue-rotate-[6deg]' },
];

export function getPhotoFilterCss(filter?: PostPhotoFilter): string {
  return PHOTO_FILTERS.find((f) => f.id === filter)?.cssClass || '';
}

export function getPostMoodMeta(mood?: PostMood) {
  return POST_MOODS.find((m) => m.id === mood);
}

/** Adiciona uma Nota da Comunidade (estilo X / Twitter) em uma publicação. */
export function addCommunityNote(
  posts: Post[],
  postId: string,
  authorId: string,
  rawText: string
): Post[] {
  const cleanText = sanitizeText(rawText).slice(0, 320);
  if (!cleanText) return posts;
  const note: CommunityNote = {
    id: `note-${Date.now()}`,
    authorId,
    text: cleanText,
    timestamp: 'Agora mesmo',
    helpfulVotes: [authorId],
    notHelpfulVotes: [],
  };
  return posts.map((p) =>
    p.id === postId
      ? { ...p, communityNotes: [...(p.communityNotes || []), note] }
      : p
  );
}

/** Vota se uma Nota da Comunidade é útil ou não útil. */
export function voteCommunityNote(
  posts: Post[],
  postId: string,
  noteId: string,
  userId: string,
  helpful: boolean
): Post[] {
  return posts.map((p) => {
    if (p.id !== postId || !p.communityNotes) return p;
    return {
      ...p,
      communityNotes: p.communityNotes.map((note) => {
        if (note.id !== noteId) return note;
        const withoutHelpful = note.helpfulVotes.filter((id) => id !== userId);
        const withoutNotHelpful = note.notHelpfulVotes.filter((id) => id !== userId);
        if (helpful) {
          const already = note.helpfulVotes.includes(userId);
          return {
            ...note,
            helpfulVotes: already ? withoutHelpful : [...withoutHelpful, userId],
            notHelpfulVotes: withoutNotHelpful,
          };
        }
        const alreadyNot = note.notHelpfulVotes.includes(userId);
        return {
          ...note,
          helpfulVotes: withoutHelpful,
          notHelpfulVotes: alreadyNot ? withoutNotHelpful : [...withoutNotHelpful, userId],
        };
      }),
    };
  });
}

/** Alterna RSVP em um Evento Comunitário (Facebook / Path / Classmates). */
export function toggleEventRsvp(
  events: CommunityEvent[],
  eventId: string,
  userId: string,
  choice: 'going' | 'interested'
): CommunityEvent[] {
  return events.map((ev) => {
    if (ev.id !== eventId) return ev;
    const withoutGoing = ev.goingIds.filter((id) => id !== userId);
    const withoutInterested = ev.interestedIds.filter((id) => id !== userId);

    if (choice === 'going') {
      const wasGoing = ev.goingIds.includes(userId);
      return {
        ...ev,
        goingIds: wasGoing ? withoutGoing : [...withoutGoing, userId],
        interestedIds: withoutInterested,
      };
    }

    const wasInterested = ev.interestedIds.includes(userId);
    return {
      ...ev,
      goingIds: withoutGoing,
      interestedIds: wasInterested ? withoutInterested : [...withoutInterested, userId],
    };
  });
}

/** Cria um novo Sussurro Anônimo Local (estilo Yik Yak, 2013). */
export function createLocalWhisper(
  whispers: LocalWhisper[],
  params: { city: string; text: string; topicTag?: string }
): LocalWhisper[] {
  const cleanCity = sanitizeText(params.city).slice(0, 60) || 'Nacional';
  const cleanText = sanitizeText(params.text).slice(0, 280);
  const cleanTag = params.topicTag ? sanitizeText(params.topicTag).replace(/^#/, '').slice(0, 24) : undefined;
  if (!cleanText) return whispers;

  const created: LocalWhisper = {
    id: `whisp-${Date.now()}`,
    city: cleanCity,
    text: cleanText,
    topicTag: cleanTag || undefined,
    timestamp: 'Agora mesmo',
    upvotes: [],
    downvotes: [],
    replies: [],
  };
  return [created, ...whispers];
}

/** Vota em um Sussurro Local (+/-) e adiciona resposta anônima. */
export function voteLocalWhisper(
  whispers: LocalWhisper[],
  whisperId: string,
  userId: string,
  direction: 1 | -1
): LocalWhisper[] {
  return whispers.map((w) => {
    if (w.id !== whisperId) return w;
    const up = w.upvotes.filter((id) => id !== userId);
    const down = w.downvotes.filter((id) => id !== userId);
    if (direction === 1) {
      const already = w.upvotes.includes(userId);
      return { ...w, upvotes: already ? up : [...up, userId], downvotes: down };
    }
    const already = w.downvotes.includes(userId);
    return { ...w, upvotes: up, downvotes: already ? down : [...down, userId] };
  });
}

export function replyLocalWhisper(
  whispers: LocalWhisper[],
  whisperId: string,
  rawText: string
): LocalWhisper[] {
  const cleanText = sanitizeText(rawText).slice(0, 220);
  if (!cleanText) return whispers;
  return whispers.map((w) =>
    w.id === whisperId
      ? {
          ...w,
          replies: [
            ...w.replies,
            { id: `wrep-${Date.now()}`, text: cleanText, timestamp: 'Agora mesmo' },
          ],
        }
      : w
  );
}

/** Oculta automaticamente sussurros com saldo <= -3 (moderação comunitária Yik Yak). */
export function filterVisibleWhispers(whispers: LocalWhisper[], cityFilter = 'Todas'): LocalWhisper[] {
  return whispers.filter((w) => {
    const score = w.upvotes.length - w.downvotes.length;
    if (score <= -3) return false;
    if (cityFilter !== 'Todas' && w.city.toLowerCase() !== cityFilter.toLowerCase()) {
      return false;
    }
    return true;
  });
}

/** Entra ou sai da Sala de Voz de uma Comunidade (Discord Voice Lounge). */
export function toggleCommunityVoiceLounge(
  communities: Community[],
  communityId: string,
  userId: string
): Community[] {
  return communities.map((c) => {
    if (c.id !== communityId) return c;
    const current = c.voiceParticipantIds || [];
    const active = current.includes(userId);
    return {
      ...c,
      voiceParticipantIds: active
        ? current.filter((id) => id !== userId)
        : [...current, userId],
    };
  });
}

/** Adiciona mensagem ao Chat em tempo real da Comunidade (Discord / Telegram). */
export function addCommunityChatMessage(
  communities: Community[],
  communityId: string,
  authorId: string,
  rawText: string
): Community[] {
  const cleanText = sanitizeText(rawText).slice(0, 500);
  if (!cleanText) return communities;
  const nowLabel = new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  return communities.map((c) =>
    c.id === communityId
      ? {
          ...c,
          communityChat: [
            ...(c.communityChat || []),
            {
              id: `cchat-${Date.now()}`,
              authorId,
              text: cleanText,
              timestamp: nowLabel,
              reactions: {},
            },
          ],
        }
      : c
  );
}

/** Alterna reação rápida em mensagem do chat privado ou grupo (WhatsApp / Messenger). */
export function toggleChatMessageReaction(
  conversations: Conversation[],
  conversationId: string,
  messageId: string,
  userId: string,
  emoji: string
): Conversation[] {
  return conversations.map((c) => {
    if (c.id !== conversationId) return c;
    return {
      ...c,
      messages: c.messages.map((m) => {
        if (m.id !== messageId) return m;
        const reactions = { ...(m.reactions || {}) };
        const usersForEmoji = reactions[emoji] || [];
        const hasReacted = usersForEmoji.includes(userId);
        const nextList = hasReacted
          ? usersForEmoji.filter((id) => id !== userId)
          : [...usersForEmoji, userId];
        if (nextList.length === 0) {
          delete reactions[emoji];
        } else {
          reactions[emoji] = nextList;
        }
        return { ...m, reactions };
      }),
    };
  });
}

/** Vota em enquete enviada dentro do chat em grupo ou 1:1 (WhatsApp / Telegram). */
export function voteChatMessagePoll(
  conversations: Conversation[],
  conversationId: string,
  messageId: string,
  optionId: string,
  userId: string
): Conversation[] {
  return conversations.map((c) => {
    if (c.id !== conversationId) return c;
    return {
      ...c,
      messages: c.messages.map((m) => {
        if (m.id !== messageId || !m.poll) return m;
        return {
          ...m,
          poll: {
            ...m.poll,
            options: m.poll.options.map((opt) => {
              const withoutUser = opt.votes.filter((id) => id !== userId);
              return opt.id === optionId
                ? { ...opt, votes: [...withoutUser, userId] }
                : { ...opt, votes: withoutUser };
            }),
          },
        };
      }),
    };
  });
}

/** Cria conversa em grupo (WhatsApp / Telegram / QQ) validando participantes mínimos. */
export function createGroupConversation(params: {
  groupName: string;
  creatorId: string;
  memberIds: string[];
}): Conversation | null {
  const cleanName = sanitizeText(params.groupName).slice(0, 60);
  const participants = Array.from(new Set([params.creatorId, ...params.memberIds]));
  if (!cleanName || participants.length < 3) return null;

  const welcomeMsg: Message = {
    id: `msg-${Date.now()}`,
    senderId: params.creatorId,
    text: `Grupo "${cleanName}" criado! Bem-vindos à conversa em equipe.`,
    timestamp: new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }),
    readBy: [params.creatorId],
  };

  return {
    id: `grp-${Date.now()}`,
    isGroup: true,
    groupName: cleanName,
    groupAvatarBg: 'from-indigo-600 to-cyan-600',
    participantIds: participants,
    messages: [welcomeMsg],
    unreadCount: 0,
  };
}

/** Calcula cota individual para divisão de conta no chat (WeChat Pay / PIX Split). */
export function splitBillPerParticipant(rawAmount: string, participantCount: number): string | null {
  if (participantCount < 2) return null;
  const cleaned = rawAmount.trim().replace(/^R\$\s*/i, '').replace(',', '.');
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) return null;
  const total = Number.parseFloat(cleaned);
  if (!Number.isFinite(total) || total <= 0 || total > 50000) return null;
  const share = total / participantCount;
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(share);
}

export const TRENDING_SHORT_AUDIO_TRACKS = [
  'Bossa Lo-Fi · Lucas Ferreira',
  'Synth Pulse · Beat Comunitário',
  'Brisa do Sul · Áudio Original',
  'Ritmo 6s · Vine Classic Beat',
  'Chuva na Janela · Lo-Fi BR',
] as const;
