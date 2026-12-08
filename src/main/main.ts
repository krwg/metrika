import { app, BrowserWindow, Menu, Tray, protocol, net } from 'electron';
import path from 'path';
import fs from 'fs';
import { pathToFileURL } from 'url';
import { getDatabasePath, getDb } from './db';
import { initRegistry, getSession, closeSession } from './registry';
import { registerIpcHandlers } from './ipc';
import { logNativeCoreStatus } from './nativeCore';
import { scheduleStartupUpdateCheck } from './autoUpdate';
import { ScannerManager } from './scanner';
import { runAutoBackup, stopAutoBackupScheduler } from './autobackup';
import { stopAutomationScheduler } from './automation';
import { loadAppWindowUi } from './configWindow';
import { loadAppIcon } from './appIcon';
import { reloadAllRendererWindows } from './uiBroadcast';
import { titleBarOverlayOptions, titleBarWindowBackground } from './titlebarTheme';
import { applyWindowMode, getWindowMode, LAUNCHER_HEIGHT, LAUNCHER_WIDTH } from './windowMode';
import { productTitle } from './productBranding';
import { queueMepFromArgv, consumePendingMepInstall } from './mepOpen';

function isPipeError(err: unknown) {
  const code = (err as NodeJS.ErrnoException)?.code;
  return code === 'EPIPE' || code === 'EIO' || code === 'ERR_STREAM_DESTROYED';
}

function silenceBrokenPipes() {
  for (const stream of [process.stdout, process.stderr]) {
    try {
      stream?.on?.('error', (err) => {
        if (isPipeError(err)) return;
      });
    } catch {  }
  }
  const wrap = (fn: (...args: unknown[]) => void) => (...args: unknown[]) => {
    try { fn(...args); } catch (err) { if (!isPipeError(err)) throw err; }
  };
  console.log = wrap(console.log.bind(console));
  console.info = wrap(console.info.bind(console));
  console.warn = wrap(console.warn.bind(console));
  console.error = wrap(console.error.bind(console));
  process.on('uncaughtException', (err) => {
    if (isPipeError(err)) return;
    try { console.error('[Metrika] Uncaught:', err); } catch {  }
  });
  process.on('unhandledRejection', (reason) => {
    if (isPipeError(reason)) return;
    try { console.error('[Metrika] Unhandled rejection:', reason); } catch {  }
  });
}

silenceBrokenPipes();

if (process.platform === 'win32') {
  app.setAppUserModelId('com.metrika.home');
}

protocol.registerSchemesAsPrivileged([
  {
    scheme: 'metrika-photo',
    privileges: {
      standard: true,
      secure: true,
      supportFetchAPI: true,
      bypassCSP: true,
      stream: true,
      corsEnabled: true,
    },
  },
]);

let mainWindow: BrowserWindow | null = null;
const scanner = new ScannerManager();
let tray: Tray | null = null;
let isQuitting = false;
let suspendedInTray = false;
const hasSingleInstanceLock = app.requestSingleInstanceLock();
const isDev = process.env.ELECTRON_DEV === '1';
let keepAliveTimer: NodeJS.Timeout | null = null;

function isCloseToTrayEnabled() {
  try {
    if (!getDatabasePath() || !getSession()) return true;
    // Settings live in schema_meta as setting:<key> (same as settings:get/set IPC).
    const row = getDb().prepare('SELECT value FROM schema_meta WHERE key = ?').get('setting:ui.closeToTray') as { value?: string } | undefined;
    if (row == null || row.value == null || row.value === '') return true;
    const v = String(row.value).trim().toLowerCase();
    return v !== '0' && v !== 'false' && v !== 'off' && v !== 'no';
  } catch {
    return true;
  }
}

if (!hasSingleInstanceLock) {
  app.quit();
}

app.on('second-instance', (_event, argv) => {
  queueMepFromArgv(argv || []);
  ensureMainWindowVisible();
  void consumePendingMepInstall();
});

function createTray() {
  try {
    const icon = loadAppIcon(true);
    if (icon.isEmpty()) {
      console.warn('[Metrika] Tray icon unavailable, skipping tray');
      return;
    }
    tray = new Tray(icon);
    tray.setToolTip(productTitle(app.getVersion()));
    tray.setContextMenu(Menu.buildFromTemplate([
      { label: 'Open Metrika Home', click: () => ensureMainWindowVisible() },
      { type: 'separator' },
      {
        label: 'Quit',
        click: () => {
          isQuitting = true;
          suspendedInTray = false;
          app.quit();
        },
      },
    ]));
    tray.on('click', () => ensureMainWindowVisible());
  } catch (error) {
    console.warn('[Metrika] Tray unavailable:', error);
  }
}

