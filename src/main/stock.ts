import { getDb, isInWriteTransaction } from './database';
import {
  rustAddStockAtLocation,
  rustAllocateLotsForIssue,
  rustApplyCountDeltaAtLocation,
  rustAutoReleaseHungReserves,
  rustFindOrCreateLot,
  rustGetReservedQty,
  rustGetStockAtLocation,
  rustInsertLedger,
  rustIssueSerials,
  rustPurgeStaleReservations,
  rustReceiveSerials,
  rustSetStockAtLocation,
  rustTransferSerials,
  rustTransferStock,
  rustComputeLedgerBalances,
  rustListInventoryLedgerDrift,
  rustRebuildInventoryFromLedger,
  rustHealLedgerDriftToInventory,
} from './nativeCore';

/** Skip rust when inside a better-sqlite3 transaction — avoids dual-write on two connections. */
function allowRustStock(): boolean {
  return !isInWriteTransaction();
}

const RESERVE_LINES_SQL = `
  SELECT
    pr.project_id, pr.item_id, pr.location_id, pr.quantity,
    p.order_no AS project_no, p.name AS project_name, p.status AS project_status,
    p.due_date AS project_due, p.reserved_at,
    COALESCE(i.name, '#' || pr.item_id) AS item_name,
    i.sku AS item_sku, i.barcode AS item_barcode,
    COALESCE(l.name, 'Ячейка #' || pr.location_id) AS location_name,
    l.barcode AS location_barcode,
    COALESCE(inv.quantity, 0) AS on_hand,
    COALESCE(inv.quantity, 0) - pr.quantity AS free_after
  FROM project_reservations pr
  JOIN projects p ON p.id = pr.project_id
  LEFT JOIN items i ON i.id = pr.item_id
  LEFT JOIN locations l ON l.id = pr.location_id
  LEFT JOIN inventory inv ON inv.item_id = pr.item_id AND inv.location_id = pr.location_id
  WHERE p.status IN ('reserved','picking','picked','assembly')
`;

export function normalizeQty(value: any, decimalPlaces = 0): number {
  const n = Number(value);
  if (!Number.isFinite(n)) return 0;
  const places = Math.min(6, Math.max(0, Math.floor(Number(decimalPlaces) || 0)));
  const factor = 10 ** places;

  const rounded = Math.round((n + Number.EPSILON) * factor) / factor;
  return Object.is(rounded, -0) ? 0 : rounded;
}

export function decimalPlacesForItem(itemId: number): number {
  const row = getDb().prepare(`
    SELECT COALESCE(u.decimal_places, 0) AS dp
    FROM items i LEFT JOIN units u ON u.id = i.unit_id
    WHERE i.id = ?
  `).get(Number(itemId)) as any;
  return Math.min(6, Math.max(0, Number(row?.dp) || 0));
}

export function normalizeQtyForItem(itemId: number, value: any): number {
  return normalizeQty(value, decimalPlacesForItem(itemId));
}

export function normalizeLotId(lotId?: number | null): number {
  const n = Number(lotId);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
}

export function getStockAtLocation(itemId: number, locationId: number, lotId?: number | null): number {
  const rust = allowRustStock()
    ? rustGetStockAtLocation(Number(itemId), Number(locationId), lotId === undefined ? null : lotId)
    : null;
  if (rust != null) return rust;
  const id = Number(itemId);
  const loc = Number(locationId);
  if (lotId === undefined) {
    return Number((getDb().prepare(
      'SELECT COALESCE(SUM(quantity), 0) AS q FROM inventory WHERE item_id = ? AND location_id = ?',
    ).get(id, loc) as any)?.q || 0);
  }
  const lid = normalizeLotId(lotId);
  return Number((getDb().prepare(
    'SELECT COALESCE(quantity, 0) AS q FROM inventory WHERE item_id = ? AND location_id = ? AND lot_id = ?',
  ).get(id, loc, lid) as any)?.q || 0);
}

export function setStockAtLocation(itemId: number, locationId: number, quantity: number, lotId: number | null = 0) {
  const rust = allowRustStock()
    ? rustSetStockAtLocation(Number(itemId), Number(locationId), Number(quantity), lotId)
    : null;
  if (rust != null) return rust;
  const lid = normalizeLotId(lotId);
  const qty = normalizeQtyForItem(itemId, quantity);
  if (qty <= 0) {
    getDb().prepare('DELETE FROM inventory WHERE item_id = ? AND location_id = ? AND lot_id = ?').run(Number(itemId), Number(locationId), lid);
    return 0;
  }
  getDb().prepare(`INSERT INTO inventory (item_id, location_id, lot_id, quantity) VALUES (?, ?, ?, ?)
    ON CONFLICT(item_id, location_id, lot_id) DO UPDATE SET quantity = excluded.quantity`)
    .run(Number(itemId), Number(locationId), lid, qty);
  return qty;
}

export function addStockAtLocation(itemId: number, locationId: number, delta: number, lotId: number | null = 0) {
  const rust = allowRustStock()
    ? rustAddStockAtLocation(Number(itemId), Number(locationId), Number(delta || 0), lotId)
    : null;
  if (rust != null) return rust;
  const lid = normalizeLotId(lotId);
  const current = getStockAtLocation(itemId, locationId, lid);
  const next = normalizeQtyForItem(itemId, current + Number(delta || 0));
  if (next < 0) throw new Error(`Отрицательный остаток по товару #${itemId}`);
  return setStockAtLocation(itemId, locationId, next, lid);
}

export function transferStockRustPreferred(
  itemId: number,
  fromLocationId: number,
  toLocationId: number,
  quantity: number,
  comment?: string | null,
  documentRef?: string | null,
): boolean {
  return rustTransferStock(
    Number(itemId),
    Number(fromLocationId),
    Number(toLocationId),
    Number(quantity),
    comment,
    documentRef,
  );
}

