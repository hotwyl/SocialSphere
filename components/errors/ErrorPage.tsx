import React from 'react';
import { Card } from '../ui/Card';

export type ErrorCode = 403 | 404 | 429 | 500;

interface ErrorPageProps {
  code: ErrorCode;
  customMessage?: string;
  onGoHome: () => void;
  onRetry?: () => void;
}

const ERROR_DETAILS: Record<
  ErrorCode,
  { title: string; subtitle: string; guidance: string; icon: string }
> = {
  403: {
    title: 'Acesso restrito',
    subtitle: 'Você não possui permissão para visualizar este conteúdo ou recurso privado.',
    guidance: 'Verifique se você tem amizade com o autor ou se a publicação está definida como privada.',
    icon: 'fas fa-lock',
  },
  404: {
    title: 'Página não encontrada',
    subtitle: 'O perfil, comunidade ou conteúdo que você procurou não existe ou foi removido.',
    guidance: 'Confira o endereço ou utilize a barra de busca no topo para encontrar o que procura.',
    icon: 'fas fa-map-signs',
  },
  429: {
    title: 'Muitas solicitações seguidas',
    subtitle: 'Identificamos envios repetidos em sequência e pausamos temporariamente para sua segurança.',
    guidance: 'Aguarde alguns segundos antes de tentar enviar a mesma ação novamente.',
    icon: 'fas fa-shield-alt',
  },
  500: {
    title: 'Erro inesperado na aplicação',
    subtitle: 'Ocorreu uma falha técnica ao processar esta tela.',
    guidance: 'Você pode tentar novamente ou voltar ao início com segurança. Seus dados salvos continuam protegidos.',
    icon: 'fas fa-exclamation-triangle',
  },
};

export const ErrorPage: React.FC<ErrorPageProps> = ({
  code,
  customMessage,
  onGoHome,
  onRetry,
}) => {
  const info = ERROR_DETAILS[code];

  return (
    <Card className="py-12 px-6 text-center max-w-xl mx-auto">
      <div className="w-16 h-16 rounded-2xl bg-slate-100 dark:bg-slate-800 text-blue-600 dark:text-blue-400 flex items-center justify-center mx-auto mb-5 text-2xl">
        <i className={info.icon}></i>
      </div>

      <p className="text-sm font-mono font-bold text-blue-600 dark:text-blue-400 tabular-nums">
        Erro {code}
      </p>
      <h1 className="text-2xl font-display font-bold text-slate-900 dark:text-slate-100 mt-1">
        {info.title}
      </h1>
      <p className="text-sm text-slate-600 dark:text-slate-400 mt-2 leading-relaxed">
        {customMessage || info.subtitle}
      </p>

      <div className="mt-5 p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
        <strong className="text-slate-800 dark:text-slate-100">Orientação: </strong>
        {info.guidance}
      </div>

      <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
        <button
          type="button"
          onClick={onGoHome}
          className="px-5 py-2.5 rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 transition-colors"
        >
          Voltar para o Início
        </button>
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="px-5 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-sm font-semibold hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
          >
            Tentar Novamente
          </button>
        )}
      </div>
    </Card>
  );
};
