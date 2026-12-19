import { appLogger } from './logger.ts';

/**
 * Portas e adaptadores locais seguros para dependências de servidor (BullMQ, Nodemailer, Sharp).
 * TODO(infra): Quando implantar BFF/workers Node.js dedicados com REDIS_URL e SMTP_HOST,
 * conectar estas interfaces aos clientes reais de fila, e-mail e processamento Sharp.
 */

export interface BackgroundJobPayload {
  type: 'notify_proposal' | 'audit_digest' | 'optimize_media';
  entityId: string;
  actorId: string;
  summary: string;
}

export interface QueuedJobReceipt {
  id: string;
  status: 'completed_local' | 'queued_remote';
  createdAtIso: string;
  payload: BackgroundJobPayload;
}

const localQueueHistory: QueuedJobReceipt[] = [];

export function dispatchBackgroundTask(payload: BackgroundJobPayload): QueuedJobReceipt {
  const receipt: QueuedJobReceipt = {
    id: `q-${Date.now()}-${localQueueHistory.length + 1}`,
    status: 'completed_local',
    createdAtIso: new Date().toISOString(),
    payload,
  };
  localQueueHistory.unshift(receipt);
  if (localQueueHistory.length > 50) localQueueHistory.pop();
  appLogger.info({ queueId: receipt.id, type: payload.type }, 'Tarefa processada pelo adaptador local');
  return receipt;
}

export interface MailMessageSpec {
  toAlias: string;
  subject: string;
  previewText: string;
}

export interface MailOutboxEntry extends MailMessageSpec {
  id: string;
  sentAtIso: string;
  transport: 'local_outbox' | 'smtp';
}

const localMailOutbox: MailOutboxEntry[] = [];

export function enqueueNotificationEmail(spec: MailMessageSpec): MailOutboxEntry {
  const entry: MailOutboxEntry = {
    ...spec,
    id: `mail-${Date.now()}`,
    sentAtIso: new Date().toISOString(),
    transport: 'local_outbox',
  };
  localMailOutbox.unshift(entry);
  if (localMailOutbox.length > 25) localMailOutbox.pop();
  appLogger.info({ mailId: entry.id, subject: spec.subject }, 'Notificação registrada na caixa local');
  return entry;
}

export function getLocalInfraTelemetry() {
  return {
    queueCount: localQueueHistory.length,
    outboxCount: localMailOutbox.length,
    recentJobs: localQueueHistory.slice(0, 5),
    recentEmails: localMailOutbox.slice(0, 5),
  };
}
