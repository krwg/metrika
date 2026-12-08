import path from 'path';
import fs from 'fs';
import { BrowserWindow, dialog } from 'electron';
import * as registry from './registry';
import * as plugins from './plugins';

let pendingMepPath: string | null = null;

export function extractMepPaths(argv: string[] = []): string[] {
  return (argv || [])
    .map((a) => String(a || '').trim())
    .filter((a) => a && !a.startsWith('-') && /\.mep$/i.test(a) && fs.existsSync(a))
    .map((a) => path.resolve(a));
}

export function queueMepPath(filePath: string | null | undefined) {
  const p = String(filePath || '').trim();
  if (!p || !fs.existsSync(p) || !/\.mep$/i.test(p)) return;
  pendingMepPath = path.resolve(p);
}

export function queueMepFromArgv(argv: string[]) {
  const hits = extractMepPaths(argv);
  if (hits[0]) pendingMepPath = hits[0];
  return hits[0] || null;
}

export function getPendingMepPath() {
  return pendingMepPath;
}

export async function consumePendingMepInstall(): Promise<{ ok: boolean; skipped?: boolean; error?: string; plugin?: any } | null> {
  const filePath = pendingMepPath;
  if (!filePath) return null;
  pendingMepPath = null;

  try {
    registry.requireSession();
  } catch {
    pendingMepPath = filePath;
    return { ok: false, skipped: true, error: 'Нужна открытая организация' };
  }

  try {
    const result = await plugins.installFromFile(filePath);
    if (result?.ok && result.plugin?.manifest?.id) {
      try {
        const ui = result.plugin.manifest?.contributes?.ui?.[0];
        if (ui?.id) plugins.openPluginUi(result.plugin.manifest.id, ui.id);
      } catch (e) {
        console.warn('[Metrika] open after mep install failed:', e);
      }
    }
    for (const win of BrowserWindow.getAllWindows()) {
      try {
        win.webContents.send('mep:installed', {
          path: filePath,
          plugin: result?.plugin?.manifest || null,
        });
      } catch { /* ignore */ }
    }
    return { ok: Boolean(result?.ok), plugin: result?.plugin };
  } catch (e: any) {
    const message = e?.message || String(e);
    try {
      dialog.showErrorBox('Установка обработки', message);
    } catch { /* ignore */ }
    return { ok: false, error: message };
  }
}
