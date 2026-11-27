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
  const { locale, onNotice, save, setUpdateAutoCheck, setUpdateBusy, setUpdateStatus, t, updateAutoCheck, updateBusy, updateStatus } = props;
  return (
    <section className="card settings-card">
            <div className="section-label">{t('updates')}</div>
            <h3 className="strong">{locale === 'ru' ? 'Версия приложения' : 'App version'}</h3>
            <div className="subtext" style={{ marginTop: 6 }}>
              {locale === 'ru' ? 'Текущая' : 'Current'}: <strong className="mono">{updateStatus?.currentVersion || '—'}</strong>
              {' · '}
              {updateStatus?.packaged
                ? (locale === 'ru' ? 'установленная сборка' : 'packaged build')
                : (locale === 'ru' ? 'dev-режим (обновления отключены)' : 'dev mode (updates disabled)')}
            </div>
            {updateStatus?.info?.version && (
              <div className="subtext" style={{ marginTop: 6 }}>
                {locale === 'ru' ? 'Доступна' : 'Available'}: <strong className="mono">{updateStatus.info.version}</strong>
              </div>
            )}
            <div className="subtext" style={{ marginTop: 6 }}>
              {locale === 'ru' ? 'Статус' : 'Status'}: <strong>{String(updateStatus?.phase || '—')}</strong>
              {updateStatus?.checkedAt && (
                <> · {new Date(updateStatus.checkedAt).toLocaleString(locale === 'ru' ? 'ru-RU' : 'en-US')}</>
              )}
            </div>
            {updateStatus?.progress && (
              <div className="subtext" style={{ marginTop: 6 }}>
                {locale === 'ru' ? 'Загрузка' : 'Download'}: {Math.round(Number(updateStatus.progress.percent) || 0)}%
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
                      locale === 'ru' ? 'Настройка обновлений сохранена' : 'Update preference saved',
                    );
                  }}
                />
                <span>{locale === 'ru' ? 'Проверять при запуске' : 'Check on startup'}</span>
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
                    onNotice(locale === 'ru' ? 'Проверка обновлений завершена' : 'Update check finished');
                  } catch (e: any) {
                    onNotice(e?.message || (locale === 'ru' ? 'Ошибка проверки' : 'Check failed'));
                  } finally {
                    setUpdateBusy(false);
                  }
                }}
              >
                {locale === 'ru' ? 'Проверить' : 'Check now'}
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
                    onNotice(locale === 'ru' ? 'Загрузка обновления…' : 'Downloading update…');
                  } catch (e: any) {
                    onNotice(e?.message || (locale === 'ru' ? 'Ошибка загрузки' : 'Download failed'));
                  } finally {
                    setUpdateBusy(false);
                  }
                }}
              >
                {locale === 'ru' ? 'Скачать' : 'Download'}
              </button>
              <button
                type="button"
                className="btn primary"
                disabled={updateBusy || updateStatus?.phase !== 'downloaded'}
                onClick={async () => {
                  if (!window.confirm(locale === 'ru'
                    ? 'Установить обновление и перезапустить Metrika?'
                    : 'Install the update and restart Metrika?')) return;
                  setUpdateBusy(true);
                  try {
                    await (window as any).api.installUpdate();
                  } catch (e: any) {
                    onNotice(e?.message || (locale === 'ru' ? 'Ошибка установки' : 'Install failed'));
                    setUpdateBusy(false);
                  }
                }}
              >
                {locale === 'ru' ? 'Установить и перезапустить' : 'Install and restart'}
              </button>
            </div>
            <div className="subtext" style={{ marginTop: 12 }}>
              {locale === 'ru'
                ? 'Источник: GitHub Releases (krwg/metrika). В dev-сборке проверка не качает установщик.'
                : 'Source: GitHub Releases (krwg/metrika). Dev builds do not download the installer.'}
            </div>
          </section>
  
  );
}
