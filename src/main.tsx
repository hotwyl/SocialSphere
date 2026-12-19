import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { IntlProvider } from 'use-intl';
import { MotionConfig } from 'motion/react';
import './index.css';
import App from './presentation/App';
import { ErrorBoundary } from './presentation/features/errors/ErrorBoundary';
import { initTelemetry } from './infrastructure/adapters/telemetry';
import ptBRMessages from './infrastructure/i18n/pt-BR.json';

initTelemetry();

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      refetchOnWindowFocus: false,
      retry: 1,
    },
  },
});

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error('Não foi possível encontrar o elemento root para montar a aplicação.');
}

const root = ReactDOM.createRoot(rootElement);
root.render(
  <React.StrictMode>
    <ErrorBoundary>
      <IntlProvider locale="pt-BR" messages={ptBRMessages} timeZone="America/Sao_Paulo">
        <QueryClientProvider client={queryClient}>
          <MotionConfig reducedMotion="user">
            <BrowserRouter>
                <App />
              </BrowserRouter>
          </MotionConfig>
        </QueryClientProvider>
      </IntlProvider>
    </ErrorBoundary>
  </React.StrictMode>
);
