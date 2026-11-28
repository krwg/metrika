import { useEffect, useState } from 'react';
import { useI18n } from '../i18n';

type Props = {
  refreshToken: number;
  onOpenPage: (page: string) => void;
  onNotice?: (message: string) => void;
  forceShow?: boolean;
  onCreateItem?: () => void;
};

export default function OnboardingChecklist({ refreshToken, onOpenPage, onNotice, forceShow = false, onCreateItem }: Props) {
  const { tr } = useI18n();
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
    onNotice?.(tr('Чеклист скрыт. Открыть снова можно в Справке.', 'Checklist hidden. Reopen it from Help.'));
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
          ? tr(`Готово: склад + ячейка ${status.suggested_bin_barcode}`, `Done: warehouse + bin ${status.suggested_bin_barcode}`)
          : tr(`Адреса уже есть (ячейка ${status.suggested_bin_barcode})`, `Locations already exist (bin ${status.suggested_bin_barcode})`),
      );
      await reload();
      onOpenPage('locations');
    } catch (e: any) {
      onNotice?.(e?.message || tr('Не удалось создать стартовый макет', 'Could not create starter layout'));
    } finally {
      setBusy(false);
    }
  }

  async function downloadSample() {
    try {
      const path = await (window as any).api.downloadSampleItemsCsv?.();
      if (path) onNotice?.(tr(`Образец CSV сохранён: ${path}`, `Sample CSV saved: ${path}`));
    } catch (e: any) {
      onNotice?.(e?.message || tr('Не удалось сохранить CSV', 'Could not save CSV'));
    }
  }

  const remaining = (status.steps || []).filter((s: any) => !s.done).length;

  return (
    <section className="card" style={{ marginBottom: 16 }}>
      <div className="table-header" style={{ marginBottom: 8 }}>
        <div>
          <div className="section-label">{tr('Старт склада', 'Warehouse start')}</div>
          <h2 style={{ margin: 0 }}>{tr('Первый приход за ~5 минут', 'First receipt in ~5 minutes')}</h2>
          <p className="subtext" style={{ margin: '6px 0 0' }}>
            {status.complete
              ? tr('Все шаги отмечены по реальным данным организации.', 'All steps are marked from your organization data.')
              : tr(`Осталось шагов: ${remaining}. Демо-данные в базу не подставляются.`, `${remaining} steps left. No demo data is inserted.`)}
          </p>
        </div>
        <div className="table-actions">
          {status.dismissed && forceShow && (
            <button type="button" className="btn btn-secondary" onClick={() => void reopen()}>{tr('Снова показать на обзоре', 'Show on overview again')}</button>
          )}
          {!status.complete && !status.dismissed && (
            <button type="button" className="btn btn-text" onClick={() => void dismiss()}>{tr('Скрыть', 'Hide')}</button>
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
                    {tr('Создать склад +', 'Create warehouse +')} {status.suggested_bin_barcode}
                  </button>
                )}
                {step.id === 'item' && (
                  <>
                    <button type="button" className="btn btn-primary" onClick={() => { onOpenPage('items'); onCreateItem?.(); }}>
                      {tr('Новый товар', 'New item')}
                    </button>
                    <button type="button" className="btn btn-secondary" onClick={() => void downloadSample()}>
                      {tr('Скачать образец CSV', 'Download sample CSV')}
                    </button>
                  </>
                )}
                {step.id === 'stock' && (
                  <button type="button" className="btn btn-primary" onClick={() => onOpenPage('items')}>
                    {tr('К каталогу / сканеру', 'To catalog / scanner')}
                  </button>
                )}
                <button type="button" className="btn btn-text" onClick={() => onOpenPage(step.page)}>{tr('Открыть раздел', 'Open section')}</button>
              </div>
            )}
          </li>
        ))}
      </ol>
    </section>
  );
}