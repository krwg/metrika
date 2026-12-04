import React, { Component, ReactNode } from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import { I18nProvider, useI18n } from './i18n';
import { CurrencyProvider } from './currency';
import { ConfirmProvider } from './confirm';
import './App.css';

function ErrorFallbackI18n({ error, onRetry }: { error: Error; onRetry: () => void }) {
  const { tr } = useI18n();
  const title = tr('Метрика: сбой интерфейса', 'Metrika: UI failure');
  const detail = tr(
    'Интерфейс остановился из‑за ошибки. Можно перезагрузить окно и продолжить работу.',
    'The interface stopped due to an error. You can reload the window and continue.',
  );
  const action = tr('Перезагрузить окно', 'Reload window');
  const copy = tr('Копировать ошибку', 'Copy error');

  return (
    <div className="ui-crash">
      <div className="ui-crash-card" role="alert">
        <div className="ui-crash-mark" aria-hidden="true">M</div>
        <div className="ui-crash-kicker">METRIKA</div>
        <h1 className="ui-crash-title">{title}</h1>
        <p className="ui-crash-lead">{detail}</p>
        <pre className="ui-crash-code">{error?.message || String(error)}</pre>
        <div className="ui-crash-actions">
          <button type="button" className="btn btn-primary" onClick={onRetry}>{action}</button>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => {
              try {
                void navigator.clipboard?.writeText(
                  `${error?.name || 'Error'}: ${error?.message || ''}\n${error?.stack || ''}`,
                );
              } catch {}
            }}
          >
            {copy}
          </button>
        </div>
      </div>
    </div>
  );
}

class ErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  render() {
    if (this.state.error) {
      return (
        <ErrorFallbackI18n
          error={this.state.error}
          onRetry={() => { this.setState({ error: null }); window.location.reload(); }}
        />
      );
    }
    return this.props.children;
  }
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <I18nProvider>
      <ConfirmProvider>
        <ErrorBoundary>
          <CurrencyProvider>
            <App />
          </CurrencyProvider>
        </ErrorBoundary>
      </ConfirmProvider>
    </I18nProvider>
  </React.StrictMode>
);
