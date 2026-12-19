import React, { useState } from 'react';
import type { NotificationSettings, PrivacyPreferences, User } from '../../../domain/types';
import type { View } from '../../../domain/navigation';
import type { ErrorCode } from '../errors/ErrorPage';
import { Card } from '../../../shared/components/Card';
import { PageGuide } from '../../../shared/components/PageGuide';
import { Tooltip } from '../../../shared/components/Tooltip';
import { SecurityFields } from '../../../shared/components/SecurityFields';
import { ProfileSettingsSection } from './ProfileSettingsSection';
import { getCsrfToken, validateSecureForm } from '../../../infrastructure/security/security';
import { useGuardedSubmit } from '../../../application/hooks/requestGuard';
import { showSwalConfirm } from '../../../infrastructure/web/alerts';

interface NotificationSettingsPageProps {
  settings: NotificationSettings;
  privacyPreferences: PrivacyPreferences;
  theme: 'light' | 'dark';
  currentUser: User;
  onSave: (newSettings: NotificationSettings) => void;
  onSavePrivacy: (next: PrivacyPreferences) => void;
  onUpdateUser?: (updatedUser: User) => void;
  onNavigate?: (view: View) => void;
  onToggleTheme: () => void;
  onExportData: () => void;
  onAnonymizeAccount: () => void;
  onResetDemo: () => void;
  onOpenLegal: (type: 'terms' | 'privacy') => void;
  onPreviewError: (code: ErrorCode) => void;
  onSecurityAlert?: (message: string) => void;
}

const SettingsToggle: React.FC<{
  label: string;
  description: string;
  isEnabled: boolean;
  onToggle: () => void;
  disabled?: boolean;
}> = ({ label, description, isEnabled, onToggle, disabled }) => {
  return (
    <div className="flex justify-between items-center gap-4 py-4 border-b border-slate-100 dark:border-slate-800 last:border-b-0">
      <div>
        <h4 className="font-semibold text-slate-900 dark:text-slate-100 text-sm">{label}</h4>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">{description}</p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={isEnabled}
        aria-label={label}
        disabled={disabled}
        onClick={onToggle}
        className={`relative inline-flex items-center h-6 rounded-full w-11 shrink-0 transition-colors disabled:opacity-60 ${
          isEnabled ? 'bg-blue-600' : 'bg-slate-200 dark:bg-slate-700'
        }`}
      >
        <span
          className={`inline-block w-4 h-4 transform bg-white rounded-full shadow-sm transition-transform ${
            isEnabled ? 'translate-x-6' : 'translate-x-1'
          }`}
        />
      </button>
    </div>
  );
};

