import React, { useState } from 'react';
import type { PrivacyPreferences } from '../../../domain/types';
import { ASSETS } from '../../../infrastructure/data/seed';
import { LegalModals } from './LegalModals';
import { CookieBanner } from './CookieBanner';
import { BrandMark } from '../../../shared/components/BrandMark';
import { Tooltip } from '../../../shared/components/Tooltip';
import { HelpButton } from '../../../shared/components/HelpButton';
import { SecurityFields } from '../../../shared/components/SecurityFields';
import { getCsrfToken, sanitizeText, validateSecureForm } from '../../../infrastructure/security/security';
import { useGuardedSubmit } from '../../../application/hooks/requestGuard';
import { showSwalAlert } from '../../../infrastructure/web/alerts';

interface LandingPageProps {
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  privacyPreferences: PrivacyPreferences;
  onUpdatePrivacy: (next: PrivacyPreferences) => void;
  founderSlots?: number;
  onClaimFounder?: () => void;
  onEnter: () => void;
  onSecurityAlert?: (message: string) => void;
}

const LANDING_HELP = {
  title: 'Como começar no SocialSphere',
  summary:
    'O SocialSphere é uma demonstração interativa completa em português (pt-BR) que une comunidades, feed, enquetes, stories, recados, chat e marketplace.',
  example:
    'Marque o aceite dos Termos de Uso e Política Global de Privacidade no cartão de acesso e clique em "Entrar na Comunidade".',
  tips: [
    'Você entrará com o perfil pronto de Alice Silva e poderá publicar posts, criar enquetes e conversar no chat.',
    'Alterne entre o tema claro e escuro a qualquer momento usando o botão de lua/sol.',
    'Todas as alterações ficam salvas localmente no navegador e podem ser exportadas em JSON ou restauradas em Configurações.',
  ],
};

