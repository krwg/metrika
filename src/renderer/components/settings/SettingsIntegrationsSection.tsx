import { useState } from 'react';
import { useI18n } from '../../i18n';
import ThemedSelect from '../ThemedSelect';

export default function SettingsIntegrationsSection(props: {
  locale: string;
  onNotice: (message: string) => void;
}) {
  const { tr } = useI18n();
  const { onNotice } = props;
  const [labelPrinterMode, setLabelPrinterMode] = useState('os');
  const [edoOperator, setEdoOperator] = useState('file');
  return (
    <section className="card settings-card">
            <div className="section-label">CommerceML / маркетплейсы</div>
            <div className="settings-actions" style={{ marginBottom: 12 }}>
              <button type="button" className="btn btn-primary" onClick={async () => {
                try {
                  const r = await (window as any).api.exportCommerceMl?.();
                  if (!r?.canceled) onNotice(tr(`CommerceML: ${r?.path} (${r?.items} поз.)`, `CommerceML: ${r?.path}`));
                } catch (e: any) { onNotice(e?.message || 'Error'); }
              }}>{tr('Экспорт CommerceML', 'Export CommerceML')}</button>
              <button type="button" className="btn btn-secondary" onClick={async () => {
                try {
                  const r = await (window as any).api.importMarketplaceOrders?.();
                  if (!r?.canceled) onNotice(tr(`Импорт заказов: ${r?.created}`, `Imported: ${r?.created}`));
                } catch (e: any) { onNotice(e?.message || 'Error'); }
              }}>{tr('Импорт заказов (CSV/JSON)', 'Import orders')}</button>
              <button type="button" className="btn btn-secondary" onClick={async () => {
                try {
                  await (window as any).api.saveExchangeChannel?.({ kind: 'ozon', name: 'Ozon', enabled: 1, config: {} });
                  onNotice(tr('Канал Ozon создан (настройте импорт файлом)', 'Ozon channel created'));
                } catch (e: any) { onNotice(e?.message || 'Error'); }
              }}>+ Ozon</button>
              <button type="button" className="btn btn-secondary" onClick={async () => {
                try {
                  await (window as any).api.saveExchangeChannel?.({ kind: 'wildberries', name: 'Wildberries', enabled: 1, config: {} });
                  onNotice('Wildberries');
                } catch (e: any) { onNotice(e?.message || 'Error'); }
              }}>+ WB</button>
            </div>

            <div className="section-label">{tr('Устройства', 'Devices')}</div>
            <div className="form-grid" style={{ marginBottom: 16 }}>
              <label>{tr('Этикетки', 'Labels')}
                <ThemedSelect
                  aria-label={tr('Этикетки', 'Labels')}
                  value={labelPrinterMode}
                  onChange={async (v) => {
                    setLabelPrinterMode(v);
                    try {
                      await (window as any).api.saveDeviceSettings?.({ label_printer: { mode: v } });
                      onNotice(v === 'zpl' ? 'ZPL' : 'OS print');
                    } catch (err: any) { onNotice(err?.message || 'Error'); }
                  }}
                  options={[
                    { value: 'os', label: 'OS / Windows' },
                    { value: 'zpl', label: 'ZPL (COM/файл)' },
                  ]}
                />
              </label>
              <label>{tr('Порт/путь ZPL', 'ZPL path')}
                <input
                  placeholder="COM3 или \\\\pc\\zebra"
                  onBlur={async (e) => {
                    try {
                      await (window as any).api.saveDeviceSettings?.({ label_printer: { path: e.target.value } });
                    } catch {  }
                  }}
                />
              </label>
              <label>{tr('Порт весов', 'Scale port')}
                <input
                  placeholder="COM4"
                  onBlur={async (e) => {
                    try {
                      await (window as any).api.saveDeviceSettings?.({ scale: { port: e.target.value } });
                    } catch {  }
                  }}
                />
              </label>
              <button type="button" className="btn btn-secondary" onClick={async () => {
                try {
                  const w = await (window as any).api.readScaleWeight?.();
                  onNotice(tr(`Вес: ${w?.weight} ${w?.unit}`, `Weight: ${w?.weight}`));
                } catch (e: any) { onNotice(e?.message || 'Error'); }
              }}>{tr('Считать вес', 'Read scale')}</button>
            </div>

            <div className="section-label">{tr('Юридический ЭДО', 'Legal EDO')}</div>
            <div className="form-grid" style={{ marginBottom: 16 }}>
              <label>{tr('Оператор', 'Operator')}
                <ThemedSelect
                  aria-label={tr('Оператор', 'Operator')}
                  value={edoOperator}
                  onChange={async (v) => {
                    setEdoOperator(v);
                    try {
                      await (window as any).api.saveEdoLegalSettings?.({ operator: v });
                      onNotice(v);
                    } catch (err: any) { onNotice(err?.message || 'Error'); }
                  }}
                  options={[
                    { value: 'file', label: 'Файл ZIP/XML' },
                    { value: 'diadoc', label: 'Диадок' },
                    { value: 'sbis', label: 'СБИС' },
                    { value: 'custom', label: 'Свой API' },
                  ]}
                />
              </label>
              <label>{tr('Отпечаток КЭП', 'КЭП thumbprint')}
                <input
                  placeholder="A1B2C3"
                  onBlur={async (e) => {
                    try {
                      await (window as any).api.saveEdoLegalSettings?.({ kep_thumbprint: e.target.value });
                    } catch {  }
                  }}
                />
              </label>
              <label className="span-2">{tr('API URL оператора', 'Operator API URL')}
                <input
                  placeholder="https://"
                  onBlur={async (e) => {
                    try {
                      await (window as any).api.saveEdoLegalSettings?.({ api_url: e.target.value });
                    } catch {  }
                  }}
                />
              </label>
            </div>

            <p className="muted" style={{ marginTop: 8 }}>
              {tr(
                'Внешние обработки (.mep) — в разделе «Дополнительные обработки».',
                'External processings (.mep) are under “Additional processings”.',
              )}
            </p>
          </section>

  );
}