export function findOrCreateLot(input: {
  item_id: number;
  lot_no: string;
  expiry_date?: string | null;
  unit_cost?: number | null;
  note?: string | null;
}) {
  const rustId = allowRustStock() ? rustFindOrCreateLot(input) : null;
  if (rustId != null) {
    return getDb().prepare('SELECT * FROM lots WHERE id = ?').get(rustId) as any;
  }
  const itemId = Number(input.item_id);
  const lotNo = String(input.lot_no || '').trim();
  if (!itemId) throw new Error('Товар не найден');
  if (!lotNo) throw new Error('Укажите номер партии');
  if (lotNo.length > 64) throw new Error('Номер партии слишком длинный');
  const expiry = String(input.expiry_date || '').trim().slice(0, 10) || null;
  const existing = getDb().prepare('SELECT * FROM lots WHERE item_id = ? AND lot_no = ?').get(itemId, lotNo) as any;
  if (existing) {
    if (expiry && !existing.expiry_date) {
      getDb().prepare('UPDATE lots SET expiry_date = ? WHERE id = ?').run(expiry, existing.id);
      existing.expiry_date = expiry;
    }
    if (input.unit_cost != null && Number.isFinite(Number(input.unit_cost)) && existing.unit_cost == null) {
      getDb().prepare('UPDATE lots SET unit_cost = ? WHERE id = ?').run(Number(input.unit_cost), existing.id);
      existing.unit_cost = Number(input.unit_cost);
    }
    return existing;
  }
  const result = getDb().prepare(`
    INSERT INTO lots (item_id, lot_no, expiry_date, unit_cost, note)
    VALUES (?, ?, ?, ?, ?)
  `).run(
    itemId,
    lotNo,
    expiry,
    input.unit_cost != null && Number.isFinite(Number(input.unit_cost)) ? Number(input.unit_cost) : null,
    String(input.note || '').trim() || null,
  );
  return getDb().prepare('SELECT * FROM lots WHERE id = ?').get(result.lastInsertRowid) as any;
}

export function listItemLots(itemId: number) {
  return getDb().prepare(`
    SELECT l.*,
      COALESCE((SELECT SUM(inv.quantity) FROM inventory inv WHERE inv.lot_id = l.id), 0) AS on_hand
    FROM lots l
    WHERE l.item_id = ?
    ORDER BY l.expiry_date IS NULL, l.expiry_date, l.received_at, l.id
  `).all(Number(itemId)) as any[];
}

export function listExpiringLots(withinDays = 30, limit = 80) {
  const days = Math.min(365, Math.max(1, Number(withinDays) || 30));
  const cap = Math.min(200, Math.max(1, Number(limit) || 80));
  return getDb().prepare(`
    SELECT
      l.id AS lot_id,
      l.lot_no,
      l.expiry_date,
      l.item_id,
      i.name AS item_name,
      i.sku,
      i.barcode,
      loc.id AS location_id,
      loc.name AS location_name,
      inv.quantity AS on_hand,
      CAST(julianday(l.expiry_date) - julianday('now') AS INTEGER) AS days_left,
      CASE
        WHEN date(l.expiry_date) < date('now') THEN 'expired'
        ELSE 'expiring'
      END AS status
    FROM inventory inv
    JOIN lots l ON l.id = inv.lot_id
    JOIN items i ON i.id = inv.item_id
    JOIN locations loc ON loc.id = inv.location_id
    WHERE inv.quantity > 0
      AND inv.lot_id IS NOT NULL AND inv.lot_id != 0
      AND l.expiry_date IS NOT NULL AND TRIM(l.expiry_date) != ''
      AND date(l.expiry_date) <= date('now', '+' || ? || ' days')
    ORDER BY
      CASE WHEN date(l.expiry_date) < date('now') THEN 0 ELSE 1 END,
      l.expiry_date ASC,
      i.name COLLATE NOCASE
    LIMIT ?
  `).all(days, cap) as any[];
}

export function getExpiryWarnDays(): number {
  try {
    const raw = (getDb().prepare("SELECT value FROM schema_meta WHERE key = 'setting:stock.expiry_warn_days'").get() as any)?.value;
    const n = Number(raw);
    if (Number.isFinite(n) && n >= 1) return Math.min(365, Math.max(1, Math.round(n)));
  } catch {  }
  return 30;
}

export function getReserveStaleDays(): number {
  try {
    const raw = (getDb().prepare("SELECT value FROM schema_meta WHERE key = 'setting:stock.reserve_stale_days'").get() as any)?.value;
    const n = Number(raw);
    if (Number.isFinite(n) && n >= 1) return Math.min(365, Math.max(1, Math.round(n)));
  } catch {  }
  return 7;
}

export function isReserveAutoReleaseEnabled(): boolean {
  try {
    const raw = (getDb().prepare("SELECT value FROM schema_meta WHERE key = 'setting:stock.reserve_auto_release'").get() as any)?.value;
    return String(raw || 'off') === 'on';
  } catch {
    return false;
  }
}

export function listHungReserves(staleDays?: number) {
  const days = Math.min(365, Math.max(1, Number(staleDays) || getReserveStaleDays()));
  return getDb().prepare(`
    SELECT p.id, p.order_no, p.name, p.status, p.reserved_at, p.due_date,
      COALESCE((SELECT SUM(quantity) FROM project_reservations WHERE project_id = p.id), 0) AS reserved_qty
    FROM projects p
    WHERE p.status IN ('reserved', 'picking', 'picked', 'assembly')
      AND p.reserved_at IS NOT NULL
      AND datetime(p.reserved_at) < datetime('now', '-' || ? || ' days')
    ORDER BY p.reserved_at ASC
    LIMIT 80
  `).all(days) as any[];
}

