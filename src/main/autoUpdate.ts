import { app, BrowserWindow, ipcMain } from 'electron';
import { autoUpdater, type UpdateInfo } from 'electron-updater';
import * as registry from './registry';

export type UpdatePhase =
  | 'idle'
  | 'checking'
  | 'available'
  | 'not-available'
  | 'downloading'
  | 'downloaded'
  | 'error'
  | 'disabled';

type UpdateState = {
  phase: UpdatePhase;
  currentVersion: string;
  packaged: boolean;
  autoCheck: boolean;
  info: UpdateInfo | null;
  progress: { percent: number; transferred: number; total: number } | null;
  error: string | null;
  checkedAt: string | null;
};

const state: UpdateState = {
  phase: 'idle',
  currentVersion: app.getVersion(),
  packaged: app.isPackaged,
  autoCheck: true,
  info: null,
  progress: null,
  error: null,
  checkedAt: null,
};

let configured = false;

function broadcast(channel: string, payload?: unknown) {
  for (const win of BrowserWindow.getAllWindows()) {
    if (win.isDestroyed()) continue;
    try {
      win.webContents.send(channel, payload ?? getUpdateStatus());
    } catch { /* ignore */ }
  }
}

function readAutoCheckEnabled(): boolean {
  if (process.env.METRIKA_UPDATE_AUTOCHECK === '0' || process.env.METRIKA_UPDATE_AUTOCHECK === 'off') {
    return false;
  }
  try {
    if (registry.getSession()) {
      const row = registry.getRegistryDb()
        .prepare("SELECT value FROM registry_meta WHERE key = 'setting:update.autoCheck'")
        .get() as any;
      if (row?.value != null) return String(row.value) !== 'off';
    }
  } catch { /* ignore */ }
  try {
    const { getDb } = require('./db') as typeof import('./db');
    const row = getDb().prepare("SELECT value FROM schema_meta WHERE key = 'setting:update.autoCheck'").get() as any;
    if (row?.value != null) return String(row.value) !== 'off';
  } catch { /* ignore */ }
  return true;
}

export function getUpdateStatus(): UpdateState {
  return {
    ...state,
    currentVersion: app.getVersion(),
    packaged: app.isPackaged,
    autoCheck: readAutoCheckEnabled(),
  };
}

function ensureConfigured() {
  if (configured) return;
  configured = true;
  autoUpdater.autoDownload = false;
  autoUpdater.autoInstallOnAppQuit = false;
  autoUpdater.allowPrerelease = false;

  autoUpdater.on('checking-for-update', () => {
    state.phase = 'checking';
    state.error = null;
    broadcast('update:status');
  });
  autoUpdater.on('update-available', (info) => {
    state.phase = 'available';
    state.info = info;
    state.checkedAt = new Date().toISOString();
    state.error = null;
    broadcast('update:status');
    broadcast('update:available', info);
  });
  autoUpdater.on('update-not-available', (info) => {
    state.phase = 'not-available';
    state.info = info;
    state.checkedAt = new Date().toISOString();
    state.error = null;
    broadcast('update:status');
  });
  autoUpdater.on('download-progress', (p) => {
    state.phase = 'downloading';
    state.progress = {
      percent: Number(p.percent) || 0,
      transferred: Number(p.transferred) || 0,
      total: Number(p.total) || 0,
    };
    broadcast('update:status');
  });
  autoUpdater.on('update-downloaded', (info) => {
    state.phase = 'downloaded';
    state.info = info;
    state.progress = null;
    state.error = null;
    broadcast('update:status');
    broadcast('update:downloaded', info);
  });
  autoUpdater.on('error', (err) => {
    state.phase = 'error';
    state.error = err instanceof Error ? err.message : String(err);
    broadcast('update:status');
  });
}

export async function checkForAppUpdates(manual = false): Promise<UpdateState> {
  ensureConfigured();
  state.currentVersion = app.getVersion();
  state.packaged = app.isPackaged;
  state.autoCheck = readAutoCheckEnabled();

  if (!app.isPackaged) {
    state.phase = 'disabled';
    state.error = 'Updates are available only in the packaged app';
    broadcast('update:status');
    return getUpdateStatus();
  }
  if (!manual && !state.autoCheck) {
    state.phase = 'disabled';
    state.error = null;
    broadcast('update:status');
    return getUpdateStatus();
  }

  try {
    state.phase = 'checking';
    state.error = null;
    broadcast('update:status');
    await autoUpdater.checkForUpdates();
  } catch (err) {
    state.phase = 'error';
    state.error = err instanceof Error ? err.message : String(err);
    broadcast('update:status');
  }
  return getUpdateStatus();
}

export async function downloadAppUpdate(): Promise<UpdateState> {
  ensureConfigured();
  if (!app.isPackaged) {
    state.phase = 'disabled';
    state.error = 'Updates are available only in the packaged app';
    return getUpdateStatus();
  }
  try {
    state.phase = 'downloading';
    state.progress = { percent: 0, transferred: 0, total: 0 };
    state.error = null;
    broadcast('update:status');
    await autoUpdater.downloadUpdate();
  } catch (err) {
    state.phase = 'error';
    state.error = err instanceof Error ? err.message : String(err);
    broadcast('update:status');
  }
  return getUpdateStatus();
}

export function quitAndInstallUpdate() {
  ensureConfigured();
  if (!app.isPackaged) {
    throw new Error('Updates are available only in the packaged app');
  }
  // before-quit runs async backup then app.quit(); quitAndInstall follows the same path.
  setImmediate(() => {
    try {
      autoUpdater.quitAndInstall(false, true);
    } catch (err) {
      state.phase = 'error';
      state.error = err instanceof Error ? err.message : String(err);
      broadcast('update:status');
    }
  });
  return getUpdateStatus();
}

export function registerUpdateIpc() {
  ensureConfigured();
  ipcMain.handle('update:status', () => {
    registry.requireSession();
    return getUpdateStatus();
  });
  ipcMain.handle('update:check', async () => {
    registry.requireSession();
    return checkForAppUpdates(true);
  });
  ipcMain.handle('update:download', async () => {
    registry.requireSession();
    return downloadAppUpdate();
  });
  ipcMain.handle('update:install', () => {
    registry.requireSession();
    return quitAndInstallUpdate();
  });
}

export function scheduleStartupUpdateCheck() {
  if (!app.isPackaged) return;
  setTimeout(() => {
    void checkForAppUpdates(false);
  }, 12_000);
}
