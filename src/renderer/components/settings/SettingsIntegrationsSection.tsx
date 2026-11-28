import { useI18n } from '../../i18n';
export default function SettingsIntegrationsSection(props: {
  loadMiapi: any;
  locale: any;
  miapiBusy: any;
  miapiIssued: any;
  miapiPort: any;
  miapiSecret: any;
  miapiStatus: any;
  miapiTokenLabel: any;
  miapiTokens: any;
  onNotice: any;
  setMiapiBusy: any;
  setMiapiIssued: any;
  setMiapiPortDraft: any;
  setMiapiSecret: any;
  setMiapiStatus: any;
  setMiapiTokenLabel: any;
}) {
  const { tr } = useI18n();
  const { loadMiapi, locale, miapiBusy, miapiIssued, miapiPort, miapiSecret, miapiStatus, miapiTokenLabel, miapiTokens, onNotice, setMiapiBusy, setMiapiIssued, setMiapiPortDraft, setMiapiSecret, setMiapiStatus, setMiapiTokenLabel } = props;
  return (
    <section className="card settings-card">
            <p>{tr('MIAPI — HTTP REST организации: чтение номенклатуры/остатков/документов и входящие webhooks. Отдельно от CRM RemoteHttp (портал клиента).', 'MIAPI — org HTTP REST: read items/stock/documents and inbound webhooks. Separate from CRM RemoteHttp (client portal).')}</p>
            <div className="form-grid" style={{ marginBottom: 16, alignItems: 'end' }}>
              <div>
                <div className="section-label">{tr('Статус', 'Status')}</div>
                <p>{miapiStatus?.listening
                  ? (tr('Слушает', 'Listening'))
                  : (tr('Выключен', 'Off'))}</p>
                <p className="muted" style={{ fontSize: 13 }}>{miapiStatus?.note}</p>
                {(miapiStatus?.urls || []).map((u: string) => (
                  <p key={u} style={{ fontFamily: 'ui-monospace, monospace', fontSize: 13 }}>{u}</p>
                ))}
              </div>
              <label>{tr('Порт', 'Port')}
                <input value={miapiPort} onChange={(e) => setMiapiPortDraft(e.target.value)} inputMode="numeric" />
              </label>
              <div className="settings-actions">
                <button type="button" className="btn btn-secondary" disabled={miapiBusy} onClick={async () => {
                  setMiapiBusy(true);
                  try {
                    const st = await (window as any).api.miapiSetPort?.(Number(miapiPort));
                    setMiapiStatus(st);
                    onNotice(tr(`Порт: ${st?.port}`, `Port: ${st?.port}`));
                  } catch (e: any) { onNotice(e?.message || 'Error'); }
                  finally { setMiapiBusy(false); }
                }}>{tr('Сохранить порт', 'Save port')}</button>
                {!miapiStatus?.listening ? (
                  <button type="button" className="btn btn-primary" disabled={miapiBusy} onClick={async () => {
                    setMiapiBusy(true);
                    try {
                      const st = await (window as any).api.miapiStart?.(Number(miapiPort) || undefined);
                      setMiapiStatus(st);
                      onNotice(st?.note || 'MIAPI');
                    } catch (e: any) { onNotice(e?.message || 'Error'); }
                    finally { setMiapiBusy(false); }
                  }}>{tr('Запустить', 'Start')}</button>
                ) : (
                  <button type="button" className="btn btn-secondary" disabled={miapiBusy} onClick={async () => {
                    setMiapiBusy(true);
                    try {
                      setMiapiStatus(await (window as any).api.miapiStop?.());
                      onNotice(tr('MIAPI остановлен', 'MIAPI stopped'));
                    } catch (e: any) { onNotice(e?.message || 'Error'); }
                    finally { setMiapiBusy(false); }
                  }}>{tr('Остановить', 'Stop')}</button>
                )}
                <button type="button" className="btn btn-secondary" onClick={() => void loadMiapi()}>{tr('Обновить', 'Refresh')}</button>
              </div>
            </div>

            <div className="section-label" style={{ marginTop: 8 }}>{tr('Входящий webhook', 'Inbound webhook')}</div>
            <p className="muted" style={{ fontSize: 13, marginBottom: 8 }}>
              POST /v1/webhooks/incoming · заголовок X-Metrika-Secret или Bearer API-токен · триггер автоматизации «incoming_webhook»
            </p>
            <div className="form-grid" style={{ alignItems: 'end', marginBottom: 16 }}>
              <label className="span-2">{tr('Секрет webhook', 'Webhook secret')}
                <input
                  value={miapiSecret}
                  onChange={(e) => setMiapiSecret(e.target.value)}
                  placeholder={miapiStatus?.webhook_secret_set ? '•••• (задан)' : ''}
                  autoComplete="off"
                />
              </label>
              <button type="button" className="btn btn-secondary" disabled={miapiBusy} onClick={async () => {
                setMiapiBusy(true);
                try {
                  const st = await (window as any).api.miapiSetWebhookSecret?.(miapiSecret);
                  setMiapiStatus(st);
                  setMiapiSecret('');
                  onNotice(tr('Секрет сохранён', 'Secret saved'));
                } catch (e: any) { onNotice(e?.message || 'Error'); }
                finally { setMiapiBusy(false); }
              }}>{tr('Сохранить секрет', 'Save secret')}</button>
            </div>

            <div className="section-label">{tr('API-токены', 'API tokens')}</div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 12, alignItems: 'center' }}>
              <input
                placeholder={tr('Метка токена', 'Token label')}
                value={miapiTokenLabel}
                onChange={(e) => setMiapiTokenLabel(e.target.value)}
                style={{ minWidth: 160 }}
              />
              <button type="button" className="btn btn-primary" disabled={miapiBusy} onClick={async () => {
                setMiapiBusy(true);
                try {
                  const row = await (window as any).api.miapiIssueToken?.(miapiTokenLabel || undefined);
                  setMiapiIssued(row?.token || null);
                  setMiapiTokenLabel('');
                  onNotice(row?.note || 'OK');
                  await loadMiapi();
                } catch (e: any) { onNotice(e?.message || 'Error'); }
                finally { setMiapiBusy(false); }
              }}>{tr('Выдать токен', 'Issue token')}</button>
            </div>
            {miapiIssued && (
              <div className="notice-bar" role="status" style={{ marginBottom: 12 }}>
                {tr('Новый токен (сохраните сейчас):', 'New token (save now):')}{' '}
                <code style={{ userSelect: 'all' }}>{miapiIssued}</code>
              </div>
            )}
            <table className="data-table">
              <thead>
                <tr>
                  <th>{tr('Префикс', 'Prefix')}</th>
                  <th>{tr('Метка', 'Label')}</th>
                  <th>{tr('Создан', 'Created')}</th>
                  <th>{tr('Статус', 'Status')}</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {miapiTokens.map((t) => (
                  <tr key={t.id}>
                    <td><code>{t.token_prefix}</code></td>
                    <td>{t.label || '—'}</td>
                    <td>{t.created_at}</td>
                    <td>{t.revoked_at ? (tr('отозван', 'revoked')) : (tr('активен', 'active'))}</td>
                    <td>
                      {!t.revoked_at && (
                        <button type="button" className="btn btn-secondary" disabled={miapiBusy} onClick={async () => {
                          setMiapiBusy(true);
                          try {
                            await (window as any).api.miapiRevokeToken?.(t.id);
                            onNotice(tr('Токен отозван', 'Token revoked'));
                            await loadMiapi();
                          } catch (e: any) { onNotice(e?.message || 'Error'); }
                          finally { setMiapiBusy(false); }
                        }}>{tr('Отозвать', 'Revoke')}</button>
                      )}
                    </td>
                  </tr>
                ))}
                {!miapiTokens.length && (
                  <tr><td colSpan={5} className="muted">{tr('Нет токенов', 'No tokens')}</td></tr>
                )}
              </tbody>
            </table>
            <details style={{ marginTop: 16 }}>
              <summary className="muted">{tr('Маршруты', 'Endpoints')}</summary>
              <ul style={{ fontFamily: 'ui-monospace, monospace', fontSize: 12 }}>
                {(miapiStatus?.endpoints || []).map((e: string) => <li key={e}>{e}</li>)}
              </ul>
            </details>

            <hr style={{ margin: '24px 0', border: 0, borderTop: '1px solid var(--border)' }} />
            <div className="section-label">CommerceML / маркетплейсы</div>
            <div className="settings-actions" style={{ marginBottom: 12 }}>
              <button type="button" className="btn btn-primary" onClick={async () => {
                try {
                  const r = await (window as any).api.exportCommerceMl?.();
                  if (!r?.canceled) onNotice(tr(`CommerceML: ${r?.path} (${r?.items} поз.)`, `CommerceML: ${r?.path}`));
                } catch (e: any) { onNotice(e?.message || 'Error'); }
              }}>{tr('Экспорт в 1С (CommerceML)', 'Export CommerceML')}</button>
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
                <select
                  defaultValue="os"
                  onChange={async (e) => {
                    try {
                      await (window as any).api.saveDeviceSettings?.({ label_printer: { mode: e.target.value } });
                      onNotice(e.target.value === 'zpl' ? 'ZPL' : 'OS print');
                    } catch (err: any) { onNotice(err?.message || 'Error'); }
                  }}
                >
                  <option value="os">OS / Windows</option>
                  <option value="zpl">ZPL (COM/файл)</option>
                </select>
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
                <select
                  defaultValue="file"
                  onChange={async (e) => {
                    try {
                      await (window as any).api.saveEdoLegalSettings?.({ operator: e.target.value });
                      onNotice(e.target.value);
                    } catch (err: any) { onNotice(err?.message || 'Error'); }
                  }}
                >
                  <option value="file">Файл ZIP/XML</option>
                  <option value="diadoc">Диадок</option>
                  <option value="sbis">СБИС</option>
                  <option value="custom">Свой API</option>
                </select>
              </label>
              <label>{tr('Отпечаток КЭП', 'КЭП thumbprint')}
                <input
                  placeholder="A1B2C3…"
                  onBlur={async (e) => {
                    try {
                      await (window as any).api.saveEdoLegalSettings?.({ kep_thumbprint: e.target.value });
                    } catch {  }
                  }}
                />
              </label>
              <label className="span-2">{tr('API URL оператора', 'Operator API URL')}
                <input
                  placeholder="https://…"
                  onBlur={async (e) => {
                    try {
                      await (window as any).api.saveEdoLegalSettings?.({ api_url: e.target.value });
                    } catch {  }
                  }}
                />
              </label>
            </div>

            <div className="section-label">{tr('Плагины / шина', 'Plugins / bus')}</div>
            <div className="settings-actions">
              <button type="button" className="btn btn-secondary" onClick={async () => {
                try {
                  const list = await (window as any).api.reloadPlugins?.();
                  onNotice(tr(`Плагинов: ${list?.length || 0}`, `Plugins: ${list?.length || 0}`));
                } catch (e: any) { onNotice(e?.message || 'Error'); }
              }}>{tr('Перезагрузить плагины', 'Reload plugins')}</button>
              <button type="button" className="btn btn-secondary" onClick={async () => {
                try {
                  const r = await (window as any).api.runPluginCommand?.('builtin.ping');
                  onNotice(JSON.stringify(r));
                } catch (e: any) { onNotice(e?.message || 'Error'); }
              }}>Ping шины</button>
              <button type="button" className="btn btn-secondary" onClick={async () => {
                try {
                  const root = await (window as any).api.pluginsRoot?.();
                  onNotice(root?.root || '—');
                } catch (e: any) { onNotice(e?.message || 'Error'); }
              }}>{tr('Папка плагинов', 'Plugins folder')}</button>
            </div>
          </section>
  
  );
}