export const LandingPage: React.FC<LandingPageProps> = ({
  theme,
  onToggleTheme,
  privacyPreferences,
  onUpdatePrivacy,
  founderSlots = 100,
  onClaimFounder,
  onEnter,
  onSecurityAlert,
}) => {
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [showTermsModal, setShowTermsModal] = useState(false);
  const [showPrivacyModal, setShowPrivacyModal] = useState(false);
  const [showError, setShowError] = useState(false);
  const [honeypot, setHoneypot] = useState('');

  const csrfToken = getCsrfToken();
  const guardedSubmit = useGuardedSubmit(800);
  const inviteCodeFromUrl =
    typeof window !== 'undefined'
      ? sanitizeText(new URLSearchParams(window.location.search).get('convite') || '').slice(0, 40)
      : '';

  const handleEnterSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!termsAccepted) {
      setShowError(true);
      showSwalAlert({
        title: 'Confirme os termos para continuar',
        text: 'Marque a caixa de aceite dos Termos de Uso e da Política Global de Privacidade (LGPD, GDPR, CCPA e POPIA) antes de entrar.',
        icon: 'warning',
        confirmText: 'Certo, vou marcar',
      });
      return;
    }

    const check = validateSecureForm({
      values: ['acesso_plataforma'],
      csrfToken,
      honeypotValue: honeypot,
    });
    if (!check.valid) {
      onSecurityAlert?.(check.reason || 'Acesso bloqueado por segurança.');
      return;
    }

    guardedSubmit(
      'enter_socialsphere',
      'demo_enter',
      () => {
        onEnter();
      },
      () => onSecurityAlert?.('Entrada já está em andamento, aguarde um instante.')
    );
  };

  return (
    <div className="min-h-screen aurora-canvas text-slate-900 dark:text-slate-100 flex flex-col transition-colors">
      {/* 3-Zone Glassmorphic Top Bar */}
      <header className="sticky top-0 w-full glass-surface border-b border-slate-200/80 dark:border-slate-800 z-40">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex justify-between items-center gap-8">
          <a href="#hero" aria-label="SocialSphere - Início">
            <BrandMark />
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600 dark:text-slate-300" aria-label="Navegação da página inicial">
            <a href="#funcionalidades" className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0">
              Funcionalidades
            </a>
            <a href="#privacidade" className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0">
              Privacidade
            </a>
            <a href="#depoimentos" className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0">
              Depoimentos
            </a>
            <a href="#duvidas" className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0">
              Dúvidas
            </a>
          </nav>

          <button
            type="button"
            onClick={() => document.getElementById('acesso')?.scrollIntoView({ behavior: 'smooth' })}
            className="btn-brand px-4 py-2.5 text-sm whitespace-nowrap shrink-0"
          >
            Entrar Agora
          </button>
        </div>
      </header>

      <main className="flex-grow">
        {/* Hero Split */}
        <section id="hero" className="py-14 sm:py-20 lg:py-24 px-4 sm:px-6 border-b border-slate-200/70 dark:border-slate-800/80">
          <div className="max-w-6xl mx-auto grid lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
            <div className="lg:col-span-7 flex flex-col justify-center space-y-6">
              <p className="text-xs sm:text-sm font-semibold text-blue-600 dark:text-blue-400">
                Comunidades reais · Recados & Depoimentos · Chat instantâneo · LGPD · GDPR · CCPA · POPIA
              </p>

              <h1 className="text-3xl sm:text-5xl lg:text-[3.25rem] font-display font-extrabold text-slate-900 dark:text-white leading-[1.1] tracking-tight [text-wrap:balance]">
                A nostalgia das conexões reais com o design e a segurança de <span className="text-brand-gradient">hoje.</span>
              </h1>

              <p className="text-base sm:text-lg text-slate-600 dark:text-slate-300 leading-relaxed max-w-2xl">
                O SocialSphere reúne comunidades com fóruns de verdade, enquetes ao vivo, recados, depoimentos, status em tempo real e feed cronológico em uma experiência mobile-first sem algoritmos invasivos.
              </p>

              {/* Founder Scarcity & Urgency Card */}
              <div className="surface-card rounded-2xl p-4 sm:p-5 max-w-md border border-amber-300/70 dark:border-amber-700/60 bg-gradient-to-br from-amber-50/90 via-white to-orange-50/60 dark:from-amber-950/35 dark:via-slate-900 dark:to-slate-900 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-display font-extrabold text-amber-800 dark:text-amber-300">
                    <i className="fas fa-crown text-amber-500"></i>
                    <span>Criador Fundador</span>
                  </span>
                  <span className="badge-pulse px-2.5 py-0.5 rounded-full bg-rose-600 text-white text-[10px] font-extrabold uppercase tracking-wider">
                    URGENTE
                  </span>
                </div>
                <p className="text-xs sm:text-sm font-medium text-slate-700 dark:text-slate-200 leading-relaxed">
                  Apenas <strong className="font-mono font-bold text-rose-600 dark:text-rose-400">{founderSlots}</strong> vagas restantes para o selo vitalício. Do seu primeiro post à sua própria comunidade monetizada!
                </p>
                <button
                  type="button"
                  onClick={() => {
                    onClaimFounder?.();
                    if (!termsAccepted) {
                      setTermsAccepted(true);
                      setShowError(false);
                    }
                    onEnter();
                  }}
                  className="w-full btn-brand py-2.5 px-4 text-xs sm:text-sm flex items-center justify-center gap-2"
                >
                  <i className="fas fa-award"></i>
                  <span>Garantir Meu Selo</span>
                </button>
              </div>

              {/* Glassmorphic Access Form */}
              <form
                id="acesso"
                onSubmit={handleEnterSubmit}
                autoComplete="off"
                className="glass-surface p-5 sm:p-6 rounded-2xl shadow-lg max-w-md space-y-4 relative"
              >
                <SecurityFields csrfToken={csrfToken} honeypot={honeypot} onHoneypotChange={setHoneypot} />

                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="text-base font-display font-bold text-slate-900 dark:text-slate-100">
                      Acesse a plataforma
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      Perfil demonstrativo: Alice Silva — explore todos os recursos em segundos.
                    </p>
                    {inviteCodeFromUrl && (
                      <p className="mt-1.5 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                        <i className="fas fa-ticket"></i>
                        <span>Convite detectado: {inviteCodeFromUrl}</span>
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <Tooltip content={theme === 'dark' ? 'Mudar para tema claro' : 'Mudar para tema escuro'}>
                      <button
                        type="button"
                        onClick={onToggleTheme}
                        className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-amber-300 flex items-center justify-center transition-colors"
                        aria-label={theme === 'dark' ? 'Ativar tema claro' : 'Ativar tema escuro'}
                      >
                        <i className={`fas ${theme === 'dark' ? 'fa-sun' : 'fa-moon'} text-sm`}></i>
                      </button>
                    </Tooltip>
                    <HelpButton topic={LANDING_HELP} compact />
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="flex items-start gap-3 cursor-pointer">
                    <input
                      type="checkbox"
                      className="mt-0.5 w-4 h-4 text-blue-600 rounded border-slate-300 dark:border-slate-600 focus:ring-blue-500 shrink-0"
                      checked={termsAccepted}
                      onChange={(e) => {
                        setTermsAccepted(e.target.checked);
                        setShowError(false);
                      }}
                    />
                    <span className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                      Concordo com os{' '}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          setShowTermsModal(true);
                        }}
                        className="text-blue-600 dark:text-blue-400 font-semibold hover:underline"
                      >
                        Termos de Uso
                      </button>{' '}
                      e a{' '}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          setShowPrivacyModal(true);
                        }}
                        className="text-blue-600 dark:text-blue-400 font-semibold hover:underline"
                      >
                        Política Global de Privacidade
                      </button>{' '}
                      (LGPD, GDPR, CCPA e POPIA).
                    </span>
                  </label>

                  {showError && (
                    <p className="text-rose-600 dark:text-rose-400 text-xs font-semibold flex items-center gap-1.5" role="alert">
                      <i className="fas fa-circle-exclamation"></i>
                      <span>Aceite os termos acima para entrar na comunidade.</span>
                    </p>
                  )}
                </div>

                <button
                  type="submit"
                  className="w-full btn-brand py-3 text-sm flex items-center justify-center gap-2"
                >
                  <span>Entrar na Comunidade</span>
                  <i className="fas fa-arrow-right text-xs"></i>
                </button>
              </form>
            </div>

            {/* Hero Media Showcase */}
            <div className="lg:col-span-5 flex flex-col">
              <div className="surface-card rounded-3xl overflow-hidden flex-1 flex flex-col">
                <div className="relative flex-1 min-h-[260px] bg-slate-900 overflow-hidden">
                  <img
                    src={ASSETS.coverStudio}
                    alt="Ambiente criativo da comunidade SocialSphere"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-slate-950/20 to-transparent" />
                  <div className="absolute bottom-5 left-5 right-5 text-white space-y-1">
                    <p className="text-xs font-medium text-blue-200">Experiência unificada · 100% em pt-BR</p>
                    <p className="font-display font-bold text-lg leading-snug">
                      Feed, Stories, Enquetes, Comunidades, Chat e Mercado em um só lugar.
                    </p>
                  </div>
                </div>

                <div className="p-5 grid grid-cols-3 gap-3 text-center border-t border-slate-200/70 dark:border-slate-800">
                  <div>
                    <p className="font-display font-extrabold font-mono tabular-nums text-lg text-slate-900 dark:text-white">
                      10+
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">Módulos ativos</p>
                  </div>
                  <div>
                    <p className="font-display font-extrabold font-mono tabular-nums text-lg text-blue-600 dark:text-blue-400">
                      4 leis
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">Privacidade global</p>
                  </div>
                  <div>
                    <p className="font-display font-extrabold font-mono tabular-nums text-lg text-slate-900 dark:text-white">
                      2 temas
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">Claro e Escuro</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Asymmetric Bento-Grid Features */}
        <section id="funcionalidades" className="py-20 px-4 sm:px-6">
          <div className="max-w-6xl mx-auto">
            <div className="max-w-2xl mb-12">
              <h2 className="text-3xl font-display font-bold text-slate-900 dark:text-white [text-wrap:balance]">
                Recursos pensados para conversas de verdade
              </h2>
              <p className="text-slate-600 dark:text-slate-400 mt-3 leading-relaxed">
                Unimos o melhor das redes clássicas — fóruns, recados e depoimentos — com interface tátil, tema escuro e responsividade mobile-first.
              </p>
            </div>

            <div className="grid md:grid-cols-3 gap-5">
              {/* Wide Feature Card (col-span-2) */}
              <article className="md:col-span-2 surface-card rounded-3xl p-6 sm:p-7 flex flex-col justify-between gap-6">
                <div className="space-y-3">
                  <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-blue-600 to-indigo-600 text-white flex items-center justify-center clay-tile">
                    <i className="fas fa-users text-base"></i>
                  </div>
                  <h3 className="text-xl font-display font-bold text-slate-900 dark:text-slate-100">
                    01. Comunidades Temáticas, Fóruns e Enquetes ao Vivo
                  </h3>
                  <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed max-w-xl">
                    Crie ou participe de grupos organizados por interesse, publique tópicos estruturados e abra enquetes interativas no feed com apuração instantânea em porcentagem.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500 dark:text-slate-400 pt-4 border-t border-slate-200/70 dark:border-slate-800">
                  <span>Busca com debounce</span>
                  <span aria-hidden="true">·</span>
                  <span>Moderação de membros</span>
                  <span aria-hidden="true">·</span>
                  <span>Votação em tempo real</span>
                </div>
              </article>

              {/* Tall Feature Card (col-span-1) */}
              <article className="surface-card rounded-3xl p-6 sm:p-7 flex flex-col justify-between gap-6">
                <div className="space-y-3">
                  <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-rose-500 to-pink-600 text-white flex items-center justify-center clay-tile">
                    <i className="fas fa-heart text-base"></i>
                  </div>
                  <h3 className="text-xl font-display font-bold text-slate-900 dark:text-slate-100">
                    02. Recados, Depoimentos e Notas
                  </h3>
                  <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                    Deixe scraps no mural, escreva depoimentos duradouros, veja visitantes recentes e avalie amigos como Confiável, Legal e Sexy.
                  </p>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 pt-4 border-t border-slate-200/70 dark:border-slate-800">
                  Espírito clássico do Orkut · Renovado
                </p>
              </article>

              {/* Bottom Row: col-span-1 + col-span-2 */}
              <article className="surface-card rounded-3xl p-6 sm:p-7 flex flex-col justify-between gap-6">
                <div className="space-y-3">
                  <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-amber-500 to-orange-600 text-white flex items-center justify-center clay-tile">
                    <i className="fas fa-comment-dots text-base"></i>
                  </div>
                  <h3 className="text-xl font-display font-bold text-slate-900 dark:text-slate-100">
                    03. Chat Instantâneo e Mercado
                  </h3>
                  <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                    Converse em tempo real com status Online/Ausente, use o clássico Chamar Atenção e negocie itens no Marketplace comunitário.
                  </p>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 pt-4 border-t border-slate-200/70 dark:border-slate-800">
                  Integração direta chat + anúncios
                </p>
              </article>

              <article className="md:col-span-2 surface-card rounded-3xl p-6 sm:p-7 flex flex-col justify-between gap-6">
                <div className="space-y-3">
                  <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white flex items-center justify-center clay-tile">
                    <i className="fas fa-shield-halved text-base"></i>
                  </div>
                  <h3 className="text-xl font-display font-bold text-slate-900 dark:text-slate-100">
                    04. Segurança Ativa, Ajuda Contextual e Mobile-First
                  </h3>
                  <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed max-w-xl">
                    Formulários blindados contra scripts (XSS), injeção de comandos, robôs (Honeypot), CSRF e envios duplicados. No celular, a barra inferior coloca tudo ao alcance do polegar.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500 dark:text-slate-400 pt-4 border-t border-slate-200/70 dark:border-slate-800">
                  <span>Tooltips em todos os ícones</span>
                  <span aria-hidden="true">·</span>
                  <span>Alertas com SweetAlert2</span>
                  <span aria-hidden="true">·</span>
                  <span>Páginas de erro 403/404/429/500</span>
                </div>
              </article>

              <article className="md:col-span-3 surface-card rounded-3xl p-6 sm:p-7 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6 border border-fuchsia-200/60 dark:border-fuchsia-900/50">
                <div className="space-y-2.5">
                  <div className="flex items-center gap-2.5">
                    <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-fuchsia-600 to-indigo-600 text-white flex items-center justify-center clay-tile">
                      <i className="fas fa-gamepad text-base"></i>
                    </div>
                    <span className="px-2.5 py-0.5 rounded-full bg-fuchsia-500/10 text-fuchsia-600 dark:text-fuchsia-300 text-[11px] font-bold uppercase tracking-wider">
                      Novidade · 6 Jogos Integrados
                    </span>
                  </div>
                  <h3 className="text-xl font-display font-bold text-slate-900 dark:text-slate-100">
                    05. Arena de Jogos de Plataforma, Ranking &amp; Duelos Online
                  </h3>
                  <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed max-w-2xl">
                    Dispute recordes em jogos de plataforma 2D (*Salto Aurora* e *Torre Celeste*), desafie usuários online no *Liga 4* e no *Perguntados Arena*, e divirta-se com sucessos das redes sociais como *2048 Social* e *Palavras em Rede*.
                  </p>
                </div>
                <div className="flex flex-wrap sm:flex-col items-start sm:items-end gap-2 text-xs text-slate-500 dark:text-slate-400 shrink-0">
                  <span className="px-3 py-1 rounded-xl bg-slate-100 dark:bg-slate-800 font-semibold text-slate-700 dark:text-slate-200">
                    Ranking Geral &amp; Pódio
                  </span>
                  <span className="px-3 py-1 rounded-xl bg-slate-100 dark:bg-slate-800 font-semibold text-slate-700 dark:text-slate-200">
                    Desafios 1v1 ao Vivo
                  </span>
                </div>
              </article>
            </div>
          </div>
        </section>

        {/* Global Privacy Compliance Section */}
        <section id="privacidade" className="py-16 px-4 sm:px-6 border-t border-slate-200/70 dark:border-slate-800/80">
          <div className="max-w-6xl mx-auto">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10">
              <div className="max-w-2xl">
                <h2 className="text-2xl sm:text-3xl font-display font-bold text-slate-900 dark:text-white">
                  Conformidade com Leis Globais de Privacidade
                </h2>
                <p className="text-sm text-slate-600 dark:text-slate-400 mt-2 leading-relaxed">
                  Controles reais e transparentes desenhados para respeitar seus direitos no Brasil, União Europeia, Califórnia e África do Sul.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowPrivacyModal(true)}
                className="text-sm font-semibold text-blue-600 dark:text-blue-400 hover:underline self-start md:self-auto"
              >
                Ler documento completo <i className="fas fa-arrow-right ml-1 text-xs"></i>
              </button>
            </div>

            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {[
                { code: 'LGPD', region: 'Brasil', desc: 'Consentimento claro, portabilidade em JSON, correção e anonimização imediata de dados.' },
                { code: 'GDPR', region: 'União Europeia', desc: 'Minimização de coleta, restrição de processamento e direito ao esquecimento.' },
                { code: 'CCPA / CPRA', region: 'Califórnia', desc: 'Chave dedicada "Não vender ou compartilhar meus dados" sem redução de recursos.' },
                { code: 'POPIA', region: 'África do Sul', desc: 'Finalidade específica, salvaguardas técnicas ativas e autonomia total do titular.' },
              ].map((law) => (
                <div key={law.code} className="surface-card rounded-2xl p-5 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-display font-bold text-blue-600 dark:text-blue-400 text-base">{law.code}</span>
                    <span className="text-[11px] text-slate-400 dark:text-slate-500 font-medium">{law.region}</span>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">{law.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Testimonials */}
        <section id="depoimentos" className="py-20 px-4 sm:px-6 border-t border-slate-200/70 dark:border-slate-800/80">
          <div className="max-w-6xl mx-auto">
            <h2 className="text-3xl font-display font-bold text-slate-900 dark:text-white mb-10 [text-wrap:balance]">
              O que os membros dizem
            </h2>

            <div className="grid md:grid-cols-3 gap-6">
              {[
                {
                  name: 'Mariana Costa',
                  role: 'Product Designer · Curitiba',
                  text: 'Finalmente um espaço sem poluição visual. Reencontrei a calma de conversar em comunidades organizadas por assunto.',
                },
                {
                  name: 'Roberto Souza',
                  role: 'Engenheiro de Software · São Paulo',
                  text: 'Interface direta, tema escuro impecável e controle claro de quem vê cada publicação. Dá gosto de usar todos os dias.',
                },
                {
                  name: 'Diana Pires',
                  role: 'Curadora de Arte · Rio de Janeiro',
                  text: 'Ter feed, enquetes, recados, depoimentos e marketplace integrados facilita muito divulgar exposições e trocar livros com amigos.',
                },
              ].map((item) => (
                <article key={item.name} className="surface-card p-6 rounded-2xl flex flex-col justify-between gap-5">
                  <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">"{item.text}"</p>
                  <div className="pt-4 border-t border-slate-200/70 dark:border-slate-800">
                    <p className="font-display font-bold text-slate-900 dark:text-slate-100 text-sm">{item.name}</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{item.role}</p>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* FAQ (AEO / GEO Structured Answers) */}
        <section id="duvidas" className="py-20 px-4 sm:px-6 border-t border-slate-200/70 dark:border-slate-800/80">
          <div className="max-w-3xl mx-auto">
            <h2 className="text-3xl font-display font-bold text-slate-900 dark:text-white mb-8">Dúvidas frequentes</h2>
            <div className="surface-card rounded-2xl px-6 divide-y divide-slate-200/70 dark:divide-slate-800">
              <details className="group py-5" open>
                <summary className="font-display font-bold text-base flex justify-between items-center text-slate-900 dark:text-slate-100 cursor-pointer list-none">
                  <span>O que é o SocialSphere e quais recursos estão disponíveis?</span>
                  <i className="fas fa-chevron-down text-xs text-slate-400 group-open:rotate-180 transition-transform"></i>
                </summary>
                <p className="mt-3 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                  O SocialSphere é uma rede social moderna em português (pt-BR) que integra feed cronológico com enquetes e salvamento de posts, stories, comunidades com fóruns, recados, depoimentos, chat instantâneo com Chamar Atenção, vídeos e marketplace comunitário.
                </p>
              </details>

              <details className="group py-5">
                <summary className="font-display font-bold text-base flex justify-between items-center text-slate-900 dark:text-slate-100 cursor-pointer list-none">
                  <span>Como configuro minha privacidade (LGPD, GDPR, CCPA e POPIA)?</span>
                  <i className="fas fa-chevron-down text-xs text-slate-400 group-open:rotate-180 transition-transform"></i>
                </summary>
                <p className="mt-3 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                  Acesse Configurações na barra lateral ou no menu do perfil. Você pode personalizar cookies, ativar "Não vender ou compartilhar dados", restringir tratamento, exportar seus dados em JSON ou anonimizar sua conta com confirmação segura.
                </p>
              </details>

              <details className="group py-5">
                <summary className="font-display font-bold text-base flex justify-between items-center text-slate-900 dark:text-slate-100 cursor-pointer list-none">
                  <span>Como funciona a segurança dos formulários e proteção contra reenvios?</span>
                  <i className="fas fa-chevron-down text-xs text-slate-400 group-open:rotate-180 transition-transform"></i>
                </summary>
                <p className="mt-3 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                  Todos os formulários usam autocomplete desativado, token CSRF, campo Honeypot antirobô, filtros contra XSS e SQL Injection, debounce nas buscas e proteção contra cliques duplicados ou reenvio ao atualizar a página.
                </p>
              </details>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="bg-slate-950 text-slate-400 py-10 px-4 sm:px-6 mt-auto border-t border-slate-800">
        <div className="max-w-6xl mx-auto flex flex-col md:flex-row justify-between items-center gap-6">
          <div>
            <span className="text-lg font-display font-bold text-white">SocialSphere</span>
            <p className="text-xs mt-1">© 2026 SocialSphere. Todos os direitos reservados.</p>
          </div>
          <div className="flex items-center gap-6 text-xs font-medium">
            <button type="button" onClick={() => setShowTermsModal(true)} className="hover:text-white transition-colors">
              Termos de Uso
            </button>
            <button type="button" onClick={() => setShowPrivacyModal(true)} className="hover:text-white transition-colors">
              Política de Privacidade
            </button>
            <a href="#duvidas" className="hover:text-white transition-colors">
              Ajuda
            </a>
          </div>
        </div>
        <div className="max-w-6xl mx-auto mt-6 pt-6 border-t border-slate-800 text-center text-xs text-slate-400">
          sistema desenvolvido pelo desenvolvedor HOTWYL | WILLFROMBRASIL.
        </div>
      </footer>

      {showTermsModal && <LegalModals type="terms" onClose={() => setShowTermsModal(false)} />}
      {showPrivacyModal && <LegalModals type="privacy" onClose={() => setShowPrivacyModal(false)} />}
      <CookieBanner
        preferences={privacyPreferences}
        onSavePreferences={onUpdatePrivacy}
        onOpenPrivacyPolicy={() => setShowPrivacyModal(true)}
      />
    </div>
  );
};
