import React, { useState } from 'react';
import type { Community, User } from '../../../domain/types';
import type { View } from '../../../domain/navigation';
import { CURATED_GALLERY } from '../../../infrastructure/data/seed';
import { Card } from '../../../shared/components/Card';
import { Avatar } from '../../../shared/components/Avatar';
import { PageGuide } from '../../../shared/components/PageGuide';
import { SecurityFields } from '../../../shared/components/SecurityFields';
import { getCsrfToken, sanitizeText, validateSecureForm } from '../../../infrastructure/security/security';
import { useDebounce, useGuardedSubmit } from '../../../application/hooks/requestGuard';
import { getUserVote, getVoteScore, sortTopicsByScore, type VoteDirection } from '../../../domain/rules/communityVoting';

interface CommunityPageProps {
  communities: Community[];
  users: User[];
  currentUser: User;
  initialCommunityId?: string;
  onToggleMembership: (communityId: string) => void;
  onCreateCommunity: (data: { name: string; category: string; description: string; coverImage?: string; isChannel?: boolean }) => void;
  onCreateTopic: (communityId: string, title: string, content: string) => void;
  onReplyTopic: (communityId: string, topicId: string, text: string) => void;
  onVoteTopic?: (communityId: string, topicId: string, vote: VoteDirection) => void;
  onVoteReply?: (communityId: string, topicId: string, replyId: string, vote: VoteDirection) => void;
  onToggleCommunityLive?: (communityId: string, liveTitle?: string) => void;
  onSendCommunityChat?: (communityId: string, text: string) => void;
  onToggleVoiceLounge?: (communityId: string) => void;
  onNavigate: (view: View) => void;
  onSecurityAlert?: (message: string) => void;
}

const CATEGORIES = ['Humor & Cotidiano', 'Arte & Fotografia', 'Tecnologia', 'Esportes & Natureza', 'Música', 'Cultura'];

