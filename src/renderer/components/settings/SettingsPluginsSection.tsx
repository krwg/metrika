import { useCallback, useEffect, useState } from 'react';
import { useI18n } from '../../i18n';
import { askConfirm } from '../../confirm';

type PluginRow = {
  enabled: boolean;
  source: string;
  hasUi: boolean;
  dir: string;
  manifest: {
    id: string;
    name: string;
    version?: string;
    description?: string;
    author?: string;
    contributes?: { ui?: Array<{ id: string; title: string }>; placement?: string[] };
  };
};

export default function SettingsPluginsSection(props: {
  onNotice: (message: string) => void;
}) {
  const { tr } = useI18n();
  const { onNotice } = props;
  const [rows, setRows] = useState<PluginRow[]>([]);
  const [busy, setBusy] = useState(false);
  const [root, setRoot] = useState('');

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

  const visible = rows.filter((p) => p.source !== 'builtin' || p.hasUi);

  return (
    <section className="card settings-card">
      <div className="section-label">{tr('Дополнительные обработки', 'Additional processings')}</div>
      <p className="muted" style={{ marginTop: 0 }}>
        {tr(
          'Установка из файла .mep: форма обработки и безопасный доступ к каталогу.',
          'Install from a .mep file: processing form and safe catalog access.',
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
              return (
                <tr key={p.manifest.id}>
                  <td>
                    <div>{p.manifest.name}</div>
                    {p.manifest.description && (
                      <div className="muted" style={{ fontSize: 12 }}>{p.manifest.description}</div>
                    )}
                  </td>
                  <td><code>{p.manifest.id}</code></td>
                  <td>{p.manifest.version || '—'}</td>
                  <td>{p.source === 'mep' ? '.mep' : p.source}</td>
                  <td>{p.enabled ? tr('Вкл', 'On') : tr('Выкл', 'Off')}</td>
                  <td>
                    <div className="settings-actions" style={{ justifyContent: 'flex-end' }}>
                      {ui && p.enabled && (
                        <button
                          type="button"
                          className="btn btn-secondary"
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
                      <button
                        type="button"
                        className="btn btn-secondary"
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
    </section>
  );
}
