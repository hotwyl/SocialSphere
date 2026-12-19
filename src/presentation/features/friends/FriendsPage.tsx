import React, { useState } from 'react';
import type { Community, FriendCircle, JobOpportunity, User, FriendRequest, UserInvite } from '../../../domain/types';
import type { View } from '../../../domain/navigation';
import { Card } from '../../../shared/components/Card';
import { Avatar } from '../../../shared/components/Avatar';
import { PageGuide } from '../../../shared/components/PageGuide';
import { SecurityFields } from '../../../shared/components/SecurityFields';
import { InvitesPanel } from './InvitesPanel';
import { getCsrfToken, sanitizeText, validateSecureForm } from '../../../infrastructure/security/security';
import { useDebounce, useGuardedSubmit } from '../../../application/hooks/requestGuard';
import { FRIEND_CIRCLES } from '../../../domain/rules/socialFeatures';
import {
  computeAffinityScore,
  computeDegreesOfSeparation,
  hasSharedEducation,
} from '../../../domain/rules/networkGraph';

interface FriendsPageProps {
  users: User[];
  communities?: Community[];
  currentUser: User;
  friendRequests: FriendRequest[];
  jobOpportunities?: JobOpportunity[];
  invites?: UserInvite[];
  onAcceptRequest: (requestId: string) => void;
  onDeclineRequest: (requestId: string) => void;
  onToggleFriend: (userId: string) => void;
  onAssignCircle?: (friendId: string, circle: FriendCircle | '') => void;
  onStartChat: (userId: string) => void;
  onToggleJobApply?: (jobId: string) => void;
  onAddJobOpportunity?: (data: {
    title: string;
    company: string;
    location: string;
    modality: JobOpportunity['modality'];
    level: string;
    description: string;
  }) => void;
  onCreateInvite?: (data: {
    recipientName: string;
    recipientEmail?: string;
    personalNote?: string;
  }) => UserInvite | null;
  onAcceptInvite?: (data: {
    code: string;
    name: string;
    role: string;
    location: string;
  }) => void;
  onNotifyToast?: (msg: string, variant?: 'success' | 'warning' | 'info') => void;
  onNavigate: (view: View) => void;
  onSecurityAlert?: (msg: string) => void;
}

type FriendsTab = 'requests' | 'friends' | 'discover' | 'invites' | 'jobs';

