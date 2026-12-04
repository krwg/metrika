import type { ScannerManager } from './scanner';
import { registerIpcHandlers as registerCoreIpcHandlers } from './ipcHandlers';
export { registerHandler, mapIpcError } from './ipcWrap';

export function registerIpcHandlers(scanner: ScannerManager) {
  registerCoreIpcHandlers(scanner);
}
