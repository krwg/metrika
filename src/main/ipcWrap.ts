import { ipcMain, type IpcMainInvokeEvent } from 'electron';
import * as registry from './registry';

export function mapIpcError(error: unknown): Error {
  if (error instanceof Error) return error;
  if (typeof error === 'string' && error.trim()) return new Error(error);
  try {
    return new Error(JSON.stringify(error));
  } catch {
    return new Error('Неизвестная ошибка');
  }
}

type HandlerOptions = {
  session?: boolean;
  perm?: string | string[];
};

type HandlerFn = (event: IpcMainInvokeEvent, ...args: any[]) => any;

/** Shared IPC registration: optional session/perm checks + normalized errors. */
export function registerHandler(channel: string, opts: HandlerOptions, handler: HandlerFn): void {
  try { ipcMain.removeHandler(channel); } catch { /* ignore */ }
  ipcMain.handle(channel, async (event, ...args) => {
    try {
      if (opts.session) registry.requireSession();
      const perms = opts.perm == null ? [] : Array.isArray(opts.perm) ? opts.perm : [opts.perm];
      for (const key of perms) registry.requirePerm(key);
      return await handler(event, ...args);
    } catch (error) {
      throw mapIpcError(error);
    }
  });
}
