import { useEffect, useState } from 'react';
import { useI18n } from '../../i18n';
export default function SettingsUpdatesSection(props: {
  locale: any;
  onNotice: any;
  save: any;
  setUpdateAutoCheck: any;
  setUpdateBusy: any;
  setUpdateStatus: any;
  t: any;
  updateAutoCheck: any;
  updateBusy: any;
  updateStatus: any;
}) {
  const { tr } = useI18n();
  const { locale, onNotice, save, setUpdateAutoCheck, setUpdateBusy, setUpdateStatus, t, updateAutoCheck, updateBusy, updateStatus } = props;
  const [coreStatus, setCoreStatus] = useState<{
    engine?: string;
    preferred?: string;
    available?: boolean;
    load_error?: string | null;
  } | null>(null);
  const refreshCore = async () => {
    try {
      const status = await (window as any).api.getCoreStatus();
      setCoreStatus(status || null);
    } catch {
      setCoreStatus(null);
    }
  };
  useEffect(() => {
    void refreshCore();
  }, []);
  return (
    <section className="card settings-card">
            <div className="section-label">{t('updates')}</div>
            <h3 className="strong">{tr('Версия приложения', 'App version')}</h3>
            <div className="subtext" style={{ marginTop: 6 }}>
              {tr('Текущая', 'Current')}: <strong className="mono">{updateStatus?.currentVersion || '—'}</strong>
              {' · '}
              {updateStatus?.packaged
                ? (tr('установленная сборка', 'packaged build'))
                : (tr('dev-режим (обновления отключены)', 'dev mode (updates disabled)'))}
            </div>
            {updateStatus?.info?.version && (
              <div className="subtext" style={{ marginTop: 6 }}>
                {tr('Доступна', 'Available')}: <strong className="mono">{updateStatus.info.version}</strong>
              </div>
            )}
            <div className="subtext" style={{ marginTop: 6 }}>
              {tr('Статус', 'Status')}: <strong>{String(updateStatus?.phase || '—')}</strong>
              {updateStatus?.checkedAt && (
                <> · {new Date(updateStatus.checkedAt).toLocaleString(tr('ru-RU', 'en-US'))}</>
              )}
            </div>
            {updateStatus?.progress && (
              <div className="subtext" style={{ marginTop: 6 }}>
                {tr('Загрузка', 'Download')}: {Math.round(Number(updateStatus.progress.percent) || 0)}%
              </div>
            )}
            {updateStatus?.error && (
              <div className="subtext" style={{ marginTop: 8, color: 'var(--danger, #b00020)' }}>
                {updateStatus.error}
              </div>
            )}
            {updateStatus?.info?.releaseNotes && (
              <div className="subtext" style={{ marginTop: 10, whiteSpace: 'pre-wrap', maxHeight: 160, overflow: 'auto' }}>
                {typeof updateStatus.info.releaseNotes === 'string'
                  ? updateStatus.info.releaseNotes
                  : JSON.stringify(updateStatus.info.releaseNotes)}
              </div>
            )}
            <div className="row" style={{ gap: 8, marginTop: 14, flexWrap: 'wrap' }}>
              <label className="row" style={{ gap: 8, alignItems: 'center' }}>
                <input
                  type="checkbox"
                  checked={updateAutoCheck === 'on'}
                  onChange={async (e) => {
                    const next = e.target.checked ? 'on' : 'off';
                    setUpdateAutoCheck(next);
                    await save(
                      'update.autoCheck',
                      next,
                      tr('Настройка обновлений сохранена', 'Update preference saved'),
                    );
                  }}
                />
                <span>{tr('Проверять при запуске', 'Check on startup')}</span>
              </label>
            </div>
            <div className="row" style={{ gap: 8, marginTop: 12, flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn"
                disabled={updateBusy}
                onClick={async () => {
                  setUpdateBusy(true);
                  try {
                    const status = await (window as any).api.checkForUpdates();
                    setUpdateStatus(status);
                    onNotice(tr('Проверка обновлений завершена', 'Update check finished'));
                  } catch (e: any) {
                    onNotice(e?.message || (tr('Ошибка проверки', 'Check failed')));
                  } finally {
                    setUpdateBusy(false);
                  }
                }}
              >
                {tr('Проверить', 'Check now')}
              </button>
              <button
                type="button"
                className="btn"
                disabled={updateBusy || updateStatus?.phase !== 'available'}
                onClick={async () => {
                  setUpdateBusy(true);
                  try {
                    const status = await (window as any).api.downloadUpdate();
                    setUpdateStatus(status);
                    onNotice(tr('Загрузка обновления…', 'Downloading update…'));
                  } catch (e: any) {
                    onNotice(e?.message || (tr('Ошибка загрузки', 'Download failed')));
                  } finally {
                    setUpdateBusy(false);
                  }
                }}
              >
                {tr('Скачать', 'Download')}
              </button>
              <button
                type="button"
                className="btn primary"
                disabled={updateBusy || updateStatus?.phase !== 'downloaded'}
                onClick={async () => {
                  if (!window.confirm(tr('Установить обновление и перезапустить Metrika?', 'Install the update and restart Metrika?'))) return;
                  setUpdateBusy(true);
                  try {
                    await (window as any).api.installUpdate();
                  } catch (e: any) {
                    onNotice(e?.message || (tr('Ошибка установки', 'Install failed')));
                    setUpdateBusy(false);
                  }
                }}
              >
                {tr('Установить и перезапустить', 'Install and restart')}
              </button>
            </div>
            <div className="subtext" style={{ marginTop: 12 }}>
              {tr('Источник: GitHub Releases (krwg/metrika). В dev-сборке проверка не качает установщик.', 'Source: GitHub Releases (krwg/metrika). Dev builds do not download the installer.')}
            </div>
            <div className="section-label" style={{ marginTop: 22 }}>{tr('Ядро склада', 'Stock core')}</div>
            <h3 className="strong">{tr('Движок остатков', 'Stock engine')}</h3>
            <div className="subtext" style={{ marginTop: 6 }}>
              {tr('Активный', 'Active')}:{' '}
              <strong className="mono">{String(coreStatus?.engine || '—').toUpperCase()}</strong>
              {' · '}
              {coreStatus?.available
                ? tr('native addon загружен', 'native addon loaded')
                : tr('native addon недоступен', 'native addon unavailable')}
            </div>
            {coreStatus?.load_error && !coreStatus?.available && (
              <div className="subtext" style={{ marginTop: 6, color: 'var(--danger, #b00020)' }}>
                {coreStatus.load_error}
              </div>
            )}
            <div className="form-grid" style={{ marginTop: 12 }}>
              <label>
                {tr('Предпочтительный движок', 'Preferred engine')}
                <select
                  value={coreStatus?.preferred === 'ts' ? 'ts' : 'rust'}
                  onChange={async (event) => {
                    const next = event.target.value === 'ts' ? 'ts' : 'rust';
                    await save(
                      'core.engine',
                      next,
                      tr('Движок склада сохранён', 'Stock engine preference saved'),
                    );
                    await refreshCore();
                  }}
                >
                  <option value="rust">{tr('Rust (по умолчанию)', 'Rust (default)')}</option>
                  <option value="ts">{tr('TypeScript (запасной)', 'TypeScript (fallback)')}</option>
                </select>
              </label>
            </div>
            <div className="subtext" style={{ marginTop: 8 }}>
              {tr('Без .node-аддона Metrika всегда работает на TypeScript. Переопределение: METRIKA_CORE_ENGINE.', 'Without the .node addon Metrika always runs on TypeScript. Override: METRIKA_CORE_ENGINE.')}
            </div>
          </section>
  
  );
}
