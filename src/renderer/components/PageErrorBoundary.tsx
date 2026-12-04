import { Component, type ReactNode } from 'react';
import { useI18n } from '../i18n';

function PageErrorFallback({ error, onRetry }: { error: Error; onRetry: () => void }) {
  const { tr } = useI18n();
  return (
    <div className="card" style={{ margin: 16, padding: 20 }}>
      <h3 style={{ marginTop: 0 }}>{tr('Раздел временно недоступен', 'This section failed')}</h3>
      <p className="muted" style={{ fontSize: 13, whiteSpace: 'pre-wrap' }}>{error.message}</p>
      <button type="button" className="btn btn-primary" onClick={onRetry}>
        {tr('Повторить', 'Retry')}
      </button>
    </div>
  );
}

type Props = { children: ReactNode; label?: string };

export default class PageErrorBoundary extends Component<Props, { error: Error | null }> {
  state = { error: null as Error | null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  componentDidCatch(error: Error) {
    try {
      void (window as any).api?.logClientEvent?.('page.error', {
        message: error.message,
        stack: error.stack,
        label: this.props.label || null,
      });
    } catch { /* ignore */ }
  }

  render() {
    if (this.state.error) {
      return (
        <PageErrorFallback
          error={this.state.error}
          onRetry={() => this.setState({ error: null })}
        />
      );
    }
    return this.props.children;
  }
}