export function autoReleaseHungReserves(staleDays?: number): number {
  const days = Math.min(365, Math.max(1, Number(staleDays) || getReserveStaleDays()));
  const rust = rustAutoReleaseHungReserves(days);
  if (rust != null) return rust;
  const hung = listHungReserves(days);
  if (!hung.length) return 0;
  const apply = getDb().transaction(() => {
    let n = 0;
    for (const row of hung) {
      getDb().prepare('DELETE FROM project_reservations WHERE project_id = ?').run(Number(row.id));
      getDb().prepare("UPDATE projects SET status = 'draft', reserved_at = NULL WHERE id = ?").run(Number(row.id));
      n += 1;
    }
    return n;
  });
  return apply();
}

export function listLotsAtLocation(itemId: number, locationId: number) {
  return getDb().prepare(`
    SELECT inv.lot_id AS id, inv.quantity AS on_hand,
      COALESCE(l.lot_no, CASE WHEN inv.lot_id = 0 THEN 'Без партии' ELSE '#' || inv.lot_id END) AS lot_no,
      l.expiry_date, l.received_at, l.unit_cost
    FROM inventory inv
    LEFT JOIN lots l ON l.id = inv.lot_id
    WHERE inv.item_id = ? AND inv.location_id = ? AND inv.quantity > 0
    ORDER BY
      CASE WHEN inv.lot_id = 0 THEN 1 ELSE 0 END,
      CASE WHEN l.expiry_date IS NULL OR l.expiry_date = '' THEN 1 ELSE 0 END,
      l.expiry_date ASC, l.received_at ASC, inv.lot_id ASC
  `).all(Number(itemId), Number(locationId)) as any[];
}

export function applyCountDeltaAtLocation(input: {
  item_id: number;
  location_id: number;
  target_quantity: number;
  comment: string;
  reason: string;
  source: string;
  document_ref?: string | null;
  serials?: string[] | string | null;
  surplus_lot_id?: number | null;
  auto_surplus_lot_no?: string | null;
  skip_serials?: boolean;
}): { delta: number; previous: number; target: number } {
  const rust = allowRustStock()
    ? rustApplyCountDeltaAtLocation({
      item_id: Number(input.item_id),
      location_id: Number(input.location_id),
      target_quantity: Number(input.target_quantity),
      comment: String(input.comment || ''),
      reason: String(input.reason || ''),
      source: String(input.source || 'MANUAL'),
      document_ref: input.document_ref ?? null,
      serials: parseSerialList(input.serials),
      surplus_lot_id: input.surplus_lot_id ?? null,
      auto_surplus_lot_no: input.auto_surplus_lot_no ?? null,
      skip_serials: Boolean(input.skip_serials),
    })
    : null;
  if (rust != null) return rust;

  const itemId = Number(input.item_id);
  const locationId = Number(input.location_id);
  const item = getDb().prepare('SELECT id, name, track_serials, track_lots FROM items WHERE id = ?').get(itemId) as any;
  if (!item) throw new Error('Товар не найден');
  if (String((getDb().prepare('SELECT item_type FROM items WHERE id = ?').get(itemId) as any)?.item_type || 'product') === 'service') {
    throw new Error(`«${item.name}» — услуга, складской остаток не ведётся`);
  }
  const target = Math.max(0, normalizeQtyForItem(itemId, input.target_quantity));
  const previous = getStockAtLocation(itemId, locationId);
  const deltaRaw = target - previous;
  const delta = deltaRaw === 0 ? 0 : (deltaRaw > 0
    ? normalizeQtyForItem(itemId, deltaRaw)
    : -normalizeQtyForItem(itemId, Math.abs(deltaRaw)));
  const reserved = getReservedQty(itemId, locationId);
  if (target < reserved) {
    throw new Error(`Нельзя установить остаток «${item.name}» ниже резерва (${reserved})`);
  }
  if (delta === 0) return { delta: 0, previous, target };

  const skipSerials = Boolean(input.skip_serials);
  let serials = parseSerialList(input.serials);
  if (Number(item.track_serials) && !skipSerials) {
    const need = Math.abs(delta);
    if (delta > 0) {
      if (serials.length !== need) {
        throw new Error(`«${item.name}»: для излишка укажите ровно ${need} серийных номеров (сейчас ${serials.length})`);
      }
    } else if (serials.length) {
      if (serials.length !== need) {
        throw new Error(`«${item.name}»: для недостачи укажите ровно ${need} серий или оставьте пусто — спишем старейшие`);
      }
    } else {
      const atLoc = listSerialsAtLocation(itemId, locationId);
      if (atLoc.length < need) {
        throw new Error(`«${item.name}»: на ячейке ${atLoc.length} серий, нужно списать ${need}`);
      }
      serials = atLoc.slice(0, need).map((row: any) => String(row.serial_no));
    }
  } else if (skipSerials) {
    serials = [];
  }

  const apply = getDb().transaction(() => {
    if (delta < 0) {
      if (Number(item.track_serials) && serials.length) {
        issueSerials({
          item_id: itemId,
          location_id: locationId,
          serials,
          document_ref: input.document_ref || null,
        });
      }
      for (const slice of allocateLotsForIssue(itemId, locationId, Math.abs(delta))) {
        addStockAtLocation(itemId, locationId, -slice.quantity, slice.lot_id);
        insertLedger({
          item_id: itemId,
          location_id: locationId,
          type: 'out',
          quantity: slice.quantity,
          comment: input.comment,
          reason: input.reason,
          source: input.source,
          document_ref: input.document_ref || null,
          lot_id: slice.lot_id || null,
        });
      }
    } else {
      let lotId = input.surplus_lot_id != null ? normalizeLotId(input.surplus_lot_id) : 0;
      if (!lotId && Number(item.track_lots)) {
        const autoLotNo = String(input.auto_surplus_lot_no || '').trim();
        if (autoLotNo) {
          const lot = findOrCreateLot({
            item_id: itemId,
            lot_no: autoLotNo,
            note: input.comment || 'Излишек ревизии',
          });
          lotId = normalizeLotId(lot.id);
        }
      }
      addStockAtLocation(itemId, locationId, delta, lotId);
      if (Number(item.track_serials) && serials.length) {
        receiveSerials({
          item_id: itemId,
          location_id: locationId,
          serials,
          lot_id: lotId || null,
          document_ref: input.document_ref || null,
          note: input.comment,
        });
      }
      insertLedger({
        item_id: itemId,
        location_id: locationId,
        type: 'in',
        quantity: delta,
        comment: input.comment,
        reason: input.reason,
        source: input.source,
        document_ref: input.document_ref || null,
        lot_id: lotId || null,
      });
    }
    return { delta, previous, target };
  });
  return apply();
}

