import type { User, UserSkill } from '../types.ts';
import { sanitizeText } from '../../infrastructure/security/security.ts';

export interface DailyFortune {
  title: string;
  message: string;
  luckyNumber: number;
  luckyColor: string;
}

const ORKUT_FORTUNES: Omit<DailyFortune, 'luckyNumber'>[] = [
  {
    title: 'Conexão Inesperada',
    message: 'Um comentário sincero hoje vai reacender uma amizade de longa data.',
    luckyColor: 'Azul Aurora',
  },
  {
    title: 'Criatividade em Alta',
    message: 'Compartilhe aquela ideia que está guardada no rascunho — a comunidade vai apoiar.',
    luckyColor: 'Índigo',
  },
  {
    title: 'Semente de Parceria',
    message: 'Uma conversa no chat ou no fórum abrirá espaço para um novo projeto colaborativo.',
    luckyColor: 'Esmeralda',
  },
  {
    title: 'Energia Positiva',
    message: 'Sua atenção aos detalhes inspira quem acompanha suas publicações.',
    luckyColor: 'Âmbar Solar',
  },
  {
    title: 'Horizonte Aberto',
    message: 'Explorar uma nova comunidade trará aprendizados e ótimas trocas nesta semana.',
    luckyColor: 'Ciano',
  },
  {
    title: 'Reconhecimento Real',
    message: 'Alguém valorizou muito uma ajuda ou depoimento que você deixou recentemente.',
    luckyColor: 'Violeta',
  },
  {
    title: 'Equilíbrio & Foco',
    message: 'Pequenos passos consistentes valem mais do que pressa: celebre seus avanços hoje.',
    luckyColor: 'Terracota',
  },
];

/**
 * Sorte do Dia estilo Orkut (2004): gera uma mensagem determinística por usuário e dia.
 */
export function getDailyFortune(userId: string, dateKey?: string, offset = 0): DailyFortune {
  const day = dateKey || new Date().toISOString().slice(0, 10);
  const seed = `${userId}:${day}`;
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  const index = (hash + Math.max(0, offset)) % ORKUT_FORTUNES.length;
  const luckyNumber = ((hash + offset * 7) % 89) + 10;
  return {
    ...ORKUT_FORTUNES[index],
    luckyNumber,
  };
}

/** Alterna o estado "Sou Fã" de um usuário (Orkut). Não permite virar fã de si mesmo. */
export function toggleProfileFan(
  users: User[],
  targetUserId: string,
  actorId: string
): { users: User[]; isNowFan: boolean } {
  if (!targetUserId || !actorId || targetUserId === actorId) {
    return { users, isNowFan: false };
  }
  let isNowFan = false;
  const nextUsers = users.map((u) => {
    if (u.id !== targetUserId) return u;
    const currentFans = u.fans || [];
    const alreadyFan = currentFans.includes(actorId);
    isNowFan = !alreadyFan;
    return {
      ...u,
      fans: alreadyFan
        ? currentFans.filter((id) => id !== actorId)
        : [...currentFans, actorId],
    };
  });
  return { users: nextUsers, isNowFan };
}

/**
 * Envia um "Luv" estilo Bebo (2005) para o perfil de outro membro (1 por usuário no ciclo atual).
 */
export function sendProfileLuv(
  users: User[],
  targetUserId: string,
  actorId: string
): { users: User[]; sentNow: boolean } {
  if (!targetUserId || !actorId || targetUserId === actorId) {
    return { users, sentNow: false };
  }
  let sentNow = false;
  const nextUsers = users.map((u) => {
    if (u.id !== targetUserId) return u;
    const currentLuvsBy = u.luvsBy || [];
    if (currentLuvsBy.includes(actorId)) {
      return u;
    }
    sentNow = true;
    return {
      ...u,
      luvsCount: (u.luvsCount ?? currentLuvsBy.length) + 1,
      luvsBy: [...currentLuvsBy, actorId],
    };
  });
  return { users: nextUsers, sentNow };
}

/** Adiciona uma nova competência profissional (LinkedIn) ao perfil sem duplicar. */
export function addUserSkill(user: User, rawSkillName: string): User {
  const cleanName = sanitizeText(rawSkillName).slice(0, 40);
  if (!cleanName) return user;
  const existing = user.skills || [];
  if (existing.length >= 12) return user;
  if (existing.some((s) => s.name.toLowerCase() === cleanName.toLowerCase())) {
    return user;
  }
  const nextSkills: UserSkill[] = [...existing, { name: cleanName, endorsedBy: [] }];
  return { ...user, skills: nextSkills };
}

/** Remove uma competência do próprio perfil. */
export function removeUserSkill(user: User, skillName: string): User {
  const existing = user.skills || [];
  return {
    ...user,
    skills: existing.filter((s) => s.name.toLowerCase() !== skillName.toLowerCase()),
  };
}

/** Endossa ou remove o endosso em uma competência de outro usuário (LinkedIn). */
export function toggleSkillEndorsement(
  users: User[],
  targetUserId: string,
  skillName: string,
  actorId: string
): { users: User[]; endorsedNow: boolean } {
  if (!targetUserId || !actorId || targetUserId === actorId) {
    return { users, endorsedNow: false };
  }
  let endorsedNow = false;
  const nextUsers = users.map((u) => {
    if (u.id !== targetUserId) return u;
    const nextSkills = (u.skills || []).map((skill) => {
      if (skill.name.toLowerCase() !== skillName.toLowerCase()) return skill;
      const already = skill.endorsedBy.includes(actorId);
      endorsedNow = !already;
      return {
        ...skill,
        endorsedBy: already
          ? skill.endorsedBy.filter((id) => id !== actorId)
          : [...skill.endorsedBy, actorId],
      };
    });
    return { ...u, skills: nextSkills };
  });
  return { users: nextUsers, endorsedNow };
}
