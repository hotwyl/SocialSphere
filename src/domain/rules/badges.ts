import type { ProfileBadge, User } from '../types';

export const BADGE_CATALOG: ProfileBadge[] = [
  {
    id: 'badge-pioneer',
    name: 'Pioneiro Social',
    description: 'Entrou na primeira onda de membros da comunidade SocialSphere.',
    icon: 'fas fa-compass',
    colorClass: 'from-blue-600 to-indigo-600',
    rarity: 'Raro',
  },
  {
    id: 'badge-storyteller',
    name: 'Contador de Histórias',
    description: 'Publicou momentos nos Stories e interagiu no Feed.',
    icon: 'fas fa-camera-retro',
    colorClass: 'from-rose-500 to-orange-500',
    rarity: 'Comum',
  },
  {
    id: 'badge-forum-sage',
    name: 'Sábio do Fórum',
    description: 'Contribuiu com respostas úteis em debates públicos e comunidades.',
    icon: 'fas fa-graduation-cap',
    colorClass: 'from-emerald-600 to-teal-600',
    rarity: 'Épico',
  },
  {
    id: 'badge-market-pro',
    name: 'Negociante Confiável',
    description: 'Participou do Marketplace com vendas, trocas ou doações.',
    icon: 'fas fa-handshake',
    colorClass: 'from-purple-600 to-indigo-600',
    rarity: 'Raro',
  },
  {
    id: 'badge-scrap-friend',
    name: 'Mestre dos Recados',
    description: 'Manteve viva a tradição de scraps e depoimentos sinceros.',
    icon: 'fas fa-envelope-open-text',
    colorClass: 'from-sky-500 to-blue-600',
    rarity: 'Comum',
  },
  {
    id: 'badge-legend',
    name: 'Estrela da Rede',
    description: 'Selo colecionável de prestígio para perfis altamente engajados.',
    icon: 'fas fa-star',
    colorClass: 'from-amber-500 to-orange-600',
    rarity: 'Lendário',
  },
  {
    id: 'badge-arena-champion',
    name: 'Campeão da Arena',
    description: 'Competiu em jogos de plataforma, duelos online e clássicos das redes sociais.',
    icon: 'fas fa-gamepad',
    colorClass: 'from-fuchsia-600 to-indigo-600',
    rarity: 'Épico',
  },
  {
    id: 'badge-connector',
    name: 'Conector de Graus',
    description: 'Conectou turmas, endossou habilidades e ampliou sua rede em múltiplos graus.',
    icon: 'fas fa-circle-nodes',
    colorClass: 'from-cyan-600 to-blue-600',
    rarity: 'Raro',
  },
  {
    id: 'badge-live-star',
    name: 'Estrela Ao Vivo',
    description: 'Participou de transmissões ao vivo, salas de voz e duetos de Shorts.',
    icon: 'fas fa-tower-broadcast',
    colorClass: 'from-rose-600 to-pink-600',
    rarity: 'Épico',
  },
  {
    id: 'badge-note-guardian',
    name: 'Guardião de Contexto',
    description: 'Contribuiu com Notas da Comunidade úteis para manter conversas transparentes.',
    icon: 'fas fa-shield-halved',
    colorClass: 'from-teal-600 to-emerald-600',
    rarity: 'Lendário',
  },
];

export function getBadgeById(id: string): ProfileBadge | undefined {
  return BADGE_CATALOG.find((b) => b.id === id);
}

/** Adiciona um selo à coleção do usuário sem duplicar. */
export function collectProfileBadge(user: User, badgeId: string): User {
  if (!getBadgeById(badgeId)) return user;
  const unlocked = user.unlockedBadges || [];
  if (unlocked.includes(badgeId)) return user;
  return { ...user, unlockedBadges: [...unlocked, badgeId] };
}

/** Equipa ou remove um selo da vitrine do perfil (máximo 3 exibidos no cabeçalho). */
export function toggleEquipProfileBadge(
  user: User,
  badgeId: string,
  maxEquipped = 3
): User {
  const withCollected = collectProfileBadge(user, badgeId);
  const equipped = withCollected.equippedBadges || [];
  if (equipped.includes(badgeId)) {
    return {
      ...withCollected,
      equippedBadges: equipped.filter((id) => id !== badgeId),
    };
  }
  const nextEquipped =
    equipped.length >= maxEquipped ? [...equipped.slice(1), badgeId] : [...equipped, badgeId];
  return { ...withCollected, equippedBadges: nextEquipped };
}
