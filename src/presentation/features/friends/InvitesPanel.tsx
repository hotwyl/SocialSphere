import React, { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useCopyToClipboard } from 'usehooks-ts';
import { Icon } from '@iconify/react';
import type { User, UserInvite } from '../../../domain/types';
import type { View } from '../../../domain/navigation';
import { Card } from '../../../shared/components/Card';
import { Badge } from '../../../shared/components/Badge';
import { Button } from '../../../shared/components/Button';
import { SecurityFields } from '../../../shared/components/SecurityFields';
import { getCsrfToken, sanitizeText, validateSecureForm } from '../../../infrastructure/security/security';
import { useGuardedSubmit } from '../../../application/hooks/requestGuard';
import { buildInviteShareUrl, getInviteStats } from '../../../domain/rules/invites';
import { AcceptInviteSchema, UserInviteSchema } from '../../../domain/schemas/socialSchemas';
import { checkLocalRateLimit } from '../../../infrastructure/adapters/rateLimitAdapter';
import { dispatchBackgroundTask, enqueueNotificationEmail } from '../../../infrastructure/adapters/infraAdapters';
import { z } from 'zod';

type UserInviteFormValues = z.infer<typeof UserInviteSchema>;
type AcceptInviteFormValues = z.infer<typeof AcceptInviteSchema>;

interface InvitesPanelProps {
  invites: UserInvite[];
  users: User[];
  currentUser: User;
  onCreateInvite: (data: {
    recipientName: string;
    recipientEmail?: string;
    personalNote?: string;
  }) => UserInvite | null;
  onAcceptInvite: (data: {
    code: string;
    name: string;
    role: string;
    location: string;
  }) => void;
  onNavigate: (view: View) => void;
  onNotifyToast?: (msg: string, variant?: 'success' | 'warning' | 'info') => void;
  onSecurityAlert?: (msg: string) => void;
}