export function setMainWindowBounds(mode: 'launcher' | 'workspace') {
  applyWindowMode(mainWindow, mode);
}

function ensureMainWindowVisible() {
  if (isQuitting) return;
  suspendedInTray = false;
  if (!mainWindow || mainWindow.isDestroyed()) {
    createWindow();
    return;
  }
  if (mainWindow.isMinimized()) mainWindow.restore();
  mainWindow.show();
  mainWindow.focus();
}

function createWindow() {
  Menu.setApplicationMenu(Menu.buildFromTemplate([]));
  const windowIcon = loadAppIcon(false);
  mainWindow = new BrowserWindow({
    width: LAUNCHER_WIDTH,
    height: LAUNCHER_HEIGHT,
    minWidth: LAUNCHER_WIDTH,
    minHeight: LAUNCHER_HEIGHT,
    maxWidth: LAUNCHER_WIDTH,
    maxHeight: LAUNCHER_HEIGHT,
    resizable: false,
    maximizable: false,
    minimizable: true,
    fullscreenable: false,
    backgroundColor: titleBarWindowBackground(),
    title: productTitle(app.getVersion()),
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
  mainWindow.setMenuBarVisibility(false);
  applyWindowMode(mainWindow, 'launcher');

  const htmlPath = path.join(__dirname, '../renderer/index.html');
  mainWindow.webContents.on('did-fail-load', (_e, code, desc, url) => {
    console.error('[Metrika] did-fail-load', code, desc, url);
    if (isDev && String(url || '').includes('127.0.0.1:5173')) {
      console.warn('[Metrika] Vite unavailable — loading built UI from', htmlPath);
      if (fs.existsSync(htmlPath)) void mainWindow?.loadFile(htmlPath);
    }
  });
  void loadAppWindowUi(mainWindow);

  mainWindow.webContents.on('render-process-gone', (_event, details) => {
    console.error('[Metrika] render-process-gone', details?.reason, details?.exitCode);
    if (isQuitting || suspendedInTray) return;
    try {
      if (!mainWindow || mainWindow.isDestroyed()) {
        createWindow();
        return;
      }
      void loadAppWindowUi(mainWindow);
    } catch (error) {
      console.error('[Metrika] Failed to recover after renderer crash:', error);
      try { createWindow(); } catch { /* ignore */ }
    }
  });

  mainWindow.on('close', (event: Electron.Event) => {
    if (isQuitting) return;
    if (!isCloseToTrayEnabled()) {
      isQuitting = true;
      return;
    }
    // X button = hide to tray (do not destroy the BrowserWindow).
    event.preventDefault();
    suspendedInTray = true;
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.hide();
    }
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
    if (isQuitting || suspendedInTray) return;
    setTimeout(() => {
      if (!isQuitting && !suspendedInTray && (!mainWindow || mainWindow.isDestroyed())) {
        createWindow();
      }
    }, 200);
  });
}

function startKeepAlive() {
  if (keepAliveTimer) return;
  keepAliveTimer = setInterval(() => {
    // Never recreate while user hid the window to tray — that looked like “cannot close”.
    if (isQuitting || suspendedInTray) return;
    if (!mainWindow || mainWindow.isDestroyed()) {
      createWindow();
    }
  }, 4000);
}

function reregisterIpcFromDisk() {
  try {
    const drop = (id: string) => {
      try {
        const resolved = require.resolve(id);
        delete require.cache[resolved];
      } catch {  }
    };

    drop('./ipc');
    drop('./ipcModern');
    drop('./companyHub');

    const fresh = require('./ipc') as typeof import('./ipc');
    fresh.registerIpcHandlers(scanner);
    console.log('[Metrika] Dev: IPC handlers re-registered from disk');
  } catch (error) {
    console.error('[Metrika] Dev: IPC re-register failed:', error);
  }
}

function startDevHotReload() {
  if (!isDev) return;
  let timer: NodeJS.Timeout | null = null;
  const schedule = (filename: string) => {
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => {
      if (isQuitting) return;
      const base = path.basename(String(filename));

      if (base !== 'preload.js' && base !== 'main.js') {
        console.log('[Metrika] Dev: main module changed → re-register IPC');
        reregisterIpcFromDisk();
      }
      console.log('[Metrika] Dev: reload windows after main rebuild');
      try { applyWindowMode(mainWindow, getWindowMode()); } catch { /* ignore */ }
      reloadAllRendererWindows();
    }, 600);
  };
  try {
    fs.watch(__dirname, { recursive: true }, (_event, filename) => {
      if (!filename || !String(filename).endsWith('.js')) return;
      schedule(String(filename));
    });
    console.log('[Metrika] Dev hot-reload watching', __dirname);
  } catch (error) {
    console.warn('[Metrika] Dev hot-reload watch failed:', error);
  }
}

