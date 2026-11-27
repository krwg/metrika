import { useEffect, useState } from 'react';

type Props = {
  refreshToken: number;
  onOpenPage: (page: string) => void;
  onNotice?: (message: string) => void;
  forceShow?: boolean;
  onCreateItem?: () => void;
};

export default function OnboardingChecklist({ refreshToken, onOpenPage, onNotice, forceShow = false, onCreateItem }: Props) {
  const [status, setStatus] = useState<any | null>(null);
  const [busy, setBusy] = useState(false);

  async function reload() {
    try {
      const next = await (window as any).api.getOnboardingStatus?.();
      setStatus(next || null);
    } catch {
      setStatus(null);
    }
  }

  useEffect(() => { void reload(); }, [refreshToken, forceShow]);

  if (!status) return null;
  if (!forceShow && (status.dismissed || status.complete)) return null;

  async function dismiss() {
    await (window as any).api.setSetting('onboarding.dismissed', '1');
    onNotice?.('Чеклист скрыт. Открыть снова можно в Справке.');
    await reload();
  }

  async function reopen() {
    await (window as any).api.setSetting('onboarding.dismissed', '0');
    await reload();
  }

  async function bootstrap() {
    setBusy(true);
    try {
      const result = await (window as any).api.bootstrapStarterLayout?.();
      onNotice?.(
        result?.created?.cell || result?.created?.warehouse
          ? `Готово: склад + ячейка ${status.suggested_bin_barcode}`
          : `Адреса уже есть (ячейка ${status.suggested_bin_barcode})`,
      );
      await reload();
      onOpenPage('locations');
    } catch (e: any) {
      onNotice?.(e?.message || 'Не удалось создать стартовый макет');
    } finally {
      setBusy(false);
    }
  }

  async function downloadSample() {
    try {
      const path = await (window as any).api.downloadSampleItemsCsv?.();
      if (path) onNotice?.(`Образец CSV сохранён: ${path}`);
    } catch (e: any) {
      onNotice?.(e?.message || 'Не удалось сохранить CSV');
    }
  }

  const remaining = (status.steps || []).filter((s: any) => !s.done).length;

  return (
    <section className="card" style={{ marginBottom: 16 }}>
      <div className="table-header" style={{ marginBottom: 8 }}>
        <div>
          <div className="section-label">Старт склада</div>
          <h2 style={{ margin: 0 }}>Первый приход за ~5 минут</h2>
          <p className="subtext" style={{ margin: '6px 0 0' }}>
            {status.complete
              ? 'Все шаги отмечены по реальным данным организации.'
              : `Осталось шагов: ${remaining}. Демо-данные в базу не подставляются.`}
          </p>
        </div>
        <div className="table-actions">
          {status.dismissed && forceShow && (
            <button type="button" className="btn btn-secondary" onClick={() => void reopen()}>Снова показать на обзоре</button>
          )}
          {!status.complete && !status.dismissed && (
            <button type="button" className="btn btn-text" onClick={() => void dismiss()}>Скрыть</button>
          )}
        </div>
      </div>
      <ol style={{ margin: '0 0 12px', paddingLeft: 20 }}>
        {(status.steps || []).map((step: any) => (
          <li key={step.id} style={{ marginBottom: 10, opacity: step.done ? 0.65 : 1 }}>
            <strong>{step.done ? '✓ ' : ''}{step.title}</strong>
            <div className="subtext">{step.hint}</div>
            {!step.done && (
              <div style={{ marginTop: 6, display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                {step.id === 'location' && (
                  <button type="button" className="btn btn-primary" disabled={busy} onClick={() => void bootstrap()}>
                    Создать склад + {status.suggested_bin_barcode}
                  </button>
                )}
                {step.id === 'item' && (
                  <>
                    <button type="button" className="btn btn-primary" onClick={() => { onOpenPage('items'); onCreateItem?.(); }}>
                      Новый товар
                    </button>
                    <button type="button" className="btn btn-secondary" onClick={() => void downloadSample()}>
                      Скачать образец CSV
                    </button>
                  </>
                )}
                {step.id === 'stock' && (
                  <button type="button" className="btn btn-primary" onClick={() => onOpenPage('items')}>
                    К каталогу / сканеру
                  </button>
                )}
                <button type="button" className="btn btn-text" onClick={() => onOpenPage(step.page)}>Открыть раздел</button>
              </div>
            )}
          </li>
        ))}
      </ol>
    </section>
  );
}