export const InvitesPanel: React.FC<InvitesPanelProps> = ({
  invites,
  users,
  currentUser,
  onCreateInvite,
  onAcceptInvite,
  onNavigate,
  onNotifyToast,
  onSecurityAlert,
}) => {
  const [, copyToClipboard] = useCopyToClipboard();
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [createHoneypot, setCreateHoneypot] = useState('');
  const [acceptHoneypot, setAcceptHoneypot] = useState('');

  const csrfToken = getCsrfToken();
  const guardedSubmit = useGuardedSubmit(600);

  const stats = useMemo(
    () => getInviteStats(invites, currentUser.id),
    [invites, currentUser.id]
  );

  const personalInviteCode = useMemo(() => {
    const firstPending = invites.find(
      (i) => i.inviterId === currentUser.id && i.status === 'pending'
    );
    return firstPending?.code || `SPHERE-${currentUser.id.toUpperCase()}-VIP`;
  }, [invites, currentUser.id]);

  const personalShareUrl = useMemo(() => {
    const origin =
      typeof window !== 'undefined' && window.location?.origin
        ? window.location.origin
        : 'https://socialsphere.app';
    return buildInviteShareUrl(personalInviteCode, origin);
  }, [personalInviteCode]);

  const createForm = useForm<UserInviteFormValues>({
    resolver: zodResolver(UserInviteSchema),
    defaultValues: {
      recipientName: '',
      recipientEmail: '',
      personalNote: '',
    },
  });

  const acceptForm = useForm<AcceptInviteFormValues>({
    resolver: zodResolver(AcceptInviteSchema),
    defaultValues: {
      code: personalInviteCode,
      name: '',
      role: '',
      location: '',
    },
  });

  const handleCopy = async (text: string, key: string) => {
    await copyToClipboard(text);
    setCopiedKey(key);
    onNotifyToast?.('Link/código de convite copiado!', 'success');
    window.setTimeout(() => {
      setCopiedKey((prev) => (prev === key ? null : prev));
    }, 2200);
  };

  const handleCreateIntercept = async (e: React.FormEvent) => {
    e.preventDefault();
    const raw = createForm.getValues();
    const check = validateSecureForm({
      values: [raw.recipientName, raw.recipientEmail, raw.personalNote],
      csrfToken,
      honeypotValue: createHoneypot,
    });
    if (!check.valid) {
      onSecurityAlert?.(check.reason || 'Convite bloqueado por segurança.');
      return;
    }

    await createForm.handleSubmit((values) => {
      const rate = checkLocalRateLimit(`invite_${currentUser.id}`, 10, 60_000);
      if (!rate.success) {
        onSecurityAlert?.('Limite temporário de convites atingido. Aguarde um momento.');
        return;
      }

      const cleanName = sanitizeText(values.recipientName);
      const cleanEmail = sanitizeText(values.recipientEmail);
      const cleanNote = sanitizeText(values.personalNote);

      guardedSubmit(
        'create_user_invite',
        `${cleanName}|${cleanEmail}`,
        () => {
          const created = onCreateInvite({
            recipientName: cleanName,
            recipientEmail: cleanEmail || undefined,
            personalNote: cleanNote || undefined,
          });
          if (created) {
            enqueueNotificationEmail({
              toAlias: cleanEmail || cleanName,
              subject: `${currentUser.name} convidou você para a SocialSphere`,
              previewText: `Código de acesso: ${created.code}`,
            });
            dispatchBackgroundTask({
              type: 'audit_digest',
              entityId: created.code,
              actorId: currentUser.id,
              summary: `Convite emitido para ${cleanName}`,
            });
            acceptForm.setValue('code', created.code);
          }
          createForm.reset();
          setCreateHoneypot('');
        },
        () => onSecurityAlert?.('Este convite acabou de ser enviado.')
      );
    })(e);
  };

  const handleAcceptIntercept = async (e: React.FormEvent) => {
    e.preventDefault();
    const raw = acceptForm.getValues();
    const check = validateSecureForm({
      values: [raw.code, raw.name, raw.role, raw.location],
      csrfToken,
      honeypotValue: acceptHoneypot,
    });
    if (!check.valid) {
      onSecurityAlert?.(check.reason || 'Aceite bloqueado por segurança.');
      return;
    }

    await acceptForm.handleSubmit((values) => {
      guardedSubmit(
        'accept_user_invite',
        `${values.code}|${values.name}`,
        () => {
          onAcceptInvite({
            code: sanitizeText(values.code).toUpperCase(),
            name: sanitizeText(values.name),
            role: sanitizeText(values.role),
            location: sanitizeText(values.location),
          });
          acceptForm.reset({ code: '', name: '', role: '', location: '' });
          setAcceptHoneypot('');
        },
        () => onSecurityAlert?.('Resgate já processado recentemente.')
      );
    })(e);
  };

  const myInvites = invites.filter((inv) => inv.inviterId === currentUser.id);

  return (
    <div className="space-y-4">
      {/* Cabeçalho e Link Rápido */}
      <Card className="p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-display font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <Icon icon="lucide:ticket" className="w-4 h-4 text-brand-500" />
              <span>Convites para Novos Usuários</span>
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Convide colegas e profissionais de confiança com código nominal. Novos membros já entram conectados ao seu círculo.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <Badge variant="default">{stats.totalSent} enviados</Badge>
            <Badge variant="success">{stats.acceptedCount} aceitos</Badge>
          </div>
        </div>

        <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/80 dark:border-slate-700/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              Seu link de convite ativo
            </p>
            <p className="text-xs font-mono font-semibold text-slate-800 dark:text-slate-100 truncate">
              {personalShareUrl}
            </p>
          </div>
          <Button
            type="button"
            size="sm"
            variant="secondary"
            onClick={() => handleCopy(personalShareUrl, 'personal-url')}
            className="shrink-0 self-start sm:self-center"
          >
            <Icon
              icon={copiedKey === 'personal-url' ? 'lucide:check' : 'lucide:copy'}
              className="w-3.5 h-3.5"
            />
            <span>{copiedKey === 'personal-url' ? 'Copiado!' : 'Copiar Link'}</span>
          </Button>
        </div>
      </Card>

      {/* Gerar Convite Nominal + Resgatar Convite */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card className="p-5">
          <h3 className="text-sm font-display font-bold text-slate-900 dark:text-slate-100 mb-3 flex items-center gap-2">
            <Icon icon="lucide:user-plus" className="w-4 h-4 text-blue-500" />
            <span>Gerar Novo Convite</span>
          </h3>
          <form onSubmit={handleCreateIntercept} autoComplete="off" className="space-y-3">
            <SecurityFields
              csrfToken={csrfToken}
              honeypot={createHoneypot}
              onHoneypotChange={setCreateHoneypot}
            />
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Nome da Pessoa Convidada *
              </label>
              <input
                type="text"
                autoComplete="off"
                {...createForm.register('recipientName')}
                placeholder="Ex.: Mariana Costa"
                className="w-full px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-sm text-slate-800 dark:text-slate-100 focus:outline-none"
              />
              {createForm.formState.errors.recipientName && (
                <p className="text-[11px] text-rose-500 mt-1">
                  {createForm.formState.errors.recipientName.message}
                </p>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                E-mail para envio (opcional)
              </label>
              <input
                type="email"
                autoComplete="off"
                {...createForm.register('recipientEmail')}
                placeholder="mariana@exemplo.br"
                className="w-full px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-sm text-slate-800 dark:text-slate-100 focus:outline-none"
              />
              {createForm.formState.errors.recipientEmail && (
                <p className="text-[11px] text-rose-500 mt-1">
                  {createForm.formState.errors.recipientEmail.message}
                </p>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Mensagem de Boas-vindas (opcional)
              </label>
              <textarea
                rows={2}
                autoComplete="off"
                {...createForm.register('personalNote')}
                placeholder="Venha explorar comunidades, fórum e projetos freelance conosco..."
                className="w-full px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-sm text-slate-800 dark:text-slate-100 focus:outline-none resize-none"
              />
              {createForm.formState.errors.personalNote && (
                <p className="text-[11px] text-rose-500 mt-1">
                  {createForm.formState.errors.personalNote.message}
                </p>
              )}
            </div>

            <Button type="submit" className="w-full">
              <Icon icon="lucide:send" className="w-3.5 h-3.5" />
              <span>Emitir Convite</span>
            </Button>
          </form>
        </Card>

        <Card className="p-5">
          <h3 className="text-sm font-display font-bold text-slate-900 dark:text-slate-100 mb-3 flex items-center gap-2">
            <Icon icon="lucide:key-round" className="w-4 h-4 text-emerald-500" />
            <span>Ativar Novo Usuário por Código</span>
          </h3>
          <form onSubmit={handleAcceptIntercept} autoComplete="off" className="space-y-3">
            <SecurityFields
              csrfToken={csrfToken}
              honeypot={acceptHoneypot}
              onHoneypotChange={setAcceptHoneypot}
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Código do Convite *
                </label>
                <input
                  type="text"
                  autoComplete="off"
                  {...acceptForm.register('code')}
                  placeholder="SPHERE-ALICE-2026"
                  className="w-full px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-mono uppercase text-slate-800 dark:text-slate-100 focus:outline-none"
                />
                {acceptForm.formState.errors.code && (
                  <p className="text-[11px] text-rose-500 mt-1">
                    {acceptForm.formState.errors.code.message}
                  </p>
                )}
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Nome do Novo Membro *
                </label>
                <input
                  type="text"
                  autoComplete="off"
                  {...acceptForm.register('name')}
                  placeholder="Ex.: Tiago Nogueira"
                  className="w-full px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-sm text-slate-800 dark:text-slate-100 focus:outline-none"
                />
                {acceptForm.formState.errors.name && (
                  <p className="text-[11px] text-rose-500 mt-1">
                    {acceptForm.formState.errors.name.message}
                  </p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Cargo / Atuação *
                </label>
                <input
                  type="text"
                  autoComplete="off"
                  {...acceptForm.register('role')}
                  placeholder="Ex.: UX Writer"
                  className="w-full px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-sm text-slate-800 dark:text-slate-100 focus:outline-none"
                />
                {acceptForm.formState.errors.role && (
                  <p className="text-[11px] text-rose-500 mt-1">
                    {acceptForm.formState.errors.role.message}
                  </p>
                )}
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Cidade / Estado *
                </label>
                <input
                  type="text"
                  autoComplete="off"
                  {...acceptForm.register('location')}
                  placeholder="Ex.: Curitiba, PR"
                  className="w-full px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-sm text-slate-800 dark:text-slate-100 focus:outline-none"
                />
                {acceptForm.formState.errors.location && (
                  <p className="text-[11px] text-rose-500 mt-1">
                    {acceptForm.formState.errors.location.message}
                  </p>
                )}
              </div>
            </div>

            <Button type="submit" variant="secondary" className="w-full">
              <Icon icon="lucide:user-check" className="w-3.5 h-3.5 text-emerald-500" />
              <span>Resgatar Convite &amp; Conectar</span>
            </Button>
          </form>
        </Card>
      </div>

      {/* Lista de Convites */}
      <Card className="p-5 space-y-3">
        <h3 className="text-sm font-display font-bold text-slate-900 dark:text-slate-100">
          Histórico de Convites ({myInvites.length})
        </h3>
        {myInvites.length === 0 ? (
          <p className="text-xs text-slate-400 py-4 text-center">
            Você ainda não emitiu convites individuais.
          </p>
        ) : (
          <div className="space-y-2.5">
            {myInvites.map((inv) => {
              const joinedUser = inv.joinedUserId
                ? users.find((u) => u.id === inv.joinedUserId)
                : null;
              return (
                <div
                  key={inv.id}
                  className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/70 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold text-slate-900 dark:text-slate-100">
                        {inv.code}
                      </span>
                      <Badge variant={inv.status === 'accepted' ? 'success' : 'warning'}>
                        {inv.status === 'accepted' ? 'Aceito' : 'Pendente'}
                      </Badge>
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
                      Convidado: <strong>{inv.recipientName || 'Convite Aberto'}</strong>
                      {inv.recipientEmail ? ` (${inv.recipientEmail})` : ''} · {inv.createdAt}
                    </p>
                    {inv.personalNote && (
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 italic">
                        "{inv.personalNote}"
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {inv.status === 'pending' ? (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => handleCopy(inv.code, inv.id)}
                      >
                        {copiedKey === inv.id ? 'Copiado!' : 'Copiar Código'}
                      </Button>
                    ) : joinedUser ? (
                      <Button
                        type="button"
                        size="sm"
                        variant="secondary"
                        onClick={() => onNavigate({ type: 'profile', userId: joinedUser.id })}
                      >
                        Ver Perfil
                      </Button>
                    ) : null}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>
    </div>
  );
};
