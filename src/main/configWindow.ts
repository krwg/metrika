import { BrowserWindow, net } from 'electron';
import fs from 'fs';
import path from 'path';
import { pathToFileURL } from 'url';
import { loadAppIcon } from './appIcon';
import { titleBarOverlayOptions, titleBarWindowBackground } from './titlebarTheme';

const detachedWindows = new Map<string, BrowserWindow>();

function loadWindowUi(win: BrowserWindow, hash = '') {
  const isDev = process.env.ELECTRON_DEV === '1';
  const htmlPath = path.join(__dirname, '../renderer/index.html');
  const hashPart = hash ? (hash.startsWith('#') ? hash : `#${hash}`) : '';
  const loadBuilt = () => {
    if (!fs.existsSync(htmlPath)) {
      console.error('[Metrika] Built UI missing:', htmlPath);
      return;
    }
    // Prefer loadURL+hash — more reliable for detached windows than loadFile({hash}).
    void win.loadURL(pathToFileURL(htmlPath).href + hashPart);
  };
  if (!isDev) {
    loadBuilt();
    return;
  }
  const url = `http://127.0.0.1:5173/${hashPart}`;
  void win.loadURL(url).catch(() => loadBuilt());
}

export function listAppWindows() {
  const modes: Array<`detached:${string}`> = [];
  for (const [page, win] of detachedWindows) {
    if (win && !win.isDestroyed()) modes.push(`detached:${page}`);
  }
  return modes;
}

function sanitizeDetachedPage(page: string) {
  const key = String(page || '').trim().toLowerCase();
  // Allow mep_* processing pages (may include hyphens from plugin ids).
  if (!/^[a-z][a-z0-9_-]{0,96}$/.test(key)) {
    throw new Error('Некорректный идентификатор раздела');
  }
  return key;
}


export function openDetachedPageWindow(page: string, title?: string) {
  const key = sanitizeDetachedPage(page);
  const existing = detachedWindows.get(key);
  if (existing && !existing.isDestroyed()) {
    if (existing.isMinimized()) existing.restore();
    existing.show();
    existing.focus();
    return { ok: true, page: key, reused: true };
  }
  const label = String(title || key).trim() || key;
  const windowIcon = loadAppIcon(false);
  const win = new BrowserWindow({
    width: 1180,
    height: 820,
    minWidth: 720,
    minHeight: 520,
    backgroundColor: titleBarWindowBackground(),
    title: `Metrika Home — ${label}`,
    icon: windowIcon.isEmpty() ? undefined : windowIcon,
    autoHideMenuBar: true,
    titleBarStyle: 'hidden',
    titleBarOverlay: titleBarOverlayOptions(),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      webviewTag: true,
    },
  });
  win.setMenuBarVisibility(false);
  loadWindowUi(win, `detached/${key}`);
  win.on('closed', () => {
    if (detachedWindows.get(key) === win) detachedWindows.delete(key);
  });
  detachedWindows.set(key, win);
  return { ok: true, page: key, reused: false };
}

export function focusDetachedPageWindow(page: string) {
  const key = sanitizeDetachedPage(page);
  const win = detachedWindows.get(key);
  if (!win || win.isDestroyed()) return false;
  if (win.isMinimized()) win.restore();
  win.show();
  win.focus();
  return true;
}


export async function loadAppWindowUi(win: BrowserWindow, hash = '') {
  const isDev = process.env.ELECTRON_DEV === '1';
  const htmlPath = path.join(__dirname, '../renderer/index.html');
  const loadBuilt = () => {
    if (!fs.existsSync(htmlPath)) {
      console.error('[Metrika] Built UI missing:', htmlPath);
      return;
    }
    void win.loadFile(htmlPath, hash ? { hash: hash.replace(/^#/, '') } : undefined);
  };
  if (!isDev) {
    loadBuilt();
    return;
  }
  let viteUp = false;
  for (let attempt = 0; attempt < 8 && !viteUp; attempt += 1) {
    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 800);
      const res = await net.fetch('http://127.0.0.1:5173/', { signal: ctrl.signal });
      clearTimeout(timer);
      viteUp = res.ok || res.status === 304;
    } catch {
      viteUp = false;
    }
    if (!viteUp) await new Promise((r) => setTimeout(r, 250));
  }
  if (viteUp) {
    const url = `http://127.0.0.1:5173/${hash ? (hash.startsWith('#') ? hash : `#${hash}`) : ''}`;
    void win.loadURL(url);
  } else {
    console.warn('[Metrika] ELECTRON_DEV=1 but Vite is down — loading built UI');
    loadBuilt();
  }
}