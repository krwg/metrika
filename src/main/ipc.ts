import type { ScannerManager } from './scanner';
import { registerIpcHandlers as registerCoreIpcHandlers } from './ipcHandlers';

export function registerIpcHandlers(scanner: ScannerManager) {
  registerCoreIpcHandlers(scanner);
}
