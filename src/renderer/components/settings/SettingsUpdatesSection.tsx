import { useEffect, useMemo, useState } from 'react';
import { useI18n } from '../../i18n';
import { askConfirm } from '../../confirm';
import ThemedSelect from '../ThemedSelect';
import FloatingWidget from '../FloatingWidget';
import MarkdownView from '../MarkdownView';

type UpdateStatus = {
  phase?: string;
  currentVersion?: string;
  packaged?: boolean;
  autoCheck?: boolean;
  info?: { version?: string; releaseNotes?: string | unknown } | null;
  progress?: { percent?: number } | null;
  error?: string | null;
  checkedAt?: string | null;
};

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
  updateStatus: UpdateStatus | null;
}) {
  const { tr } = useI18n();
  const {
    onNotice, save, setUpdateAutoCheck, setUpdateBusy, setUpdateStatus,
    t, updateAutoCheck, updateBusy, updateStatus,
  } = props;

  const [coreStatus, setCoreStatus] = useState<{
    engine?: string;
    preferred?: string;
    available?: boolean;
    load_error?: string | null;
  } | null>(null);
  const [notesOpen, setNotesOpen] = useState(false);

  const releaseNotesText = useMemo(() => {
    const raw = updateStatus?.info?.releaseNotes;
    if (!raw) return '';
    return typeof raw === 'string' ? raw : JSON.stringify(raw, null, 2);
  }, [updateStatus?.info?.releaseNotes]);

  const phaseLabel = useMemo(() => {
    const map: Record<string, string> = {
      idle: tr('Ожидание', 'Idle'),
      checking: tr('Проверка', 'Checking'),
      available: tr('Есть обновление', 'Update available'),
      'not-available': tr('Актуальная версия', 'Up to date'),
      downloading: tr('Загрузка', 'Downloading'),
      downloaded: tr('Готово к установке', 'Ready to install'),
      error: tr('Ошибка', 'Error'),
      disabled: tr('Недоступно в dev', 'Disabled in dev'),
    };
    return map[String(updateStatus?.phase || '')] || String(updateStatus?.phase || '—');
  }, [updateStatus?.phase, tr]);

  const refreshCore = async () => {
    try {
      setCoreStatus(await (window as any).api.getCoreStatus() || null);
    } catch {
      setCoreStatus(null);
    }
  };

  useEffect(() => {
    void refreshCore();
  }, []);

  async function runBackup() {
    try {
      const file = await (window as any).api.createBackup();
      if (file) onNotice(tr(`Копия сохранена: ${file}`, `Backup saved: ${file}`));
    } catch (e: any) {
      onNotice(e?.message || tr('Не удалось создать копию', 'Backup failed'));
    }
  }

  return (
    <section className="card settings-card settings-updates">
      <div className="section-label">{t('updates')}</div>
      <h3 className="strong">{tr('Обновление приложения', 'Application update')}</h3>
      <p className="subtext" style={{ marginTop: 8, maxWidth: '68ch' }}>
        {tr(
          'Новая версия только уведомляет. Скачивание и установка — вручную. Перед установкой сделайте резервную копию БД.',
          'A new version only notifies you. Download and install manually. Back up the database before installing.',
        )}
      </p>

      <div className="settings-updates-grid">
        <div className="settings-updates-block">
          <div className="section-label">{tr('Текущая сборка', 'Current build')}</div>
          <p className="settings-updates-version mono">{updateStatus?.currentVersion || '—'}</p>
          <p className="subtext">
            {updateStatus?.packaged
              ? tr('Установленная сборка', 'Packaged build')
              : tr('Dev-режим: установщик не скачивается', 'Dev mode: installer is not downloaded')}
          </p>
        </div>
        <div className="settings-updates-block">
          <div className="section-label">{tr('Статус', 'Status')}</div>
          <p className="settings-updates-version">{phaseLabel}</p>
          {updateStatus?.info?.version ? (
            <p className="subtext">
              {tr('Доступна', 'Available')}: <strong className="mono">{updateStatus.info.version}</strong>
            </p>
          ) : (
            <p className="subtext">{tr('Канал: GitHub Releases', 'Channel: GitHub Releases')}</p>
          )}
          {updateStatus?.checkedAt && (
            <p className="subtext">
              {tr('Проверено', 'Checked')}: {new Date(updateStatus.checkedAt).toLocaleString(tr('ru-RU', 'en-US'))}
            </p>
          )}
        </div>
      </div>

      {updateStatus?.progress && (
        <div className="settings-updates-progress" aria-live="polite">
          <div className="settings-updates-progress-bar">
            <span style={{ width: `${Math.max(2, Math.round(Number(updateStatus.progress.percent) || 0))}%` }} />
          </div>
          <span className="subtext">{Math.round(Number(updateStatus.progress.percent) || 0)}%</span>
        </div>
      )}

      {updateStatus?.error && (
        <div className="form-error" style={{ marginTop: 12 }}>{updateStatus.error}</div>
      )}

      {releaseNotesText ? (
        <div className="settings-updates-notes">
          <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <div className="section-label" style={{ margin: 0 }}>{tr('Заметки к версии', 'Release notes')}</div>
            <button type="button" className="btn btn-text" onClick={() => setNotesOpen(true)}>
              {tr('Открыть окном', 'Open in window')}
            </button>
          </div>
          <button
            type="button"
            className="settings-updates-notes-preview"
            onClick={() => setNotesOpen(true)}
            title={tr('Открыть заметки', 'Open notes')}
          >
            <MarkdownView source={releaseNotesText} />
          </button>
        </div>
      ) : null}

      {notesOpen && releaseNotesText ? (
        <FloatingWidget
          title={`${tr('Заметки к версии', 'Release notes')}${updateStatus?.info?.version ? ` · ${updateStatus.info.version}` : ''}`}
          open
          onClose={() => setNotesOpen(false)}
          width={720}
          zIndex={1900}
        >
          <MarkdownView source={releaseNotesText} className="markdown-view-window" />
        </FloatingWidget>
      ) : null}

      <div className="settings-updates-steps">
        <div className="section-label">{tr('Порядок', 'Steps')}</div>
        <ol>
          <li>{tr('Резервная копия базы', 'Database backup')}</li>
          <li>{tr('Проверить и скачать обновление', 'Check and download update')}</li>
          <li>{tr('Установить и перезапустить', 'Install and restart')}</li>
          <li>{tr('Проверить данные; при сомнении — восстановить копию', 'Verify data; restore backup if needed')}</li>
        </ol>
      </div>

      <div className="row" style={{ gap: 8, marginTop: 14, flexWrap: 'wrap', alignItems: 'center' }}>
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
          <span>{tr('Уведомлять о новой версии при запуске', 'Notify about new version on startup')}</span>
        </label>
      </div>

      <div className="warehouse-toolbar-actions" style={{ marginTop: 14, justifyContent: 'flex-start', flexWrap: 'wrap' }}>
        <button type="button" className="btn btn-secondary" onClick={() => void runBackup()}>
          {tr('Резервная копия', 'Backup')}
        </button>
        <button
          type="button"
          className="btn btn-secondary"
          disabled={updateBusy}
          onClick={async () => {
            setUpdateBusy(true);
            try {
              const status = await (window as any).api.checkForUpdates();
              setUpdateStatus(status);
              onNotice(tr('Проверка обновлений завершена', 'Update check finished'));
            } catch (e: any) {
              onNotice(e?.message || tr('Ошибка проверки', 'Check failed'));
            } finally {
              setUpdateBusy(false);
            }
          }}
        >
          {tr('Проверить', 'Check')}
        </button>
        <button
          type="button"
          className="btn btn-secondary"
          disabled={updateBusy || updateStatus?.phase !== 'available'}
          onClick={async () => {
            setUpdateBusy(true);
            try {
              const status = await (window as any).api.downloadUpdate();
              setUpdateStatus(status);
              onNotice(tr('Загрузка обновления', 'Downloading update'));
            } catch (e: any) {
              onNotice(e?.message || tr('Ошибка загрузки', 'Download failed'));
            } finally {
              setUpdateBusy(false);
            }
          }}
        >
          {tr('Скачать', 'Download')}
        </button>
        <button
          type="button"
          className="btn btn-primary"
          disabled={updateBusy || updateStatus?.phase !== 'downloaded'}
          onClick={async () => {
            if (!(await askConfirm(tr(
              'Установить обновление и перезапустить Metrika? Сначала убедитесь, что резервная копия создана.',
              'Install the update and restart Metrika? Make sure a backup exists first.',
            )))) return;
            setUpdateBusy(true);
            try {
              await (window as any).api.installUpdate();
            } catch (e: any) {
              onNotice(e?.message || tr('Ошибка установки', 'Install failed'));
              setUpdateBusy(false);
            }
          }}
        >
          {tr('Установить и перезапустить', 'Install and restart')}
        </button>
      </div>

      <div className="section-label" style={{ marginTop: 28 }}>{tr('Ядро склада', 'Stock core')}</div>
      <h3 className="strong">{tr('Движок остатков', 'Stock engine')}</h3>
      <p className="subtext" style={{ marginTop: 6 }}>
        {tr('Активный', 'Active')}:{' '}
        <strong className="mono">{String(coreStatus?.engine || '—').toUpperCase()}</strong>
        {' — '}
        {coreStatus?.available
          ? tr('native addon загружен', 'native addon loaded')
          : tr('native addon недоступен', 'native addon unavailable')}
      </p>
      {coreStatus?.load_error && !coreStatus?.available && (
        <div className="form-error" style={{ marginTop: 8 }}>{coreStatus.load_error}</div>
      )}
      <div className="form-grid" style={{ marginTop: 12, maxWidth: 360 }}>
        <label className="warehouse-field">
          <span>{tr('Предпочтительный движок', 'Preferred engine')}</span>
          <ThemedSelect
            aria-label={tr('Предпочтительный движок', 'Preferred engine')}
            value={coreStatus?.preferred === 'ts' ? 'ts' : 'rust'}
            onChange={async (next) => {
              await save(
                'core.engine',
                next === 'ts' ? 'ts' : 'rust',
                tr('Движок склада сохранён', 'Stock engine preference saved'),
              );
              await refreshCore();
            }}
            options={[
              { value: 'rust', label: tr('Rust (по умолчанию)', 'Rust (default)') },
              { value: 'ts', label: tr('TypeScript (запасной)', 'TypeScript (fallback)') },
            ]}
          />
        </label>
      </div>
      <p className="subtext" style={{ marginTop: 8 }}>
        {tr(
          'Без .node-аддона Metrika работает на TypeScript. Переопределение: METRIKA_CORE_ENGINE.',
          'Without the .node addon Metrika runs on TypeScript. Override: METRIKA_CORE_ENGINE.',
        )}
      </p>
    </section>
  );
}
