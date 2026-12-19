import * as Sentry from '@sentry/react';
import { appLogger } from './logger';

const sentryDsn =
  typeof import.meta !== 'undefined'
    ? (import.meta as { env?: Record<string, string | undefined> }).env?.VITE_SENTRY_DSN
    : undefined;

const sentryEnv =
  typeof import.meta !== 'undefined'
    ? (import.meta as { env?: Record<string, string | undefined> }).env?.VITE_APP_ENV || 'development'
    : 'development';

let initialized = false;

/**
 * Inicializa Sentry React exclusivamente quando VITE_SENTRY_DSN estiver presente no ambiente,
 * removendo dados sensíveis antes do envio. Em modo local, registra no logger estruturado Pino.
 */
export function initTelemetry() {
  if (initialized) return;
  initialized = true;

  if (sentryDsn && sentryDsn.trim().length > 0) {
    Sentry.init({
      dsn: sentryDsn.trim(),
      environment: sentryEnv,
      tracesSampleRate: 0.1,
      beforeSend(event) {
        if (event.request?.headers) {
          delete event.request.headers.Authorization;
          delete event.request.headers.Cookie;
        }
        return event;
      },
    });
  }
}

export function captureAppException(error: unknown, context?: Record<string, unknown>) {
  appLogger.error({ context, error: String(error) }, 'Exceção capturada na aplicação');
  if (sentryDsn) {
    Sentry.captureException(error, { extra: context });
  }
}