function registerPhotoProtocol() {
  protocol.handle('metrika-photo', async (request) => {
    try {
      const parsed = new URL(request.url);
      const raw = parsed.hostname || parsed.pathname.replace(/^\//, '');
      const itemId = Number(String(raw).replace(/[^\d]/g, ''));
      if (!Number.isInteger(itemId) || itemId <= 0) {
        return new Response('Not found', { status: 404 });
      }
      const db = getDb();
      const photo = db.prepare('SELECT file_path FROM item_photos WHERE item_id = ? ORDER BY id DESC LIMIT 1').get(itemId) as any;
      const filePath = photo?.file_path;
      if (!filePath || !fs.existsSync(filePath)) {
        return new Response('Not found', { status: 404 });
      }
      return net.fetch(pathToFileURL(filePath).toString());
    } catch {
      return new Response('Error', { status: 500 });
    }
  });
}

app.whenReady().then(() => {
  if (!hasSingleInstanceLock) return;
  try {
    initRegistry();
  } catch (error) {
    console.error('[Metrika] Registry init failed:', error);
    throw error;
  }

  queueMepFromArgv(process.argv);
  registerPhotoProtocol();

  scanner.on('scan', (barcode) => {
    mainWindow?.webContents.send('scanner:barcode', barcode);
  });
  scanner.on('status', (status) => {
    mainWindow?.webContents.send('scanner:status', status);
  });

  registerIpcHandlers(scanner);
  logNativeCoreStatus();
  scheduleStartupUpdateCheck();
  createWindow();
  createTray();
  startKeepAlive();
  startDevHotReload();
  void consumePendingMepInstall();

  const forward = (level: 'info' | 'warn' | 'error') => (...args: unknown[]) => {
    try {
      if (!mainWindow || mainWindow.isDestroyed()) return;
      const text = args.map((arg) => {
        if (arg instanceof Error) return `${arg.message}${arg.stack ? `\n${arg.stack}` : ''}`;
        if (typeof arg === 'string') return arg;
        try { return JSON.stringify(arg); } catch { return String(arg); }
      }).join(' ');
      mainWindow.webContents.send('console:log', { level, text });
    } catch {  }
  };
  const safeCall = (fn: (...a: unknown[]) => void, args: unknown[]) => {
    try { fn(...args); } catch (err) { if (!isPipeError(err)) {  } }
  };
  const prevWarn = console.warn;
  const prevError = console.error;
  console.warn = (...args: unknown[]) => { safeCall(prevWarn, args); forward('warn')(...args); };
  console.error = (...args: unknown[]) => { safeCall(prevError, args); forward('error')(...args); };
});

app.on('before-quit', (event) => {
  if ((app as any).__metrikaQuitReady) return;
  event.preventDefault();
  isQuitting = true;
  if (keepAliveTimer) {
    clearInterval(keepAliveTimer);
    keepAliveTimer = null;
  }
  stopAutoBackupScheduler();
  try { stopAutomationScheduler(); } catch {  }

  void (async () => {
    try {
      if (getDatabasePath() && getSession()) {
        await runAutoBackup({ keep: 30, reason: 'quit' });
      }
    } catch (error) {
      console.warn('[Metrika] Auto-backup skipped:', error);
    }
    try { closeSession(); } catch {  }
    try { scanner.disconnect(); } catch {  }
    (app as any).__metrikaQuitReady = true;
    app.quit();
  })();
});

app.on('window-all-closed', () => {
  if (isQuitting) {
    if (process.platform !== 'darwin') app.quit();
    return;
  }
  // Hidden-to-tray keeps the process alive without recreating a visible window.
  if (suspendedInTray) return;
  setTimeout(() => {
    if (!isQuitting && !suspendedInTray && (!mainWindow || mainWindow.isDestroyed())) {
      createWindow();
    }
  }, 150);
});

app.on('activate', () => {
  ensureMainWindowVisible();
});
