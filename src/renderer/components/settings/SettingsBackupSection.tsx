export default function SettingsBackupSection(props: {
  autoBackups: any;
  backup: any;
  backupInterval: any;
  backupKeep: any;
  diagnose: any;
  diagnoseBusy: any;
  locale: any;
  onNotice: any;
  onReload: any;
  refreshAutoBackups: any;
  restore: any;
  save: any;
  setBackupInterval: any;
  setBackupKeep: any;
  setDiagnose: any;
  setDiagnoseBusy: any;
}) {
  const { autoBackups, backup, backupInterval, backupKeep, diagnose, diagnoseBusy, locale, onNotice, onReload, refreshAutoBackups, restore, save, setBackupInterval, setBackupKeep, setDiagnose, setDiagnoseBusy } = props;
  return (
    <section className="card settings-card">
            <p>{locale === 'ru'
              ? 'Резервные копии организации: ручной экспорт, автокопии при входе/выходе и по расписанию, экспорт всей БД организации.'
              : 'Organization backups: manual export, auto copies on login/logout and on a schedule, full org DB export.'}</p>
            <div className="settings-actions">
              <button className="btn btn-primary" onClick={backup}>{locale === 'ru' ? 'Экспортировать БД' : 'Export DB'}</button>
              <button className="btn btn-secondary" onClick={restore}>{locale === 'ru' ? 'Импортировать БД' : 'Import DB'}</button>
              <button className="btn btn-secondary" onClick={async () => {
                try {
                  const result = await (window as any).api.exportOrganization();
                  if (result?.db) onNotice(locale === 'ru' ? `Организация экспортирована: ${result.db}` : `Organization exported: ${result.db}`);
                } catch (e: any) {
                  onNotice(e?.message || (locale === 'ru' ? 'Не удалось экспортировать организацию' : 'Could not export organization'));
                }
              }}>{locale === 'ru' ? 'Экспорт организации' : 'Export organization'}</button>
            </div>
            <div className="settings-grid" style={{ marginTop: 16 }}>
              <label>{locale === 'ru' ? 'Хранить автокопий' : 'Keep auto backups'}
                <input type="number" min={3} max={200} value={backupKeep} onChange={(e) => {
                  setBackupKeep(e.target.value);
                  save('backup.keep', e.target.value, locale === 'ru' ? 'Лимит автокопий сохранён' : 'Auto-backup keep limit saved');
                }} />
              </label>
              <label>{locale === 'ru' ? 'Интервал автокопии (часы)' : 'Auto-backup interval (hours)'}
                <input type="number" min={1} max={72} value={backupInterval} onChange={(e) => {
                  setBackupInterval(e.target.value);
                  save('backup.intervalHours', e.target.value, locale === 'ru' ? 'Интервал автокопий сохранён' : 'Auto-backup interval saved');
                }} />
              </label>
            </div>
            <div className="settings-actions" style={{ marginTop: 12 }}>
              <button className="btn btn-secondary" onClick={async () => {
                try {
                  const result = await (window as any).api.autoBackupNow();
                  onNotice(locale === 'ru' ? `Автокопия: ${result.path}` : `Auto backup: ${result.path}`);
                  await refreshAutoBackups();
                } catch (e: any) {
                  onNotice(e?.message || (locale === 'ru' ? 'Не удалось создать автокопию' : 'Could not create auto backup'));
                }
              }}>{locale === 'ru' ? 'Сделать автокопию сейчас' : 'Create auto backup now'}</button>
              <button className="btn btn-secondary" onClick={async () => {
                await (window as any).api.openAutoBackupFolder();
              }}>{locale === 'ru' ? 'Открыть папку автокопий' : 'Open auto-backup folder'}</button>
              <button className="btn btn-secondary" onClick={() => void refreshAutoBackups()}>{locale === 'ru' ? 'Обновить список' : 'Refresh list'}</button>
            </div>
            <small className="backup-hint">
              {locale === 'ru'
                ? `Автокопии: вход, выход, каждые ${backupInterval || 6} ч, выход из приложения. Папка: ${autoBackups.dir || '—'}`
                : `Auto backups: login, logout, every ${backupInterval || 6}h, app quit. Folder: ${autoBackups.dir || '—'}`}
            </small>

            <div style={{ marginTop: 20, paddingTop: 16, borderTop: '1px solid var(--border)' }}>
              <div className="section-label">{locale === 'ru' ? 'Диагностика БД' : 'Database diagnostics'}</div>
              <p className="subtext" style={{ margin: '6px 0 12px' }}>
                {locale === 'ru'
                  ? 'Проверка SQLite, ключей, отрицательных остатков и расхождения inventory с суммой ledger (остаток как производная движений).'
                  : 'SQLite integrity, foreign keys, negative stock and inventory vs ledger drift (stock as ledger derivative).'}
              </p>
              <div className="settings-actions">
                <button
                  className="btn btn-secondary"
                  disabled={diagnoseBusy}
                  onClick={async () => {
                    setDiagnoseBusy(true);
                    try {
                      const report = await (window as any).api.diagnoseDatabase();
                      setDiagnose(report);
                      onNotice(report?.ok
                        ? (locale === 'ru' ? 'Диагностика: база в порядке' : 'Diagnostics: database OK')
                        : (locale === 'ru' ? 'Диагностика: найдены проблемы' : 'Diagnostics: issues found'));
                    } catch (e: any) {
                      setDiagnose(null);
                      onNotice(e?.message || (locale === 'ru' ? 'Не удалось выполнить диагностику' : 'Diagnostics failed'));
                    } finally {
                      setDiagnoseBusy(false);
                    }
                  }}
                >
                  {diagnoseBusy
                    ? (locale === 'ru' ? 'Проверка…' : 'Checking…')
                    : (locale === 'ru' ? 'Проверить целостность БД' : 'Run integrity check')}
                </button>
                <button
                  className="btn btn-danger"
                  disabled={diagnoseBusy}
                  onClick={async () => {
                    if (!window.confirm(locale === 'ru'
                      ? 'Пересчитать все остатки из журнала движений? Таблица inventory будет перезаписана суммой ledger. Рекомендуется сделать backup.'
                      : 'Rebuild all stock from the ledger? Inventory will be overwritten. Make a backup first.')) return;
                    setDiagnoseBusy(true);
                    try {
                      const result = await (window as any).api.rebuildInventoryFromLedger();
                      const report = await (window as any).api.diagnoseDatabase();
                      setDiagnose(report);
                      onNotice(locale === 'ru'
                        ? `Пересчёт: ${result?.rewritten ?? 0} ячеек, drift ${result?.before_drift ?? '?'} → ${result?.after_drift ?? '?'}`
                        : `Rebuild: ${result?.rewritten ?? 0} cells, drift ${result?.before_drift ?? '?'} → ${result?.after_drift ?? '?'}`);
                      onReload();
                    } catch (e: any) {
                      onNotice(e?.message || (locale === 'ru' ? 'Не удалось пересчитать' : 'Rebuild failed'));
                    } finally {
                      setDiagnoseBusy(false);
                    }
                  }}
                >
                  {locale === 'ru' ? 'Пересчитать остатки из ledger' : 'Rebuild stock from ledger'}
                </button>
              </div>
              {diagnose && (
                <div style={{ marginTop: 12 }}>
                  <div className={`type-badge ${diagnose.ok ? 'in' : 'out'}`}>
                    {diagnose.ok
                      ? (locale === 'ru' ? 'OK' : 'OK')
                      : (locale === 'ru' ? 'Есть замечания' : 'Issues found')}
                  </div>
                  <div className="subtext" style={{ marginTop: 8 }}>
                    integrity: <strong>{String(diagnose.integrity || '—')}</strong>
                    {' · '}FK: <strong>{Number(diagnose.foreign_keys || 0)}</strong>
                    {' · '}{locale === 'ru' ? 'отриц. остатки' : 'neg. stock'}: <strong>{Number(diagnose.negative_stock || 0)}</strong>
                    {' · '}{locale === 'ru' ? 'осиротевшие inventory' : 'orphan inventory'}: <strong>{Number(diagnose.orphan_inventory || 0)}</strong>
                    {' · '}{locale === 'ru' ? 'осиротевшие tx' : 'orphan tx'}: <strong>{Number(diagnose.orphan_transactions || 0)}</strong>
                    {' · '}ledger drift: <strong>{Number(diagnose.ledger_drift || 0)}</strong>
                    {' · '}{locale === 'ru' ? 'резервы' : 'reserves'}: <strong>{Number(diagnose.active_reserves || 0)}</strong>
                    {' · '}{locale === 'ru' ? 'устаревшие' : 'stale'}: <strong>{Number(diagnose.stale_reserves || 0)}</strong>
                    {' · '}over-reserved: <strong>{Number(diagnose.over_reserved || 0)}</strong>
                  </div>
                  {Array.isArray(diagnose.issues) && diagnose.issues.length > 0 && (
                    <ul style={{ margin: '10px 0 0', paddingLeft: 18 }}>
                      {diagnose.issues.map((issue: string, idx: number) => (
                        <li key={`${idx}-${issue}`} className="subtext">{issue}</li>
                      ))}
                    </ul>
                  )}
                  {Array.isArray(diagnose.ledger_drift_rows) && diagnose.ledger_drift_rows.length > 0 && (
                    <div className="table-scroll" style={{ marginTop: 10, maxHeight: 180 }}>
                      <table>
                        <thead>
                          <tr>
                            <th>{locale === 'ru' ? 'Товар' : 'Item'}</th>
                            <th>{locale === 'ru' ? 'Ячейка' : 'Cell'}</th>
                            <th>{locale === 'ru' ? 'inventory' : 'inventory'}</th>
                            <th>ledger</th>
                            <th>Δ</th>
                          </tr>
                        </thead>
                        <tbody>
                          {diagnose.ledger_drift_rows.slice(0, 20).map((row: any) => (
                            <tr key={`${row.item_id}-${row.location_id}`}>
                              <td>{row.item_name || row.item_id}<div className="subtext mono">#{row.item_id}</div></td>
                              <td>{row.location_name || row.location_id}</td>
                              <td>{row.inventory_qty}</td>
                              <td>{row.ledger_qty}</td>
                              <td className="mono">{row.delta > 0 ? `+${row.delta}` : row.delta}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                  {diagnose.checked_at && (
                    <div className="subtext" style={{ marginTop: 8 }}>
                      {locale === 'ru' ? 'Проверено' : 'Checked'}: {new Date(diagnose.checked_at).toLocaleString(locale === 'ru' ? 'ru-RU' : 'en-US')}
                    </div>
                  )}
                </div>
              )}
            </div>

            {autoBackups.items.length > 0 && (
              <div className="table-scroll" style={{ marginTop: 12 }}>
                <table>
                  <thead>
                    <tr>
                      <th>{locale === 'ru' ? 'Файл' : 'File'}</th>
                      <th>{locale === 'ru' ? 'Дата' : 'Date'}</th>
                      <th>{locale === 'ru' ? 'Размер' : 'Size'}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {autoBackups.items.slice(0, 12).map((row) => (
                      <tr key={row.path}>
                        <td className="strong">{row.name}</td>
                        <td>{row.mtime ? new Date(row.mtime).toLocaleString(locale === 'ru' ? 'ru-RU' : 'en-US') : '—'}</td>
                        <td>{Math.max(1, Math.round((row.size || 0) / 1024))} КБ</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
  
  );
}
