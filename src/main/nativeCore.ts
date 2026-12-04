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
  openOrgDb?: (dbPath: string) => void;
  closeOrgDb?: () => void;
  orgDbPath?: () => string | null;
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
  getReservedQty: (dbPath: string, itemId: number, locationId?: number | null) => number;
  purgeStaleReservations: (dbPath: string) => number;
  autoReleaseHungReserves: (dbPath: string, staleDays: number) => number;
  kitComponentDemandQty: (quantity: number, scrapPct?: number | null, factor?: number | null) => number;
  receiveSerials: (
    dbPath: string,
    itemId: number,
    locationId: number,
    serials: string[],
    lotId?: number | null,
    documentRef?: string | null,
    note?: string | null,
  ) => string[];
  issueSerials: (
    dbPath: string,
    itemId: number,
    locationId: number,
    serials: string[],
    documentRef?: string | null,
  ) => string[];
  transferSerials: (
    dbPath: string,
    itemId: number,
    fromLocationId: number,
    toLocationId: number,
    serials: string[],
  ) => string[];
  applyCountDeltaAtLocation: (dbPath: string, input: CountDeltaInputJs) => CountDeltaResultJs;
  findOrCreateLot: (
    dbPath: string,
    itemId: number,
    lotNo: string,
    expiryDate?: string | null,
    unitCost?: number | null,
    note?: string | null,
  ) => number;
  postTransferDocument: (dbPath: string, input: TransferDocInputJs) => TransferDocResultJs;
  resolveKitBomLines?: (dbPath: string, input: ResolveKitBomInputJs) => BomLineJs[];
  reserveProject?: (dbPath: string, projectId: number, userName?: string | null) => ReserveProjectResultJs;
  releaseProject?: (dbPath: string, projectId: number, userName?: string | null) => void;
  consumeProject?: (
    dbPath: string,
    projectId: number,
    userName?: string | null,
    skipScanCheck?: boolean | null,
  ) => ConsumeProjectResultJs;
  computeLedgerBalances?: (dbPath: string) => LedgerBalanceJs[];
  listInventoryLedgerDrift?: (dbPath: string, limit?: number | null) => DriftRowJs[];
  rebuildInventoryFromLedger?: (dbPath: string) => RebuildResultJs;
  healLedgerDriftToInventory?: (
    dbPath: string,
    itemId?: number | null,
    locationId?: number | null,
    lotId?: number | null,
  ) => HealResultJs;
  monthMovementTotals?: (dbPath: string) => MonthMovementTotalsJs;
  abcByDays?: (dbPath: string, days: number) => AbcRowJs[];
  replenishmentSuggestions?: (
    dbPath: string,
    leadTime?: number | null,
    safetyDays?: number | null,
  ) => ReplenishmentRowJs[];
};

type AbcRowJs = {
  id: number;
  name: string;
  barcode?: string | null;
  category?: string | null;
  used_qty: number;
  total_stock: number;
  last_out?: string | null;
  running: number;
  average_daily: number;
  coverage_days?: number | null;
  cumulative_share: number;
  abc_class: string;
};

type ReplenishmentRowJs = {
  id: number;
  name: string;
  sku?: string | null;
  category?: string | null;
  min_stock: number;
  package_qty?: number | null;
  moq?: number | null;
  pack_multiple?: number | null;
  lead_time_days?: number | null;
  on_hand: number;
  reserved: number;
  blocked_qty: number;
  ok_qty: number;
  cost_price: number;
  used_90d: number;
  used_30d: number;
  used_prev_30d: number;
  average_daily: number;
  recent_daily: number;
  trend_pct: number;
  seasonal_factor: number;
  available: number;
  already_ordered: number;
  target_stock: number;
  suggested_quantity: number;
  estimated_cost: number;
  coverage_days?: number | null;
  lead_days_used: number;
};

type LedgerBalanceJs = { item_id: number; location_id: number; lot_id: number; quantity: number };

type DriftRowJs = {
  item_id: number;
  location_id: number;
  lot_id: number;
  inventory_qty: number;
  ledger_qty: number;
  delta: number;
  item_name: string;
  location_name: string;
  lot_no: string;
};

type RebuildResultJs = { rewritten: number; before_drift: number; after_drift: number; ok: boolean };

