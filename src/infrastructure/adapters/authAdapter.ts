import { createAuthClient } from 'better-auth/client';
import type { User } from '../../domain/types';
import { appLogger } from './logger';

const envBaseUrl =
  typeof import.meta !== 'undefined'
    ? (import.meta as { env?: Record<string, string | undefined> }).env?.VITE_AUTH_BASE_URL
    : undefined;

/**
 * Cliente Better Auth conectado automaticamente quando VITE_AUTH_BASE_URL está configurado.
 * Em modo SPA local/offline (padrão), opera em sessão local isolada sem credenciais fixas.
 */
export const betterAuthClient = envBaseUrl
  ? createAuthClient({ baseURL: envBaseUrl })
  : null;

export interface AuthSessionSnapshot {
  mode: 'better-auth-remote' | 'local-offline-session';
  authenticated: boolean;
  userId: string;
  handle: string;
}

export function resolveActiveSession(currentUser: User | null): AuthSessionSnapshot {
  const mode = betterAuthClient ? 'better-auth-remote' : 'local-offline-session';
  appLogger.debug({ mode, userId: currentUser?.id }, 'Sessão resolvida via AuthAdapter');
  return {
    mode,
    authenticated: Boolean(currentUser?.id),
    userId: currentUser?.id || '',
    handle: currentUser?.handle || '',
  };
}
