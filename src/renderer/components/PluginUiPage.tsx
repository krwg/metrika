import { useEffect, useMemo, useRef, useState } from 'react';
import { useI18n } from '../i18n';

type Props = {
  pluginId: string;
  uiId: string;
  title?: string;
  onNotice?: (msg: string) => void;
  onOpenWindow?: () => void;
};

export function parseMepPageId(page: string): { pluginId: string; uiId: string } | null {
  const raw = String(page || '');
  if (!raw.startsWith('mep_')) return null;
  const rest = raw.slice(4);
  const idx = rest.lastIndexOf('_');
  if (idx <= 0) return null;
  return { pluginId: rest.slice(0, idx), uiId: rest.slice(idx + 1) };
}

export function mepPageId(pluginId: string, uiId: string) {
  return `mep_${pluginId}_${uiId}`;
}

export default function PluginUiPage({ pluginId, uiId, title, onNotice, onOpenWindow }: Props) {
  const { tr } = useI18n();
  const ref = useRef<HTMLWebViewElement | null>(null);
  const [entry, setEntry] = useState<{ fileUrl: string; preloadPath: string } | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const r = await (window as any).api.getPluginUiEntry?.(pluginId, uiId);
        if (cancelled) return;
        if (!r?.fileUrl || !r?.preloadPath) throw new Error(tr('Форма обработки не найдена', 'Processing form not found'));
        setEntry({ fileUrl: String(r.fileUrl), preloadPath: String(r.preloadPath) });
        setError('');
      } catch (e: any) {
        if (!cancelled) setError(e?.message || String(e));
      }
    })();
    return () => { cancelled = true; };
  }, [pluginId, uiId, tr]);

  const preloadUrl = useMemo(() => {
    if (!entry?.preloadPath) return '';
    const p = entry.preloadPath.replace(/\\/g, '/');
    return p.startsWith('file:') ? p : `file://${p}`;
  }, [entry]);

  const src = useMemo(() => {
    if (!entry?.fileUrl) return '';
    const [pathPart, existingHash = ''] = entry.fileUrl.split('#');
    const bust = `v=${Date.now()}`;
    const withQuery = pathPart.includes('?') ? `${pathPart}&${bust}` : `${pathPart}?${bust}`;
    const sp = new URLSearchParams(existingHash);
    sp.set('plugin', pluginId);
    sp.set('ui', uiId);
    sp.set('presentation', 'tab');
    sp.set('v', String(Date.now()));
    return `${withQuery}#${sp.toString()}`;
  }, [entry, pluginId, uiId]);

  return (
    <div className="plugin-ui-page">
      <div className="plugin-ui-toolbar">
        <div className="plugin-ui-title">{title || pluginId}</div>
        <div className="plugin-ui-actions">
          <button
            type="button"
            className="btn btn-secondary"
            title={tr('Или перетащите вкладку с панели вкладок', 'Or drag the tab off the tab strip')}
            onClick={() => {
              try { onOpenWindow?.(); }
              catch (e: any) { onNotice?.(e?.message || String(e)); }
            }}
          >
            {tr('Отдельное окно', 'Separate window')}
          </button>
        </div>
      </div>
      {error && <div className="notice error">{error}</div>}
      {!error && entry && (
        // Electron webview — loads .mep UI with narrow pluginPreload (mepHost).
        <webview
          ref={ref as any}
          className="plugin-ui-webview"
          src={src}
          preload={preloadUrl}
          allowpopups={false as any}
        />
      )}
      {!error && !entry && <div className="muted" style={{ padding: 16 }}>{tr('Загрузка формы…', 'Loading form…')}</div>}
    </div>
  );
}