type HealResultJs = { adjusted: number; before_drift: number; after_drift: number; ok: boolean };

type MonthMovementTotalsJs = { month_received: number; month_issued: number };

type TransferLineJs = { item_id: number; quantity: number };

type TransferDocInputJs = {
  from_location_id: number;
  to_location_id: number;
  note?: string | null;
  reason?: string | null;
  source?: string | null;
  user_name?: string | null;
  lines: TransferLineJs[];
};

type TransferDocResultJs = {
  document_id: number;
  doc_no: string;
  lines: number;
  quantity: number;
};

type ResolveKitBomInputJs = {
  kit_item_id: number;
  kit_qty: number;
  auto_alt?: boolean | null;
  location_id?: number | null;
  bom_version_id?: number | null;
  overrides?: Array<{ primary_id: number; alt_id: number }> | null;
};

type BomLineJs = {
  primary_id: number;
  item_id: number;
  name: string;
  quantity: number;
  scrap_pct: number;
  alt?: { id: number; name: string; quantity_factor: number } | null;
};

type ReserveProjectResultJs = { project_id: number; already: boolean };

type ConsumeProjectResultJs = {
  project_id: number;
  result_item_id?: number | null;
  result_location_id?: number | null;
  build_quantity: number;
};

type CountDeltaInputJs = {
  item_id: number;
  location_id: number;
  target_quantity: number;
  comment: string;
  reason: string;
  source: string;
  document_ref?: string | null;
  serials?: string[] | null;
  surplus_lot_id?: number | null;
  auto_surplus_lot_no?: string | null;
  skip_serials?: boolean | null;
};

type CountDeltaResultJs = { delta: number; previous: number; target: number };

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

export function openNativeOrgDb(filePath: string): boolean {
  const addon = tryLoadAddon();
  if (!addon?.openOrgDb || !filePath) return false;
  try {
    addon.openOrgDb(filePath);
    return true;
  } catch (error) {
    console.warn('[Metrika] native openOrgDb failed:', error);
    return false;
  }
}