export function allocateLotsForIssue(
  itemId: number,
  locationId: number,
  need: number,
): Array<{ lot_id: number; quantity: number }> {
  const rust = allowRustStock()
    ? rustAllocateLotsForIssue(Number(itemId), Number(locationId), Number(need))
    : null;
  if (rust) return rust;
  const qtyNeed = Math.max(0, normalizeQtyForItem(itemId, need));
  if (!qtyNeed) return [];
  const item = getDb().prepare('SELECT track_lots, lot_policy FROM items WHERE id = ?').get(Number(itemId)) as any;
  const total = getStockAtLocation(itemId, locationId);
  if (total < qtyNeed) throw new Error(`Недостаточно товара #${itemId} в ячейке (есть ${total}, нужно ${qtyNeed})`);

  if (!item?.track_lots) {
    const zeroQty = getStockAtLocation(itemId, locationId, 0);
    if (zeroQty >= qtyNeed) return [{ lot_id: 0, quantity: qtyNeed }];
  }

  const policy = String(item?.lot_policy || 'fifo');
  const orderSql = policy === 'fefo'
    ? `CASE WHEN inv.lot_id = 0 THEN 1 ELSE 0 END,
       CASE WHEN lots.expiry_date IS NULL OR lots.expiry_date = '' THEN 1 ELSE 0 END,
       lots.expiry_date ASC, lots.received_at ASC, inv.lot_id ASC`
    : `CASE WHEN inv.lot_id = 0 THEN 1 ELSE 0 END,
       lots.received_at ASC, inv.lot_id ASC`;

  const rows = getDb().prepare(`
    SELECT inv.lot_id, inv.quantity
    FROM inventory inv
    LEFT JOIN lots ON lots.id = inv.lot_id
    WHERE inv.item_id = ? AND inv.location_id = ? AND inv.quantity > 0
    ORDER BY ${orderSql}
  `).all(Number(itemId), Number(locationId)) as any[];

  const slices: Array<{ lot_id: number; quantity: number }> = [];
  let left = qtyNeed;
  for (const row of rows) {
    if (left <= 0) break;
    const take = Math.min(left, Number(row.quantity) || 0);
    if (take <= 0) continue;
    slices.push({ lot_id: normalizeLotId(row.lot_id), quantity: take });
    left -= take;
  }
  if (left > 0) throw new Error(`Недостаточно товара #${itemId} в ячейке (не хватает ${left})`);
  return slices;
}

export function parseSerialList(raw: unknown): string[] {
  if (Array.isArray(raw)) {
    return [...new Set(raw.map((s) => String(s || '').trim()).filter(Boolean))];
  }
  const text = String(raw || '');
  return [...new Set(
    text
      .split(/[\n,;\t]+/)
      .map((s) => s.trim())
      .filter(Boolean),
  )];
}

export function listItemSerials(itemId: number, status?: string | null) {
  const st = String(status || '').trim();
  if (st) {
    return getDb().prepare(`
      SELECT sn.*, l.name AS location_name, lots.lot_no
      FROM serial_numbers sn
      LEFT JOIN locations l ON l.id = sn.location_id
      LEFT JOIN lots ON lots.id = sn.lot_id
      WHERE sn.item_id = ? AND sn.status = ?
      ORDER BY sn.received_at DESC, sn.id DESC
    `).all(Number(itemId), st) as any[];
  }
  return getDb().prepare(`
    SELECT sn.*, l.name AS location_name, lots.lot_no
    FROM serial_numbers sn
    LEFT JOIN locations l ON l.id = sn.location_id
    LEFT JOIN lots ON lots.id = sn.lot_id
    WHERE sn.item_id = ?
    ORDER BY
      CASE sn.status WHEN 'in_stock' THEN 0 WHEN 'issued' THEN 1 ELSE 2 END,
      sn.received_at DESC, sn.id DESC
  `).all(Number(itemId)) as any[];
}

export function listSerialsAtLocation(itemId: number, locationId: number) {
  return getDb().prepare(`
    SELECT sn.*
    FROM serial_numbers sn
    WHERE sn.item_id = ? AND sn.location_id = ? AND sn.status = 'in_stock'
    ORDER BY sn.received_at ASC, sn.id ASC
  `).all(Number(itemId), Number(locationId)) as any[];
}

export function receiveSerials(input: {
  item_id: number;
  location_id: number;
  serials: string[];
  lot_id?: number | null;
  document_ref?: string | null;
  note?: string | null;
}) {
  const serials = parseSerialList(input.serials);
  const rustRecv = allowRustStock() ? rustReceiveSerials({ ...input, serials }) : null;
  if (rustRecv != null) return rustRecv;
  const itemId = Number(input.item_id);
  const locationId = Number(input.location_id);
  if (!itemId || !locationId) throw new Error('Товар и ячейка обязательны для серий');
  if (!serials.length) throw new Error('Укажите серийные номера');
  const item = getDb().prepare('SELECT id, name, track_serials FROM items WHERE id = ?').get(itemId) as any;
  if (!item) throw new Error('Товар не найден');
  if (!Number(item.track_serials)) throw new Error(`«${item.name}» не ведётся по серийным номерам`);

  const insert = getDb().prepare(`
    INSERT INTO serial_numbers (item_id, serial_no, status, location_id, lot_id, document_ref_in, note)
    VALUES (?, ?, 'in_stock', ?, ?, ?, ?)
  `);
  for (const serial of serials) {
    if (serial.length > 128) throw new Error(`Серийный номер слишком длинный: ${serial}`);
    const exists = getDb().prepare('SELECT id, status FROM serial_numbers WHERE item_id = ? AND serial_no = ?').get(itemId, serial) as any;
    if (exists) {
      if (exists.status === 'in_stock') throw new Error(`Серия «${serial}» уже на остатке`);

      getDb().prepare(`UPDATE serial_numbers SET
        status = 'in_stock', location_id = ?, lot_id = ?, document_ref_in = ?, document_ref_out = NULL,
        issued_at = NULL, received_at = CURRENT_TIMESTAMP, note = COALESCE(?, note)
        WHERE id = ?`).run(
        locationId,
        input.lot_id != null && Number(input.lot_id) > 0 ? Number(input.lot_id) : null,
        input.document_ref || null,
        input.note || null,
        exists.id,
      );
    } else {
      insert.run(
        itemId,
        serial,
        locationId,
        input.lot_id != null && Number(input.lot_id) > 0 ? Number(input.lot_id) : null,
        input.document_ref || null,
        input.note || null,
      );
    }
  }
  return serials;
}

