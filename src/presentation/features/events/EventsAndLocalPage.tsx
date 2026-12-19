import React, { useState } from 'react';
import type { CommunityEvent, LocalWhisper, User } from '../../../domain/types';
import type { View } from '../../../domain/navigation';
import { CURATED_GALLERY } from '../../../infrastructure/data/seed';
import { Card } from '../../../shared/components/Card';
import { Avatar } from '../../../shared/components/Avatar';
import { PageGuide } from '../../../shared/components/PageGuide';
import { SecurityFields } from '../../../shared/components/SecurityFields';
import { getCsrfToken, sanitizeText, validateSecureForm } from '../../../infrastructure/security/security';
import { CommunityEventSchema, LocalWhisperSchema } from '../../../domain/schemas/socialSchemas';
import { filterVisibleWhispers } from '../../../domain/rules/socialExpansion';
import { useGuardedSubmit } from '../../../application/hooks/requestGuard';

interface EventsAndLocalPageProps {
  events: CommunityEvent[];
  whispers: LocalWhisper[];
  users: User[];
  currentUser: User;
  onToggleRsvp: (eventId: string, choice: 'going' | 'interested') => void;
  onCreateEvent: (data: Omit<CommunityEvent, 'id' | 'organizerId' | 'goingIds' | 'interestedIds' | 'timestamp'>) => void;
  onCreateWhisper: (data: { city: string; text: string; topicTag?: string }) => void;
  onVoteWhisper: (whisperId: string, direction: 1 | -1) => void;
  onReplyWhisper: (whisperId: string, text: string) => void;
  onNavigate: (view: View) => void;
  onSecurityAlert?: (msg: string) => void;
}

const CITY_FILTERS = ['Todas', 'Florianópolis, SC', 'São Paulo, SP', 'Rio de Janeiro, RJ', 'Curitiba, PR'];
const EVENT_CATEGORIES: CommunityEvent['category'][] = [
  'Encontro',
  'Workshop',
  'Live & Talk',
  'Reencontro de Turma',
  'Cultural',
];

