import type { JobOpportunity, JobOpportunityKind, JobProposal, JobReferral, Post } from '../types';

export const DEFAULT_BOARDS = ['Inspirações', 'Design & UI', 'Tecnologia', 'Viagens'];

export function getPostBoard(post: Post, userId: string): string {
  return post.savedBoards?.[userId] || 'Inspirações';
}

export function getAvailableBoards(posts: Post[], userId: string): string[] {
  const boards = new Set<string>(DEFAULT_BOARDS);
  posts.forEach((p) => {
    if (p.savedBy?.includes(userId)) {
      boards.add(getPostBoard(p, userId));
    }
  });
  return Array.from(boards);
}

export function assignPostToBoard(
  posts: Post[],
  postId: string,
  userId: string,
  boardName: string
): Post[] {
  const clean = boardName.trim() || 'Inspirações';
  return posts.map((p) => {
    if (p.id !== postId) return p;
    const savedBy = p.savedBy?.includes(userId) ? p.savedBy : [...(p.savedBy || []), userId];
    return {
      ...p,
      savedBy,
      savedBoards: { ...(p.savedBoards || {}), [userId]: clean },
    };
  });
}

/** Determina se uma oportunidade é vaga de emprego ou projeto freelance (compatível com dados legados). */
export function getJobKind(job: JobOpportunity): JobOpportunityKind {
  if (job.opportunityKind === 'emprego' || job.opportunityKind === 'freelance') {
    return job.opportunityKind;
  }
  const normalized = `${job.level} ${job.title}`.toLowerCase();
  return normalized.includes('freelanc') || normalized.includes('projeto') ? 'freelance' : 'emprego';
}

export function toggleJobApplication(
  jobs: JobOpportunity[],
  jobId: string,
  userId: string
): JobOpportunity[] {
  return jobs.map((job) => {
    if (job.id !== jobId) return job;
    const applied = job.applicants.includes(userId);
    return {
      ...job,
      applicants: applied
        ? job.applicants.filter((id) => id !== userId)
        : [...job.applicants, userId],
      proposals: applied
        ? (job.proposals || []).filter((p) => p.userId !== userId)
        : job.proposals,
    };
  });
}

/** Registra ou atualiza a candidatura de um usuário com proposta/mensagem para vaga ou freelance. */
export function submitJobProposal(
  jobs: JobOpportunity[],
  jobId: string,
  userId: string,
  message: string,
  proposedRate?: string,
  proposalId?: string
): JobOpportunity[] {
  const cleanMessage = message.trim();
  const cleanRate = proposedRate?.trim() || undefined;
  return jobs.map((job) => {
    if (job.id !== jobId) return job;
    const applicants = job.applicants.includes(userId) ? job.applicants : [...job.applicants, userId];
    const existingProposals = (job.proposals || []).filter((p) => p.userId !== userId);
    const nextProposal: JobProposal = {
      id: proposalId || `prop-${Date.now()}`,
      userId,
      message: cleanMessage || 'Candidatura enviada pelo perfil profissional na SocialSphere.',
      proposedRate: cleanRate,
      timestamp: 'Agora mesmo',
    };
    return {
      ...job,
      applicants,
      proposals: [nextProposal, ...existingProposals],
    };
  });
}

/** Cancela candidatura e remove eventual proposta enviada pelo usuário. */
export function cancelJobApplication(
  jobs: JobOpportunity[],
  jobId: string,
  userId: string
): JobOpportunity[] {
  return jobs.map((job) => {
    if (job.id !== jobId) return job;
    return {
      ...job,
      applicants: job.applicants.filter((id) => id !== userId),
      proposals: (job.proposals || []).filter((p) => p.userId !== userId),
    };
  });
}

/** Remove um anúncio de vaga ou freelance da listagem. */
export function deleteJobOpportunity(jobs: JobOpportunity[], jobId: string): JobOpportunity[] {
  return jobs.filter((job) => job.id !== jobId);
}

/** Registra uma indicação de profissional ou colega da rede para uma vaga/freelance. */
export function submitJobReferral(
  jobs: JobOpportunity[],
  jobId: string,
  params: {
    referrerId: string;
    candidateUserId?: string;
    candidateName: string;
    candidateContact?: string;
    note: string;
    id?: string;
  }
): { jobs: JobOpportunity[]; duplicate: boolean } {
  const cleanName = params.candidateName.trim();
  const cleanNote = params.note.trim();
  const cleanContact = params.candidateContact?.trim() || undefined;
  if (!cleanName || !cleanNote) return { jobs, duplicate: false };

  let duplicate = false;
  const updated = jobs.map((job) => {
    if (job.id !== jobId) return job;
    const existing = job.referrals || [];
    const alreadyReferred = existing.some(
      (r) =>
        r.referrerId === params.referrerId &&
        ((params.candidateUserId && r.candidateUserId === params.candidateUserId) ||
          r.candidateName.toLowerCase() === cleanName.toLowerCase())
    );
    if (alreadyReferred) {
      duplicate = true;
      return job;
    }

    const referral: JobReferral = {
      id: params.id || `ref-${Date.now()}`,
      referrerId: params.referrerId,
      candidateUserId: params.candidateUserId || undefined,
      candidateName: cleanName,
      candidateContact: cleanContact,
      note: cleanNote,
      timestamp: 'Agora mesmo',
    };
    return {
      ...job,
      referrals: [referral, ...existing],
    };
  });

  return { jobs: updated, duplicate };
}