export function issueSerials(input: {
  item_id: number;
  location_id: number;
  serials: string[];
  document_ref?: string | null;
}) {
  const serials = parseSerialList(input.serials);
  const rustIssue = allowRustStock() ? rustIssueSerials({ ...input, serials }) : null;
  if (rustIssue != null) return rustIssue;
  const itemId = Number(input.item_id);
  const locationId = Number(input.location_id);
  if (!itemId || !locationId) throw new Error('Товар и ячейка обязательны для серий');
  if (!serials.length) throw new Error('Укажите серийные номера к выдаче');
  const item = getDb().prepare('SELECT id, name, track_serials FROM items WHERE id = ?').get(itemId) as any;
  if (!item) throw new Error('Товар не найден');
  if (!Number(item.track_serials)) throw new Error(`«${item.name}» не ведётся по серийным номерам`);

  for (const serial of serials) {
    const row = getDb().prepare(`
      SELECT * FROM serial_numbers WHERE item_id = ? AND serial_no = ?
    `).get(itemId, serial) as any;
    if (!row) throw new Error(`Серия «${serial}» не найдена для «${item.name}»`);
    if (row.status !== 'in_stock') throw new Error(`Серия «${serial}» уже не на остатке (${row.status})`);
    if (Number(row.location_id) !== locationId) {
      throw new Error(`Серия «${serial}» лежит в другой ячейке`);
    }
    getDb().prepare(`UPDATE serial_numbers SET
      status = 'issued', location_id = NULL, document_ref_out = ?, issued_at = CURRENT_TIMESTAMP
      WHERE id = ?`).run(input.document_ref || null, row.id);
  }
  return serials;
}

export function transferSerials(input: {
  item_id: number;
  from_location_id: number;
  to_location_id: number;
  serials: string[];
  document_ref?: string | null;
}) {
  const serials = parseSerialList(input.serials);
  const rustXfer = allowRustStock() ? rustTransferSerials({ ...input, serials }) : null;
  if (rustXfer != null) return rustXfer;
  const itemId = Number(input.item_id);
  const fromId = Number(input.from_location_id);
  const toId = Number(input.to_location_id);
  if (!itemId || !fromId || !toId) throw new Error('Товар и ячейки обязательны для серий');
  if (fromId === toId) throw new Error('Ячейки перемещения должны отличаться');
  if (!serials.length) throw new Error('Укажите серийные номера к перемещению');
  const item = getDb().prepare('SELECT id, name, track_serials FROM items WHERE id = ?').get(itemId) as any;
  if (!item) throw new Error('Товар не найден');
  if (!Number(item.track_serials)) throw new Error(`«${item.name}» не ведётся по серийным номерам`);

  for (const serial of serials) {
    const row = getDb().prepare(`
      SELECT * FROM serial_numbers WHERE item_id = ? AND serial_no = ?
    `).get(itemId, serial) as any;
    if (!row) throw new Error(`Серия «${serial}» не найдена для «${item.name}»`);
    if (row.status !== 'in_stock') throw new Error(`Серия «${serial}» не на остатке (${row.status})`);
    if (Number(row.location_id) !== fromId) {
      throw new Error(`Серия «${serial}» лежит в другой ячейке`);
    }
    getDb().prepare(`UPDATE serial_numbers SET location_id = ? WHERE id = ?`).run(toId, row.id);
  }
  return serials;
}

export function ensureStockReservesView() {
    const hasReservations = getDb().prepare(
    `SELECT 1 AS ok FROM sqlite_master WHERE type = 'table' AND name = 'project_reservations'`,
  ).get() as any;
  if (!hasReservations) return;
  getDb().exec('DROP VIEW IF EXISTS stock_reserves');
  getDb().exec(`CREATE VIEW stock_reserves AS
    SELECT
      pr.project_id,
      pr.item_id,
      pr.location_id,
      pr.quantity,
      p.order_no AS project_no,
      p.name AS project_name,
      p.status AS project_status,
      p.due_date AS project_due,
      p.reserved_at,
      i.name AS item_name,
      i.sku AS item_sku,
      i.barcode AS item_barcode,
      l.name AS location_name,
      l.barcode AS location_barcode
    FROM project_reservations pr
    JOIN projects p ON p.id = pr.project_id
    JOIN items i ON i.id = pr.item_id
    JOIN locations l ON l.id = pr.location_id
    WHERE p.status IN ('reserved', 'picking', 'picked', 'assembly')`);
  getDb().exec('CREATE INDEX IF NOT EXISTS idx_project_reservations_item_loc ON project_reservations(item_id, location_id)');
}

export function purgeStaleReservations() {
  const rust = rustPurgeStaleReservations();
  if (rust != null) return rust;
  const result = getDb().prepare(`
    DELETE FROM project_reservations
    WHERE project_id IN (
      SELECT id FROM projects
      WHERE status NOT IN ('reserved', 'picking', 'picked', 'assembly')
    )
  `).run();
  return Number(result.changes || 0);
}

