import React, { useMemo, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { IMaskInput } from 'react-imask';
import { useAbility } from '@casl/react';
import { useDebounceValue } from 'usehooks-ts';
import { useTranslations } from 'use-intl';
import { motion } from 'motion/react';
import { Icon } from '@iconify/react';
import type { JobOpportunity, JobOpportunityKind, User } from '../../../domain/types';
import type { View } from '../../../domain/navigation';
import { Card } from '../../../shared/components/Card';
import { Avatar } from '../../../shared/components/Avatar';
import { PageGuide } from '../../../shared/components/PageGuide';
import { SecurityFields } from '../../../shared/components/SecurityFields';
import { Badge } from '../../../shared/components/Badge';
import { Button } from '../../../shared/components/Button';
import { getCsrfToken, sanitizeText, validateSecureForm } from '../../../infrastructure/security/security';
import { useGuardedSubmit } from '../../../application/hooks/requestGuard';
import { getJobKind } from '../../../domain/rules/collections';
import { showSwalConfirm } from '../../../infrastructure/web/alerts';
import { searchWithFuse } from '../../../application/search/fuzzySearch';
import { canManageOwnedItem, type AppAbility } from '../../../domain/rules/abilities';
import {
  JobAdFormSchema,
  JobProposalFormSchema,
  JobReferralSchema,
  type JobAdFormValues,
  type JobProposalFormValues,
} from '../../../domain/schemas/socialSchemas';
import { z } from 'zod';

type JobReferralFormValues = z.infer<typeof JobReferralSchema>;
import { useSocialStore } from '../../../application/store/useSocialStore';
import { checkLocalRateLimit } from '../../../infrastructure/adapters/rateLimitAdapter';
import { dispatchBackgroundTask, enqueueNotificationEmail } from '../../../infrastructure/adapters/infraAdapters';
import { JobsDataTable } from './JobsDataTable';

interface JobsPageProps {
  jobs: JobOpportunity[];
  users: User[];
  currentUser: User;
  onAddJob: (data: {
    title: string;
    company: string;
    location: string;
    modality: JobOpportunity['modality'];
    level: string;
    opportunityKind: JobOpportunityKind;
    budgetOrSalary?: string;
    category?: string;
    skills?: string[];
    description: string;
  }) => void;
  onSubmitProposal: (jobId: string, message: string, proposedRate?: string) => void;
  onCancelApplication: (jobId: string) => void;
  onDeleteJob: (jobId: string) => void;
  onReferCandidate?: (
    jobId: string,
    data: {
      candidateUserId?: string;
      candidateName: string;
      candidateContact?: string;
      note: string;
    }
  ) => void;
  onNavigate: (view: View) => void;
  onSecurityAlert?: (msg: string) => void;
}

type KindFilter = 'todos' | 'emprego' | 'freelance' | 'minhas_vagas' | 'minhas_candidaturas';

const JOB_CATEGORIES: JobAdFormValues['category'][] = [
  'Tecnologia',
  'Design & Produto',
  'Fotografia & Arte',
  'Marketing & Conteúdo',
  'Mercado & Negócios',
];

export const JobsPage: React.FC<JobsPageProps> = ({
  jobs,
  users,
  currentUser,
  onAddJob,
  onSubmitProposal,
  onCancelApplication,
  onDeleteJob,
  onReferCandidate,
  onNavigate,
  onSecurityAlert,
}) => {
  const t = useTranslations('jobs');
  const ability = useAbility<AppAbility>();
  const { jobsViewMode, setJobsViewMode } = useSocialStore();

  const [kindFilter, setKindFilter] = useState<KindFilter>('todos');
  const [modalityFilter, setModalityFilter] = useState<'Todas' | JobOpportunity['modality']>('Todas');
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedSearch] = useDebounceValue(searchQuery, 250);

  // Modais e estados de segurança
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [createHoneypot, setCreateHoneypot] = useState('');
  const [contactPhoneMask, setContactPhoneMask] = useState('');

  const [proposalTargetJob, setProposalTargetJob] = useState<JobOpportunity | null>(null);
  const [proposalHoneypot, setProposalHoneypot] = useState('');
  const [referralTargetJob, setReferralTargetJob] = useState<JobOpportunity | null>(null);
  const [referralHoneypot, setReferralHoneypot] = useState('');
  const [expandedProposalsJobId, setExpandedProposalsJobId] = useState<string | null>(null);

  const csrfToken = getCsrfToken();
  const guardedSubmit = useGuardedSubmit(600);

  const createForm = useForm<JobAdFormValues>({
    resolver: zodResolver(JobAdFormSchema),
    defaultValues: {
      opportunityKind: 'freelance',
      title: '',
      company: '',
      location: '',
      modality: 'Remoto',
      level: 'Projeto Fechado',
      category: 'Design & Produto',
      budgetOrSalary: '',
      skillsInput: '',
      description: '',
    },
  });

  const proposalForm = useForm<JobProposalFormValues>({
    resolver: zodResolver(JobProposalFormSchema),
    defaultValues: {
      proposedRate: '',
      message: '',
    },
  });

  const referralForm = useForm<JobReferralFormValues>({
    resolver: zodResolver(JobReferralSchema),
    defaultValues: {
      candidateUserId: '',
      candidateName: '',
      candidateContact: '',
      note: '',
    },
  });

  const handleOpenReferralModal = (job: JobOpportunity) => {
    setReferralTargetJob(job);
    referralForm.reset({
      candidateUserId: '',
      candidateName: '',
      candidateContact: '',
      note: '',
    });
    setReferralHoneypot('');
  };

  const handleReferralSubmitIntercept = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!referralTargetJob || !onReferCandidate) return;
    const raw = referralForm.getValues();
    const check = validateSecureForm({
      values: [raw.candidateName, raw.candidateContact || '', raw.note],
      csrfToken,
      honeypotValue: referralHoneypot,
    });
    if (!check.valid) {
      onSecurityAlert?.(check.reason || 'Indicação bloqueada por segurança.');
      return;
    }

    await referralForm.handleSubmit((values) => {
      const rate = checkLocalRateLimit(`job_referral_${currentUser.id}`, 12, 60_000);
      if (!rate.success) {
        onSecurityAlert?.('Limite temporário de indicações atingido. Aguarde um momento.');
        return;
      }

      const cleanName = sanitizeText(values.candidateName);
      const cleanContact = sanitizeText(values.candidateContact || '') || undefined;
      const cleanNote = sanitizeText(values.note);
      const targetId = referralTargetJob.id;

      guardedSubmit(
        `refer_job_${targetId}`,
        `${cleanName}|${cleanNote}`,
        () => {
          onReferCandidate(targetId, {
            candidateUserId: values.candidateUserId || undefined,
            candidateName: cleanName,
            candidateContact: cleanContact,
            note: cleanNote,
          });
          dispatchBackgroundTask({
            type: 'notify_proposal',
            entityId: targetId,
            actorId: currentUser.id,
            summary: `Indicação de ${cleanName} para ${referralTargetJob.title}`,
          });
          enqueueNotificationEmail({
            toAlias: referralTargetJob.company,
            subject: `Nova indicação profissional: ${cleanName}`,
            previewText: cleanNote.slice(0, 90),
          });
          setReferralTargetJob(null);
          referralForm.reset();
          setReferralHoneypot('');
        },
        () => onSecurityAlert?.('Esta indicação já foi enviada há poucos segundos.')
      );
    })(e);
  };

  const watchedKind = createForm.watch('opportunityKind');

  const stats = useMemo(() => {
    let empregos = 0;
    let freelances = 0;
    let applied = 0;
    let mine = 0;
    jobs.forEach((j) => {
      if (getJobKind(j) === 'freelance') freelances += 1;
      else empregos += 1;
      if (j.applicants.includes(currentUser.id)) applied += 1;
      if (j.authorId === currentUser.id) mine += 1;
    });
    return { empregos, freelances, applied, mine };
  }, [jobs, currentUser.id]);

  const filteredJobs = useMemo(() => {
    const byTab = jobs.filter((job) => {
      const kind = getJobKind(job);
      if (kindFilter === 'emprego' && kind !== 'emprego') return false;
      if (kindFilter === 'freelance' && kind !== 'freelance') return false;
      if (kindFilter === 'minhas_vagas' && job.authorId !== currentUser.id) return false;
      if (kindFilter === 'minhas_candidaturas' && !job.applicants.includes(currentUser.id))
        return false;
      if (modalityFilter !== 'Todas' && job.modality !== modalityFilter) return false;
      return true;
    });

    const query = debouncedSearch.trim();
    if (!query) return byTab;
    return searchWithFuse(byTab, query, [
      'title',
      'company',
      'location',
      'description',
      'category',
      'budgetOrSalary',
      'skills',
    ]);
  }, [jobs, kindFilter, modalityFilter, debouncedSearch, currentUser.id]);

  const handleOpenProposalModal = (job: JobOpportunity) => {
    const existing = job.proposals?.find((p) => p.userId === currentUser.id);
    setProposalTargetJob(job);
    proposalForm.reset({
      proposedRate: existing?.proposedRate || '',
      message: existing?.message || '',
    });
    setProposalHoneypot('');
  };

  const onCreateValid = (values: JobAdFormValues) => {
    const rateCheck = checkLocalRateLimit(`job_create_${currentUser.id}`, 8, 60_000);
    if (!rateCheck.success) {
      onSecurityAlert?.('Limite temporário de publicações atingido. Aguarde alguns instantes.');
      return;
    }

    const cleanTitle = sanitizeText(values.title);
    const cleanCompany = sanitizeText(values.company);
    const cleanLocation = sanitizeText(values.location) || 'Todo o Brasil · Remoto';
    const cleanLevel =
      sanitizeText(values.level) ||
      (values.opportunityKind === 'freelance' ? 'Projeto Fechado' : 'Pleno');
    const cleanBudget = sanitizeText(values.budgetOrSalary) || undefined;
    const cleanContact = sanitizeText(contactPhoneMask);
    const baseDesc = sanitizeText(values.description);
    const cleanDesc = cleanContact ? `${baseDesc}\nContato rápido: ${cleanContact}` : baseDesc;
    const cleanSkills = values.skillsInput
      .split(',')
      .map((s) => sanitizeText(s).trim())
      .filter(Boolean)
      .slice(0, 6);

    if (!cleanTitle || !cleanCompany || !cleanDesc) return;

    guardedSubmit(
      'create_job_ad',
      `${values.opportunityKind}|${cleanTitle}|${cleanCompany}`,
      () => {
        onAddJob({
          title: cleanTitle,
          company: cleanCompany,
          location: cleanLocation,
          modality: values.modality,
          level: cleanLevel,
          opportunityKind: values.opportunityKind,
          budgetOrSalary: cleanBudget,
          category: values.category,
          skills: cleanSkills,
          description: cleanDesc,
        });
        dispatchBackgroundTask({
          type: 'audit_digest',
          entityId: cleanTitle,
          actorId: currentUser.id,
          summary: `Nova oportunidade publicada: ${cleanTitle}`,
        });
        createForm.reset();
        setContactPhoneMask('');
        setCreateHoneypot('');
        setShowCreateModal(false);
      },
      () => onSecurityAlert?.('Este anúncio já foi enviado há poucos segundos.')
    );
  };

  const handleCreateSubmitIntercept = async (e: React.FormEvent) => {
    e.preventDefault();
    const raw = createForm.getValues();
    const check = validateSecureForm({
      values: [
        raw.title,
        raw.company,
        raw.location,
        raw.level,
        raw.budgetOrSalary,
        raw.skillsInput,
        raw.description,
        contactPhoneMask,
      ],
      csrfToken,
      honeypotValue: createHoneypot,
    });
    if (!check.valid) {
      onSecurityAlert?.(check.reason || 'Envio bloqueado pela proteção de segurança.');
      return;
    }
    await createForm.handleSubmit(onCreateValid)(e);
  };

  const onProposalValid = (values: JobProposalFormValues) => {
    if (!proposalTargetJob) return;
    const rateCheck = checkLocalRateLimit(`job_apply_${currentUser.id}`, 10, 60_000);
    if (!rateCheck.success) {
      onSecurityAlert?.('Muitas candidaturas em sequência. Aguarde um momento.');
      return;
    }

    const cleanMessage = sanitizeText(values.message);
    const cleanRate = sanitizeText(values.proposedRate) || undefined;
    if (!cleanMessage) return;

    const targetId = proposalTargetJob.id;
    const targetTitle = proposalTargetJob.title;
    guardedSubmit(
      `apply_job_${targetId}`,
      `${cleanRate || ''}|${cleanMessage}`,
      () => {
        onSubmitProposal(targetId, cleanMessage, cleanRate);
        dispatchBackgroundTask({
          type: 'notify_proposal',
          entityId: targetId,
          actorId: currentUser.id,
          summary: `Proposta registrada para ${targetTitle}`,
        });
        enqueueNotificationEmail({
          toAlias: proposalTargetJob.company,
          subject: `Nova candidatura em ${targetTitle}`,
          previewText: cleanMessage.slice(0, 90),
        });
        setProposalTargetJob(null);
        proposalForm.reset();
        setProposalHoneypot('');
      },
      () => onSecurityAlert?.('Proposta duplicada evitada.')
    );
  };

  const handleProposalSubmitIntercept = async (e: React.FormEvent) => {
    e.preventDefault();
    const raw = proposalForm.getValues();
    const check = validateSecureForm({
      values: [raw.message, raw.proposedRate],
      csrfToken,
      honeypotValue: proposalHoneypot,
    });
    if (!check.valid) {
      onSecurityAlert?.(check.reason || 'Proposta bloqueada pela proteção de segurança.');
      return;
    }
    await proposalForm.handleSubmit(onProposalValid)(e);
  };

  const handleDeleteClick = async (job: JobOpportunity) => {
    const confirmed = await showSwalConfirm({
      title: 'Encerrar anúncio?',
      text: `Tem certeza que deseja encerrar "${job.title}"? Ele será removido da vitrine de vagas e freelances.`,
      confirmText: 'Sim, encerrar',
      cancelText: 'Voltar',
      danger: true,
    });
    if (confirmed) {
      onDeleteJob(job.id);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2 }}
      className="space-y-5"
    >
      <PageGuide
        title="Painel de Empregos & Freelances"
        description="Publique vagas CLT/PJ ou projetos freelance sob demanda, filtre oportunidades remotas com busca difusa e envie propostas validadas diretamente aos anunciantes."
        example='Alterne entre "Cartões" e "Tabela Comparativa" (TanStack Table) ou clique em "Enviar Proposta" para apresentar seu valor e experiência.'
        tips={[
          'Use as abas "Empregos" e "Freelances" para separar contratações fixas de entregas pontuais.',
          'Todos os formulários validam entradas via React Hook Form + Zod, máscara IMask, CASL RBAC e proteção contra XSS/SQLi.',
        ]}
      />

      {/* Cabeçalho e KPIs */}
      <Card>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-display font-bold text-slate-900 dark:text-slate-100">
              {t('title')}
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
              Anúncios profissionais, contratações recorrentes e projetos freelance com candidatura direta na plataforma.
            </p>
          </div>
          <Button type="button" onClick={() => setShowCreateModal(true)} className="shrink-0 self-start sm:self-center">
            <Icon icon="lucide:plus" className="w-3.5 h-3.5" />
            <span>{t('publish')}</span>
          </Button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 mt-4">
          {[
            { label: 'Empregos Abertos', value: stats.empregos, color: 'text-blue-600 dark:text-blue-400' },
            { label: 'Projetos Freelance', value: stats.freelances, color: 'text-amber-600 dark:text-amber-400' },
            { label: 'Minhas Candidaturas', value: stats.applied, color: 'text-emerald-600 dark:text-emerald-400' },
            { label: 'Meus Anúncios', value: stats.mine, color: 'text-indigo-600 dark:text-indigo-400' },
          ].map((stat) => (
            <div
              key={stat.label}
              className="rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-800 px-3.5 py-2.5"
            >
              <p className="text-[11px] text-slate-500 dark:text-slate-400">{stat.label}</p>
              <p className={`text-lg font-display font-bold font-mono tabular-nums ${stat.color}`}>
                {stat.value}
              </p>
            </div>
          ))}
        </div>

        {/* Filtros + Seletor Cartões / Tabela */}
        <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { id: 'todos', label: 'Todos' },
                  { id: 'emprego', label: 'Empregos' },
                  { id: 'freelance', label: 'Freelances' },
                  { id: 'minhas_candidaturas', label: 'Minhas Candidaturas' },
                  { id: 'minhas_vagas', label: 'Minhas Vagas' },
                ] as { id: KindFilter; label: string }[]
              ).map((btn) => (
                <button
                  key={btn.id}
                  type="button"
                  onClick={() => setKindFilter(btn.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors ${
                    kindFilter === btn.id
                      ? 'btn-brand'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  {btn.label}
                </button>
              ))}
            </div>

            <div className="inline-flex rounded-xl bg-slate-100 dark:bg-slate-800 p-1 gap-1 shrink-0">
              <button
                type="button"
                onClick={() => setJobsViewMode('cards')}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1 transition-colors ${
                  jobsViewMode === 'cards'
                    ? 'bg-white dark:bg-slate-900 text-brand-600 dark:text-brand-400 shadow-xs'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                <Icon icon="lucide:layout-grid" className="w-3.5 h-3.5" />
                <span>{t('viewCards')}</span>
              </button>
              <button
                type="button"
                onClick={() => setJobsViewMode('table')}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1 transition-colors ${
                  jobsViewMode === 'table'
                    ? 'bg-white dark:bg-slate-900 text-brand-600 dark:text-brand-400 shadow-xs'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                <Icon icon="lucide:table" className="w-3.5 h-3.5" />
                <span>{t('viewTable')}</span>
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={modalityFilter}
              onChange={(e) =>
                setModalityFilter(e.target.value as 'Todas' | JobOpportunity['modality'])
              }
              aria-label="Filtrar por modalidade"
              className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 border border-transparent focus:border-brand-500 focus:outline-none"
            >
              <option value="Todas">Todas modalidades</option>
              <option value="Remoto">Remoto</option>
              <option value="Híbrido">Híbrido</option>
              <option value="Presencial">Presencial</option>
            </select>

            <div className="relative flex-1 min-w-[200px]">
              <i className="fas fa-magnifying-glass absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-xs"></i>
              <input
                type="text"
                autoComplete="off"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Buscar cargo, stack ou empresa (busca inteligente)..."
                aria-label="Buscar oportunidades"
                className="w-full pl-8 pr-7 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs text-slate-800 dark:text-slate-100 border border-transparent focus:border-brand-500 focus:outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Limpar busca"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 text-xs"
                >
                  <i className="fas fa-xmark"></i>
                </button>
              )}
            </div>
          </div>
        </div>
      </Card>

      {/* Listagem: Cartões ou Tabela TanStack */}
      {filteredJobs.length === 0 ? (
        <Card className="text-center py-12">
          <div className="w-12 h-12 rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-400 flex items-center justify-center mx-auto mb-3">
            <i className="fas fa-briefcase text-xl"></i>
          </div>
          <h2 className="text-base font-display font-bold text-slate-900 dark:text-slate-100">
            Nenhuma oportunidade encontrada
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Ajuste os filtros ou publique a primeira vaga ou projeto freelance desta categoria.
          </p>
        </Card>
      ) : jobsViewMode === 'table' ? (
        <JobsDataTable
          jobs={filteredJobs}
          users={users}
          currentUserId={currentUser.id}
          onApply={handleOpenProposalModal}
          onRefer={onReferCandidate ? handleOpenReferralModal : undefined}
          onInspectAuthor={(userId) => onNavigate({ type: 'profile', userId })}
        />
      ) : (
        <div className="space-y-4">
          {filteredJobs.map((job) => {
            const author = users.find((u) => u.id === job.authorId);
            const kind = getJobKind(job);
            const isAuthor = canManageOwnedItem(
              ability,
              'JobOpportunity',
              currentUser.id,
              job.authorId
            );
            const hasApplied = job.applicants.includes(currentUser.id);
            const myProposal = job.proposals?.find((p) => p.userId === currentUser.id);
            const showProposals = expandedProposalsJobId === job.id;

            return (
              <Card key={job.id} interactive className="p-5 space-y-3.5">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2.5">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5 mb-1.5">
                      <Badge variant={kind === 'freelance' ? 'warning' : 'default'}>
                        <i
                          className={`fas ${
                            kind === 'freelance' ? 'fa-laptop-code' : 'fa-building'
                          } mr-1`}
                        ></i>
                        {kind === 'freelance' ? 'Projeto Freelance' : 'Emprego CLT/PJ'}
                      </Badge>
                      {job.category && <Badge variant="secondary">{job.category}</Badge>}
                      {isAuthor && <Badge variant="default">Seu Anúncio</Badge>}
                    </div>

                    <h2 className="text-lg font-display font-bold text-slate-900 dark:text-slate-100">
                      {job.title}
                    </h2>
                    <p className="text-xs font-semibold text-brand-600 dark:text-brand-400 mt-0.5">
                      {job.company} · {job.location}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    {job.budgetOrSalary && (
                      <Badge variant="success" className="font-mono font-bold">
                        {job.budgetOrSalary}
                      </Badge>
                    )}
                    <Badge variant="secondary">{job.modality}</Badge>
                    <Badge variant="secondary">{job.level}</Badge>
                  </div>
                </div>

                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-line">
                  {job.description}
                </p>

                {job.skills && job.skills.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {job.skills.map((skill) => (
                      <span
                        key={skill}
                        className="px-2.5 py-0.5 rounded-lg bg-slate-100 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 text-[11px] font-medium"
                      >
                        {skill}
                      </span>
                    ))}
                  </div>
                )}

                {myProposal && (
                  <div className="p-3 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/80 dark:border-emerald-800/40 text-xs">
                    <p className="font-bold text-emerald-800 dark:text-emerald-300">
                      <i className="fas fa-circle-check mr-1.5"></i>Sua proposta enviada
                      {myProposal.proposedRate ? ` (${myProposal.proposedRate})` : ''}
                    </p>
                    <p className="text-slate-700 dark:text-slate-300 mt-1">{myProposal.message}</p>
                  </div>
                )}

                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 text-xs text-slate-500 dark:text-slate-400">
                    {author && (
                      <button
                        type="button"
                        onClick={() => onNavigate({ type: 'profile', userId: author.id })}
                        className="flex items-center gap-2 hover:underline font-medium text-slate-700 dark:text-slate-200"
                      >
                        <Avatar
                          src={author.avatar}
                          alt={author.name}
                          size="sm"
                          bgClass={author.avatarBg}
                        />
                        <span>{author.name}</span>
                      </button>
                    )}
                    <span>· {job.timestamp}</span>
                    <span>
                      ·{' '}
                      <strong className="font-mono text-slate-700 dark:text-slate-200">
                        {job.applicants.length}
                      </strong>{' '}
                      {job.applicants.length === 1 ? 'candidato' : 'candidatos'}
                    </span>
                    <span>
                      ·{' '}
                      <strong className="font-mono text-indigo-600 dark:text-indigo-400">
                        {job.referrals?.length || 0}
                      </strong>{' '}
                      {(job.referrals?.length || 0) === 1 ? 'indicação' : 'indicações'}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {onReferCandidate && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => handleOpenReferralModal(job)}
                      >
                        <Icon icon="lucide:user-plus" className="w-3.5 h-3.5 text-indigo-500" />
                        <span>Indicar Profissional</span>
                      </Button>
                    )}
                    {isAuthor ? (
                      <>
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedProposalsJobId((prev) => (prev === job.id ? null : job.id))
                          }
                          className="px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 transition-colors"
                        >
                          <i className="fas fa-users mr-1.5"></i>
                          {showProposals
                            ? 'Ocultar Candidatos'
                            : `Ver Candidatos (${job.applicants.length + (job.referrals?.length || 0)})`}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteClick(job)}
                          className="px-3.5 py-2 rounded-xl bg-rose-50 dark:bg-rose-950/50 hover:bg-rose-600 hover:text-white text-xs font-semibold text-rose-600 dark:text-rose-400 transition-colors"
                        >
                          <i className="fas fa-trash mr-1.5"></i>Encerrar
                        </button>
                      </>
                    ) : hasApplied ? (
                      <>
                        <button
                          type="button"
                          onClick={() => handleOpenProposalModal(job)}
                          className="px-3.5 py-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 text-xs font-semibold hover:bg-emerald-100 transition-colors"
                        >
                          <i className="fas fa-pen-to-square mr-1.5"></i>Editar Proposta
                        </button>
                        <button
                          type="button"
                          onClick={() => onCancelApplication(job.id)}
                          className="px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:text-rose-600 text-xs font-semibold transition-colors"
                        >
                          Cancelar Candidatura
                        </button>
                      </>
                    ) : (
                      <Button type="button" onClick={() => handleOpenProposalModal(job)}>
                        <i className="fas fa-paper-plane"></i>
                        <span>{kind === 'freelance' ? t('propose') : t('apply')}</span>
                      </Button>
                    )}
                  </div>
                </div>

                {/* Gaveta de Candidatos para o Anunciante */}
                {isAuthor && showProposals && (
                  <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2">
                    <p className="text-xs font-bold text-slate-700 dark:text-slate-200">
                      Candidatos e Propostas Recebidas
                    </p>
                    {job.applicants.length === 0 ? (
                      <p className="text-xs text-slate-400">
                        Nenhuma candidatura recebida até o momento.
                      </p>
                    ) : (
                      job.applicants.map((applicantId) => {
                        const candidate = users.find((u) => u.id === applicantId);
                        const proposal = job.proposals?.find((p) => p.userId === applicantId);
                        return (
                          <div
                            key={applicantId}
                            className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700/70 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                          >
                            <div className="flex items-start gap-2.5 min-w-0">
                              {candidate && (
                                <Avatar
                                  src={candidate.avatar}
                                  alt={candidate.name}
                                  size="sm"
                                  bgClass={candidate.avatarBg}
                                />
                              )}
                              <div className="min-w-0">
                                <button
                                  type="button"
                                  onClick={() =>
                                    candidate &&
                                    onNavigate({ type: 'profile', userId: candidate.id })
                                  }
                                  className="text-xs font-bold text-slate-900 dark:text-slate-100 hover:underline"
                                >
                                  {candidate?.name || 'Profissional da Rede'}
                                </button>
                                <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                                  {proposal?.message || 'Candidatura direta pelo perfil.'}
                                </p>
                              </div>
                            </div>
                            {proposal?.proposedRate && (
                              <span className="px-2.5 py-1 rounded-lg bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 text-xs font-mono font-bold shrink-0 self-start">
                                {proposal.proposedRate}
                              </span>
                            )}
                          </div>
                        );
                      })
                    )}

                    {job.referrals && job.referrals.length > 0 && (
                      <div className="pt-2 space-y-2">
                        <p className="text-xs font-bold text-indigo-700 dark:text-indigo-300">
                          Indicações da Comunidade ({job.referrals.length})
                        </p>
                        {job.referrals.map((ref) => {
                          const referrer = users.find((u) => u.id === ref.referrerId);
                          return (
                            <div
                              key={ref.id}
                              className="p-3 rounded-xl bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-200/70 dark:border-indigo-800/40 text-xs space-y-1"
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <span className="font-bold text-slate-900 dark:text-slate-100">
                                  Indicado: {ref.candidateName}
                                </span>
                                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                                  por {referrer?.name || 'Membro da Rede'} · {ref.timestamp}
                                </span>
                              </div>
                              <p className="text-slate-600 dark:text-slate-300">{ref.note}</p>
                              {ref.candidateContact && (
                                <p className="text-[11px] font-mono text-indigo-600 dark:text-indigo-400">
                                  Contato: {ref.candidateContact}
                                </p>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      )}

      {/* Modal de Publicação (React Hook Form + Zod + IMask) */}
      {showCreateModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Publicar Vaga ou Projeto Freelance"
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <Card className="w-full max-w-xl max-h-[90vh] overflow-y-auto p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-display font-bold text-slate-900 dark:text-slate-100">
                Publicar Vaga ou Projeto Freelance
              </h2>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                aria-label="Fechar modal"
                className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-slate-800 dark:hover:text-white flex items-center justify-center"
              >
                <i className="fas fa-xmark"></i>
              </button>
            </div>

            <form onSubmit={handleCreateSubmitIntercept} autoComplete="off" className="space-y-3.5">
              <SecurityFields
                csrfToken={csrfToken}
                honeypot={createHoneypot}
                onHoneypotChange={setCreateHoneypot}
              />

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    createForm.setValue('opportunityKind', 'freelance');
                    createForm.setValue('level', 'Projeto Fechado');
                  }}
                  className={`p-3 rounded-xl border text-left transition-all ${
                    watchedKind === 'freelance'
                      ? 'border-amber-500 bg-amber-50/70 dark:bg-amber-950/40'
                      : 'border-slate-200 dark:border-slate-700'
                  }`}
                >
                  <p className="text-xs font-bold text-slate-900 dark:text-slate-100">
                    <i className="fas fa-laptop-code text-amber-500 mr-1.5"></i>Projeto Freelance
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    Demanda pontual, sprint ou entrega fechada
                  </p>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    createForm.setValue('opportunityKind', 'emprego');
                    createForm.setValue('level', 'Pleno');
                  }}
                  className={`p-3 rounded-xl border text-left transition-all ${
                    watchedKind === 'emprego'
                      ? 'border-blue-500 bg-blue-50/70 dark:bg-blue-950/40'
                      : 'border-slate-200 dark:border-slate-700'
                  }`}
                >
                  <p className="text-xs font-bold text-slate-900 dark:text-slate-100">
                    <i className="fas fa-building text-blue-500 mr-1.5"></i>Emprego CLT / PJ
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    Posição fixa para integrar sua equipe
                  </p>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Título da Oportunidade *
                  </label>
                  <input
                    type="text"
                    autoComplete="off"
                    {...createForm.register('title')}
                    placeholder={
                      watchedKind === 'freelance'
                        ? 'Ex: Desenvolvimento de Landing Page'
                        : 'Ex: Pessoa Desenvolvedora Full-Stack'
                    }
                    className="w-full px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-sm text-slate-800 dark:text-slate-100 border border-transparent focus:border-brand-500 focus:outline-none"
                  />
                  {createForm.formState.errors.title && (
                    <p className="text-[11px] text-rose-500 mt-1">
                      {createForm.formState.errors.title.message}
                    </p>
                  )}
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Empresa ou Cliente *
                  </label>
                  <input
                    type="text"
                    autoComplete="off"
                    {...createForm.register('company')}
                    placeholder="Ex: Estúdio Horizonte"
                    className="w-full px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-sm text-slate-800 dark:text-slate-100 border border-transparent focus:border-brand-500 focus:outline-none"
                  />
                  {createForm.formState.errors.company && (
                    <p className="text-[11px] text-rose-500 mt-1">
                      {createForm.formState.errors.company.message}
                    </p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Modalidade
                  </label>
                  <select
                    {...createForm.register('modality')}
                    className="w-full px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-sm text-slate-800 dark:text-slate-100 focus:outline-none"
                  >
                    <option value="Remoto">Remoto</option>
                    <option value="Híbrido">Híbrido</option>
                    <option value="Presencial">Presencial</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Área
                  </label>
                  <select
                    {...createForm.register('category')}
                    className="w-full px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-sm text-slate-800 dark:text-slate-100 focus:outline-none"
                  >
                    {JOB_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    {watchedKind === 'freelance' ? 'Orçamento' : 'Faixa Salarial'}
                  </label>
                  <input
                    type="text"
                    autoComplete="off"
                    {...createForm.register('budgetOrSalary')}
                    placeholder={
                      watchedKind === 'freelance' ? 'R$ 2.500 / projeto' : 'R$ 7.500/mês'
                    }
                    className="w-full px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-sm text-slate-800 dark:text-slate-100 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Localização
                  </label>
                  <input
                    type="text"
                    autoComplete="off"
                    {...createForm.register('location')}
                    placeholder="São Paulo, SP · Brasil"
                    className="w-full px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-sm text-slate-800 dark:text-slate-100 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Nível ou Regime
                  </label>
                  <input
                    type="text"
                    autoComplete="off"
                    {...createForm.register('level')}
                    placeholder="Pleno / Projeto Fechado"
                    className="w-full px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-sm text-slate-800 dark:text-slate-100 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    WhatsApp Contato (IMask)
                  </label>
                  <IMaskInput
                    mask="(00) 00000-0000"
                    value={contactPhoneMask}
                    onAccept={(val) => setContactPhoneMask(String(val))}
                    placeholder="(11) 99999-0000"
                    autoComplete="off"
                    className="w-full px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-sm text-slate-800 dark:text-slate-100 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Habilidades (separadas por vírgula)
                </label>
                <input
                  type="text"
                  autoComplete="off"
                  {...createForm.register('skillsInput')}
                  placeholder="React, Figma, SEO Técnico"
                  className="w-full px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-sm text-slate-800 dark:text-slate-100 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Descrição e Entregáveis *
                </label>
                <textarea
                  rows={3}
                  autoComplete="off"
                  {...createForm.register('description')}
                  placeholder="Descreva responsabilidades, prazos e diferenciais..."
                  className="w-full px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-sm text-slate-800 dark:text-slate-100 focus:outline-none"
                />
                {createForm.formState.errors.description && (
                  <p className="text-[11px] text-rose-500 mt-1">
                    {createForm.formState.errors.description.message}
                  </p>
                )}
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <Button type="button" variant="secondary" onClick={() => setShowCreateModal(false)}>
                  Cancelar
                </Button>
                <button type="submit" className="btn-brand px-5 py-2 text-xs">
                  Publicar Anúncio
                </button>
              </div>
            </form>
          </Card>
        </div>
      )}

      {/* Modal de Candidatura / Proposta (React Hook Form + Zod) */}
      {proposalTargetJob && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Candidatar-se ou Enviar Proposta"
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <Card className="w-full max-w-lg p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div className="min-w-0">
                <h2 className="text-lg font-display font-bold text-slate-900 dark:text-slate-100 truncate">
                  {getJobKind(proposalTargetJob) === 'freelance'
                    ? 'Enviar Proposta Freelance'
                    : 'Candidatar-se à Vaga'}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                  {proposalTargetJob.title} · {proposalTargetJob.company}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setProposalTargetJob(null)}
                aria-label="Fechar modal de proposta"
                className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-slate-800 flex items-center justify-center shrink-0"
              >
                <i className="fas fa-xmark"></i>
              </button>
            </div>

            <form
              onSubmit={handleProposalSubmitIntercept}
              autoComplete="off"
              className="space-y-3.5"
            >
              <SecurityFields
                csrfToken={csrfToken}
                honeypot={proposalHoneypot}
                onHoneypotChange={setProposalHoneypot}
              />

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {getJobKind(proposalTargetJob) === 'freelance'
                    ? 'Valor Proposto (opcional)'
                    : 'Pretensão Salarial / Disponibilidade (opcional)'}
                </label>
                <Controller
                  name="proposedRate"
                  control={proposalForm.control}
                  render={({ field }) => (
                    <input
                      {...field}
                      type="text"
                      autoComplete="off"
                      placeholder={
                        getJobKind(proposalTargetJob) === 'freelance'
                          ? 'Ex: R$ 2.400 · Entrega em 7 dias'
                          : 'Ex: R$ 8.500 · Início imediato'
                      }
                      className="w-full px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-sm text-slate-800 dark:text-slate-100 focus:outline-none"
                    />
                  )}
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Apresentação e Experiência *
                </label>
                <textarea
                  rows={4}
                  autoComplete="off"
                  {...proposalForm.register('message')}
                  placeholder="Explique como você pode contribuir, cite entregas anteriores ou sua disponibilidade..."
                  className="w-full px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-sm text-slate-800 dark:text-slate-100 focus:outline-none"
                />
                {proposalForm.formState.errors.message && (
                  <p className="text-[11px] text-rose-500 mt-1">
                    {proposalForm.formState.errors.message.message}
                  </p>
                )}
              </div>

              <div className="flex justify-end gap-2 pt-1">
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => setProposalTargetJob(null)}
                >
                  Voltar
                </Button>
                <button type="submit" className="btn-brand px-5 py-2 text-xs">
                  <i className="fas fa-paper-plane mr-1.5"></i>Confirmar Envio
                </button>
              </div>
            </form>
          </Card>
        </div>
      )}

      {/* Modal de Indicação de Profissional para Vaga */}
      {referralTargetJob && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Indicar Profissional para Oportunidade"
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <Card className="w-full max-w-lg p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div className="min-w-0">
                <h2 className="text-lg font-display font-bold text-slate-900 dark:text-slate-100 truncate">
                  Indicar Profissional para a Vaga
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                  {referralTargetJob.title} · {referralTargetJob.company}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setReferralTargetJob(null)}
                aria-label="Fechar modal de indicação"
                className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-slate-800 flex items-center justify-center shrink-0"
              >
                <i className="fas fa-xmark"></i>
              </button>
            </div>

            <form
              onSubmit={handleReferralSubmitIntercept}
              autoComplete="off"
              className="space-y-3.5"
            >
              <SecurityFields
                csrfToken={csrfToken}
                honeypot={referralHoneypot}
                onHoneypotChange={setReferralHoneypot}
              />

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Escolher Pessoa da Rede (opcional)
                </label>
                <select
                  value={referralForm.watch('candidateUserId') || ''}
                  onChange={(e) => {
                    const selectedId = e.target.value;
                    referralForm.setValue('candidateUserId', selectedId);
                    const member = users.find((u) => u.id === selectedId);
                    if (member) {
                      referralForm.setValue('candidateName', member.name);
                      const firstLink = member.externalLinks?.[0]?.url || member.handle;
                      referralForm.setValue('candidateContact', firstLink);
                    }
                  }}
                  className="w-full px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-sm text-slate-800 dark:text-slate-100 focus:outline-none"
                >
                  <option value="">Outro profissional (digitar nome manualmente)</option>
                  {users
                    .filter((u) => u.id !== currentUser.id)
                    .map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.name} — {u.role}
                      </option>
                    ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Nome do Profissional Indicado *
                  </label>
                  <input
                    type="text"
                    autoComplete="off"
                    {...referralForm.register('candidateName')}
                    placeholder="Ex.: Roberto Souza"
                    className="w-full px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-sm text-slate-800 dark:text-slate-100 focus:outline-none"
                  />
                  {referralForm.formState.errors.candidateName && (
                    <p className="text-[11px] text-rose-500 mt-1">
                      {referralForm.formState.errors.candidateName.message}
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Contato ou Portfólio (opcional)
                  </label>
                  <input
                    type="text"
                    autoComplete="off"
                    {...referralForm.register('candidateContact')}
                    placeholder="LinkedIn, @handle ou WhatsApp"
                    className="w-full px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-sm text-slate-800 dark:text-slate-100 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Por que você indica esta pessoa? *
                </label>
                <textarea
                  rows={3}
                  autoComplete="off"
                  {...referralForm.register('note')}
                  placeholder="Destaque pontos fortes, projetos realizados em conjunto ou perfil técnico..."
                  className="w-full px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-sm text-slate-800 dark:text-slate-100 focus:outline-none"
                />
                {referralForm.formState.errors.note && (
                  <p className="text-[11px] text-rose-500 mt-1">
                    {referralForm.formState.errors.note.message}
                  </p>
                )}
              </div>

              <div className="flex justify-end gap-2 pt-1">
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => setReferralTargetJob(null)}
                >
                  Cancelar
                </Button>
                <button type="submit" className="btn-brand px-5 py-2 text-xs">
                  <i className="fas fa-user-check mr-1.5"></i>Enviar Indicação
                </button>
              </div>
            </form>
          </Card>
        </div>
      )}
    </motion.div>
  );
};
