import React from 'react';
import { ErrorPage } from './ErrorPage';
import { BrandMark } from '../../../shared/components/BrandMark';

interface ErrorBoundaryProps {
  children: React.ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false };

  constructor(props: ErrorBoundaryProps) {
    super(props);
  }

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch() {
    // Erro capturado com segurança pelo boundary sem expor detalhes internos
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen aurora-canvas flex flex-col">
          <header className="glass-surface border-b border-slate-200/80 dark:border-slate-800/80 px-4 py-3">
            <div className="max-w-7xl mx-auto flex items-center justify-between">
              <BrandMark />
              <button
                type="button"
                onClick={() => this.setState({ hasError: false })}
                className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline"
              >
                Voltar ao Início
              </button>
            </div>
          </header>
          <main className="flex-1 flex items-center justify-center p-4">
            <ErrorPage
              code={500}
              onGoHome={() => {
                this.setState({ hasError: false });
                window.location.hash = '';
              }}
              onRetry={() => this.setState({ hasError: false })}
            />
          </main>
          <footer className="glass-surface py-4 border-t border-slate-200/80 dark:border-slate-800/80 text-center text-xs text-slate-600 dark:text-slate-400">
            sistema desenvolvido pelo desenvolvedor HOTWYL | WILLFROMBRASIL.
          </footer>
        </div>
      );
    }
    return this.props.children;
  }
}