export const ACTIVE_RESERVE_STATUSES = ['reserved', 'picking', 'picked', 'assembly'] as const;

export function getReservedQty(itemId: number, locationId?: number | null) {
  const rust = allowRustStock()
    ? rustGetReservedQty(Number(itemId), locationId === undefined ? null : locationId)
    : null;
  if (rust != null) return rust;
  if (locationId != null && Number(locationId) > 0) {
    return Number((getDb().prepare(`SELECT COALESCE(SUM(pr.quantity), 0) AS q
      FROM project_reservations pr
      JOIN projects p ON p.id = pr.project_id
      WHERE pr.item_id = ? AND pr.location_id = ?
        AND p.status IN ('reserved','picking','picked','assembly')`)
      .get(Number(itemId), Number(locationId)) as any)?.q || 0);
  }
  return Number((getDb().prepare(`SELECT COALESCE(SUM(pr.quantity), 0) AS q
    FROM project_reservations pr
    JOIN projects p ON p.id = pr.project_id
    WHERE pr.item_id = ?
      AND p.status IN ('reserved','picking','picked','assembly')`)
    .get(Number(itemId)) as any)?.q || 0);
}

export function listStockReserves(filters: { projectId?: number; itemId?: number; locationId?: number; q?: string } = {}) {
  const projectId = filters.projectId ? Number(filters.projectId) : 0;
  const itemId = filters.itemId ? Number(filters.itemId) : 0;
  const locationId = filters.locationId ? Number(filters.locationId) : 0;
  const q = String(filters.q || '').trim().toLocaleLowerCase();
  try { ensureStockReservesView(); } catch {  }
  const rows = getDb().prepare(`
    ${RESERVE_LINES_SQL}
      AND (? = 0 OR pr.project_id = ?)
      AND (? = 0 OR pr.item_id = ?)
      AND (? = 0 OR pr.location_id = ?)
    ORDER BY COALESCE(p.due_date, '9999-12-31'), p.order_no, item_name
  `).all(projectId, projectId, itemId, itemId, locationId, locationId) as any[];
  if (!q) return rows;
  return rows.filter((row) => {
    const hay = `${row.project_no} ${row.project_name} ${row.item_name} ${row.item_sku} ${row.item_barcode} ${row.location_name}`.toLocaleLowerCase();
    return hay.includes(q);
  });
}

export function summarizeStockReserves() {
  try { ensureStockReservesView(); } catch {  }
  const summary = getDb().prepare(`
    SELECT
      COUNT(*) AS line_count,
      COALESCE(SUM(pr.quantity), 0) AS qty_total,
      COUNT(DISTINCT pr.project_id) AS project_count,
      COUNT(DISTINCT pr.item_id) AS item_count,
      COUNT(DISTINCT pr.location_id) AS location_count
    FROM project_reservations pr
    JOIN projects p ON p.id = pr.project_id
    WHERE p.status IN ('reserved','picking','picked','assembly')
  `).get() as any;
  const byProject = getDb().prepare(`
    SELECT pr.project_id, p.order_no AS project_no, p.name AS project_name,
      p.status AS project_status, p.due_date AS project_due,
      COUNT(*) AS lines, COALESCE(SUM(pr.quantity), 0) AS qty
    FROM project_reservations pr
    JOIN projects p ON p.id = pr.project_id
    WHERE p.status IN ('reserved','picking','picked','assembly')
    GROUP BY pr.project_id
    ORDER BY qty DESC
    LIMIT 20
  `).all() as any[];
  const overReserved = getDb().prepare(`
    SELECT pr.item_id,
      COALESCE(i.name, '#' || pr.item_id) AS item_name,
      pr.location_id,
      COALESCE(l.name, 'Ячейка #' || pr.location_id) AS location_name,
      SUM(pr.quantity) AS reserved_qty,
      COALESCE(inv.quantity, 0) AS on_hand
    FROM project_reservations pr
    JOIN projects p ON p.id = pr.project_id
    LEFT JOIN items i ON i.id = pr.item_id
    LEFT JOIN locations l ON l.id = pr.location_id
    LEFT JOIN inventory inv ON inv.item_id = pr.item_id AND inv.location_id = pr.location_id
    WHERE p.status IN ('reserved','picking','picked','assembly')
    GROUP BY pr.item_id, pr.location_id
    HAVING reserved_qty > COALESCE(inv.quantity, 0)
    ORDER BY (reserved_qty - COALESCE(inv.quantity, 0)) DESC
    LIMIT 30
  `).all() as any[];
  return {
    line_count: Number(summary?.line_count || 0),
    qty_total: Number(summary?.qty_total || 0),
    project_count: Number(summary?.project_count || 0),
    item_count: Number(summary?.item_count || 0),
    location_count: Number(summary?.location_count || 0),
    by_project: byProject,
    over_reserved: overReserved,
  };
}

export function listStaleReservations() {
  return getDb().prepare(`
    SELECT pr.project_id, pr.item_id, pr.location_id, pr.quantity,
      p.status AS project_status, p.order_no, p.name AS project_name
    FROM project_reservations pr
    JOIN projects p ON p.id = pr.project_id
    WHERE p.status NOT IN ('reserved','picking','picked','assembly')
  `).all() as any[];
}

export function backfillLegacyMoveEndpoints() {
    const rows = getDb().prepare(`
    SELECT id, location_id, comment FROM transactions
    WHERE type = 'move'
      AND reversed_at IS NULL
      AND from_location_id IS NULL
      AND to_location_id IS NULL
      AND location_id IS NOT NULL
  `).all() as Array<{ id: number; location_id: number; comment: string | null }>;
  const upd = getDb().prepare(`
    UPDATE transactions SET from_location_id = ?, to_location_id = ? WHERE id = ?
  `);
  let n = 0;
  const run = getDb().transaction(() => {
    for (const row of rows) {
      const m = String(row.comment || '').match(/из\s+ячейки\s+(\d+)/i);
      if (!m) continue;
      const fromId = Number(m[1]);
      const toId = Number(row.location_id);
      if (!fromId || !toId || fromId === toId) continue;
      upd.run(fromId, toId, row.id);
      n += 1;
    }
  });
  run();
  return n;
}

