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
  const { tr, locale } = useI18n();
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
    onNotice?.(tr('Подсказка скрыта. Вернуть можно в разделе «Информация».', 'Hint hidden. Open it again from Information.'));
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
          ? tr(`Созданы склад и ячейка ${status.suggested_bin_barcode}`, `Created warehouse and bin ${status.suggested_bin_barcode}`)
          : tr(`Адреса уже есть (${status.suggested_bin_barcode})`, `Locations already exist (${status.suggested_bin_barcode})`),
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
      if (path) onNotice?.(tr(`CSV сохранён: ${path}`, `CSV saved: ${path}`));
    } catch (e: any) {
      onNotice?.(e?.message || tr('Не удалось сохранить CSV', 'Could not save CSV'));
    }
  }

  const remaining = (status.steps || []).filter((s: any) => !s.done).length;
  const pending = (status.steps || []).filter((s: any) => !s.done);

  if (!forceShow && status.complete) return null;

  return (
    <section className="card" style={{ marginBottom: 16 }}>
      <div className="table-header" style={{ marginBottom: 8 }}>
        <div>
          <div className="section-label">{tr('Старт', 'Start')}</div>
          <h2 style={{ margin: 0 }}>{tr('Первый запуск склада', 'First warehouse setup')}</h2>
          <p className="subtext" style={{ margin: '6px 0 0' }}>
            {status.complete
              ? tr('Есть адрес, товар и остаток — можно работать.', 'Address, item, and stock are ready.')
              : tr(
                `До первого прихода осталось шагов: ${remaining}. Демо в базу не подставляется.`,
                `${remaining} steps left before the first receipt. No demo data is added.`,
              )}
          </p>
        </div>
        <div className="table-actions">
          {status.dismissed && forceShow && (
            <button type="button" className="btn btn-secondary" onClick={() => void reopen()}>{tr('Показать на обзоре', 'Show on overview')}</button>
          )}
          {!status.complete && !status.dismissed && (
            <button type="button" className="btn btn-text" onClick={() => void dismiss()}>{tr('Скрыть', 'Hide')}</button>
          )}
        </div>
      </div>

      {status.complete ? (
        <p className="subtext" style={{ margin: 0 }}>
          {tr('Дальше: каталог, сканер и акты из меню слева.', 'Next: catalog, scanner, and stock acts from the side menu.')}
        </p>
      ) : (
        <ol style={{ margin: '0 0 4px', paddingLeft: 20 }}>
          {pending.map((step: any) => (
            <li key={step.id} style={{ marginBottom: 12 }}>
              <strong>{locale === 'en' ? (step.titleEn || step.title) : step.title}</strong>
              <div className="subtext">{locale === 'en' ? (step.hintEn || step.hint) : step.hint}</div>
              <div style={{ marginTop: 6, display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                {step.id === 'location' && (
                  <button type="button" className="btn btn-primary" disabled={busy} onClick={() => void bootstrap()}>
                    {tr('Создать склад и ячейку', 'Create warehouse and bin')} {status.suggested_bin_barcode}
                  </button>
                )}
                {step.id === 'item' && (
                  <>
                    <button type="button" className="btn btn-primary" onClick={() => { onOpenPage('items'); onCreateItem?.(); }}>
                      {tr('Новый товар', 'New item')}
                    </button>
                    <button type="button" className="btn btn-secondary" onClick={() => void downloadSample()}>
                      {tr('Образец CSV', 'Sample CSV')}
                    </button>
                  </>
                )}
                {step.id === 'stock' && (
                  <button type="button" className="btn btn-primary" onClick={() => onOpenPage('items')}>
                    {tr('К товарам', 'Open items')}
                  </button>
                )}
                <button type="button" className="btn btn-text" onClick={() => onOpenPage(step.page)}>{tr('Открыть раздел', 'Open section')}</button>
              </div>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
