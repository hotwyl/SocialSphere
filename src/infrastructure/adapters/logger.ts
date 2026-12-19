import pino from 'pino';

const resolvedLevel =
  (typeof import.meta !== 'undefined' &&
    (import.meta as { env?: Record<string, string | undefined> }).env?.VITE_LOG_LEVEL) ||
  'info';

/**
 * Logger estruturado Pino configurado para browser/Node com remoção automática de segredos.
 */
export const appLogger = pino({
  level: resolvedLevel,
  redact: {
    paths: [
      'password',
      'token',
      'csrfToken',
      'secret',
      'authorization',
      '*.password',
      '*.token',
      '*.csrfToken',
    ],
    censor: '[REDACTADO]',
  },
  browser: {
    asObject: true,
  },
});

export function logSecurityEvent(event: string, context: Record<string, unknown> = {}) {
  appLogger.warn({ category: 'security', event, ...context }, `[Segurança] ${event}`);
}