export function closeNativeOrgDb(): void {
  const addon = tryLoadAddon();
  if (!addon?.closeOrgDb) return;
  try {
    addon.closeOrgDb();
  } catch (error) {
    console.warn('[Metrika] native closeOrgDb failed:', error);
  }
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
      raw = String(row?.value || '').trim().toLowerCase();
    } catch {
      raw = '';
    }
  }
  if (raw === 'ts' || raw === 'typescript') {
    return 'ts';
  }
  if (tryLoadAddon()) {
    return 'rust';
  }
  if (raw === 'rust') {
    console.warn('[Metrika] core.engine=rust but native addon missing; falling back to ts:', loadError);
  } else {
    console.warn('[Metrika] native addon missing; using TypeScript stock engine:', loadError || 'not built');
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

export function rustGetReservedQty(itemId: number, locationId?: number | null): number | null {
  if (!preferRust()) return null;
  try {
    return tryLoadAddon()!.getReservedQty(dbPath(), itemId, locationId ?? null);
  } catch (error) {
    console.warn('[Metrika] rust getReservedQty failed, using ts:', error);
    return null;
  }
}

export function rustPurgeStaleReservations(): number | null {
  if (!preferRust()) return null;
  try {
    return tryLoadAddon()!.purgeStaleReservations(dbPath());
  } catch (error) {
    console.warn('[Metrika] rust purgeStaleReservations failed, using ts:', error);
    return null;
  }
}

export function rustAutoReleaseHungReserves(staleDays: number): number | null {
  if (!preferRust()) return null;
  try {
    return tryLoadAddon()!.autoReleaseHungReserves(dbPath(), staleDays);
  } catch (error) {
    console.warn('[Metrika] rust autoReleaseHungReserves failed, using ts:', error);
    return null;
  }
}

export function rustKitComponentDemandQty(quantity: number, scrapPct = 0, factor = 1): number | null {
  if (!preferRust()) return null;
  try {
    return tryLoadAddon()!.kitComponentDemandQty(quantity, scrapPct, factor);
  } catch (error) {
    console.warn('[Metrika] rust kitComponentDemandQty failed, using ts:', error);
    return null;
  }
}

export function rustReceiveSerials(input: {
  item_id: number;
  location_id: number;
  serials: string[];
  lot_id?: number | null;
  document_ref?: string | null;
  note?: string | null;
}): string[] | null {
  if (!preferRust()) return null;
  try {
    return tryLoadAddon()!.receiveSerials(
      dbPath(),
      input.item_id,
      input.location_id,
      input.serials,
      input.lot_id ?? null,
      input.document_ref ?? null,
      input.note ?? null,
    );
  } catch (error) {
    console.warn('[Metrika] rust receiveSerials failed, using ts:', error);
    return null;
  }
}

export function rustIssueSerials(input: {
  item_id: number;
  location_id: number;
  serials: string[];
  document_ref?: string | null;
}): string[] | null {
  if (!preferRust()) return null;
  try {
    return tryLoadAddon()!.issueSerials(
      dbPath(),
      input.item_id,
      input.location_id,
      input.serials,
      input.document_ref ?? null,
    );
  } catch (error) {
    console.warn('[Metrika] rust issueSerials failed, using ts:', error);
    return null;
  }
}

export function rustTransferSerials(input: {
  item_id: number;
  from_location_id: number;
  to_location_id: number;
  serials: string[];
}): string[] | null {
  if (!preferRust()) return null;
  try {
    return tryLoadAddon()!.transferSerials(
      dbPath(),
      input.item_id,
      input.from_location_id,
      input.to_location_id,
      input.serials,
    );
  } catch (error) {
    console.warn('[Metrika] rust transferSerials failed, using ts:', error);
    return null;
  }
}

export function rustApplyCountDeltaAtLocation(input: CountDeltaInputJs): CountDeltaResultJs | null {
  if (!preferRust()) return null;
  try {
    return tryLoadAddon()!.applyCountDeltaAtLocation(dbPath(), {
      item_id: Number(input.item_id),
      location_id: Number(input.location_id),
      target_quantity: Number(input.target_quantity),
      comment: String(input.comment || ''),
      reason: String(input.reason || ''),
      source: String(input.source || 'MANUAL'),
      document_ref: input.document_ref ?? null,
      serials: input.serials ?? [],
      surplus_lot_id: input.surplus_lot_id ?? null,
      auto_surplus_lot_no: input.auto_surplus_lot_no ?? null,
      skip_serials: Boolean(input.skip_serials),
    });
  } catch (error) {
    console.warn('[Metrika] rust applyCountDeltaAtLocation failed, using ts:', error);
    return null;
  }
}

export function rustFindOrCreateLot(input: {
  item_id: number;
  lot_no: string;
  expiry_date?: string | null;
  unit_cost?: number | null;
  note?: string | null;
}): number | null {
  if (!preferRust()) return null;
  try {
    return tryLoadAddon()!.findOrCreateLot(
      dbPath(),
      Number(input.item_id),
      String(input.lot_no || ''),
      input.expiry_date ?? null,
      input.unit_cost ?? null,
      input.note ?? null,
    );
  } catch (error) {
    console.warn('[Metrika] rust findOrCreateLot failed, using ts:', error);
    return null;
  }
}

export function rustPostTransferDocument(input: TransferDocInputJs): TransferDocResultJs | null {
  if (!preferRust()) return null;
  const addon = tryLoadAddon();
  if (!addon || typeof addon.postTransferDocument !== 'function') return null;
  return addon.postTransferDocument(dbPath(), {
    from_location_id: Number(input.from_location_id),
    to_location_id: Number(input.to_location_id),
    note: input.note ?? null,
    reason: input.reason ?? null,
    source: input.source ?? null,
    user_name: input.user_name ?? null,
    lines: (input.lines || []).map((row) => ({
      item_id: Number(row.item_id),
      quantity: Number(row.quantity),
    })),
  });
}

export function rustResolveKitBomLines(input: ResolveKitBomInputJs): BomLineJs[] | null {
  if (!preferRust()) return null;
  const addon = tryLoadAddon();
  if (!addon || typeof addon.resolveKitBomLines !== 'function') return null;
  return addon.resolveKitBomLines(dbPath(), {
    kit_item_id: Number(input.kit_item_id),
    kit_qty: Number(input.kit_qty),
    auto_alt: Boolean(input.auto_alt),
    location_id: input.location_id ?? null,
    bom_version_id: input.bom_version_id ?? null,
    overrides: input.overrides ?? [],
  });
}

export function rustReserveProject(projectId: number, userName?: string | null): ReserveProjectResultJs | null {
  if (!preferRust()) return null;
  const addon = tryLoadAddon();
  if (!addon || typeof addon.reserveProject !== 'function') return null;
  return addon.reserveProject(dbPath(), Number(projectId), userName ?? null);
}

export function rustReleaseProject(projectId: number, userName?: string | null): boolean {
  if (!preferRust()) return false;
  const addon = tryLoadAddon();
  if (!addon || typeof addon.releaseProject !== 'function') return false;
  addon.releaseProject(dbPath(), Number(projectId), userName ?? null);
  return true;
}

export function rustConsumeProject(
  projectId: number,
  userName?: string | null,
  skipScanCheck = false,
): ConsumeProjectResultJs | null {
  if (!preferRust()) return null;
  const addon = tryLoadAddon();
  if (!addon || typeof addon.consumeProject !== 'function') return null;
  return addon.consumeProject(dbPath(), Number(projectId), userName ?? null, skipScanCheck);
}

export function rustComputeLedgerBalances(): LedgerBalanceJs[] | null {
  if (!preferRust()) return null;
  const addon = tryLoadAddon();
  if (!addon || typeof addon.computeLedgerBalances !== 'function') return null;
  return addon.computeLedgerBalances(dbPath());
}

export function rustListInventoryLedgerDrift(limit = 200): DriftRowJs[] | null {
  if (!preferRust()) return null;
  const addon = tryLoadAddon();
  if (!addon || typeof addon.listInventoryLedgerDrift !== 'function') return null;
  return addon.listInventoryLedgerDrift(dbPath(), Number(limit) || 200);
}

export function rustRebuildInventoryFromLedger(): RebuildResultJs | null {
  if (!preferRust()) return null;
  const addon = tryLoadAddon();
  if (!addon || typeof addon.rebuildInventoryFromLedger !== 'function') return null;
  return addon.rebuildInventoryFromLedger(dbPath());
}

export function rustHealLedgerDriftToInventory(filter?: {
  item_id?: number;
  location_id?: number;
  lot_id?: number;
}): HealResultJs | null {
  if (!preferRust()) return null;
  const addon = tryLoadAddon();
  if (!addon || typeof addon.healLedgerDriftToInventory !== 'function') return null;
  return addon.healLedgerDriftToInventory(
    dbPath(),
    filter?.item_id ?? null,
    filter?.location_id ?? null,
    filter?.lot_id ?? null,
  );
}

export function rustMonthMovementTotals(): MonthMovementTotalsJs | null {
  if (!preferRust()) return null;
  const addon = tryLoadAddon();
  if (!addon || typeof addon.monthMovementTotals !== 'function') return null;
  return addon.monthMovementTotals(dbPath());
}

export function rustAbcByDays(days: number): AbcRowJs[] | null {
  if (!preferRust()) return null;
  const addon = tryLoadAddon();
  if (!addon || typeof addon.abcByDays !== 'function') return null;
  return addon.abcByDays(dbPath(), Number(days) || 90);
}

export function rustReplenishmentSuggestions(
  leadTime = 14,
  safetyDays = 7,
): ReplenishmentRowJs[] | null {
  if (!preferRust()) return null;
  const addon = tryLoadAddon();
  if (!addon || typeof addon.replenishmentSuggestions !== 'function') return null;
  return addon.replenishmentSuggestions(dbPath(), Number(leadTime) || 14, Number(safetyDays) || 0);
}

export function logNativeCoreStatus() {
  const engine = resolveCoreEngine();
  const addon = tryLoadAddon();
  if (addon) {
    try {
      console.log(`[Metrika] native core ready: ping=${addon.ping()} addon=${addon.engineId()} active=${engine}`);
    } catch (error) {
      console.warn('[Metrika] native core loaded but ping failed:', error);
    }
  } else {
    console.log(`[Metrika] native core not loaded; active=${engine}:`, loadError || 'not built');
  }
}
