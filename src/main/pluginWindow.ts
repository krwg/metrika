import { BrowserWindow } from 'electron';
import fs from 'fs';
import path from 'path';
import { loadAppIcon } from './appIcon';
import { titleBarOverlayOptions, titleBarWindowBackground } from './titlebarTheme';

const mepWindows = new Map<string, BrowserWindow>();

function windowKey(pluginId: string, uiId: string) {
  return `${pluginId}::${uiId}`;
}

export function openMepUiWindow(opts: {
  pluginId: string;
  uiId: string;
  title: string;
  entryHtml: string;
  pluginDir: string;
}) {
  const key = windowKey(opts.pluginId, opts.uiId);
  const existing = mepWindows.get(key);
  if (existing && !existing.isDestroyed()) {
    if (existing.isMinimized()) existing.restore();
    existing.show();
    existing.focus();
    return { ok: true, reused: true, key };
  }

  if (!fs.existsSync(opts.entryHtml)) {
    throw new Error(`Не найден UI формы: ${opts.entryHtml}`);
  }

  const windowIcon = loadAppIcon(false);
  const win = new BrowserWindow({
    width: 1100,
    height: 760,
    minWidth: 720,
    minHeight: 520,
    backgroundColor: titleBarWindowBackground('light'),
    title: opts.title || opts.pluginId,
    icon: windowIcon.isEmpty() ? undefined : windowIcon,
    autoHideMenuBar: true,
    titleBarStyle: 'hidden',
    // Light caption symbols on yellow Metrika title strip (plugin UI paints its own bar).
    titleBarOverlay: titleBarOverlayOptions('light'),
    webPreferences: {
      preload: path.join(__dirname, 'pluginPreload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      additionalArguments: [
        `--mep-plugin-id=${opts.pluginId}`,
        `--mep-ui-id=${opts.uiId}`,
        '--mep-presentation=window',
      ],
    },
  });
  win.setMenuBarVisibility(false);
  void win.loadFile(opts.entryHtml);
  win.on('closed', () => {
    if (mepWindows.get(key) === win) mepWindows.delete(key);
  });
  mepWindows.set(key, win);
  return { ok: true, reused: false, key };
}

export function listMepWindows() {
  const out: string[] = [];
  for (const [key, win] of mepWindows) {
    if (win && !win.isDestroyed()) out.push(key);
  }
  return out;
}