export const FriendsPage: React.FC<FriendsPageProps> = ({
  users,
  communities = [],
  currentUser,
  friendRequests,
  jobOpportunities = [],
  invites = [],
  onAcceptRequest,
  onDeclineRequest,
  onToggleFriend,
  onAssignCircle,
  onStartChat,
  onToggleJobApply,
  onAddJobOpportunity,
  onCreateInvite,
  onAcceptInvite,
  onNotifyToast,
  onNavigate,
  onSecurityAlert,
}) => {
  const incomingRequests = friendRequests.filter((r) => r.toUserId === currentUser.id);
  const [activeTab, setActiveTab] = useState<FriendsTab>(
    incomingRequests.length > 0 ? 'requests' : 'friends'
  );
  const [search, setSearch] = useState('');
  const [circleFilter, setCircleFilter] = useState<FriendCircle | 'Todos'>('Todos');
  const [onlyClassmates, setOnlyClassmates] = useState(false);
  const debouncedSearch = useDebounce(search, 250);
  const [showJobModal, setShowJobModal] = useState(false);
  const [jobTitle, setJobTitle] = useState('');
  const [jobCompany, setJobCompany] = useState('');
  const [jobLocation, setJobLocation] = useState('Remoto · Brasil');
  const [jobModality, setJobModality] = useState<JobOpportunity['modality']>('Remoto');
  const [jobLevel, setJobLevel] = useState('Pleno');
  const [jobDesc, setJobDesc] = useState('');
  const [jobHoneypot, setJobHoneypot] = useState('');
  const csrfToken = getCsrfToken();
  const guardedSubmit = useGuardedSubmit(600);

  const myFriends = users.filter((u) => currentUser.friends.includes(u.id));
  const pendingSenderIds = new Set(incomingRequests.map((r) => r.fromUserId));
  const discoverUsers = users.filter(
    (u) =>
      u.id !== currentUser.id &&
      !currentUser.friends.includes(u.id) &&
      !pendingSenderIds.has(u.id)
  );

  const filterBySearch = (list: User[]) => {
    return list.filter((u) => {
      if (activeTab === 'friends' && circleFilter !== 'Todos') {
        if (currentUser.friendCircles?.[u.id] !== circleFilter) return false;
      }
      if (activeTab === 'discover' && onlyClassmates && !hasSharedEducation(currentUser, u)) {
        return false;
      }
      if (!debouncedSearch.trim()) return true;
      const q = debouncedSearch.toLowerCase();
      return (
        u.name.toLowerCase().includes(q) ||
        u.role.toLowerCase().includes(q) ||
        u.location.toLowerCase().includes(q) ||
        (u.education || '').toLowerCase().includes(q)
      );
    });
  };

  const handleCreateJobSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!onAddJobOpportunity || !jobTitle.trim() || !jobCompany.trim() || !jobDesc.trim()) return;

    const check = validateSecureForm({
      values: [jobTitle, jobCompany, jobLocation, jobLevel, jobDesc],
      csrfToken,
      honeypotValue: jobHoneypot,
    });
    if (!check.valid) {
      onSecurityAlert?.(check.reason || 'Vaga bloqueada por segurança.');
      return;
    }

    const cleanTitle = sanitizeText(jobTitle);
    const cleanCompany = sanitizeText(jobCompany);
    const cleanLoc = sanitizeText(jobLocation) || 'Brasil';
    const cleanLevel = sanitizeText(jobLevel) || 'Pleno';
    const cleanDesc = sanitizeText(jobDesc);
    if (!cleanTitle || !cleanCompany || !cleanDesc) return;

    guardedSubmit(
      'create_job_opportunity',
      `${cleanTitle}|${cleanCompany}`,
      () => {
        onAddJobOpportunity({
          title: cleanTitle,
          company: cleanCompany,
          location: cleanLoc,
          modality: jobModality,
          level: cleanLevel,
          description: cleanDesc,
        });
        setJobTitle('');
        setJobCompany('');
        setJobDesc('');
        setJobHoneypot('');
        setShowJobModal(false);
      },
      () => onSecurityAlert?.('Oportunidade duplicada evitada.')
    );
  };

  const filteredJobs = jobOpportunities.filter((j) => {
    if (!debouncedSearch.trim()) return true;
    const q = debouncedSearch.toLowerCase();
    return (
      j.title.toLowerCase().includes(q) ||
      j.company.toLowerCase().includes(q) ||
      j.location.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-5">
      <PageGuide
        title="Gerencie suas conexões"
        description="Aceite solicitações de amizade, organize amigos em Círculos (Google+), encontre ex-colegas de turma e explore oportunidades."
        example="Na aba 'Meus Amigos', busque por faculdade (ex: UFSC) ou filtre por Círculo como 'Melhores Amigos'."
        tips={[
          'Clique no nome ou foto de qualquer pessoa para visitar o perfil completo com recados e avaliações.',
          'A pesquisa aplica espera automática (debounce) para filtrar sem travamentos.',
        ]}
      />

      <Card>
        <h1 className="text-2xl font-display font-bold text-slate-900 dark:text-slate-100">Amigos e Conexões</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
          Solicitações, círculos de confiança, ex-colegas de turma e oportunidades profissionais.
        </p>

        <div className="mt-5 flex flex-col sm:flex-row gap-3">
          <div className="inline-flex flex-wrap p-1 bg-slate-100 dark:bg-slate-800 rounded-xl shrink-0">
            <button
              type="button"
              onClick={() => setActiveTab('requests')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                activeTab === 'requests'
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              Solicitações ({incomingRequests.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('friends')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                activeTab === 'friends'
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              Meus Amigos ({myFriends.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('discover')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                activeTab === 'discover'
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              Descobrir ({discoverUsers.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('invites')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                activeTab === 'invites'
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              Convites ({invites.filter((i) => i.inviterId === currentUser.id).length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('jobs')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                activeTab === 'jobs'
                  ? 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              Oportunidades ({jobOpportunities.length})
            </button>
          </div>

          {activeTab !== 'requests' && (
            <div className="flex-1 flex items-center bg-slate-100 dark:bg-slate-800 rounded-xl px-3.5 py-2">
              <i className="fas fa-search text-slate-400 text-xs"></i>
              <input
                type="text"
                autoComplete="off"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar por nome, cidade, turma ou vaga..."
                className="bg-transparent ml-2 text-sm text-slate-800 dark:text-slate-100 placeholder-slate-400 focus:outline-none w-full"
              />
            </div>
          )}
        </div>
      </Card>

      {activeTab === 'requests' && (
        <Card>
          <h2 className="text-base font-display font-bold text-slate-900 dark:text-slate-100 mb-4">Solicitações Recebidas</h2>
          {incomingRequests.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-slate-400 py-6 text-center">
              Você não possui solicitações pendentes no momento.
            </p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {incomingRequests.map((req) => {
                const sender = users.find((u) => u.id === req.fromUserId);
                if (!sender) return null;
                return (
                  <div key={req.id} className="py-4 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <button
                      type="button"
                      onClick={() => onNavigate({ type: 'profile', userId: sender.id })}
                      className="flex items-center gap-3.5 text-left min-w-0"
                    >
                      <Avatar src={sender.avatar} alt={sender.name} size="md" status={sender.status} bgClass={sender.avatarBg} />
                      <div className="min-w-0">
                        <p className="font-bold text-slate-900 dark:text-slate-100 text-sm hover:underline truncate">{sender.name}</p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 truncate">{sender.role} · {sender.location}</p>
                        <p className="text-xs text-slate-400 dark:text-slate-500 mt-0.5">
                          {req.mutualCount} amigos em comum · {req.timestamp}
                        </p>
                      </div>
                    </button>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => onAcceptRequest(req.id)}
                        className="px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 transition-colors"
                      >
                        Aceitar
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeclineRequest(req.id)}
                        className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
                      >
                        Recusar
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      )}

      {activeTab === 'friends' && (
        <>
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 mr-1">
              Círculos (Google+):
            </span>
            {(['Todos', ...FRIEND_CIRCLES] as const).map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setCircleFilter(c)}
                className={`px-3 py-1 rounded-full text-xs font-semibold transition-colors ${
                  circleFilter === c
                    ? 'bg-slate-900 dark:bg-blue-600 text-white'
                    : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                }`}
              >
                {c}
              </button>
            ))}
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            {filterBySearch(myFriends).length === 0 ? (
              <Card className="sm:col-span-2 text-center py-10">
                <p className="text-sm text-slate-500 dark:text-slate-400">Nenhum amigo encontrado para este filtro.</p>
              </Card>
            ) : (
              filterBySearch(myFriends).map((friend) => (
                <Card key={friend.id} interactive className="p-4 flex flex-col justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => onNavigate({ type: 'profile', userId: friend.id })}
                    className="flex items-center gap-3 text-left"
                  >
                    <Avatar src={friend.avatar} alt={friend.name} size="md" status={friend.status} bgClass={friend.avatarBg} />
                    <div className="min-w-0">
                      <p className="font-bold text-slate-900 dark:text-slate-100 text-sm hover:underline truncate">{friend.name}</p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate">{friend.role}</p>
                      <p className="text-xs text-slate-400 dark:text-slate-500 truncate">
                        {friend.education ? `🎓 ${friend.education}` : friend.location}
                      </p>
                    </div>
                  </button>

                  {onAssignCircle && (
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="text-slate-400">Círculo:</span>
                      <select
                        aria-label={`Definir círculo de ${friend.name}`}
                        value={currentUser.friendCircles?.[friend.id] || ''}
                        onChange={(e) => onAssignCircle(friend.id, e.target.value as FriendCircle | '')}
                        className="bg-slate-100 dark:bg-slate-800 rounded-lg px-2.5 py-1 text-xs text-slate-700 dark:text-slate-200"
                      >
                        <option value="">Sem círculo</option>
                        {FRIEND_CIRCLES.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  <div className="flex gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                    <button
                      type="button"
                      onClick={() => onStartChat(friend.id)}
                      className="flex-1 py-2 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/60 text-xs font-semibold transition-colors"
                    >
                      <i className="fas fa-comment-dots mr-1.5"></i>Mensagem
                    </button>
                    <button
                      type="button"
                      onClick={() => onToggleFriend(friend.id)}
                      className="px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-rose-50 dark:hover:bg-rose-950/60 hover:text-rose-600 dark:hover:text-rose-400 text-xs font-semibold transition-colors"
                      title="Desfazer amizade"
                    >
                      Remover
                    </button>
                  </div>
                </Card>
              ))
            )}
          </div>
        </>
      )}

      {activeTab === 'discover' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Conecte-se usando graus de separação (SixDegrees), afinidade (Friendster/Hi5) e reencontros de turma (Classmates).
            </p>
            <button
              type="button"
              onClick={() => setOnlyClassmates((prev) => !prev)}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-colors ${
                onlyClassmates
                  ? 'bg-emerald-600 text-white'
                  : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
              }`}
            >
              <i className="fas fa-user-graduate mr-1.5"></i>
              Mesma Turma ({users.filter((u) => u.id !== currentUser.id && hasSharedEducation(currentUser, u)).length})
            </button>
          </div>
          <div className="grid sm:grid-cols-2 gap-4">
          {filterBySearch(discoverUsers).length === 0 ? (
            <Card className="sm:col-span-2 text-center py-10">
              <p className="text-sm text-slate-500 dark:text-slate-400">
                {onlyClassmates
                  ? 'Nenhum novo membro encontrado na mesma turma.'
                  : 'Você já está conectado com todas as pessoas listadas!'}
              </p>
            </Card>
          ) : (
            filterBySearch(discoverUsers).map((person) => {
              const mutuals = person.friends.filter((id) => currentUser.friends.includes(id)).length;
              const degree = computeDegreesOfSeparation(users, currentUser.id, person.id);
              const affinity = computeAffinityScore({
                currentUser,
                targetUser: person,
                communities,
              });
              const sameClass = hasSharedEducation(currentUser, person);
              return (
                <Card key={person.id} interactive className="p-4 flex flex-col justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => onNavigate({ type: 'profile', userId: person.id })}
                    className="flex items-center gap-3 text-left"
                  >
                    <Avatar src={person.avatar} alt={person.name} size="md" status={person.status} bgClass={person.avatarBg} />
                    <div className="min-w-0">
                      <p className="font-bold text-slate-900 dark:text-slate-100 text-sm hover:underline truncate">{person.name}</p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate">{person.role}</p>
                      <p className="text-xs text-slate-400 dark:text-slate-500 mt-0.5 truncate">
                        {person.education ? `🎓 ${person.education}` : `${mutuals} amigos em comum`}
                      </p>
                    </div>
                  </button>
                  <div className="flex flex-wrap gap-1.5">
                    <span className="px-2 py-0.5 rounded-full bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300 text-[11px] font-semibold">
                      <i className="fas fa-diagram-project mr-1 text-[10px]"></i>
                      {degree.label}
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 text-[11px] font-semibold">
                      {affinity.score}% afinidade
                    </span>
                    {sameClass && (
                      <span className="px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 text-[11px] font-semibold">
                        Mesma Turma
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => onToggleFriend(person.id)}
                    className="w-full py-2 rounded-xl bg-blue-600 text-white hover:bg-blue-700 text-xs font-semibold transition-colors"
                  >
                    <i className="fas fa-user-plus mr-1.5"></i>Adicionar Amigo
                  </button>
                </Card>
              );
            })
          )}
        </div>
        </div>
      )}

      {activeTab === 'jobs' && (
        <div className="space-y-4">
          <Card className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-display font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                <i className="fas fa-briefcase text-blue-600 dark:text-blue-400"></i>
                <span>Oportunidades &amp; Networking (LinkedIn)</span>
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Vagas e projetos freelance compartilhados pela rede para atuação remota, híbrida ou presencial.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0 self-start">
              <button
                type="button"
                onClick={() => onNavigate({ type: 'jobs' })}
                className="px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 transition-colors"
              >
                <i className="fas fa-laptop-code mr-1.5 text-amber-500"></i>Painel Empregos &amp; Freelances
              </button>
              {onAddJobOpportunity && (
                <button
                  type="button"
                  onClick={() => setShowJobModal(true)}
                  className="btn-brand px-4 py-2 text-xs shrink-0"
                >
                  <i className="fas fa-plus mr-1.5"></i>Publicar Vaga
                </button>
              )}
            </div>
          </Card>

          {filteredJobs.length === 0 ? (
            <Card className="text-center py-10">
              <p className="text-sm text-slate-500 dark:text-slate-400">Nenhuma vaga encontrada.</p>
            </Card>
          ) : (
            filteredJobs.map((job) => {
              const author = users.find((u) => u.id === job.authorId);
              const hasApplied = job.applicants.includes(currentUser.id);
              return (
                <Card key={job.id} interactive className="p-5 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                    <div>
                      <h3 className="text-base font-display font-bold text-slate-900 dark:text-slate-100">
                        {job.title}
                      </h3>
                      <p className="text-xs font-semibold text-blue-600 dark:text-blue-400 mt-0.5">
                        {job.company} · {job.location}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                      {job.opportunityKind === 'freelance' && (
                        <span className="px-2.5 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 text-[11px] font-bold">
                          Freelance
                        </span>
                      )}
                      {job.budgetOrSalary && (
                        <span className="px-2.5 py-0.5 rounded-full bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 text-[11px] font-semibold font-mono">
                          {job.budgetOrSalary}
                        </span>
                      )}
                      <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 text-[11px] font-semibold">
                        {job.modality}
                      </span>
                      <span className="px-2.5 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-[11px] font-semibold">
                        {job.level}
                      </span>
                    </div>
                  </div>

                  <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                    {job.description}
                  </p>

                  <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
                    <span className="text-xs text-slate-400 dark:text-slate-500">
                      Publicado {job.timestamp} {author ? `por ${author.name}` : ''} ·{' '}
                      <strong className="font-mono">{job.applicants.length}</strong> interessados ·{' '}
                      <strong className="font-mono">{job.referrals?.length || 0}</strong> indicações
                    </span>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onNavigate({ type: 'jobs' })}
                        className="px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 transition-colors"
                      >
                        Indicar Amigo
                      </button>
                      {onToggleJobApply && (
                        <button
                          type="button"
                          onClick={() => onToggleJobApply(job.id)}
                          className={`px-4 py-2 rounded-xl text-xs font-semibold transition-colors ${
                            hasApplied
                              ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                              : 'btn-brand'
                          }`}
                        >
                          <i className={`fas ${hasApplied ? 'fa-circle-check' : 'fa-paper-plane'} mr-1.5`}></i>
                          {hasApplied ? 'Candidatura Enviada' : 'Candidatar-se'}
                        </button>
                      )}
                    </div>
                  </div>
                </Card>
              );
            })
          )}
        </div>
      )}

      {activeTab === 'invites' && onCreateInvite && onAcceptInvite && (
        <InvitesPanel
          invites={invites}
          users={users}
          currentUser={currentUser}
          onCreateInvite={onCreateInvite}
          onAcceptInvite={onAcceptInvite}
          onNavigate={onNavigate}
          onNotifyToast={onNotifyToast}
          onSecurityAlert={onSecurityAlert}
        />
      )}

      {showJobModal && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Publicar vaga ou oportunidade"
        >
          <Card className="w-full max-w-md max-h-[90vh] overflow-y-auto animate-fade-in">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-display font-bold text-slate-900 dark:text-slate-100">
                Publicar Oportunidade
              </h2>
              <button
                type="button"
                onClick={() => setShowJobModal(false)}
                aria-label="Fechar janela"
                className="w-8 h-8 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center text-slate-500"
              >
                <i className="fas fa-xmark"></i>
              </button>
            </div>
            <form onSubmit={handleCreateJobSubmit} autoComplete="off" className="space-y-3 relative">
              <SecurityFields csrfToken={csrfToken} honeypot={jobHoneypot} onHoneypotChange={setJobHoneypot} />
              <input
                type="text"
                autoComplete="off"
                required
                maxLength={80}
                value={jobTitle}
                onChange={(e) => setJobTitle(e.target.value)}
                placeholder="Cargo (ex: UI Designer Pleno)"
                className="w-full bg-slate-100 dark:bg-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
              />
              <input
                type="text"
                autoComplete="off"
                required
                maxLength={60}
                value={jobCompany}
                onChange={(e) => setJobCompany(e.target.value)}
                placeholder="Empresa ou estúdio"
                className="w-full bg-slate-100 dark:bg-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
              />
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={jobModality}
                  onChange={(e) => setJobModality(e.target.value as JobOpportunity['modality'])}
                  className="bg-slate-100 dark:bg-slate-800 rounded-xl px-3 py-2.5 text-sm text-slate-900 dark:text-slate-100"
                >
                  <option value="Remoto">Remoto</option>
                  <option value="Híbrido">Híbrido</option>
                  <option value="Presencial">Presencial</option>
                </select>
                <input
                  type="text"
                  autoComplete="off"
                  maxLength={30}
                  value={jobLevel}
                  onChange={(e) => setJobLevel(e.target.value)}
                  placeholder="Nível (Júnior/Pleno/Sênior)"
                  className="bg-slate-100 dark:bg-slate-800 rounded-xl px-3 py-2.5 text-sm text-slate-900 dark:text-slate-100"
                />
              </div>
              <input
                type="text"
                autoComplete="off"
                maxLength={60}
                value={jobLocation}
                onChange={(e) => setJobLocation(e.target.value)}
                placeholder="Localidade"
                className="w-full bg-slate-100 dark:bg-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100"
              />
              <textarea
                autoComplete="off"
                required
                rows={3}
                maxLength={300}
                value={jobDesc}
                onChange={(e) => setJobDesc(e.target.value)}
                placeholder="Descreva os desafios, stack e diferenciais..."
                className="w-full bg-slate-100 dark:bg-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 resize-none"
              />
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowJobModal(false)}
                  className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={!jobTitle.trim() || !jobCompany.trim() || !jobDesc.trim()}
                  className="btn-brand px-4 py-2 text-xs disabled:opacity-40"
                >
                  Publicar Vaga
                </button>
              </div>
            </form>
          </Card>
        </div>
      )}
    </div>
  );
};