export function computeLedgerBalances(): Array<{ item_id: number; location_id: number; lot_id: number; quantity: number }> {
  const rust = rustComputeLedgerBalances();
  if (rust) {
    return rust.map((row) => ({
      item_id: Number(row.item_id),
      location_id: Number(row.location_id),
      lot_id: Number(row.lot_id),
      quantity: Number(row.quantity),
    }));
  }
  const map = new Map<string, { item_id: number; location_id: number; lot_id: number; quantity: number }>();
  const add = (itemId: number, locationId: number | null | undefined, lotId: number, delta: number) => {
    const loc = Number(locationId);
    if (!itemId || !loc || !Number.isFinite(loc) || !delta) return;
    const lot = normalizeLotId(lotId);
    const key = `${itemId}:${loc}:${lot}`;
    const row = map.get(key);
    if (row) row.quantity += delta;
    else map.set(key, { item_id: itemId, location_id: loc, lot_id: lot, quantity: delta });
  };

  const rows = getDb().prepare(`
    SELECT item_id, location_id, type, quantity, from_location_id, to_location_id,
           COALESCE(lot_id, 0) AS lot_id, comment
    FROM transactions
    WHERE reversed_at IS NULL
      AND type IN ('in', 'out', 'move', 'adjustment')
  `).all() as any[];

  for (const row of rows) {
    const qty = Number(row.quantity) || 0;
    const lotId = Number(row.lot_id) || 0;
    const typ = String(row.type || '');
    if (typ === 'in') add(row.item_id, row.location_id, lotId, qty);
    else if (typ === 'out') add(row.item_id, row.location_id, lotId, -qty);
    else if (typ === 'adjustment') add(row.item_id, row.location_id, lotId, qty);
    else if (typ === 'move') {
      let fromId = row.from_location_id != null ? Number(row.from_location_id) : 0;
      let toId = row.to_location_id != null ? Number(row.to_location_id) : 0;
      if (!fromId && !toId && row.location_id) {
        const m = String(row.comment || '').match(/из\s+ячейки\s+(\d+)/i);
        if (m) {
          fromId = Number(m[1]);
          toId = Number(row.location_id);
        }
      }
      if (fromId) add(row.item_id, fromId, lotId, -qty);
      if (toId) add(row.item_id, toId, lotId, qty);
    }
  }

  return [...map.values()].filter((row) => row.quantity !== 0);
}

export function listInventoryLedgerDrift(limit = 200) {
  const rust = rustListInventoryLedgerDrift(limit);
  if (rust) {
    return rust.map((row) => ({
      item_id: Number(row.item_id),
      location_id: Number(row.location_id),
      lot_id: Number(row.lot_id),
      inventory_qty: Number(row.inventory_qty),
      ledger_qty: Number(row.ledger_qty),
      delta: Number(row.delta),
      item_name: String(row.item_name || ''),
      location_name: String(row.location_name || ''),
      lot_no: String(row.lot_no || ''),
    }));
  }
  const ledger = computeLedgerBalances();
  const invRows = getDb().prepare(`SELECT item_id, location_id, lot_id, quantity FROM inventory`).all() as any[];
  const map = new Map<string, { item_id: number; location_id: number; lot_id: number; inventory_qty: number; ledger_qty: number }>();
  for (const row of invRows) {
    const lotId = normalizeLotId(row.lot_id);
    const key = `${row.item_id}:${row.location_id}:${lotId}`;
    map.set(key, {
      item_id: row.item_id,
      location_id: row.location_id,
      lot_id: lotId,
      inventory_qty: Number(row.quantity) || 0,
      ledger_qty: 0,
    });
  }
  for (const row of ledger) {
    const lotId = normalizeLotId(row.lot_id);
    const key = `${row.item_id}:${row.location_id}:${lotId}`;
    const existing = map.get(key);
    if (existing) existing.ledger_qty = Number(row.quantity) || 0;
    else {
      map.set(key, {
        item_id: row.item_id,
        location_id: row.location_id,
        lot_id: lotId,
        inventory_qty: 0,
        ledger_qty: Number(row.quantity) || 0,
      });
    }
  }
  const nameByItem = new Map<number, string>();
  const nameByLoc = new Map<number, string>();
  const lotNoById = new Map<number, string>();
  for (const row of getDb().prepare('SELECT id, name FROM items').all() as any[]) nameByItem.set(row.id, row.name);
  for (const row of getDb().prepare('SELECT id, name FROM locations').all() as any[]) nameByLoc.set(row.id, row.name);
  for (const row of getDb().prepare('SELECT id, lot_no FROM lots').all() as any[]) lotNoById.set(row.id, row.lot_no);
  const drifts = [...map.values()]
    .filter((row) => row.inventory_qty !== row.ledger_qty)
    .map((row) => ({
      ...row,
      delta: row.ledger_qty - row.inventory_qty,
      item_name: nameByItem.get(row.item_id) || `#${row.item_id}`,
      location_name: nameByLoc.get(row.location_id) || `#${row.location_id}`,
      lot_no: row.lot_id ? (lotNoById.get(row.lot_id) || `#${row.lot_id}`) : '—',
    }))
    .sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta));
  return drifts.slice(0, limit);
}

