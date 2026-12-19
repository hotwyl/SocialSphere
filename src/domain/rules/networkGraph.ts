import type { Community, Post, User } from '../types.ts';

export interface ConnectionPathResult {
  degree: number | null;
  pathIds: string[];
  label: string;
}

export interface AffinityResult {
  score: number;
  reasons: string[];
}

/**
 * Calcula o menor grau de separação no grafo de amizades (estilo SixDegrees, 1997).
 * Utiliza busca em largura (BFS) para encontrar o caminho mais curto entre dois membros.
 */
export function computeDegreesOfSeparation(
  users: User[],
  fromUserId: string,
  toUserId: string
): ConnectionPathResult {
  if (!fromUserId || !toUserId) {
    return { degree: null, pathIds: [], label: 'Sem conexão direta' };
  }
  if (fromUserId === toUserId) {
    return { degree: 0, pathIds: [fromUserId], label: 'Seu perfil' };
  }

  const userMap = new Map<string, User>();
  const adjacency = new Map<string, Set<string>>();

  for (const user of users) {
    userMap.set(user.id, user);
    if (!adjacency.has(user.id)) adjacency.set(user.id, new Set());
    for (const friendId of user.friends) {
      adjacency.get(user.id)!.add(friendId);
      if (!adjacency.has(friendId)) adjacency.set(friendId, new Set());
      adjacency.get(friendId)!.add(user.id);
    }
  }

  if (!userMap.has(fromUserId) || !userMap.has(toUserId)) {
    return { degree: null, pathIds: [], label: 'Fora da sua rede' };
  }

  const queue: string[][] = [[fromUserId]];
  const visited = new Set<string>([fromUserId]);

  while (queue.length > 0) {
    const path = queue.shift()!;
    const current = path[path.length - 1];
    const neighbors = adjacency.get(current);
    if (!neighbors) continue;

    for (const nextId of neighbors) {
      if (nextId === toUserId) {
        const fullPath = [...path, nextId];
        const degree = fullPath.length - 1;
        if (degree === 1) {
          return { degree: 1, pathIds: fullPath, label: '1º grau · Amigo direto' };
        }
        const bridgeNames = fullPath
          .slice(1, -1)
          .map((id) => userMap.get(id)?.name.split(' ')[0] || 'Membro');
        return {
          degree,
          pathIds: fullPath,
          label: `${degree}º grau · Via ${bridgeNames.join(' → ')}`,
        };
      }
      if (!visited.has(nextId)) {
        visited.add(nextId);
        queue.push([...path, nextId]);
      }
    }
  }

  return { degree: null, pathIds: [], label: 'Rede distante (sem caminho)' };
}

function extractEducationTokens(education?: string): string[] {
  if (!education) return [];
  return education
    .toLowerCase()
    .split(/[·,/()-]+/)
    .map((t) => t.trim())
    .filter((t) => t.length >= 3);
}

/** Verifica se dois usuários estudaram na mesma instituição ou turma (Classmates.com / Facebook 2004). */
export function hasSharedEducation(userA?: User, userB?: User): boolean {
  if (!userA?.education || !userB?.education) return false;
  const tokensA = new Set(extractEducationTokens(userA.education));
  const tokensB = extractEducationTokens(userB.education);
  return tokensB.some((t) => tokensA.has(t));
}

/** Retorna amigos/membros da mesma instituição ou turma. */
export function getSameClassmates(users: User[], currentUser: User): User[] {
  return users.filter((u) => u.id !== currentUser.id && hasSharedEducation(currentUser, u));
}

/**
 * Calcula afinidade entre dois perfis (Friendster / Tagged / Hi5) combinando
 * amigos em comum, comunidades compartilhadas, cidade, turma e interesses/hashtags.
 */
export function computeAffinityScore(params: {
  currentUser: User;
  targetUser: User;
  communities: Community[];
  posts?: Post[];
}): AffinityResult {
  const { currentUser, targetUser, communities, posts = [] } = params;
  if (currentUser.id === targetUser.id) {
    return { score: 100, reasons: ['Seu perfil'] };
  }

  let score = 20;
  const reasons: string[] = [];

  const mutualFriends = currentUser.friends.filter((id) => targetUser.friends.includes(id));
  if (mutualFriends.length > 0) {
    score += Math.min(35, mutualFriends.length * 14);
    reasons.push(
      `${mutualFriends.length} ${mutualFriends.length === 1 ? 'amigo em comum' : 'amigos em comum'}`
    );
  }

  const sharedCommunities = communities.filter(
    (c) => c.memberIds.includes(currentUser.id) && c.memberIds.includes(targetUser.id)
  );
  if (sharedCommunities.length > 0) {
    score += Math.min(25, sharedCommunities.length * 12);
    reasons.push(
      `${sharedCommunities.length} ${sharedCommunities.length === 1 ? 'comunidade em comum' : 'comunidades em comum'}`
    );
  }

  if (hasSharedEducation(currentUser, targetUser)) {
    score += 15;
    reasons.push('Mesma turma / formação');
  }

  const cityA = currentUser.location.split(',')[0]?.trim().toLowerCase();
  const cityB = targetUser.location.split(',')[0]?.trim().toLowerCase();
  if (cityA && cityB && cityA === cityB) {
    score += 10;
    reasons.push(`Mesma cidade (${targetUser.location.split(',')[0]?.trim()})`);
  }

  const interestsA = new Set((currentUser.interests || []).map((i) => i.toLowerCase()));
  const sharedInterests = (targetUser.interests || []).filter((i) =>
    interestsA.has(i.toLowerCase())
  );
  if (sharedInterests.length > 0) {
    score += Math.min(15, sharedInterests.length * 7);
    reasons.push(`Interesses: ${sharedInterests.slice(0, 2).join(', ')}`);
  } else if (posts.length > 0) {
    const extractTags = (uid: string) => {
      const set = new Set<string>();
      posts
        .filter((p) => p.authorId === uid)
        .forEach((p) => {
          const matches = p.content.matchAll(/#([\p{L}\p{N}_]+)/gu);
          for (const m of matches) set.add(m[1].toLowerCase());
        });
      return set;
    };
    const tagsA = extractTags(currentUser.id);
    const tagsB = extractTags(targetUser.id);
    const overlap = Array.from(tagsA).filter((t) => tagsB.has(t));
    if (overlap.length > 0) {
      score += Math.min(12, overlap.length * 6);
      reasons.push(`Temas em comum (#${overlap[0]})`);
    }
  }

  return {
    score: Math.min(99, score),
    reasons: reasons.length > 0 ? reasons : ['Descoberta na rede'],
  };
}