export const NotificationSettingsPage: React.FC<NotificationSettingsPageProps> = ({
  settings: initialSettings,
  privacyPreferences: initialPrivacy,
  theme,
  currentUser,
  onSave,
  onSavePrivacy,
  onUpdateUser,
  onNavigate,
  onToggleTheme,
  onExportData,
  onAnonymizeAccount,
  onResetDemo,
  onOpenLegal,
  onPreviewError,
  onSecurityAlert,
}) => {
  const [settings, setSettings] = useState<NotificationSettings>(initialSettings);
  const [privacy, setPrivacy] = useState<PrivacyPreferences>(initialPrivacy);
  const [isSaved, setIsSaved] = useState(false);
  const [isPrivacySaved, setIsPrivacySaved] = useState(false);
  const [honeypot, setHoneypot] = useState('');

  const csrfToken = getCsrfToken();
  const guardedSubmit = useGuardedSubmit(600);

  const handleToggle = (key: keyof NotificationSettings) => {
    setIsSaved(false);
    setSettings((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handlePrivacyToggle = (
    key: 'preferenceCookies' | 'analyticsConsent' | 'doNotSellOrShare' | 'restrictProcessing'
  ) => {
    setIsPrivacySaved(false);
    setPrivacy((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleSaveChanges = (e: React.FormEvent) => {
    e.preventDefault();
    const check = validateSecureForm({
      values: ['salvar_notificacoes'],
      csrfToken,
      honeypotValue: honeypot,
    });
    if (!check.valid) {
      onSecurityAlert?.(check.reason || 'Ação bloqueada por segurança.');
      return;
    }

    guardedSubmit(
      'save_notification_settings',
      JSON.stringify(settings),
      () => {
        onSave(settings);
        setIsSaved(true);
        setTimeout(() => setIsSaved(false), 2500);
      },
      () => onSecurityAlert?.('Estas configurações já foram salvas.')
    );
  };

  const handleSavePrivacy = (e: React.FormEvent) => {
    e.preventDefault();
    const check = validateSecureForm({
      values: ['salvar_privacidade'],
      csrfToken,
      honeypotValue: honeypot,
    });
    if (!check.valid) {
      onSecurityAlert?.(check.reason || 'Ação bloqueada por segurança.');
      return;
    }

    guardedSubmit(
      'save_privacy_preferences',
      JSON.stringify(privacy),
      () => {
        onSavePrivacy(privacy);
        setIsPrivacySaved(true);
        setTimeout(() => setIsPrivacySaved(false), 2500);
      },
      () => onSecurityAlert?.('Estas preferências de privacidade já foram salvas.')
    );
  };

  const handleConfirmAnonymize = async () => {
    const ok = await showSwalConfirm({
      title: 'Anonimizar seu perfil?',
      text: 'Seu nome, biografia e publicações serão anonimizados ou removidos em conformidade com o direito ao esquecimento (LGPD, GDPR, CCPA e POPIA).',
      confirmText: 'Sim, anonimizar',
      cancelText: 'Cancelar',
      danger: true,
    });
    if (ok) {
      onAnonymizeAccount();
    }
  };

  const handleConfirmReset = async () => {
    const ok = await showSwalConfirm({
      title: 'Restaurar dados iniciais?',
      text: 'Todas as alterações locais feitas nesta demonstração serão revertidas para o estado original.',
      confirmText: 'Sim, restaurar',
      cancelText: 'Cancelar',
      danger: true,
    });
    if (ok) {
      onResetDemo();
    }
  };

  return (
    <div className="space-y-6">
      <PageGuide
        title="Central de Configurações, Perfil, Aparência e Privacidade Global"
        description="Configure sua biografia completa, links externos, convites, alertas, tema claro/escuro e direitos previstos na LGPD, GDPR, CCPA e POPIA."
        example="Adicione seu Portfólio, GitHub e Bio detalhada em 'Configuração do Perfil' ou gerencie convites em 'Amigos e Conexões'."
        tips={[
          'Todos os links externos passam por validação HTTPS/HTTP segura antes de serem exibidos no perfil.',
          'Ações sensíveis como anonimização e restauração exigem confirmação segura via SweetAlert2.',
        ]}
      />

      {onNavigate && (
        <div className="flex flex-wrap items-center gap-2">
          <a
            href="#config-perfil-links"
            className="px-3.5 py-1.5 rounded-xl bg-brand-600 text-white text-xs font-semibold hover:bg-brand-700 transition-colors"
          >
            Perfil, Bios &amp; Links Externos
          </a>
          <button
            type="button"
            onClick={() => onNavigate({ type: 'friends' })}
            className="px-3.5 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
          >
            Central de Convites &amp; Amigos
          </button>
        </div>
      )}

      {onUpdateUser && (
        <ProfileSettingsSection
          currentUser={currentUser}
          onSaveProfile={onUpdateUser}
          onSecurityAlert={onSecurityAlert}
        />
      )}

      {/* Appearance Card */}
      <Card>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-xl font-display font-bold text-slate-900 dark:text-slate-100">Aparência da Interface</h1>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
              Tema atual: <strong className="text-slate-800 dark:text-slate-200">{theme === 'dark' ? 'Escuro' : 'Claro'}</strong>
            </p>
          </div>
          <Tooltip content="Alterna imediatamente entre modo claro e modo escuro">
            <button
              type="button"
              onClick={onToggleTheme}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 text-sm font-semibold transition-colors self-start sm:self-auto"
            >
              <i className={`fas ${theme === 'dark' ? 'fa-sun text-amber-400' : 'fa-moon text-blue-600'}`}></i>
              <span>{theme === 'dark' ? 'Mudar para Tema Claro' : 'Mudar para Tema Escuro'}</span>
            </button>
          </Tooltip>
        </div>
      </Card>

      {/* Notifications Card */}
      <Card>
        <h2 className="text-xl font-display font-bold text-slate-900 dark:text-slate-100">Configurações de Notificação</h2>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
          Escolha quais atividades você deseja acompanhar em tempo real.
        </p>

        <form onSubmit={handleSaveChanges} autoComplete="off" className="mt-5 relative">
          <SecurityFields csrfToken={csrfToken} honeypot={honeypot} onHoneypotChange={setHoneypot} />

          <SettingsToggle
            label="Novas Mensagens"
            description="Receba alertas quando alguém enviar uma mensagem ou chamar sua atenção."
            isEnabled={settings.newMessages}
            onToggle={() => handleToggle('newMessages')}
          />
          <SettingsToggle
            label="Solicitações de Amizade"
            description="Seja avisado quando alguém solicitar conexão com você."
            isEnabled={settings.friendRequests}
            onToggle={() => handleToggle('friendRequests')}
          />
          <SettingsToggle
            label="Curtidas em Posts"
            description="Receba notificações quando amigos curtirem suas publicações."
            isEnabled={settings.postLikes}
            onToggle={() => handleToggle('postLikes')}
          />
          <SettingsToggle
            label="Comentários em Posts"
            description="Seja notificado quando alguém comentar em suas postagens."
            isEnabled={settings.postComments}
            onToggle={() => handleToggle('postComments')}
          />
          <SettingsToggle
            label="Novos Seguidores"
            description="Saiba quando alguém começar a acompanhar seu perfil."
            isEnabled={settings.newFollowers}
            onToggle={() => handleToggle('newFollowers')}
          />
          <SettingsToggle
            label="Atualizações de Comunidades"
            description="Receba novidades sobre novos tópicos e respostas nas suas comunidades."
            isEnabled={settings.communityUpdates}
            onToggle={() => handleToggle('communityUpdates')}
          />

          <div className="mt-6 pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end gap-4">
            {isSaved && (
              <span className="text-sm font-semibold text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5">
                <i className="fas fa-circle-check"></i>
                Alterações salvas
              </span>
            )}
            <button
              type="submit"
              className="bg-gradient-to-r from-blue-600 to-indigo-600 text-white text-sm font-semibold py-2.5 px-5 rounded-xl clay-tile hover:brightness-110 transition-all"
            >
              Salvar Notificações
            </button>
          </div>
        </form>
      </Card>

      {/* Global Privacy Compliance (LGPD, GDPR, CCPA, POPIA) */}
      <Card>
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
          <div>
            <h2 className="text-xl font-display font-bold text-slate-900 dark:text-slate-100">
              Privacidade Global (LGPD · GDPR · CCPA · POPIA)
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
              Conta ativa: <strong className="text-slate-700 dark:text-slate-200">{currentUser.name}</strong> ({currentUser.handle}).
              Gerencie consentimentos, portabilidade e eliminação de dados.
            </p>
          </div>
          <div className="flex items-center gap-3 text-xs font-semibold shrink-0">
            <button
              type="button"
              onClick={() => onOpenLegal('privacy')}
              className="text-blue-600 dark:text-blue-400 hover:underline"
            >
              Política Global
            </button>
            <span className="text-slate-300 dark:text-slate-700">|</span>
            <button
              type="button"
              onClick={() => onOpenLegal('terms')}
              className="text-blue-600 dark:text-blue-400 hover:underline"
            >
              Termos de Uso
            </button>
          </div>
        </div>

        <form onSubmit={handleSavePrivacy} autoComplete="off" className="mt-5 relative">
          <SecurityFields csrfToken={csrfToken} honeypot={honeypot} onHoneypotChange={setHoneypot} />

          <SettingsToggle
            label="Cookies Essenciais e Segurança"
            description="Necessários para manter a sessão, token CSRF e integridade da navegação (sempre ativo)."
            isEnabled={true}
            disabled
            onToggle={() => {}}
          />
          <SettingsToggle
            label="Cookies de Preferência (LGPD / GDPR)"
            description="Salva seu tema (claro/escuro) e preferências visuais no navegador."
            isEnabled={privacy.preferenceCookies}
            onToggle={() => handlePrivacyToggle('preferenceCookies')}
          />
          <SettingsToggle
            label="Consentimento de Métricas Opcionais"
            description="Permite estatísticas locais anônimas para aprimorar a experiência."
            isEnabled={privacy.analyticsConsent}
            onToggle={() => handlePrivacyToggle('analyticsConsent')}
          />
          <SettingsToggle
            label="Não vender ou compartilhar meus dados (CCPA / CPRA)"
            description="Exerce seu direito de recusar qualquer compartilhamento comercial de informações."
            isEnabled={privacy.doNotSellOrShare}
            onToggle={() => handlePrivacyToggle('doNotSellOrShare')}
          />
          <SettingsToggle
            label="Restringir tratamento de dados (GDPR / POPIA)"
            description="Limita o uso dos seus dados estritamente às ações manuais solicitadas por você."
            isEnabled={privacy.restrictProcessing}
            onToggle={() => handlePrivacyToggle('restrictProcessing')}
          />

          <div className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end gap-4">
            {isPrivacySaved && (
              <span className="text-sm font-semibold text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5">
                <i className="fas fa-circle-check"></i>
                Privacidade atualizada
              </span>
            )}
            <button
              type="submit"
              className="bg-gradient-to-r from-blue-600 to-indigo-600 text-white text-sm font-semibold py-2.5 px-5 rounded-xl clay-tile hover:brightness-110 transition-all"
            >
              Salvar Preferências de Privacidade
            </button>
          </div>
        </form>

        {/* Rights Actions: Portability, Anonymization, Reset */}
        <div className="mt-6 pt-5 border-t border-slate-100 dark:border-slate-800 space-y-4">
          <h3 className="text-sm font-display font-bold text-slate-900 dark:text-slate-100">
            Exercício de Direitos do Titular
          </h3>

          <div className="flex flex-wrap gap-3">
            <Tooltip content="Baixa uma cópia estruturada dos seus dados em arquivo JSON">
              <button
                type="button"
                onClick={onExportData}
                className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-sm font-semibold flex items-center gap-2 transition-colors"
              >
                <i className="fas fa-download text-blue-600 dark:text-blue-400"></i>
                <span>Exportar Meus Dados (JSON)</span>
              </button>
            </Tooltip>

            <Tooltip content="Remove dados pessoais e publicações do seu perfil">
              <button
                type="button"
                onClick={handleConfirmAnonymize}
                className="px-4 py-2.5 rounded-xl border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/50 hover:bg-amber-100 dark:hover:bg-amber-900/50 text-amber-800 dark:text-amber-300 text-sm font-semibold flex items-center gap-2 transition-colors"
              >
                <i className="fas fa-user-secret"></i>
                <span>Anonimizar Perfil</span>
              </button>
            </Tooltip>

            <Tooltip content="Restaura a aplicação para o estado inicial de demonstração">
              <button
                type="button"
                onClick={handleConfirmReset}
                className="px-4 py-2.5 rounded-xl border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/50 hover:bg-rose-100 dark:hover:bg-rose-900/50 text-rose-700 dark:text-rose-300 text-sm font-semibold flex items-center gap-2 transition-colors"
              >
                <i className="fas fa-rotate-left"></i>
                <span>Restaurar Dados Iniciais</span>
              </button>
            </Tooltip>
          </div>
        </div>
      </Card>

      {/* Error Pages Reference / Preview */}
      <Card>
        <h2 className="text-base font-display font-bold text-slate-900 dark:text-slate-100">
          Páginas de Erro da Aplicação
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
          A aplicação conta com páginas dedicadas de orientação para cenários de acesso negado, conteúdo não encontrado, limite de solicitações e falhas técnicas.
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          {([403, 404, 429, 500] as ErrorCode[]).map((code) => (
            <Tooltip key={code} content={`Visualizar página de erro ${code}`}>
              <button
                type="button"
                onClick={() => onPreviewError(code)}
                className="px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold font-mono transition-colors"
              >
                Ver Erro {code}
              </button>
            </Tooltip>
          ))}
        </div>
      </Card>
    </div>
  );
};
