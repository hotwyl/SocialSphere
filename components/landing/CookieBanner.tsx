import React, { useState, useEffect } from 'react';
import type { PrivacyPreferences } from '../../types';

interface CookieBannerProps {
  preferences: PrivacyPreferences;
  onSavePreferences: (next: PrivacyPreferences) => void;
  onOpenPrivacyPolicy?: () => void;
}

const CONSENT_STORAGE_KEY = 'socialsphere_cookie_consent_v2';

export const CookieBanner: React.FC<CookieBannerProps> = ({
  preferences,
  onSavePreferences,
  onOpenPrivacyPolicy,
}) => {
  const [isVisible, setIsVisible] = useState(false);
  const [showCustomize, setShowCustomize] = useState(false);
  const [draft, setDraft] = useState<PrivacyPreferences>(preferences);

  useEffect(() => {
    setDraft(preferences);
  }, [preferences]);

  useEffect(() => {
    const consent = localStorage.getItem(CONSENT_STORAGE_KEY);
    if (!consent) {
      setIsVisible(true);
    }
  }, []);

  const persistChoice = (next: PrivacyPreferences, label: string) => {
    localStorage.setItem(CONSENT_STORAGE_KEY, label);
    onSavePreferences(next);
    setIsVisible(false);
    setShowCustomize(false);
  };

  if (!isVisible) return null;

  return (
    <div
      role="dialog"
      aria-label="Preferências de privacidade e cookies"
      className="fixed bottom-4 left-4 right-4 max-w-4xl mx-auto bg-slate-900 dark:bg-slate-950 text-white p-5 rounded-2xl z-50 shadow-2xl border border-slate-700 animate-fade-in"
    >
      <div className="space-y-4">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="text-xs font-semibold text-blue-400">
              Conformidade Global: LGPD · GDPR · CCPA/CPRA · POPIA
            </p>
            <p className="text-xs sm:text-sm text-slate-200 leading-relaxed">
              <strong className="text-white">Você controla seus dados.</strong> Usamos cookies essenciais para segurança
              e sessão. Você pode aceitar, manter apenas essenciais ou personalizar suas escolhas de privacidade.{' '}
              {onOpenPrivacyPolicy && (
                <button
                  type="button"
                  onClick={onOpenPrivacyPolicy}
                  className="text-blue-400 hover:underline font-semibold"
                >
                  Ler Política Global
                </button>
              )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setShowCustomize((prev) => !prev)}
              className="border border-slate-600 text-slate-200 px-3 py-2 rounded-xl hover:bg-slate-800 transition-colors text-xs font-semibold whitespace-nowrap"
            >
              {showCustomize ? 'Fechar opções' : 'Personalizar'}
            </button>
            <button
              type="button"
              onClick={() =>
                persistChoice(
                  {
                    ...draft,
                    essentialCookies: true,
                    preferenceCookies: false,
                    analyticsConsent: false,
                    doNotSellOrShare: true,
                    restrictProcessing: true,
                  },
                  'essential'
                )
              }
              className="border border-slate-600 text-slate-200 px-3.5 py-2 rounded-xl hover:bg-slate-800 transition-colors text-xs font-semibold whitespace-nowrap"
            >
              Apenas Essenciais
            </button>
            <button
              type="button"
              onClick={() =>
                persistChoice(
                  {
                    ...draft,
                    essentialCookies: true,
                    preferenceCookies: true,
                    analyticsConsent: true,
                    doNotSellOrShare: true,
                    restrictProcessing: false,
                  },
                  'all'
                )
              }
              className="bg-blue-600 text-white px-4 py-2 rounded-xl font-semibold hover:bg-blue-700 transition-colors text-xs whitespace-nowrap"
            >
              Aceitar Todos
            </button>
          </div>
        </div>

        {showCustomize && (
          <div className="pt-4 border-t border-slate-800 grid sm:grid-cols-2 gap-3 text-xs animate-fade-in">
            <label className="flex items-start gap-2.5 p-3 rounded-xl bg-slate-800/70 border border-slate-700">
              <input type="checkbox" checked disabled className="mt-0.5 rounded accent-blue-600" />
              <span>
                <strong className="text-white block">Essenciais (Sempre ativo)</strong>
                <span className="text-slate-400">Sessão, tema escolhido e proteções CSRF/segurança.</span>
              </span>
            </label>

            <label className="flex items-start gap-2.5 p-3 rounded-xl bg-slate-800/70 border border-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={draft.preferenceCookies}
                onChange={(e) => setDraft((p) => ({ ...p, preferenceCookies: e.target.checked }))}
                className="mt-0.5 rounded accent-blue-600"
              />
              <span>
                <strong className="text-white block">Preferências (LGPD / GDPR)</strong>
                <span className="text-slate-400">Memoriza aparência clara/escura e filtros da interface.</span>
              </span>
            </label>

            <label className="flex items-start gap-2.5 p-3 rounded-xl bg-slate-800/70 border border-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={draft.analyticsConsent}
                onChange={(e) => setDraft((p) => ({ ...p, analyticsConsent: e.target.checked }))}
                className="mt-0.5 rounded accent-blue-600"
              />
              <span>
                <strong className="text-white block">Métricas de Uso (Opcional)</strong>
                <span className="text-slate-400">Ajuda a melhorar navegação e desempenho local.</span>
              </span>
            </label>

            <label className="flex items-start gap-2.5 p-3 rounded-xl bg-slate-800/70 border border-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={draft.doNotSellOrShare}
                onChange={(e) => setDraft((p) => ({ ...p, doNotSellOrShare: e.target.checked }))}
                className="mt-0.5 rounded accent-blue-600"
              />
              <span>
                <strong className="text-white block">Não vender/compartilhar (CCPA / POPIA)</strong>
                <span className="text-slate-400">Bloqueia qualquer compartilhamento com terceiros.</span>
              </span>
            </label>

            <div className="sm:col-span-2 flex justify-end">
              <button
                type="button"
                onClick={() => persistChoice(draft, 'custom')}
                className="bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 rounded-xl text-xs font-semibold transition-colors"
              >
                Salvar Preferências Selecionadas
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
