import { AbilityBuilder, createMongoAbility, type MongoAbility } from '@casl/ability';
import type { User } from '../types.ts';

export type AppAction = 'manage' | 'create' | 'read' | 'update' | 'delete' | 'apply';
export type AppSubject =
  | 'Post'
  | 'JobOpportunity'
  | 'MarketplaceItem'
  | 'ForumThread'
  | 'CommunityEvent'
  | 'LocalWhisper'
  | 'Profile'
  | 'Analytics'
  | 'all';

export type AppAbility = MongoAbility<[AppAction, AppSubject]>;

/**
 * Define regras CASL de autorização (RBAC/ABAC) para o usuário autenticado.
 * Segue princípio do menor privilégio: leitura aberta para recursos públicos e
 * escrita/exclusão restrita ao próprio autor.
 */
export function defineAbilitiesFor(currentUser?: Pick<User, 'id' | 'isFounder'> | null): AppAbility {
  const { can, cannot, build } = new AbilityBuilder<AppAbility>(createMongoAbility);

  can('read', [
    'Post',
    'JobOpportunity',
    'MarketplaceItem',
    'ForumThread',
    'CommunityEvent',
    'LocalWhisper',
    'Profile',
    'Analytics',
  ]);

  if (!currentUser?.id) {
    cannot(['create', 'update', 'delete', 'apply'], 'all');
    return build();
  }

  can(['create', 'apply'], ['Post', 'JobOpportunity', 'MarketplaceItem', 'ForumThread', 'CommunityEvent', 'LocalWhisper']);
  can(['update', 'delete'], ['Post', 'JobOpportunity', 'ForumThread'], {
    authorId: currentUser.id,
  } as Record<string, unknown>);
  can(['update', 'delete'], 'CommunityEvent', {
    organizerId: currentUser.id,
  } as Record<string, unknown>);
  can(['update', 'delete'], 'MarketplaceItem', {
    sellerId: currentUser.id,
  } as Record<string, unknown>);
  can('update', 'Profile', { id: currentUser.id } as Record<string, unknown>);

  return build();
}

export function canManageOwnedItem(
  ability: Pick<AppAbility, 'can'>,
  subject: AppSubject,
  currentUserId: string,
  ownerId?: string
): boolean {
  if (!ownerId || !currentUserId) return false;
  if (ownerId !== currentUserId) return false;
  return ability.can('delete', subject) || ability.can('update', subject);
}
