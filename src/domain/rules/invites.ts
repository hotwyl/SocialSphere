import type { User, UserInvite } from '../types.ts';
import { sanitizeText } from '../../infrastructure/security/security.ts';

/** Gera um código legível e único de convite em pt-BR (ex.: SPHERE-ALICE-4821). */
export function generateInviteCode(inviterName: string, salt?: string): string {
  const cleanPrefix = inviterName
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .split(/\s+/)[0]
    .replace(/[^a-zA-Z0-9]/g, '')
    .toUpperCase()
    .slice(0, 8) || 'REDE';
  const suffix =
    salt ||
    Math.floor(1000 + Math.random() * 9000).toString(10);
  return `SPHERE-${cleanPrefix}-${suffix}`;
}

/** Constrói a URL compartilhável de convite com parâmetro seguro `?convite=`. */
export function buildInviteShareUrl(code: string, origin = 'https://socialsphere.app'): string {
  return `${origin.replace(/\/+$/, '')}/?convite=${encodeURIComponent(code.trim())}`;
}

/** Cria e registra um convite para novo usuário sem duplicar convites pendentes idênticos. */
export function createUserInvite(
  invites: UserInvite[],
  params: {
    inviterId: string;
    inviterName: string;
    recipientName?: string;
    recipientEmail?: string;
    personalNote?: string;
    id?: string;
    code?: string;
  }
): { invites: UserInvite[]; created: UserInvite; duplicate: boolean } {
  const cleanName = sanitizeText(params.recipientName || '').slice(0, 80);
  const cleanEmail = sanitizeText(params.recipientEmail || '').toLowerCase().slice(0, 120);
  const cleanNote = sanitizeText(params.personalNote || '').slice(0, 280);

  if (cleanEmail) {
    const existing = invites.find(
      (i) =>
        i.inviterId === params.inviterId &&
        i.status === 'pending' &&
        (i.recipientEmail || '').toLowerCase() === cleanEmail
    );
    if (existing) {
      return { invites, created: existing, duplicate: true };
    }
  }

  const code = params.code || generateInviteCode(params.inviterName);
  const created: UserInvite = {
    id: params.id || `inv-${Date.now()}`,
    code,
    inviterId: params.inviterId,
    recipientName: cleanName || undefined,
    recipientEmail: cleanEmail || undefined,
    personalNote: cleanNote || undefined,
    status: 'pending',
    createdAt: 'Agora mesmo',
  };

  return { invites: [created, ...invites], created, duplicate: false };
}

/** Resgata um código de convite pendente e gera o perfil inicial do novo membro conectado. */
export function acceptUserInvite(
  invites: UserInvite[],
  code: string,
  guest: {
    name: string;
    role: string;
    location: string;
    bio?: string;
    userId?: string;
  }
): { invites: UserInvite[]; newUser: User | null; inviterId?: string; reason?: string } {
  const normalizedCode = code.trim().toUpperCase();
  const target = invites.find((i) => i.code.toUpperCase() === normalizedCode);

  if (!target) {
    return { invites, newUser: null, reason: 'Código de convite não encontrado.' };
  }
  if (target.status === 'accepted') {
    return { invites, newUser: null, reason: 'Este convite já foi utilizado por outro membro.' };
  }

  const cleanName = sanitizeText(guest.name);
  const cleanRole = sanitizeText(guest.role) || 'Membro da Comunidade';
  const cleanLocation = sanitizeText(guest.location) || 'Brasil';
  const cleanBio =
    sanitizeText(guest.bio || '') ||
    'Chegou à SocialSphere por convite direto da comunidade.';

  if (!cleanName) {
    return { invites, newUser: null, reason: 'Informe o nome do novo usuário.' };
  }

  const slug = cleanName
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
    .slice(0, 16);

  const newUserId = guest.userId || `user-inv-${Date.now()}`;
  const newUser: User = {
    id: newUserId,
    name: cleanName,
    handle: `@${slug || 'novomembro'}`,
    avatar: '',
    avatarBg: 'from-teal-600 to-emerald-700',
    coverPhoto: '',
    status: 'Online' as User['status'],
    hasStory: false,
    friends: [target.inviterId],
    followers: 1,
    following: 1,
    bio: cleanBio,
    extendedBio: 'Novo integrante convidado para participar das comunidades, fóruns e oportunidades da rede.',
    location: cleanLocation,
    role: cleanRole,
    profileTheme: 'emerald',
    unlockedBadges: ['badge-pioneer'],
    equippedBadges: ['badge-pioneer'],
    invitedBy: target.inviterId,
  };

  const nextInvites: UserInvite[] = invites.map((inv) =>
    inv.id === target.id
      ? {
          ...inv,
          status: 'accepted',
          acceptedAt: 'Agora mesmo',
          joinedUserId: newUserId,
          recipientName: inv.recipientName || cleanName,
        }
      : inv
  );

  return { invites: nextInvites, newUser, inviterId: target.inviterId };
}

export function getInviteStats(invites: UserInvite[], inviterId: string) {
  const mine = invites.filter((i) => i.inviterId === inviterId);
  return {
    totalSent: mine.length,
    pendingCount: mine.filter((i) => i.status === 'pending').length,
    acceptedCount: mine.filter((i) => i.status === 'accepted').length,
  };
}
