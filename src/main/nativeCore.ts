export type CoreEngine = 'ts' | 'rust';

type LotSlice = { lot_id: number; quantity: number };

type LedgerEntryJs = {
  item_id: number;
  location_id?: number | null;
  entry_type: string;
  quantity: number;
  comment?: string | null;
  reason?: string | null;
  source?: string | null;
  from_location_id?: number | null;
  to_location_id?: number | null;
  document_ref?: string | null;
  project_id?: number | null;
  user_name?: string | null;
  lot_id?: number | null;
};

type NativeAddon = {
  ping: () => string;
  normalizeQty: (value: number, decimalPlaces?: number | null) => number;
  engineId: () => string;
  getStockAtLocation: (dbPath: string, itemId: number, locationId: number, lotId?: number | null) => number;
  setStockAtLocation: (dbPath: string, itemId: number, locationId: number, quantity: number, lotId?: number | null) => number;
  addStockAtLocation: (dbPath: string, itemId: number, locationId: number, delta: number, lotId?: number | null) => number;
  allocateLotsForIssue: (dbPath: string, itemId: number, locationId: number, need: number) => LotSlice[];
  insertLedger: (dbPath: string, entry: LedgerEntryJs) => number;
  transferStock: (
    dbPath: string,
    itemId: number,
    fromLocationId: number,
    toLocationId: number,
    quantity: number,
    comment?: string | null,
    documentRef?: string | null,
  ) => void;
};

let cached: NativeAddon | null | undefined;
let loadError: string | null = null;

function tryLoadAddon(): NativeAddon | null {
  if (cached !== undefined) return cached;
  try {
    const mod = require('../../crates/metrika-napi') as NativeAddon;
    if (typeof mod?.ping !== 'function' || typeof mod?.normalizeQty !== 'function') {
      throw new Error('metrika-napi exports missing ping/normalizeQty');
    }
    cached = mod;
    loadError = null;
    return cached;
  } catch (error) {
    cached = null;
    loadError = error instanceof Error ? error.message : String(error);
    return null;
  }
}

function dbPath(): string {
  const { getDatabasePath } = require('./database') as typeof import('./database');
  const path = getDatabasePath();
  if (!path) throw new Error('База организации не открыта');
  return path;
}

function preferRust(): boolean {
  return resolveCoreEngine() === 'rust' && isNativeCoreAvailable();
}

export function getNativeLoadError(): string | null {
  tryLoadAddon();
  return loadError;
}

export function isNativeCoreAvailable(): boolean {
  return tryLoadAddon() != null;
}

export function resolveCoreEngine(preferred?: string | null): CoreEngine {
  let raw = String(preferred || process.env.METRIKA_CORE_ENGINE || '').trim().toLowerCase();
  if (!raw) {
    try {
      const { getDb } = require('./database') as typeof import('./database');
      const row = getDb().prepare("SELECT value FROM schema_meta WHERE key = 'setting:core.engine'").get() as any;
      raw = String(row?.value || 'ts').trim().toLowerCase();
    } catch {
      raw = 'ts';
    }
  }
  if (raw === 'rust') {
    if (tryLoadAddon()) return 'rust';
    console.warn('[Metrika] core.engine=rust but native addon missing; falling back to ts:', loadError);
    return 'ts';
  }
  return 'ts';
}

export function nativePing(): { ok: boolean; value?: string; error?: string; engine: CoreEngine } {
  const addon = tryLoadAddon();
  if (!addon) {
    return { ok: false, error: loadError || 'native addon not built', engine: 'ts' };
  }
  try {
    return { ok: true, value: addon.ping(), engine: 'rust' };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : String(error),
      engine: 'ts',
    };
  }
}

export function normalizeQtyViaEngine(
  value: number,
  decimalPlaces: number,
  engine: CoreEngine,
  tsFallback: (value: any, decimalPlaces?: number) => number,
): number {
  if (engine === 'rust') {
    const addon = tryLoadAddon();
    if (addon) {
      try {
        return addon.normalizeQty(Number(value), decimalPlaces);
      } catch (error) {
        console.warn('[Metrika] rust normalizeQty failed, using ts:', error);
      }
    }
  }
  return tsFallback(value, decimalPlaces);
}

export function rustGetStockAtLocation(itemId: number, locationId: number, lotId?: number | null): number | null {
  if (!preferRust()) return null;
  try {
    return tryLoadAddon()!.getStockAtLocation(dbPath(), itemId, locationId, lotId ?? null);
  } catch (error) {
    console.warn('[Metrika] rust getStock failed, using ts:', error);
    return null;
  }
}

export function rustSetStockAtLocation(itemId: number, locationId: number, quantity: number, lotId?: number | null): number | null {
  if (!preferRust()) return null;
  try {
    return tryLoadAddon()!.setStockAtLocation(dbPath(), itemId, locationId, quantity, lotId ?? null);
  } catch (error) {
    console.warn('[Metrika] rust setStock failed, using ts:', error);
    return null;
  }
}

export function rustAddStockAtLocation(itemId: number, locationId: number, delta: number, lotId?: number | null): number | null {
  if (!preferRust()) return null;
  try {
    return tryLoadAddon()!.addStockAtLocation(dbPath(), itemId, locationId, delta, lotId ?? null);
  } catch (error) {
    console.warn('[Metrika] rust addStock failed, using ts:', error);
    return null;
  }
}

export function rustAllocateLotsForIssue(itemId: number, locationId: number, need: number): LotSlice[] | null {
  if (!preferRust()) return null;
  try {
    const raw = tryLoadAddon()!.allocateLotsForIssue(dbPath(), itemId, locationId, need) as Array<
      LotSlice & { lotId?: number }
    >;
    return raw.map((s) => ({
      lot_id: Number(s.lot_id ?? s.lotId ?? 0),
      quantity: Number(s.quantity),
    }));
  } catch (error) {
    console.warn('[Metrika] rust allocateLots failed, using ts:', error);
    return null;
  }
}

export function rustInsertLedger(entry: LedgerEntryJs): number | null {
  if (!preferRust()) return null;
  try {
    return tryLoadAddon()!.insertLedger(dbPath(), entry);
  } catch (error) {
    console.warn('[Metrika] rust insertLedger failed, using ts:', error);
    return null;
  }
}

export function rustTransferStock(
  itemId: number,
  fromLocationId: number,
  toLocationId: number,
  quantity: number,
  comment?: string | null,
  documentRef?: string | null,
): boolean {
  if (!preferRust()) return false;
  try {
    tryLoadAddon()!.transferStock(
      dbPath(),
      itemId,
      fromLocationId,
      toLocationId,
      quantity,
      comment ?? null,
      documentRef ?? null,
    );
    return true;
  } catch (error) {
    console.warn('[Metrika] rust transfer failed, using ts:', error);
    return false;
  }
}

export function logNativeCoreStatus() {
  const addon = tryLoadAddon();
  if (addon) {
    try {
      console.log(`[Metrika] native core ready: ping=${addon.ping()} engine=${addon.engineId()}`);
    } catch (error) {
      console.warn('[Metrika] native core loaded but ping failed:', error);
    }
  } else {
    console.log('[Metrika] native core not loaded (optional):', loadError || 'not built');
  }
}
