import { BrowserWindow, screen } from 'electron';

/** Fixed launcher dialog — matches org/user picker chrome, no resize/maximize. */
export const LAUNCHER_WIDTH = 560;
export const LAUNCHER_HEIGHT = 440;

const WORKSPACE_MIN_W = 720;
const WORKSPACE_MIN_H = 560;
const WORKSPACE_W = 1400;
const WORKSPACE_H = 900;

export type WindowMode = 'launcher' | 'workspace';

let currentMode: WindowMode = 'launcher';
const wired = new WeakSet<BrowserWindow>();

export function getWindowMode(): WindowMode {
  return currentMode;
}

function wireLauncherGuards(win: BrowserWindow) {
  if (wired.has(win)) return;
  wired.add(win);
  win.on('will-resize', (event) => {
    if (currentMode === 'launcher') event.preventDefault();
  });
  win.on('will-move', () => {
    /* allow move */
  });
  win.on('maximize', () => {
    if (currentMode === 'launcher' && win && !win.isDestroyed()) {
      win.unmaximize();
    }
  });
  win.on('enter-full-screen', () => {
    if (currentMode === 'launcher' && win && !win.isDestroyed()) {
      win.setFullScreen(false);
    }
  });
}

export function applyWindowMode(win: BrowserWindow | null | undefined, mode: WindowMode) {
  if (!win || win.isDestroyed()) return;
  currentMode = mode;
  wireLauncherGuards(win);

  if (mode === 'launcher') {
    if (win.isFullScreen()) win.setFullScreen(false);
    if (win.isMaximized()) win.unmaximize();
    win.setMaximizable(false);
    win.setResizable(false);
    win.setMinimumSize(LAUNCHER_WIDTH, LAUNCHER_HEIGHT);
    win.setMaximumSize(LAUNCHER_WIDTH, LAUNCHER_HEIGHT);
    win.setSize(LAUNCHER_WIDTH, LAUNCHER_HEIGHT, true);
    win.setResizable(false);
    win.center();
    return;
  }

  const display = screen.getDisplayMatching(win.getBounds());
  const { width: maxW, height: maxH } = display.workAreaSize;
  win.setMaximumSize(Math.max(maxW, WORKSPACE_W * 2), Math.max(maxH, WORKSPACE_H * 2));
  win.setResizable(true);
  win.setMaximizable(true);
  win.setMinimumSize(WORKSPACE_MIN_W, WORKSPACE_MIN_H);
  win.setSize(WORKSPACE_W, WORKSPACE_H, true);
  win.center();
}