export const EventsAndLocalPage: React.FC<EventsAndLocalPageProps> = ({
  events,
  whispers,
  users,
  currentUser,
  onToggleRsvp,
  onCreateEvent,
  onCreateWhisper,
  onVoteWhisper,
  onReplyWhisper,
  onNavigate,
  onSecurityAlert,
}) => {
  const [activeTab, setActiveTab] = useState<'events' | 'local'>('events');
  const [modalityFilter, setModalityFilter] = useState<'Todos' | 'Presencial' | 'Online'>('Todos');
  const [showEventModal, setShowEventModal] = useState(false);

  // Form Novo Evento
  const [evTitle, setEvTitle] = useState('');
  const [evDesc, setEvDesc] = useState('');
  const [evDate, setEvDate] = useState('Sábado · 10 Jan');
  const [evTime, setEvTime] = useState('18:00');
  const [evLocation, setEvLocation] = useState(currentUser.location || 'Online · SocialSphere');
  const [evModality, setEvModality] = useState<CommunityEvent['modality']>('Presencial');
  const [evCategory, setEvCategory] = useState<CommunityEvent['category']>('Encontro');
  const [evHoneypot, setEvHoneypot] = useState('');

  // Mural Local (Yik Yak)
  const [cityFilter, setCityFilter] = useState('Todas');
  const [whisperCity, setWhisperCity] = useState(currentUser.location || 'Florianópolis, SC');
  const [whisperText, setWhisperText] = useState('');
  const [whisperTag, setWhisperTag] = useState('');
  const [whisperHoneypot, setWhisperHoneypot] = useState('');
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [replyHoneypot, setReplyHoneypot] = useState('');

  const csrfToken = getCsrfToken();
  const guardedSubmit = useGuardedSubmit(600);

  const filteredEvents = events.filter((ev) => {
    if (modalityFilter !== 'Todos' && ev.modality !== modalityFilter) return false;
    return true;
  });

  const visibleWhispers = filterVisibleWhispers(whispers, cityFilter);

  const handleEventSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const check = validateSecureForm({
      values: [evTitle, evDesc, evDate, evTime, evLocation],
      csrfToken,
      honeypotValue: evHoneypot,
    });
    if (!check.valid) {
      onSecurityAlert?.(check.reason || 'Evento bloqueado por segurança.');
      return;
    }

    const parsed = CommunityEventSchema.safeParse({
      title: evTitle,
      description: evDesc,
      dateLabel: evDate,
      timeLabel: evTime,
      location: evLocation,
      modality: evModality,
      category: evCategory,
    });
    if (!parsed.success) {
      onSecurityAlert?.(parsed.error.issues[0]?.message || 'Verifique os campos do evento.');
      return;
    }

    guardedSubmit(
      'create_event',
      `${parsed.data.title}|${parsed.data.dateLabel}`,
      () => {
        onCreateEvent({
          title: sanitizeText(parsed.data.title),
          description: sanitizeText(parsed.data.description),
          dateLabel: sanitizeText(parsed.data.dateLabel),
          timeLabel: sanitizeText(parsed.data.timeLabel),
          location: sanitizeText(parsed.data.location),
          modality: parsed.data.modality,
          category: parsed.data.category,
          coverImage: CURATED_GALLERY[4].url,
        });
        setEvTitle('');
        setEvDesc('');
        setEvHoneypot('');
        setShowEventModal(false);
      },
      () => onSecurityAlert?.('Evento duplicado evitado. Aguarde um instante.')
    );
  };

  const handleWhisperSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!whisperText.trim()) return;
    const check = validateSecureForm({
      values: [whisperCity, whisperText, whisperTag],
      csrfToken,
      honeypotValue: whisperHoneypot,
    });
    if (!check.valid) {
      onSecurityAlert?.(check.reason || 'Publicação local bloqueada por segurança.');
      return;
    }

    const parsed = LocalWhisperSchema.safeParse({
      city: whisperCity,
      text: whisperText,
      topicTag: whisperTag,
    });
    if (!parsed.success) {
      onSecurityAlert?.(parsed.error.issues[0]?.message || 'Verifique sua mensagem local.');
      return;
    }

    guardedSubmit(
      'create_whisper',
      `${parsed.data.city}|${parsed.data.text}`,
      () => {
        onCreateWhisper({
          city: sanitizeText(parsed.data.city),
          text: sanitizeText(parsed.data.text),
          topicTag: parsed.data.topicTag ? sanitizeText(parsed.data.topicTag) : undefined,
        });
        setWhisperText('');
        setWhisperTag('');
        setWhisperHoneypot('');
      },
      () => onSecurityAlert?.('Mensagem local duplicada ignorada.')
    );
  };

  const handleWhisperReply = (e: React.FormEvent, whisperId: string) => {
    e.preventDefault();
    const raw = (replyDrafts[whisperId] || '').trim();
    if (!raw) return;
    const check = validateSecureForm({
      values: [raw],
      csrfToken,
      honeypotValue: replyHoneypot,
    });
    if (!check.valid) {
      onSecurityAlert?.(check.reason || 'Resposta bloqueada por segurança.');
      return;
    }
    const clean = sanitizeText(raw);
    if (!clean) return;
    guardedSubmit(
      `reply_whisper_${whisperId}`,
      clean,
      () => {
        onReplyWhisper(whisperId, clean);
        setReplyDrafts((prev) => ({ ...prev, [whisperId]: '' }));
        setReplyHoneypot('');
      },
      () => onSecurityAlert?.('Aguarde um instante antes de responder novamente.')
    );
  };

  return (
    <div className="space-y-5">
      <PageGuide
        title="Eventos Comunitários & Mural Local Anônimo"
        description="Confirme presença em encontros e reencontros de turma (Facebook / Classmates) ou troque dicas anônimas da sua cidade (Yik Yak)."
        example='Confirme "Eu vou" em um encontro de fotografia ou mude para a aba "Mural Local (Yik Yak)" para conversar anonimamente por cidade.'
        tips={[
          'Sussurros com saldo negativo (-3 ou menos) são ocultados automaticamente pela moderação comunitária.',
          'Nenhum dado pessoal do autor é exibido nas publicações do Mural Local.',
        ]}
      />

      <Card>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-display font-bold text-slate-900 dark:text-slate-100">
              Eventos &amp; Mural Local
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
              Agenda de encontros, reencontros de turma e conversas anônimas por região.
            </p>
          </div>
          {activeTab === 'events' && (
            <button
              type="button"
              onClick={() => setShowEventModal(true)}
              className="btn-brand px-4 py-2.5 text-xs shrink-0 self-start"
            >
              <i className="fas fa-calendar-plus mr-1.5"></i>Criar Evento
            </button>
          )}
        </div>

        <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex p-1 bg-slate-100 dark:bg-slate-800 rounded-xl">
            <button
              type="button"
              onClick={() => setActiveTab('events')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                activeTab === 'events'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              <i className="fas fa-calendar-days mr-1.5 text-blue-600"></i>
              Eventos &amp; Reencontros ({events.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('local')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                activeTab === 'local'
                  ? 'bg-gradient-to-r from-teal-600 to-emerald-600 text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              <i className="fas fa-location-dot mr-1.5"></i>
              Mural Local Anônimo (Yik Yak)
            </button>
          </div>

          {activeTab === 'events' && (
            <div className="flex gap-1.5">
              {(['Todos', 'Presencial', 'Online'] as const).map((mod) => (
                <button
                  key={mod}
                  type="button"
                  onClick={() => setModalityFilter(mod)}
                  className={`px-3 py-1 rounded-full text-xs font-semibold transition-colors ${
                    modalityFilter === mod
                      ? 'bg-slate-900 dark:bg-blue-600 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {mod}
                </button>
              ))}
            </div>
          )}
        </div>
      </Card>

      {activeTab === 'events' ? (
        <div className="space-y-4">
          {filteredEvents.map((ev) => {
            const organizer = users.find((u) => u.id === ev.organizerId);
            const isGoing = ev.goingIds.includes(currentUser.id);
            const isInterested = ev.interestedIds.includes(currentUser.id);

            return (
              <Card key={ev.id} interactive className="p-0 overflow-hidden">
                {ev.coverImage && (
                  <div className="h-36 relative bg-slate-900">
                    <img
                      src={ev.coverImage}
                      alt={ev.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-transparent" />
                    <div className="absolute top-3 left-3 flex gap-1.5">
                      <span className="px-2.5 py-0.5 rounded-full bg-white/90 text-slate-900 text-[11px] font-bold">
                        {ev.category}
                      </span>
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                          ev.modality === 'Online' ? 'bg-indigo-600 text-white' : 'bg-emerald-600 text-white'
                        }`}
                      >
                        {ev.modality}
                      </span>
                    </div>
                    <div className="absolute bottom-3 left-4 right-4 text-white">
                      <p className="text-xs font-mono text-amber-300 font-bold">
                        {ev.dateLabel} · {ev.timeLabel}
                      </p>
                      <h2 className="text-lg font-display font-bold leading-snug">{ev.title}</h2>
                    </div>
                  </div>
                )}

                <div className="p-5 space-y-3">
                  <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">{ev.description}</p>
                  <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500 dark:text-slate-400">
                    <span className="inline-flex items-center gap-1.5">
                      <i className="fas fa-location-dot text-rose-500"></i>
                      <span>{ev.location}</span>
                    </span>
                    {organizer && (
                      <button
                        type="button"
                        onClick={() => onNavigate({ type: 'profile', userId: organizer.id })}
                        className="inline-flex items-center gap-1.5 hover:underline"
                      >
                        <Avatar src={organizer.avatar} alt={organizer.name} size="xs" bgClass={organizer.avatarBg} />
                        <span>Organizado por {organizer.name}</span>
                      </button>
                    )}
                  </div>

                  <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
                    <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                      <strong className="text-slate-900 dark:text-slate-100">{ev.goingIds.length}</strong> confirmados ·{' '}
                      <strong className="text-slate-900 dark:text-slate-100">{ev.interestedIds.length}</strong> interessados
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onToggleRsvp(ev.id, 'interested')}
                        className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors ${
                          isInterested
                            ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200'
                        }`}
                      >
                        <i className={`${isInterested ? 'fas' : 'far'} fa-star mr-1.5`}></i>
                        Tenho Interesse
                      </button>
                      <button
                        type="button"
                        onClick={() => onToggleRsvp(ev.id, 'going')}
                        className={`px-4 py-2 rounded-xl text-xs font-semibold transition-colors ${
                          isGoing
                            ? 'bg-emerald-600 text-white'
                            : 'btn-brand'
                        }`}
                      >
                        <i className={`fas ${isGoing ? 'fa-circle-check' : 'fa-calendar-check'} mr-1.5`}></i>
                        {isGoing ? 'Confirmado (Eu vou)' : 'Eu vou'}
                      </button>
                    </div>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      ) : (
        <div className="space-y-4">
          <Card>
            <form onSubmit={handleWhisperSubmit} autoComplete="off" className="space-y-3 relative">
              <SecurityFields csrfToken={csrfToken} honeypot={whisperHoneypot} onHoneypotChange={setWhisperHoneypot} />
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold text-teal-700 dark:text-teal-300 inline-flex items-center gap-1.5">
                  <i className="fas fa-user-secret"></i>
                  <span>Publicar Sussurro Anônimo Local (sem identificar autor)</span>
                </span>
                <select
                  aria-label="Cidade do sussurro"
                  value={whisperCity}
                  onChange={(e) => setWhisperCity(e.target.value)}
                  className="bg-slate-100 dark:bg-slate-800 rounded-lg px-2.5 py-1 text-xs text-slate-800 dark:text-slate-100"
                >
                  {CITY_FILTERS.filter((c) => c !== 'Todas').map((city) => (
                    <option key={city} value={city}>{city}</option>
                  ))}
                </select>
              </div>
              <textarea
                autoComplete="off"
                rows={2}
                maxLength={280}
                value={whisperText}
                onChange={(e) => setWhisperText(e.target.value)}
                placeholder="Compartilhe uma dica rápida do bairro, trânsito, café tranquilo ou evento local..."
                className="w-full bg-slate-100 dark:bg-slate-800 rounded-xl p-3 text-sm text-slate-900 dark:text-slate-100 resize-none focus:outline-none focus:ring-2 focus:ring-teal-500/30"
              />
              <div className="flex flex-wrap items-center justify-between gap-2">
                <input
                  type="text"
                  autoComplete="off"
                  maxLength={24}
                  value={whisperTag}
                  onChange={(e) => setWhisperTag(e.target.value)}
                  placeholder="Tag opcional (ex: cafe, transito)"
                  className="bg-slate-100 dark:bg-slate-800 rounded-lg px-3 py-1.5 text-xs text-slate-800 dark:text-slate-100"
                />
                <button
                  type="submit"
                  disabled={whisperText.trim().length < 4}
                  className="btn-brand px-4 py-2 text-xs disabled:opacity-40"
                >
                  Enviar Anonimamente
                </button>
              </div>
            </form>
          </Card>

          <div className="flex flex-wrap gap-1.5">
            {CITY_FILTERS.map((city) => (
              <button
                key={city}
                type="button"
                onClick={() => setCityFilter(city)}
                className={`px-3 py-1 rounded-full text-xs font-semibold transition-colors ${
                  cityFilter === city
                    ? 'bg-teal-600 text-white'
                    : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                }`}
              >
                {city}
              </button>
            ))}
          </div>

          {visibleWhispers.length === 0 ? (
            <Card className="text-center py-10">
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Nenhum sussurro visível nesta cidade ainda. Seja o primeiro a compartilhar!
              </p>
            </Card>
          ) : (
            visibleWhispers.map((w) => {
              const score = w.upvotes.length - w.downvotes.length;
              const myUp = w.upvotes.includes(currentUser.id);
              const myDown = w.downvotes.includes(currentUser.id);
              return (
                <Card key={w.id} className="p-4">
                  <div className="flex items-start gap-3">
                    <div className="flex flex-col items-center gap-0.5 px-1.5 py-1 rounded-xl bg-slate-100 dark:bg-slate-800 shrink-0">
                      <button
                        type="button"
                        onClick={() => onVoteWhisper(w.id, 1)}
                        aria-label="Votar positivo no sussurro"
                        className={`w-6 h-6 rounded flex items-center justify-center text-xs ${
                          myUp ? 'text-teal-600 bg-teal-100 dark:bg-teal-950/60' : 'text-slate-500 hover:text-teal-600'
                        }`}
                      >
                        <i className="fas fa-chevron-up"></i>
                      </button>
                      <span className="text-xs font-mono font-bold tabular-nums text-slate-800 dark:text-slate-100">
                        {score}
                      </span>
                      <button
                        type="button"
                        onClick={() => onVoteWhisper(w.id, -1)}
                        aria-label="Votar negativo no sussurro"
                        className={`w-6 h-6 rounded flex items-center justify-center text-xs ${
                          myDown ? 'text-rose-600 bg-rose-100 dark:bg-rose-950/60' : 'text-slate-500 hover:text-rose-600'
                        }`}
                      >
                        <i className="fas fa-chevron-down"></i>
                      </button>
                    </div>

                    <div className="flex-1 min-w-0 space-y-2">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="px-2 py-0.5 rounded-full bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-300 font-semibold">
                          <i className="fas fa-location-dot mr-1"></i>
                          {w.city}
                        </span>
                        {w.topicTag && (
                          <span className="text-blue-600 dark:text-blue-400 font-semibold">#{w.topicTag}</span>
                        )}
                        <span className="text-slate-400">{w.timestamp}</span>
                      </div>
                      <p className="text-sm text-slate-800 dark:text-slate-100 leading-relaxed">{w.text}</p>

                      {w.replies.length > 0 && (
                        <div className="pl-3 border-l-2 border-teal-200 dark:border-teal-800 space-y-1.5">
                          {w.replies.map((rep) => (
                            <div key={rep.id} className="text-xs bg-slate-50 dark:bg-slate-800/70 rounded-lg px-3 py-1.5">
                              <span className="font-semibold text-teal-700 dark:text-teal-300 mr-1.5">Local anônimo:</span>
                              <span className="text-slate-700 dark:text-slate-200">{rep.text}</span>
                            </div>
                          ))}
                        </div>
                      )}

                      <form onSubmit={(e) => handleWhisperReply(e, w.id)} autoComplete="off" className="flex gap-2 relative">
                        <SecurityFields csrfToken={csrfToken} honeypot={replyHoneypot} onHoneypotChange={setReplyHoneypot} />
                        <input
                          type="text"
                          autoComplete="off"
                          maxLength={220}
                          value={replyDrafts[w.id] || ''}
                          onChange={(e) => setReplyDrafts((prev) => ({ ...prev, [w.id]: e.target.value }))}
                          placeholder="Responder anonimamente..."
                          className="flex-1 bg-slate-100 dark:bg-slate-800 rounded-lg px-3 py-1.5 text-xs text-slate-800 dark:text-slate-100"
                        />
                        <button
                          type="submit"
                          disabled={!(replyDrafts[w.id] || '').trim()}
                          className="px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-teal-600 text-white text-xs font-semibold disabled:opacity-40"
                        >
                          Responder
                        </button>
                      </form>
                    </div>
                  </div>
                </Card>
              );
            })
          )}
        </div>
      )}

      {showEventModal && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Criar novo evento"
          onClick={() => setShowEventModal(false)}
        >
          <Card className="w-full max-w-md max-h-[90vh] overflow-y-auto animate-fade-in">
            <div onClick={(e) => e.stopPropagation()}>
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-display font-bold text-slate-900 dark:text-slate-100">
                  Criar Evento Comunitário
                </h2>
                <button
                  type="button"
                  onClick={() => setShowEventModal(false)}
                  aria-label="Fechar janela"
                  className="text-slate-400 hover:text-slate-600 p-1"
                >
                  <i className="fas fa-xmark"></i>
                </button>
              </div>
              <form onSubmit={handleEventSubmit} autoComplete="off" className="space-y-3 relative">
                <SecurityFields csrfToken={csrfToken} honeypot={evHoneypot} onHoneypotChange={setEvHoneypot} />
                <input
                  type="text"
                  autoComplete="off"
                  required
                  maxLength={100}
                  value={evTitle}
                  onChange={(e) => setEvTitle(e.target.value)}
                  placeholder="Nome do evento (ex: Encontro de Fotografia Urbana)"
                  className="w-full bg-slate-100 dark:bg-slate-800 rounded-xl px-3.5 py-2 text-sm"
                />
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={evCategory}
                    onChange={(e) => setEvCategory(e.target.value as CommunityEvent['category'])}
                    className="bg-slate-100 dark:bg-slate-800 rounded-xl px-3 py-2 text-xs"
                  >
                    {EVENT_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>{cat}</option>
                    ))}
                  </select>
                  <select
                    value={evModality}
                    onChange={(e) => setEvModality(e.target.value as CommunityEvent['modality'])}
                    className="bg-slate-100 dark:bg-slate-800 rounded-xl px-3 py-2 text-xs"
                  >
                    <option value="Presencial">Presencial</option>
                    <option value="Online">Online</option>
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    autoComplete="off"
                    value={evDate}
                    onChange={(e) => setEvDate(e.target.value)}
                    placeholder="Data"
                    className="bg-slate-100 dark:bg-slate-800 rounded-xl px-3 py-2 text-xs"
                  />
                  <input
                    type="text"
                    autoComplete="off"
                    value={evTime}
                    onChange={(e) => setEvTime(e.target.value)}
                    placeholder="Horário"
                    className="bg-slate-100 dark:bg-slate-800 rounded-xl px-3 py-2 text-xs"
                  />
                </div>
                <input
                  type="text"
                  autoComplete="off"
                  value={evLocation}
                  onChange={(e) => setEvLocation(e.target.value)}
                  placeholder="Endereço ou sala"
                  className="w-full bg-slate-100 dark:bg-slate-800 rounded-xl px-3.5 py-2 text-xs"
                />
                <textarea
                  autoComplete="off"
                  required
                  rows={3}
                  maxLength={600}
                  value={evDesc}
                  onChange={(e) => setEvDesc(e.target.value)}
                  placeholder="Detalhes, ponto de encontro ou programação..."
                  className="w-full bg-slate-100 dark:bg-slate-800 rounded-xl px-3.5 py-2 text-sm resize-none"
                />
                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowEventModal(false)}
                    className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-semibold"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={!evTitle.trim() || !evDesc.trim()}
                    className="btn-brand px-4 py-2 text-xs disabled:opacity-40"
                  >
                    Publicar Evento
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
