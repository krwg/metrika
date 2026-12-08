import { contextBridge, ipcRenderer } from 'electron';

function argValue(prefix: string) {
  const hit = process.argv.find((a) => a.startsWith(prefix));
  return hit ? hit.slice(prefix.length) : '';
}

function fromLocationHash() {
  try {
    const href = String((globalThis as any)?.location?.href || '');
    const hash = href.includes('#') ? href.slice(href.indexOf('#') + 1) : '';
    const sp = new URLSearchParams(hash);
    return {
      pluginId: String(sp.get('plugin') || ''),
      uiId: String(sp.get('ui') || ''),
      presentation: String(sp.get('presentation') || ''),
    };
  } catch {
    return { pluginId: '', uiId: '', presentation: '' };
  }
}

const fromHash = fromLocationHash();
const pluginId = argValue('--mep-plugin-id=') || fromHash.pluginId;
const uiId = argValue('--mep-ui-id=') || fromHash.uiId || 'main';
const presentation = argValue('--mep-presentation=') || fromHash.presentation || 'window';

const mepHost = {
  pluginId,
  uiId,
  presentation,
  catalog: {
    listItems: (query?: any) => ipcRenderer.invoke('pluginHost:catalogListItems', pluginId, query),
    searchItems: (query?: any) => ipcRenderer.invoke('pluginHost:catalogSearchItems', pluginId, query),
    getItem: (id: number) => ipcRenderer.invoke('pluginHost:catalogGetItem', pluginId, id),
    listCategories: () => ipcRenderer.invoke('pluginHost:catalogListCategories', pluginId),
    listLocations: () => ipcRenderer.invoke('pluginHost:catalogListLocations', pluginId),
    listLowStock: (limit?: number) => ipcRenderer.invoke('pluginHost:catalogListLowStock', pluginId, limit),
    listMovements: (opts?: any) => ipcRenderer.invoke('pluginHost:catalogListMovements', pluginId, opts || {}),
    abc: (days?: number) => ipcRenderer.invoke('pluginHost:catalogAbc', pluginId, days),
    replenishment: (opts?: any) => ipcRenderer.invoke('pluginHost:catalogReplenishment', pluginId, opts || {}),
    validateProposal: (proposal: any) => ipcRenderer.invoke('pluginHost:catalogValidateProposal', pluginId, proposal),
    applyProposal: (proposal: any, opts?: { confirmed?: boolean; confirmedStockWrites?: boolean }) =>
      ipcRenderer.invoke('pluginHost:catalogApplyProposal', pluginId, proposal, opts || {}),
  },
  ai: {
    proxyFetch: (url: string, init?: any) => ipcRenderer.invoke('pluginHost:proxyFetch', pluginId, url, init || {}),
  },
  settings: {
    get: (key: string, fallback?: string) => ipcRenderer.invoke('pluginHost:settingsGet', pluginId, key, fallback ?? ''),
    set: (key: string, value: string) => ipcRenderer.invoke('pluginHost:settingsSet', pluginId, key, value),
  },
  ui: {
    getThemeTokens: () => ipcRenderer.invoke('pluginHost:themeTokens', pluginId),
    setTheme: (theme: string) => ipcRenderer.invoke('pluginHost:setTheme', pluginId, theme),
    getLocale: () => ipcRenderer.invoke('pluginHost:getLocale', pluginId),
    setLocale: (locale: string) => ipcRenderer.invoke('pluginHost:setLocale', pluginId, locale),
    dockToHost: () => ipcRenderer.invoke('pluginHost:dockToHost', pluginId, uiId),
    onHostSettings: (handler: (payload: { key: string; value: string }) => void) => {
      const listener = (_: unknown, payload: { key: string; value: string }) => handler(payload);
      ipcRenderer.on('settings:changed', listener);
      return () => ipcRenderer.removeListener('settings:changed', listener);
    },
  },
};

contextBridge.exposeInMainWorld('mepHost', mepHost);