export const CommunityPage: React.FC<CommunityPageProps> = ({
  communities,
  users,
  currentUser,
  initialCommunityId,
  onToggleMembership,
  onCreateCommunity,
  onCreateTopic,
  onReplyTopic,
  onVoteTopic,
  onVoteReply,
  onToggleCommunityLive,
  onSendCommunityChat,
  onToggleVoiceLounge,
  onNavigate,
  onSecurityAlert,
}) => {
  const [selectedCommunityId, setSelectedCommunityId] = useState<string | null>(initialCommunityId || null);
  const [detailTab, setDetailTab] = useState<'forum' | 'chat' | 'voice'>('forum');
  const [voiceMuted, setVoiceMuted] = useState(false);
  const [commChatDraft, setCommChatDraft] = useState('');
  const [commChatHoneypot, setCommChatHoneypot] = useState('');
  const [filter, setFilter] = useState<'all' | 'mine'>('all');
  const [topicSort, setTopicSort] = useState<'recent' | 'top'>('top');
  const [searchQuery, setSearchQuery] = useState('');
  const debouncedSearch = useDebounce(searchQuery, 250);
  const [showCreateModal, setShowCreateModal] = useState(false);

  // Create community form
  const [newName, setNewName] = useState('');
  const [newCategory, setNewCategory] = useState(CATEGORIES[0]);
  const [newDesc, setNewDesc] = useState('');
  const [newCover, setNewCover] = useState<string>(CURATED_GALLERY[3].url);
  const [newIsChannel, setNewIsChannel] = useState(false);
  const [createHoneypot, setCreateHoneypot] = useState('');

  // Create topic form
  const [showTopicForm, setShowTopicForm] = useState(false);
  const [topicTitle, setTopicTitle] = useState('');
  const [topicContent, setTopicContent] = useState('');
  const [topicHoneypot, setTopicHoneypot] = useState('');

  // Reply inputs per topic
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [replyHoneypot, setReplyHoneypot] = useState('');

  const csrfToken = getCsrfToken();
  const guardedSubmit = useGuardedSubmit(600);

  const selectedCommunity = communities.find((c) => c.id === selectedCommunityId) || null;

  const filteredCommunities = communities.filter((c) => {
    if (filter === 'mine' && !c.memberIds.includes(currentUser.id)) return false;
    if (debouncedSearch.trim()) {
      const q = debouncedSearch.toLowerCase();
      return (
        c.name.toLowerCase().includes(q) ||
        c.category.toLowerCase().includes(q) ||
        c.description.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const handleCreateCommunitySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim() || !newDesc.trim()) return;

    const check = validateSecureForm({
      values: [newName, newDesc, newCategory],
      csrfToken,
      honeypotValue: createHoneypot,
    });
    if (!check.valid) {
      onSecurityAlert?.(check.reason || 'Dados inválidos detectados.');
      return;
    }

    const cleanName = sanitizeText(newName);
    const cleanDesc = sanitizeText(newDesc);
    if (!cleanName || !cleanDesc) return;

    guardedSubmit(
      'create_community',
      `${cleanName}|${cleanDesc}`,
      () => {
        onCreateCommunity({
          name: cleanName,
          category: newCategory,
          description: cleanDesc,
          coverImage: newCover,
          isChannel: newIsChannel,
        });
        setNewName('');
        setNewDesc('');
        setNewIsChannel(false);
        setCreateHoneypot('');
        setShowCreateModal(false);
      },
      () => onSecurityAlert?.('Aguarde um instante antes de enviar novamente.')
    );
  };

  const handleCreateTopicSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCommunity || !topicTitle.trim() || !topicContent.trim()) return;

    const check = validateSecureForm({
      values: [topicTitle, topicContent],
      csrfToken,
      honeypotValue: topicHoneypot,
    });
    if (!check.valid) {
      onSecurityAlert?.(check.reason || 'Conteúdo bloqueado por segurança.');
      return;
    }

    const cleanTitle = sanitizeText(topicTitle);
    const cleanContent = sanitizeText(topicContent);
    if (!cleanTitle || !cleanContent) return;

    guardedSubmit(
      `create_topic_${selectedCommunity.id}`,
      `${cleanTitle}|${cleanContent}`,
      () => {
        onCreateTopic(selectedCommunity.id, cleanTitle, cleanContent);
        setTopicTitle('');
        setTopicContent('');
        setTopicHoneypot('');
        setShowTopicForm(false);
      },
      () => onSecurityAlert?.('Este tópico já foi enviado recentemente.')
    );
  };

  const handleReplySubmit = (e: React.FormEvent, topicId: string) => {
    e.preventDefault();
    if (!selectedCommunity) return;
    const rawText = (replyDrafts[topicId] || '').trim();
    if (!rawText) return;

    const check = validateSecureForm({
      values: [rawText],
      csrfToken,
      honeypotValue: replyHoneypot,
    });
    if (!check.valid) {
      onSecurityAlert?.(check.reason || 'Resposta bloqueada por segurança.');
      return;
    }

    const cleanText = sanitizeText(rawText);
    if (!cleanText) return;

    guardedSubmit(
      `reply_topic_${topicId}`,
      cleanText,
      () => {
        onReplyTopic(selectedCommunity.id, topicId, cleanText);
        setReplyDrafts((prev) => ({ ...prev, [topicId]: '' }));
        setReplyHoneypot('');
      },
      () => onSecurityAlert?.('Resposta duplicada ignorada. Aguarde alguns segundos.')
    );
  };

  const handleCommunityChatSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCommunity || !onSendCommunityChat || !commChatDraft.trim()) return;
    const check = validateSecureForm({
      values: [commChatDraft],
      csrfToken,
      honeypotValue: commChatHoneypot,
    });
    if (!check.valid) {
      onSecurityAlert?.(check.reason || 'Mensagem bloqueada por segurança.');
      return;
    }
    const clean = sanitizeText(commChatDraft);
    if (!clean) return;
    guardedSubmit(
      `comm_chat_${selectedCommunity.id}`,
      clean,
      () => {
        onSendCommunityChat(selectedCommunity.id, clean);
        setCommChatDraft('');
        setCommChatHoneypot('');
      },
      () => onSecurityAlert?.('Mensagem duplicada evitada.')
    );
  };

  // Detail View
  if (selectedCommunity) {
    const isMember = selectedCommunity.memberIds.includes(currentUser.id);
    const owner = users.find((u) => u.id === selectedCommunity.ownerId);
    const members = users.filter((u) => selectedCommunity.memberIds.includes(u.id));

    return (
      <div className="space-y-5">
        <button
          type="button"
          onClick={() => setSelectedCommunityId(null)}
          className="inline-flex items-center gap-2 text-sm font-semibold text-slate-600 dark:text-slate-300 hover:text-blue-600 dark:hover:text-blue-400 transition-colors"
        >
          <i className="fas fa-arrow-left text-xs"></i>
          <span>Voltar para todas as comunidades</span>
        </button>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden transition-colors">
          {selectedCommunity.coverImage && (
            <div className="h-44 relative bg-slate-900">
              <img
                src={selectedCommunity.coverImage}
                alt={selectedCommunity.name}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/10 to-transparent" />
            </div>
          )}

          <div className="p-6">
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <p className="text-xs font-semibold text-blue-600 dark:text-blue-400">{selectedCommunity.category}</p>
                  {selectedCommunity.isChannel && (
                    <span className="px-2 py-0.5 rounded-full bg-sky-100 dark:bg-sky-950/70 text-sky-700 dark:text-sky-300 text-[10px] font-bold">
                      <i className="fas fa-bullhorn mr-1"></i>Canal Telegram
                    </span>
                  )}
                </div>
                <h1 className="text-2xl font-display font-bold text-slate-900 dark:text-slate-100 mt-1">
                  {selectedCommunity.name}
                </h1>
                <p className="text-sm text-slate-600 dark:text-slate-400 mt-2 leading-relaxed">{selectedCommunity.description}</p>
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400 dark:text-slate-500 mt-3">
                  <span className="font-mono tabular-nums">{selectedCommunity.memberIds.length} membros</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">{selectedCommunity.topics.length} tópicos</span>
                  {owner && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>Criada por {owner.name}</span>
                    </>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {selectedCommunity.ownerId === currentUser.id && onToggleCommunityLive && (
                  <button
                    type="button"
                    onClick={() =>
                      onToggleCommunityLive(
                        selectedCommunity.id,
                        `Transmissão ao vivo de ${selectedCommunity.name}`
                      )
                    }
                    className={`px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors ${
                      selectedCommunity.isLive
                        ? 'bg-rose-600 text-white hover:bg-rose-700'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-rose-50 dark:hover:bg-rose-950/40'
                    }`}
                  >
                    <i className="fas fa-tower-broadcast"></i>
                    <span>{selectedCommunity.isLive ? 'Encerrar Live' : 'Iniciar Live'}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onToggleMembership(selectedCommunity.id)}
                  className={`px-4 py-2 rounded-xl text-sm font-semibold whitespace-nowrap shrink-0 transition-colors ${
                    isMember
                      ? 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-rose-50 dark:hover:bg-rose-950/50 hover:text-rose-600 dark:hover:text-rose-400'
                      : 'bg-blue-600 text-white hover:bg-blue-700'
                  }`}
                >
                  {isMember ? 'Sair da Comunidade' : 'Participar'}
                </button>
              </div>
            </div>

            {selectedCommunity.isLive && (
              <div className="mt-4 p-3.5 rounded-xl bg-gradient-to-r from-rose-600/15 via-indigo-600/10 to-blue-600/10 border border-rose-300/60 dark:border-rose-800/60 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="px-2 py-0.5 rounded-full bg-rose-600 text-white text-[10px] font-bold uppercase tracking-wide shrink-0 animate-pulse">
                    AO VIVO
                  </span>
                  <p className="text-xs font-semibold text-slate-800 dark:text-slate-100 truncate">
                    {selectedCommunity.liveTitle || `Transmissão aberta em ${selectedCommunity.name}`}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-[11px] font-mono text-rose-700 dark:text-rose-300">
                    <i className="fas fa-eye mr-1"></i>
                    {Math.max(12, selectedCommunity.memberIds.length * 9)} assistindo
                  </span>
                  <button
                    type="button"
                    onClick={() => onNavigate({ type: 'videos' })}
                    className="px-2.5 py-1 rounded-lg bg-rose-600 text-white text-[11px] font-bold hover:bg-rose-700"
                  >
                    Abrir Sala Ao Vivo
                  </button>
                </div>
              </div>
            )}

            {/* Members Strip */}
            <div className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center gap-2 flex-wrap">
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 mr-1">Membros:</span>
              {members.map((member) => (
                <button
                  type="button"
                  key={member.id}
                  onClick={() => onNavigate({ type: 'profile', userId: member.id })}
                  className="inline-flex items-center gap-1.5 pr-2.5 pl-1 py-1 rounded-full bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
                >
                  <Avatar src={member.avatar} alt={member.name} size="xs" bgClass={member.avatarBg} />
                  <span className="text-xs font-medium text-slate-700 dark:text-slate-200">{member.name.split(' ')[0]}</span>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Canais Internos da Comunidade (Fórum · Chat Discord/Telegram · Sala de Voz Discord) */}
        <div className="inline-flex flex-wrap p-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl gap-1">
          <button
            type="button"
            onClick={() => setDetailTab('forum')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              detailTab === 'forum'
                ? 'bg-slate-900 dark:bg-blue-600 text-white'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <i className="fas fa-comments mr-1.5"></i>Fórum ({selectedCommunity.topics.length})
          </button>
          <button
            type="button"
            onClick={() => setDetailTab('chat')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              detailTab === 'chat'
                ? 'bg-indigo-600 text-white'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <i className="fas fa-hashtag mr-1.5"></i>Canal de Chat ({(selectedCommunity.communityChat || []).length})
          </button>
          <button
            type="button"
            onClick={() => setDetailTab('voice')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              detailTab === 'voice'
                ? 'bg-emerald-600 text-white'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <i className="fas fa-volume-high mr-1.5"></i>Sala de Voz ({(selectedCommunity.voiceParticipantIds || []).length})
          </button>
        </div>

        {detailTab === 'chat' && (
          <Card className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-display font-bold text-slate-900 dark:text-slate-100">
                  # chat-geral · {selectedCommunity.name}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Conversa contínua da comunidade (estilo Discord / Canal Telegram).
                </p>
              </div>
            </div>

            <div className="space-y-2.5 max-h-80 overflow-y-auto p-3 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-100 dark:border-slate-800">
              {(selectedCommunity.communityChat || []).length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400 text-center py-6">
                  Nenhuma mensagem no canal ainda. Diga olá para os membros!
                </p>
              ) : (
                (selectedCommunity.communityChat || []).map((msg) => {
                  const mAuthor = users.find((u) => u.id === msg.authorId);
                  return (
                    <div key={msg.id} className="flex items-start gap-2.5">
                      <Avatar src={mAuthor?.avatar} alt={mAuthor?.name || 'Membro'} size="xs" bgClass={mAuthor?.avatarBg} />
                      <div className="flex-1 min-w-0 bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 rounded-xl px-3 py-2">
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="text-xs font-bold text-slate-900 dark:text-slate-100">
                            {mAuthor?.name || 'Membro'}
                          </span>
                          <span className="text-[10px] font-mono text-slate-400">{msg.timestamp}</span>
                        </div>
                        <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 mt-0.5">{msg.text}</p>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {isMember && onSendCommunityChat ? (
              <form onSubmit={handleCommunityChatSubmit} autoComplete="off" className="flex gap-2 relative">
                <SecurityFields csrfToken={csrfToken} honeypot={commChatHoneypot} onHoneypotChange={setCommChatHoneypot} />
                <input
                  type="text"
                  autoComplete="off"
                  maxLength={500}
                  value={commChatDraft}
                  onChange={(e) => setCommChatDraft(e.target.value)}
                  placeholder="Enviar mensagem no canal da comunidade..."
                  className="flex-1 bg-slate-100 dark:bg-slate-800 rounded-xl px-3.5 py-2 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                />
                <button
                  type="submit"
                  disabled={!commChatDraft.trim()}
                  className="btn-brand px-4 py-2 text-xs disabled:opacity-40"
                >
                  Enviar
                </button>
              </form>
            ) : (
              <p className="text-xs text-slate-400">Participe da comunidade para conversar no canal.</p>
            )}
          </Card>
        )}

        {detailTab === 'voice' && (
          <Card className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-display font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                  <i className="fas fa-headphones text-emerald-500"></i>
                  <span>Sala de Voz (Discord Voice Lounge)</span>
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Conecte-se em tempo real para bate-papo de áudio com os membros da comunidade.
                </p>
              </div>
              <div className="flex items-center gap-2">
                {(selectedCommunity.voiceParticipantIds || []).includes(currentUser.id) && (
                  <button
                    type="button"
                    onClick={() => setVoiceMuted((prev) => !prev)}
                    className={`px-3 py-2 rounded-xl text-xs font-semibold ${
                      voiceMuted
                        ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200'
                    }`}
                  >
                    <i className={`fas ${voiceMuted ? 'fa-microphone-slash' : 'fa-microphone'} mr-1.5`}></i>
                    {voiceMuted ? 'Microfone Mudo' : 'Microfone Ativo'}
                  </button>
                )}
                {onToggleVoiceLounge && (
                  <button
                    type="button"
                    onClick={() => onToggleVoiceLounge(selectedCommunity.id)}
                    className={`px-4 py-2 rounded-xl text-xs font-bold transition-colors ${
                      (selectedCommunity.voiceParticipantIds || []).includes(currentUser.id)
                        ? 'bg-rose-600 text-white hover:bg-rose-700'
                        : 'bg-emerald-600 text-white hover:bg-emerald-700'
                    }`}
                  >
                    <i className={`fas ${(selectedCommunity.voiceParticipantIds || []).includes(currentUser.id) ? 'fa-phone-slash' : 'fa-headset'} mr-1.5`}></i>
                    {(selectedCommunity.voiceParticipantIds || []).includes(currentUser.id)
                      ? 'Sair da Sala de Voz'
                      : 'Entrar na Sala de Voz'}
                  </button>
                )}
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-3">
              {(selectedCommunity.voiceParticipantIds || []).length === 0 ? (
                <p className="sm:col-span-2 text-xs text-slate-500 dark:text-slate-400 text-center py-6 bg-slate-50 dark:bg-slate-800/50 rounded-xl">
                  Ninguém na sala de voz no momento. Clique em "Entrar na Sala de Voz" para iniciar!
                </p>
              ) : (
                (selectedCommunity.voiceParticipantIds || []).map((pid) => {
                  const pUser = users.find((u) => u.id === pid);
                  if (!pUser) return null;
                  const isMeMuted = pid === currentUser.id && voiceMuted;
                  return (
                    <div
                      key={pid}
                      className="p-3 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/70 flex items-center justify-between gap-2"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className={`rounded-full p-0.5 ${isMeMuted ? '' : 'ring-2 ring-emerald-500 animate-pulse'}`}>
                          <Avatar src={pUser.avatar} alt={pUser.name} size="sm" bgClass={pUser.avatarBg} />
                        </span>
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">{pUser.name}</p>
                          <p className="text-[11px] text-emerald-700 dark:text-emerald-300">
                            {isMeMuted ? 'Microfone silenciado' : 'Falando na sala'}
                          </p>
                        </div>
                      </div>
                      <i className={`fas ${isMeMuted ? 'fa-microphone-slash text-amber-500' : 'fa-volume-high text-emerald-600'} text-xs`}></i>
                    </div>
                  );
                })
              )}
            </div>
          </Card>
        )}

        {/* Forum Header & New Topic */}
        {detailTab === 'forum' && (
        <Card>
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg font-display font-bold text-slate-900 dark:text-slate-100">Fórum de Discussões</h2>
              <div className="inline-flex p-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-[11px]">
                <button
                  type="button"
                  onClick={() => setTopicSort('top')}
                  className={`px-2.5 py-1 rounded-md font-semibold transition-colors ${
                    topicSort === 'top'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  Em Alta
                </button>
                <button
                  type="button"
                  onClick={() => setTopicSort('recent')}
                  className={`px-2.5 py-1 rounded-md font-semibold transition-colors ${
                    topicSort === 'recent'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  Recentes
                </button>
              </div>
            </div>
            {isMember ? (
              <button
                type="button"
                onClick={() => setShowTopicForm((prev) => !prev)}
                className="btn-brand px-3.5 py-2 text-xs"
              >
                <i className="fas fa-plus mr-1.5"></i>Novo Tópico
              </button>
            ) : (
              <span className="text-xs text-slate-400 dark:text-slate-500">Participe para criar tópicos e responder</span>
            )}
          </div>

          {showTopicForm && isMember && (
            <form
              onSubmit={handleCreateTopicSubmit}
              autoComplete="off"
              className="mb-6 p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-3 animate-fade-in relative"
            >
              <SecurityFields csrfToken={csrfToken} honeypot={topicHoneypot} onHoneypotChange={setTopicHoneypot} />
              <input
                type="text"
                autoComplete="off"
                value={topicTitle}
                onChange={(e) => setTopicTitle(e.target.value)}
                placeholder="Título do tópico (ex: Qual lente 50mm vocês recomendam?)"
                maxLength={140}
                className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 placeholder-slate-400 rounded-xl px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              <textarea
                autoComplete="off"
                value={topicContent}
                onChange={(e) => setTopicContent(e.target.value)}
                placeholder="Escreva sua mensagem para a comunidade..."
                rows={3}
                maxLength={1500}
                className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 placeholder-slate-400 rounded-xl px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowTopicForm(false)}
                  className="px-3.5 py-1.5 rounded-lg bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={!topicTitle.trim() || !topicContent.trim()}
                  className="px-4 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 disabled:opacity-40"
                >
                  Publicar Tópico
                </button>
              </div>
            </form>
          )}

          {selectedCommunity.topics.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-slate-400 py-6 text-center">
              Nenhum tópico criado ainda. Inicie a primeira conversa!
            </p>
          ) : (
            <div className="space-y-5 divide-y divide-slate-100 dark:divide-slate-800">
              {(topicSort === 'top' ? sortTopicsByScore(selectedCommunity.topics) : selectedCommunity.topics).map((topic) => {
                const topicAuthor = users.find((u) => u.id === topic.authorId);
                const topicScore = getVoteScore(topic.upvotes, topic.downvotes);
                const myTopicVote = getUserVote(topic.upvotes, topic.downvotes, currentUser.id);
                return (
                  <div key={topic.id} className="pt-5 first:pt-0">
                    <div className="flex items-start gap-3">
                      {onVoteTopic && (
                        <div className="flex flex-col items-center gap-0.5 px-1.5 py-1 rounded-xl bg-slate-100/90 dark:bg-slate-800/80 shrink-0">
                          <button
                            type="button"
                            onClick={() => onVoteTopic(selectedCommunity.id, topic.id, 1)}
                            aria-label="Votar positivo no tópico"
                            className={`w-6 h-6 rounded-md flex items-center justify-center text-xs transition-colors ${
                              myTopicVote === 1
                                ? 'text-orange-600 dark:text-orange-400 bg-orange-100 dark:bg-orange-950/60'
                                : 'text-slate-500 hover:text-orange-600'
                            }`}
                          >
                            <i className="fas fa-chevron-up"></i>
                          </button>
                          <span className="text-xs font-mono font-bold tabular-nums text-slate-800 dark:text-slate-100">
                            {topicScore}
                          </span>
                          <button
                            type="button"
                            onClick={() => onVoteTopic(selectedCommunity.id, topic.id, -1)}
                            aria-label="Votar negativo no tópico"
                            className={`w-6 h-6 rounded-md flex items-center justify-center text-xs transition-colors ${
                              myTopicVote === -1
                                ? 'text-blue-600 dark:text-blue-400 bg-blue-100 dark:bg-blue-950/60'
                                : 'text-slate-500 hover:text-blue-600'
                            }`}
                          >
                            <i className="fas fa-chevron-down"></i>
                          </button>
                        </div>
                      )}
                      {topicAuthor && (
                        <button
                          type="button"
                          onClick={() => onNavigate({ type: 'profile', userId: topicAuthor.id })}
                          className="shrink-0 mt-0.5"
                        >
                          <Avatar src={topicAuthor.avatar} alt={topicAuthor.name} size="sm" bgClass={topicAuthor.avatarBg} />
                        </button>
                      )}
                      <div className="flex-1 min-w-0">
                        <h3 className="font-display font-bold text-slate-900 dark:text-slate-100 text-base">{topic.title}</h3>
                        <div className="flex items-center gap-2 text-xs text-slate-400 dark:text-slate-500 mt-0.5">
                          <span className="font-semibold text-slate-600 dark:text-slate-300">{topicAuthor?.name || 'Membro'}</span>
                          <span aria-hidden="true">·</span>
                          <span>{topic.timestamp}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">{topic.replies.length} respostas</span>
                        </div>
                        <p className="text-sm text-slate-700 dark:text-slate-300 mt-2 leading-relaxed">{topic.content}</p>

                        {/* Replies */}
                        {topic.replies.length > 0 && (
                          <div className="mt-3 space-y-2.5 pl-4 border-l border-slate-200 dark:border-slate-700">
                            {topic.replies.map((reply) => {
                              const replyAuthor = users.find((u) => u.id === reply.authorId);
                              const replyScore = getVoteScore(reply.upvotes, reply.downvotes);
                              const myReplyVote = getUserVote(reply.upvotes, reply.downvotes, currentUser.id);
                              return (
                                <div key={reply.id} className="bg-slate-50 dark:bg-slate-800/70 rounded-xl p-3">
                                  <div className="flex items-center justify-between gap-2">
                                    <button
                                      type="button"
                                      onClick={() => replyAuthor && onNavigate({ type: 'profile', userId: replyAuthor.id })}
                                      className="text-xs font-bold text-slate-900 dark:text-slate-100 hover:underline"
                                    >
                                      {replyAuthor?.name || 'Membro'}
                                    </button>
                                    <div className="flex items-center gap-2">
                                      {onVoteReply && (
                                        <span className="inline-flex items-center gap-1 text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                                          <button
                                            type="button"
                                            onClick={() => onVoteReply(selectedCommunity.id, topic.id, reply.id, 1)}
                                            aria-label="Votar positivo na resposta"
                                            className={myReplyVote === 1 ? 'text-orange-600 dark:text-orange-400' : 'hover:text-orange-600'}
                                          >
                                            <i className="fas fa-arrow-up"></i>
                                          </button>
                                          <span>{replyScore}</span>
                                          <button
                                            type="button"
                                            onClick={() => onVoteReply(selectedCommunity.id, topic.id, reply.id, -1)}
                                            aria-label="Votar negativo na resposta"
                                            className={myReplyVote === -1 ? 'text-blue-600 dark:text-blue-400' : 'hover:text-blue-600'}
                                          >
                                            <i className="fas fa-arrow-down"></i>
                                          </button>
                                        </span>
                                      )}
                                      <span className="text-[11px] text-slate-400 dark:text-slate-500">{reply.timestamp}</span>
                                    </div>
                                  </div>
                                  <p className="text-sm text-slate-700 dark:text-slate-300 mt-1">{reply.text}</p>
                                </div>
                              );
                            })}
                          </div>
                        )}

                        {/* Reply input */}
                        {isMember && (
                          <form
                            onSubmit={(e) => handleReplySubmit(e, topic.id)}
                            autoComplete="off"
                            className="mt-3 flex gap-2 relative"
                          >
                            <SecurityFields csrfToken={csrfToken} honeypot={replyHoneypot} onHoneypotChange={setReplyHoneypot} />
                            <input
                              type="text"
                              autoComplete="off"
                              value={replyDrafts[topic.id] || ''}
                              onChange={(e) =>
                                setReplyDrafts((prev) => ({ ...prev, [topic.id]: e.target.value }))
                              }
                              placeholder="Responder neste tópico..."
                              maxLength={600}
                              className="flex-1 bg-slate-100 dark:bg-slate-800 rounded-xl px-3.5 py-2 text-xs text-slate-800 dark:text-slate-100 placeholder-slate-400 focus:bg-white dark:focus:bg-slate-900 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-400 border border-transparent focus:outline-none"
                            />
                            <button
                              type="submit"
                              disabled={!(replyDrafts[topic.id] || '').trim()}
                              className="px-3.5 py-2 rounded-xl bg-slate-900 dark:bg-blue-600 text-white text-xs font-semibold hover:bg-slate-800 dark:hover:bg-blue-700 disabled:opacity-40"
                            >
                              Responder
                            </button>
                          </form>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Card>
        )}
      </div>
    );
  }

  // Directory View
  return (
    <div className="space-y-5">
      <PageGuide
        title="Como usar as Comunidades"
        description="Explore grupos por interesse, participe das discussões no fórum e crie sua própria comunidade."
        example="Filtre por 'Fotografia' ou clique em 'Criar Comunidade' para abrir um espaço de debates."
        tips={[
          'A busca utiliza espera inteligente (debounce) para filtrar resultados enquanto você digita.',
          'Entre em uma comunidade para liberar a criação de novos tópicos e respostas no fórum.',
          'Todos os formulários validam conteúdo automaticamente contra códigos maliciosos.',
        ]}
      />

      <Card>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-display font-bold text-slate-900 dark:text-slate-100">Comunidades</h1>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
              Grupos temáticos com fóruns reais de discussão — o melhor espírito do Orkut.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowCreateModal(true)}
            className="btn-brand text-sm px-4 py-2.5 whitespace-nowrap shrink-0"
          >
            <i className="fas fa-plus mr-2"></i>Criar Comunidade
          </button>
        </div>

        <div className="mt-5 flex flex-col sm:flex-row gap-3">
          <div className="inline-flex p-1 bg-slate-100 dark:bg-slate-800 rounded-xl shrink-0">
            <button
              type="button"
              onClick={() => setFilter('all')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                filter === 'all'
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              Explorar ({communities.length})
            </button>
            <button
              type="button"
              onClick={() => setFilter('mine')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                filter === 'mine'
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              Minhas ({communities.filter((c) => c.memberIds.includes(currentUser.id)).length})
            </button>
          </div>

          <div className="flex-1 flex items-center bg-slate-100 dark:bg-slate-800 rounded-xl px-3.5 py-2">
            <i className="fas fa-search text-slate-400 text-xs"></i>
            <input
              type="text"
              autoComplete="off"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filtrar comunidades por nome ou assunto..."
              className="bg-transparent ml-2 text-sm text-slate-800 dark:text-slate-100 placeholder-slate-400 focus:outline-none w-full"
            />
          </div>
        </div>
      </Card>

      {filteredCommunities.length === 0 ? (
        <Card className="text-center py-12">
          <i className="fas fa-users text-3xl text-slate-300 dark:text-slate-600 mb-3"></i>
          <p className="font-semibold text-slate-700 dark:text-slate-200">Nenhuma comunidade encontrada.</p>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">Tente outro termo de busca ou crie uma comunidade nova.</p>
        </Card>
      ) : (
        <div className="grid sm:grid-cols-2 gap-4">
          {filteredCommunities.map((comm) => {
            const isMember = comm.memberIds.includes(currentUser.id);
            return (
              <div
                key={comm.id}
                className="surface-card surface-card-hover overflow-hidden flex flex-col"
              >
                <button
                  type="button"
                  onClick={() => setSelectedCommunityId(comm.id)}
                  className="h-32 w-full bg-slate-900 relative overflow-hidden text-left group"
                >
                  {comm.coverImage && (
                    <img
                      src={comm.coverImage}
                      alt={comm.name}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent" />
                  {comm.isLive && (
                    <span className="absolute top-2.5 right-2.5 px-2 py-0.5 rounded-full bg-rose-600 text-white text-[10px] font-bold uppercase tracking-wide shadow">
                      <i className="fas fa-circle text-[7px] mr-1 align-middle"></i>AO VIVO
                    </span>
                  )}
                  {comm.isChannel && !comm.isLive && (
                    <span className="absolute top-2.5 right-2.5 px-2 py-0.5 rounded-full bg-sky-600 text-white text-[10px] font-bold uppercase tracking-wide shadow">
                      <i className="fas fa-bullhorn text-[9px] mr-1"></i>Canal
                    </span>
                  )}
                  <div className="absolute bottom-3 left-4 right-4">
                    <p className="text-[11px] font-medium text-white/80">{comm.category}</p>
                    <h3 className="text-base font-display font-bold text-white leading-snug truncate">
                      {comm.name}
                    </h3>
                  </div>
                </button>

                <div className="p-4 flex-1 flex flex-col justify-between gap-4">
                  <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed line-clamp-2">{comm.description}</p>

                  <div className="flex items-center justify-between gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                    <span className="text-xs text-slate-400 dark:text-slate-500 font-mono tabular-nums">
                      {comm.memberIds.length} membros · {comm.topics.length} tópicos
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setSelectedCommunityId(comm.id)}
                        className="px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold transition-colors"
                      >
                        Abrir
                      </button>
                      <button
                        type="button"
                        onClick={() => onToggleMembership(comm.id)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                          isMember
                            ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 hover:bg-rose-50 dark:hover:bg-rose-950/60 hover:text-rose-600 dark:hover:text-rose-400'
                            : 'bg-blue-600 text-white hover:bg-blue-700'
                        }`}
                      >
                        {isMember ? 'Membro' : 'Entrar'}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create Community Modal */}
      {showCreateModal && (
        <div
          className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm z-50 flex items-center justify-center p-4"
          onClick={() => setShowCreateModal(false)}
        >
          <Card className="w-full max-w-md animate-fade-in">
            <div onClick={(e) => e.stopPropagation()}>
              <div className="flex justify-between items-center mb-5">
                <h2 className="text-xl font-display font-bold text-slate-900 dark:text-slate-100">Nova Comunidade</h2>
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1"
                  aria-label="Fechar"
                >
                  <i className="fas fa-times"></i>
                </button>
              </div>
              <form onSubmit={handleCreateCommunitySubmit} autoComplete="off" className="space-y-4 relative">
                <SecurityFields csrfToken={csrfToken} honeypot={createHoneypot} onHoneypotChange={setCreateHoneypot} />
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">Nome</label>
                  <input
                    type="text"
                    autoComplete="off"
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder="Ex: Amantes de Café Especial"
                    maxLength={80}
                    className="w-full border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">Categoria</label>
                  <select
                    autoComplete="off"
                    value={newCategory}
                    onChange={(e) => setNewCategory(e.target.value)}
                    className="w-full border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2.5 text-sm bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    {CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">Descrição</label>
                  <textarea
                    autoComplete="off"
                    value={newDesc}
                    onChange={(e) => setNewDesc(e.target.value)}
                    rows={3}
                    maxLength={350}
                    placeholder="Sobre o que esta comunidade conversa?"
                    className="w-full border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">Capa</label>
                  <div className="grid grid-cols-3 gap-2">
                    {CURATED_GALLERY.slice(0, 6).map((item) => (
                      <button
                        type="button"
                        key={item.url}
                        onClick={() => setNewCover(item.url)}
                        className={`h-14 rounded-lg overflow-hidden border-2 ${
                          newCover === item.url ? 'border-blue-600' : 'border-transparent'
                        }`}
                      >
                        <img src={item.url} alt={item.label} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                      </button>
                    ))}
                  </div>
                </div>
                <label className="inline-flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={newIsChannel}
                    onChange={(e) => setNewIsChannel(e.target.checked)}
                    className="w-4 h-4 rounded accent-blue-600"
                  />
                  <span>Configurar como Canal de Transmissão (Telegram)</span>
                </label>
                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowCreateModal(false)}
                    className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-sm font-semibold hover:bg-slate-200 dark:hover:bg-slate-700"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={!newName.trim() || !newDesc.trim()}
                    className="px-5 py-2 rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 disabled:opacity-40"
                  >
                    Criar
                  </button>
                </div>
              </form>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
};