export function rebuildInventoryFromLedger() {
  const rust = rustRebuildInventoryFromLedger();
  if (rust) {
    return {
      rewritten: Number(rust.rewritten),
      before_drift: Number(rust.before_drift),
      after_drift: Number(rust.after_drift),
      ok: Boolean(rust.ok),
    };
  }
  const balances = computeLedgerBalances();
  const beforeDrift = listInventoryLedgerDrift(5000).length;
  const rebuild = getDb().transaction(() => {
    getDb().prepare('DELETE FROM inventory').run();
    const upsert = getDb().prepare(
      `INSERT INTO inventory (item_id, location_id, lot_id, quantity) VALUES (?, ?, ?, ?)`,
    );
    let written = 0;
    for (const row of balances) {
      const qty = Number(row.quantity) || 0;

      if (!(qty > 0)) continue;
      const itemOk = getDb().prepare('SELECT id FROM items WHERE id = ?').get(row.item_id);
      const locOk = getDb().prepare('SELECT id FROM locations WHERE id = ?').get(row.location_id);
      if (!itemOk || !locOk) continue;
      const lotId = normalizeLotId(row.lot_id);
      if (lotId > 0) {
        const lotOk = getDb().prepare('SELECT id FROM lots WHERE id = ? AND item_id = ?').get(lotId, row.item_id);
        if (!lotOk) continue;
      }
      upsert.run(row.item_id, row.location_id, lotId, qty);
      written += 1;
    }
    return written;
  });
  const written = rebuild();
  const afterDrift = listInventoryLedgerDrift(5000).length;
  return {
    rewritten: written,
    before_drift: beforeDrift,
    after_drift: afterDrift,
    ok: afterDrift === 0,
  };
}

export function healLedgerDriftToInventory(filter?: {
  item_id?: number;
  location_id?: number;
  lot_id?: number;
}) {
  const rust = rustHealLedgerDriftToInventory(filter);
  if (rust) {
    return {
      adjusted: Number(rust.adjusted),
      before_drift: Number(rust.before_drift),
      after_drift: Number(rust.after_drift),
      ok: Boolean(rust.ok),
    };
  }
  let drifts = listInventoryLedgerDrift(5000);
  if (filter?.item_id != null) {
    const itemId = Number(filter.item_id);
    const locationId = filter.location_id != null ? Number(filter.location_id) : null;
    const lotId = filter.lot_id != null ? normalizeLotId(filter.lot_id) : null;
    drifts = drifts.filter((row) => {
      if (row.item_id !== itemId) return false;
      if (locationId != null && row.location_id !== locationId) return false;
      if (lotId != null && normalizeLotId(row.lot_id) !== lotId) return false;
      return true;
    });
  }
  if (!drifts.length) {
    return { adjusted: 0, before_drift: 0, after_drift: listInventoryLedgerDrift(5000).length, ok: true };
  }
  const beforeAll = listInventoryLedgerDrift(5000).length;
  const run = getDb().transaction(() => {
    let n = 0;
    for (const row of drifts) {
      const inv = Number(row.inventory_qty) || 0;
      const led = Number(row.ledger_qty) || 0;
      const delta = inv - led;
      if (!delta) continue;
      const lotId = normalizeLotId(row.lot_id);
      const comment = `Выравнивание ledger→остаток (${led} → ${inv}) · ${row.location_name || ''}`;

      if (delta > 0) {
        insertLedger({
          item_id: row.item_id,
          location_id: row.location_id,
          type: 'adjustment',
          quantity: delta,
          comment,
          reason: 'MANUAL',
          source: 'SYSTEM',
          lot_id: lotId > 0 ? lotId : null,
          user_name: 'Система · Центр качества',
        });
      } else {
        insertLedger({
          item_id: row.item_id,
          location_id: row.location_id,
          from_location_id: row.location_id,
          type: 'out',
          quantity: Math.abs(delta),
          comment,
          reason: 'MANUAL',
          source: 'SYSTEM',
          lot_id: lotId > 0 ? lotId : null,
          user_name: 'Система · Центр качества',
        });
      }
      n += 1;
    }
    return n;
  });
  const adjusted = run();
  getDb().prepare('DELETE FROM inventory WHERE quantity <= 0').run();
  const after = listInventoryLedgerDrift(5000).length;
  return {
    adjusted,
    before_drift: beforeAll,
    after_drift: after,
    ok: after === 0,
  };
}

export function reserveStatusSql(alias = 'p') {
  return `${alias}.status IN ('reserved', 'picking', 'picked', 'assembly')`;
}

export type LedgerEntry = {
  item_id: number;
  location_id?: number | null;
  type: 'in' | 'out' | 'move' | 'adjustment' | 'reserve' | 'release';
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

export function insertLedger(entry: LedgerEntry) {
  const rustId = allowRustStock()
    ? rustInsertLedger({
      item_id: entry.item_id,
      location_id: entry.location_id ?? null,
      entry_type: entry.type,
      quantity: entry.quantity,
      comment: entry.comment ?? null,
      reason: entry.reason ?? null,
      source: entry.source ?? null,
      from_location_id: entry.from_location_id ?? null,
      to_location_id: entry.to_location_id ?? null,
      document_ref: entry.document_ref ?? null,
      project_id: entry.project_id ?? null,
      user_name: entry.user_name ?? null,
      lot_id: entry.lot_id ?? null,
    })
    : null;
  if (rustId != null) return { lastInsertRowid: rustId, changes: 1 };
  const locationId = entry.location_id ?? entry.to_location_id ?? entry.from_location_id ?? null;
  const lotId = entry.lot_id != null && Number(entry.lot_id) > 0 ? Math.floor(Number(entry.lot_id)) : null;
  return getDb().prepare(`INSERT INTO transactions (
    item_id, location_id, type, quantity, comment, reason, source,
    from_location_id, to_location_id, document_ref, project_id, user_name, lot_id
  ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(
    entry.item_id,
    locationId,
    entry.type,
    Math.abs(Number(entry.quantity) || 0),
    entry.comment || null,
    entry.reason || null,
    entry.source || 'MANUAL',
    entry.from_location_id ?? null,
    entry.to_location_id ?? null,
    entry.document_ref ?? null,
    entry.project_id ?? null,
    entry.user_name || 'Оператор',
    lotId,
  );
}
