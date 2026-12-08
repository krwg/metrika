import { useCallback, useEffect, useState } from 'react';
import { useI18n } from '../../i18n';
import { askConfirm } from '../../confirm';
import FloatingWidget from '../FloatingWidget';
import MarkdownView from '../MarkdownView';

type PluginRow = {
  enabled: boolean;
  source: string;
  hasUi: boolean;
  dir: string;
  manifest: {
    id: string;
    name: string;
    name_i18n?: Record<string, string>;
    version?: string;
    description?: string;
    author?: string;
    repository?: string;
    contributes?: { ui?: Array<{ id: string; title: string; title_i18n?: Record<string, string> }>; placement?: string[] };
  };
};

type PluginUpdateInfo = {
  phase?: 'available' | 'not-available';
  currentVersion?: string;
  remoteVersion?: string | null;
  assetName?: string | null;
  releaseNotes?: string;
  message?: string;
};

export default function SettingsPluginsSection(props: {
  onNotice: (message: string) => void;
}) {
  const { tr, locale } = useI18n();
  const { onNotice } = props;
  const pluginLabel = (p: PluginRow) => (p.manifest.name_i18n && p.manifest.name_i18n[locale]) || p.manifest.name;
  const [rows, setRows] = useState<PluginRow[]>([]);
  const [busy, setBusy] = useState(false);
  const [busyId, setBusyId] = useState('');
  const [root, setRoot] = useState('');
  const [readmeOpen, setReadmeOpen] = useState(false);
  const [readmeTitle, setReadmeTitle] = useState('');
  const [readmeBody, setReadmeBody] = useState('');
  const [updates, setUpdates] = useState<Record<string, PluginUpdateInfo>>({});

  const reload = useCallback(async () => {
    try {
      const list = await (window as any).api.listPlugins?.();
      setRows(Array.isArray(list) ? list : []);
      const r = await (window as any).api.pluginsRoot?.();
      setRoot(r?.root || '');
      window.dispatchEvent(new CustomEvent('metrika:plugins-changed'));
    } catch (e: any) {
      onNotice(e?.message || 'Error');
    }
  }, [onNotice]);

  useEffect(() => { void reload(); }, [reload]);

  async function install() {
    setBusy(true);
    try {
      const r = await (window as any).api.installPluginFromFile?.();
      if (r?.canceled) return;
      if (r?.ok) {
        onNotice(tr(
          `Установлено: ${r.plugin?.manifest?.name || 'обработка'}`,
          `Installed: ${r.plugin?.manifest?.name || 'processing'}`,
        ));
        await reload();
      }
    } catch (e: any) {
      onNotice(e?.message || 'Error');
    } finally {
      setBusy(false);
    }
  }

  async function openReadme(p: PluginRow) {
    if (!p.manifest.repository) {
      onNotice(tr('У обработки нет repository в plugin.json', 'Processing has no repository in plugin.json'));
      return;
    }
    setBusyId(p.manifest.id);
    try {
      const r = await (window as any).api.fetchPluginReadme?.(p.manifest.id, locale);
      setReadmeTitle(`${p.manifest.name}${r?.file ? ` · ${r.file}` : ''}`);
      setReadmeBody(String(r?.markdown || ''));
      setReadmeOpen(true);
    } catch (e: any) {
      onNotice(e?.message || tr('Не удалось загрузить README', 'Could not load README'));
    } finally {
      setBusyId('');
    }
  }

  async function checkUpdate(p: PluginRow) {
    if (!p.manifest.repository) {
      onNotice(tr('У обработки нет repository в plugin.json', 'Processing has no repository in plugin.json'));
      return;
    }
    setBusyId(p.manifest.id);
    try {
      const r = await (window as any).api.checkPluginUpdate?.(p.manifest.id) as PluginUpdateInfo;
      setUpdates((prev) => ({ ...prev, [p.manifest.id]: r || {} }));
      if (r?.phase === 'available') {
        onNotice(tr(
          `Доступна ${p.manifest.name} ${r.remoteVersion}`,
          `${p.manifest.name} ${r.remoteVersion} available`,
        ));
      } else {
        onNotice(tr(
          r?.message || `${p.manifest.name}: актуальная версия`,
          r?.message || `${p.manifest.name}: up to date`,
        ));
      }
    } catch (e: any) {
      onNotice(e?.message || tr('Ошибка проверки', 'Check failed'));
    } finally {
      setBusyId('');
    }
  }

  async function installUpdate(p: PluginRow) {
    const info = updates[p.manifest.id];
    if (info?.phase !== 'available') return;
    const ok = await askConfirm(tr(
      `Установить ${p.manifest.name} ${info.remoteVersion}? Текущая: ${info.currentVersion || p.manifest.version || '—'}.`,
      `Install ${p.manifest.name} ${info.remoteVersion}? Current: ${info.currentVersion || p.manifest.version || '—'}.`,
    ));
    if (!ok) return;
    setBusyId(p.manifest.id);
    try {
      const r = await (window as any).api.installPluginUpdate?.(p.manifest.id);
      if (r?.ok) {
        onNotice(tr(
          `Обновлено: ${p.manifest.name} → ${r.update?.to || info.remoteVersion}`,
          `Updated: ${p.manifest.name} → ${r.update?.to || info.remoteVersion}`,
        ));
        setUpdates((prev) => {
          const next = { ...prev };
          delete next[p.manifest.id];
          return next;
        });
        await reload();
      }
    } catch (e: any) {
      onNotice(e?.message || tr('Ошибка установки', 'Install failed'));
    } finally {
      setBusyId('');
    }
  }

  const visible = rows.filter((p) => p.source !== 'builtin' || p.hasUi);

  return (
    <section className="card settings-card">
      <div className="section-label">{tr('Дополнительные обработки', 'Additional processings')}</div>
      <p className="muted" style={{ marginTop: 0 }}>
        {tr(
          'Установка из файла .mep: форма обработки и безопасный доступ к каталогу. Если в plugin.json указан repository, доступны README с GitHub и проверка обновлений.',
          'Install from a .mep file: processing form and safe catalog access. With repository in plugin.json, README from GitHub and update checks are available.',
        )}
      </p>
      <div className="settings-actions" style={{ marginBottom: 12 }}>
        <button type="button" className="btn btn-primary" disabled={busy} onClick={() => void install()}>
          {tr('Добавить из файла…', 'Add from file…')}
        </button>
        <button type="button" className="btn btn-secondary" disabled={busy} onClick={() => void reload()}>
          {tr('Обновить список', 'Refresh list')}
        </button>
        <button
          type="button"
          className="btn btn-secondary"
          onClick={() => onNotice(root || '—')}
        >
          {tr('Папка обработок', 'Processings folder')}
        </button>
      </div>

      {!visible.length && (
        <p className="muted">{tr('Пока нет установленных обработок.', 'No processings installed yet.')}</p>
      )}

      <div className="table-wrap" style={{ marginTop: 8 }}>
        <table className="data-table">
          <thead>
            <tr>
              <th>{tr('Название', 'Name')}</th>
              <th>ID</th>
              <th>{tr('Версия', 'Version')}</th>
              <th>{tr('Тип', 'Type')}</th>
              <th>{tr('Статус', 'Status')}</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {visible.map((p) => {
              const ui = p.manifest.contributes?.ui?.[0];
              const update = updates[p.manifest.id];
              const rowBusy = busyId === p.manifest.id;
              return (
                <tr key={p.manifest.id}>
                  <td>
                    <div>{pluginLabel(p)}</div>
                    {p.manifest.description && (
                      <div className="muted" style={{ fontSize: 12 }}>{p.manifest.description}</div>
                    )}
                    {update?.phase === 'available' && (
                      <div className="muted" style={{ fontSize: 12, marginTop: 4 }}>
                        {tr('Доступна', 'Available')}: <strong className="mono">{update.remoteVersion}</strong>
                        {update.assetName ? ` · ${update.assetName}` : ''}
                      </div>
                    )}
                  </td>
                  <td><code>{p.manifest.id}</code></td>
                  <td>{p.manifest.version || '—'}</td>
                  <td>{p.source === 'mep' ? '.mep' : p.source}</td>
                  <td>{p.enabled ? tr('Вкл', 'On') : tr('Выкл', 'Off')}</td>
                  <td>
                    <div className="settings-actions" style={{ justifyContent: 'flex-end', flexWrap: 'wrap' }}>
                      {ui && p.enabled && (
                        <button
                          type="button"
                          className="btn btn-secondary"
                          disabled={rowBusy}
                          onClick={async () => {
                            try {
                              await (window as any).api.openPluginUi?.(p.manifest.id, ui.id);
                            } catch (e: any) {
                              onNotice(e?.message || 'Error');
                            }
                          }}
                        >
                          {tr('Открыть', 'Open')}
                        </button>
                      )}
                      {p.manifest.repository && (
                        <>
                          <button
                            type="button"
                            className="btn btn-secondary"
                            disabled={rowBusy}
                            onClick={() => void openReadme(p)}
                          >
                            README
                          </button>
                          <button
                            type="button"
                            className="btn btn-secondary"
                            disabled={rowBusy}
                            onClick={() => void checkUpdate(p)}
                          >
                            {tr('Проверить', 'Check')}
                          </button>
                          <button
                            type="button"
                            className="btn btn-primary"
                            disabled={rowBusy || update?.phase !== 'available'}
                            onClick={() => void installUpdate(p)}
                          >
                            {tr('Скачать', 'Download')}
                          </button>
                        </>
                      )}
                      <button
                        type="button"
                        className="btn btn-secondary"
                        disabled={rowBusy}
                        onClick={async () => {
                          try {
                            await (window as any).api.setPluginEnabled?.(p.manifest.id, !p.enabled);
                            await reload();
                          } catch (e: any) {
                            onNotice(e?.message || 'Error');
                          }
                        }}
                      >
                        {p.enabled ? tr('Отключить', 'Disable') : tr('Включить', 'Enable')}
                      </button>
                      {p.source !== 'builtin' && (
                        <button
                          type="button"
                          className="btn btn-secondary"
                          disabled={rowBusy}
                          onClick={async () => {
                            const ok = await askConfirm(
                              tr(`Удалить «${p.manifest.name}»?`, `Remove “${p.manifest.name}”?`),
                            );
                            if (!ok) return;
                            try {
                              await (window as any).api.uninstallPlugin?.(p.manifest.id);
                              await reload();
                            } catch (e: any) {
                              onNotice(e?.message || 'Error');
                            }
                          }}
                        >
                          {tr('Удалить', 'Remove')}
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {readmeOpen && readmeBody ? (
        <FloatingWidget
          title={readmeTitle || 'README'}
          open
          onClose={() => setReadmeOpen(false)}
          width={720}
          zIndex={1900}
        >
          <MarkdownView source={readmeBody} className="markdown-view-window" />
        </FloatingWidget>
      ) : null}
    </section>
  );
}
