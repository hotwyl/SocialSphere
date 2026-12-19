import React, { useEffect, useState } from 'react';

interface LegalModalsProps {
  type: 'terms' | 'privacy';
  onClose: () => void;
}

type PrivacyRegulation = 'lgpd' | 'gdpr' | 'ccpa' | 'popia';

const REGULATION_TABS: { id: PrivacyRegulation; label: string; region: string }[] = [
  { id: 'lgpd', label: 'LGPD', region: 'Brasil' },
  { id: 'gdpr', label: 'GDPR', region: 'União Europeia' },
  { id: 'ccpa', label: 'CCPA / CPRA', region: 'Califórnia (EUA)' },
  { id: 'popia', label: 'POPIA', region: 'África do Sul' },
];

export const LegalModals: React.FC<LegalModalsProps> = ({ type, onClose }) => {
  const [activeReg, setActiveReg] = useState<PrivacyRegulation>('lgpd');

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 bg-slate-950/70 z-[70] flex items-center justify-center p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 w-full max-w-2xl max-h-[85vh] overflow-hidden flex flex-col animate-fade-in"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex justify-between items-center gap-4">
          <div>
            <h2 className="text-xl font-display font-bold text-slate-900 dark:text-slate-100">
              {type === 'terms'
                ? 'Termos de Uso'
                : 'Política Global de Privacidade (LGPD · GDPR · CCPA · POPIA)'}
            </h2>
            {type === 'privacy' && (
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Versão 2026.2 · Conformidade internacional com direitos de privacidade
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 p-1 transition-colors shrink-0"
            aria-label="Fechar modal"
          >
            <i className="fas fa-times text-lg"></i>
          </button>
        </div>

        <div className="p-6 overflow-y-auto text-slate-600 dark:text-slate-300 text-sm leading-relaxed space-y-4">
          {type === 'terms' ? (
            <>
              <p>
                <strong className="text-slate-900 dark:text-slate-100">1. Aceitação:</strong> Ao acessar o SocialSphere,
                você concorda com estes termos. O uso da plataforma é pessoal, respeitoso e intransferível.
              </p>
              <p>
                <strong className="text-slate-900 dark:text-slate-100">2. Conduta na Comunidade:</strong> É proibido
                discurso de ódio, assédio, spam, automações abusivas ou tentativas de invasão. Valorizamos o respeito
                mútuo em comunidades, recados e depoimentos.
              </p>
              <p>
                <strong className="text-slate-900 dark:text-slate-100">3. Segurança e Proteção Ativa:</strong> Os
                formulários da plataforma empregam validação contra scripts maliciosos, injeção de comandos, verificação
                de token de sessão (CSRF), armadilha antirobô (Honeypot) e controle contra envios duplicados.
              </p>
              <p>
                <strong className="text-slate-900 dark:text-slate-100">4. Responsabilidade e Visibilidade:</strong> Você
                escolhe a visibilidade de cada publicação (Público, Amigos ou Só eu) e mantém a propriedade intelectual
                do conteúdo que compartilha.
              </p>
              <p>
                <strong className="text-slate-900 dark:text-slate-100">5. Transparência e Atualizações:</strong> Estes
                termos podem ser revisados para acompanhar novas leis de proteção digital, sempre comunicados de forma
                clara em português (pt-BR).
              </p>
            </>
          ) : (
            <>
              <p>
                O SocialSphere adota o princípio de <strong className="text-slate-900 dark:text-slate-100">privacidade desde a concepção</strong>:
                coletamos apenas dados essenciais para sua experiência social, sem venda de dados pessoais e com
                controles transparentes disponíveis em <strong className="text-slate-900 dark:text-slate-100">Configurações</strong>.
              </p>

              {/* Regulation Tabs */}
              <div className="flex flex-wrap gap-1.5 pt-1">
                {REGULATION_TABS.map((reg) => (
                  <button
                    type="button"
                    key={reg.id}
                    onClick={() => setActiveReg(reg.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                      activeReg === reg.id
                        ? 'bg-blue-600 text-white'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                    }`}
                  >
                    {reg.label} · {reg.region}
                  </button>
                ))}
              </div>

              {activeReg === 'lgpd' && (
                <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 space-y-2.5">
                  <h3 className="font-display font-bold text-slate-900 dark:text-slate-100 text-sm">
                    LGPD — Lei Geral de Proteção de Dados (Lei nº 13.709/2018 · Brasil)
                  </h3>
                  <p>
                    <strong>Base Legal:</strong> Execução das funcionalidades solicitadas por você e consentimento expresso
                    para cookies opcionais e preferências.
                  </p>
                  <p>
                    <strong>Direitos do Titular (Art. 18):</strong> Confirmação de tratamento, acesso, correção de dados
                    incompletos, portabilidade imediata em JSON, anonimização ou eliminação dos dados locais e revogação
                    do consentimento a qualquer momento.
                  </p>
                  <p>
                    <strong>Encarregado (DPO):</strong> Canal de privacidade disponível diretamente nas configurações da
                    conta.
                  </p>
                </div>
              )}

              {activeReg === 'gdpr' && (
                <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 space-y-2.5">
                  <h3 className="font-display font-bold text-slate-900 dark:text-slate-100 text-sm">
                    GDPR — Regulamento Geral sobre a Proteção de Dados (União Europeia)
                  </h3>
                  <p>
                    <strong>Minimização e Consentimento Granular:</strong> Nenhum cookie não essencial é ativado sem sua
                    escolha explícita. Você pode restringir o processamento de dados analíticos na central de privacidade.
                  </p>
                  <p>
                    <strong>Direito ao Esquecimento e Portabilidade:</strong> Você pode baixar seus dados em formato
                    legível por máquina (JSON) ou acionar a anonimização/exclusão imediata do perfil diretamente nas
                    Configurações.
                  </p>
                </div>
              )}

              {activeReg === 'ccpa' && (
                <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 space-y-2.5">
                  <h3 className="font-display font-bold text-slate-900 dark:text-slate-100 text-sm">
                    CCPA / CPRA — Lei de Privacidade do Consumidor da Califórnia
                  </h3>
                  <p>
                    <strong>Não Venda nem Compartilhamento:</strong> O SocialSphere não vende suas informações pessoais.
                    Você também pode manter ativa a chave "Não vender ou compartilhar meus dados" tanto no aviso de
                    cookies quanto em Configurações.
                  </p>
                  <p>
                    <strong>Não Discriminação:</strong> Recusar cookies opcionais ou restringir compartilhamento nunca
                    reduz o acesso às funções essenciais da rede.
                  </p>
                </div>
              )}

              {activeReg === 'popia' && (
                <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 space-y-2.5">
                  <h3 className="font-display font-bold text-slate-900 dark:text-slate-100 text-sm">
                    POPIA — Protection of Personal Information Act (África do Sul)
                  </h3>
                  <p>
                    <strong>Finalidade Específica e Salvaguardas:</strong> Tratamos dados apenas para a finalidade
                    informada (perfil, comunidades, recados e mensagens), protegidos por medidas técnicas contra acessos
                    indevidos e alterações não autorizadas.
                  </p>
                  <p>
                    <strong>Participação do Titular:</strong> Você tem direito de consultar, corrigir, restringir o
                    tratamento ou solicitar a exclusão definitiva dos registros armazenados.
                  </p>
                </div>
              )}

              <p className="text-xs text-slate-500 dark:text-slate-400">
                Dica: Você pode revisar suas escolhas de cookies, exportar seus dados em JSON ou anonimizar sua conta a
                qualquer momento acessando <strong>Configurações → Privacidade Global</strong>.
              </p>
            </>
          )}
        </div>

        <div className="px-6 py-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/80 text-right">
          <button
            type="button"
            onClick={onClose}
            className="bg-blue-600 text-white px-5 py-2 rounded-xl text-sm font-semibold hover:bg-blue-700 transition-colors"
          >
            Entendi e Fechar
          </button>
        </div>
      </div>
    </div>
  );
};
