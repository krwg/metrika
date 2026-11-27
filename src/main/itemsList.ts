import { getDb } from './database';
import { attachBarcodes } from './catalogExtras';

export type ItemsListFilter = 'all' | 'stock' | 'low' | 'over' | 'empty' | 'new';

export type ItemsListQuery = {
  search?: string | null;
  filter?: ItemsListFilter | null;
  limit?: number | null;
  offset?: number | null;
  itemIds?: number[] | null;
  lite?: boolean | null;
};

export type ItemsListPage = {
  items: any[];
  total: number;
  limit: number;
  offset: number;
  nextOffset: number | null;
};

type ParsedSearch =
  | { mode: 'plain'; q: string }
  | { mode: 'barcode'; q: string }
  | { mode: 'name'; q: string }
  | { mode: 'category'; q: string }
  | { mode: 'qty_lt'; n: number }
  | { mode: 'location'; q: string }
  | { mode: 'none' };

const ACTIVE_RESERVE = `'reserved','picking','picked','assembly'`;

const AVAIL_EXPR = `MAX(0, MIN(
  COALESCE(inv_agg.on_hand, 0) - COALESCE(res_agg.reserved, 0),
  CASE
    WHEN COALESCE(cond_agg.ok_qty, 0) + COALESCE(cond_agg.blocked_qty, 0) > 0
      THEN MAX(0, COALESCE(inv_agg.on_hand, 0) - COALESCE(cond_agg.blocked_qty, 0)) - COALESCE(res_agg.reserved, 0)
    ELSE COALESCE(inv_agg.on_hand, 0) - COALESCE(res_agg.reserved, 0)
  END
))`;

const STOCK_JOINS = `
  LEFT JOIN (
    SELECT item_id, COALESCE(SUM(quantity), 0) AS on_hand,
      SUM(CASE WHEN quantity > 0 THEN 1 ELSE 0 END) AS location_count
    FROM inventory GROUP BY item_id
  ) inv_agg ON inv_agg.item_id = i.id
  LEFT JOIN (
    SELECT pr.item_id AS item_id, COALESCE(SUM(pr.quantity), 0) AS reserved
    FROM project_reservations pr
    JOIN projects p ON p.id = pr.project_id
    WHERE p.status IN (${ACTIVE_RESERVE})
    GROUP BY pr.item_id
  ) res_agg ON res_agg.item_id = i.id
  LEFT JOIN (
    SELECT item_id,
      COALESCE(SUM(CASE WHEN condition != 'ok' THEN quantity ELSE 0 END), 0) AS blocked_qty,
      COALESCE(SUM(CASE WHEN condition = 'ok' THEN quantity ELSE 0 END), 0) AS ok_qty
    FROM item_conditions
    GROUP BY item_id
  ) cond_agg ON cond_agg.item_id = i.id
`;

function parseSearch(raw?: string | null): ParsedSearch {
  const s = String(raw || '').trim();
  if (!s) return { mode: 'none' };
  if (s.startsWith('#')) return { mode: 'barcode', q: s.slice(1).trim() };
  if (s.startsWith('@')) return { mode: 'name', q: s.slice(1).trim() };
  if (s.startsWith('!')) return { mode: 'category', q: s.slice(1).trim() };
  if (s.startsWith('<')) {
    const n = Number(s.slice(1).trim());
    return Number.isFinite(n) ? { mode: 'qty_lt', n } : { mode: 'plain', q: s };
  }
  if (s.startsWith('=')) return { mode: 'location', q: s.slice(1).trim() };
  if (s.startsWith('~')) return { mode: 'none' };
  return { mode: 'plain', q: s };
}

function normalizeQuery(arg?: string | ItemsListQuery | null): ItemsListQuery {
  if (arg == null) return {};
  if (typeof arg === 'string') return { search: arg };
  return arg;
}

function isPaged(q: ItemsListQuery): boolean {
  return q.limit != null && Number.isFinite(Number(q.limit));
}

function mapRow(row: any) {
  const onHand = Number(row.on_hand || 0);
  const reserved = Number(row.reserved || 0);
  const blocked = Number(row.blocked_qty || 0);
  const hasConditions = Number(row.ok_qty || 0) + blocked > 0;
  const serviceable = hasConditions ? Math.max(0, onHand - blocked) : onHand;
  const photoPath = row.photo_path;
  const { photo_path: _photoPath, ...rest } = row;
  const hasPhoto = Boolean(photoPath);
  return attachBarcodes({
    ...rest,
    on_hand: onHand,
    reserved,
    blocked_qty: blocked,
    available: Math.max(0, Math.min(onHand - reserved, serviceable - reserved)),
    total_qty: onHand,
    stock_value: Number(row.cost_price || 0) * onHand,
    has_photo: hasPhoto,
    photo_url: hasPhoto ? `metrika-photo://${row.id}` : '',
  });
}

function buildWhere(
  parsed: ParsedSearch,
  filter: ItemsListFilter,
  itemIds: number[] | null,
): { whereSql: string; params: any[] } {
  const params: any[] = [];
  const where: string[] = [];

  if (itemIds && itemIds.length) {
    where.push(`i.id IN (${itemIds.map(() => '?').join(',')})`);
    params.push(...itemIds);
  } else if (itemIds && itemIds.length === 0) {
    where.push('1 = 0');
  }

  switch (parsed.mode) {
    case 'plain': {
      const like = `%${parsed.q}%`;
      where.push(`(
        i.barcode LIKE ? OR i.name LIKE ? OR IFNULL(i.sku,'') LIKE ? OR IFNULL(i.category,'') LIKE ?
        OR IFNULL(i.brand,'') LIKE ?
        OR EXISTS (SELECT 1 FROM item_barcodes b WHERE b.item_id = i.id AND b.barcode LIKE ?)
      )`);
      params.push(like, like, like, like, like, like);
      break;
    }
    case 'barcode': {
      const like = `%${parsed.q}%`;
      where.push(`(
        IFNULL(i.barcode,'') LIKE ?
        OR EXISTS (SELECT 1 FROM item_barcodes b WHERE b.item_id = i.id AND b.barcode LIKE ?)
      )`);
      params.push(like, like);
      break;
    }
    case 'name':
      where.push('i.name LIKE ?');
      params.push(`%${parsed.q}%`);
      break;
    case 'category':
      where.push(`IFNULL(i.category,'') LIKE ?`);
      params.push(`%${parsed.q}%`);
      break;
    case 'location': {
      const like = `%${parsed.q}%`;
      where.push(`EXISTS (
        SELECT 1 FROM inventory invl
        JOIN locations loc ON loc.id = invl.location_id
        WHERE invl.item_id = i.id AND invl.quantity > 0
          AND (loc.name LIKE ? OR IFNULL(loc.barcode,'') LIKE ?)
      )`);
      params.push(like, like);
      break;
    }
    default:
      break;
  }

  switch (filter) {
    case 'stock':
      where.push(`${AVAIL_EXPR} > 0`);
      break;
    case 'low':
      where.push(`${AVAIL_EXPR} <= COALESCE(i.min_stock, 0)`);
      break;
    case 'over':
      where.push(`i.max_stock IS NOT NULL AND i.max_stock > 0 AND ${AVAIL_EXPR} > i.max_stock`);
      break;
    case 'empty':
      where.push('COALESCE(inv_agg.on_hand, 0) = 0');
      break;
    case 'new':
      where.push(`i.created_at IS NOT NULL AND datetime(i.created_at) >= datetime('now', '-7 days')`);
      break;
    default:
      break;
  }

  if (parsed.mode === 'qty_lt') {
    where.push(`${AVAIL_EXPR} < ?`);
    params.push(parsed.n);
  }

  return { whereSql: where.length ? `WHERE ${where.join(' AND ')}` : '', params };
}

function hydrateSql(ids: number[], lite: boolean): { sql: string; params: any[] } {
  const placeholders = ids.map(() => '?').join(',');
  const lastMovSelect = lite ? 'NULL AS last_movement' : 'last_mov.last_movement AS last_movement';
  const lastMovJoin = lite
    ? ''
    : `LEFT JOIN (
         SELECT item_id, MAX(timestamp) AS last_movement
         FROM transactions WHERE reversed_at IS NULL GROUP BY item_id
       ) last_mov ON last_mov.item_id = i.id`;
  const sql = `
    SELECT i.*, u.name AS unit_name, u.symbol AS unit_symbol,
      COALESCE(inv_agg.on_hand, 0) AS on_hand,
      COALESCE(inv_agg.on_hand, 0) AS total_qty,
      COALESCE(res_agg.reserved, 0) AS reserved,
      COALESCE(cond_agg.blocked_qty, 0) AS blocked_qty,
      COALESCE(cond_agg.ok_qty, 0) AS ok_qty,
      COALESCE(inv_agg.location_count, 0) AS location_count,
      COALESCE((
        SELECT GROUP_CONCAT(l.name, ', ')
        FROM inventory places
        JOIN locations l ON l.id = places.location_id
        WHERE places.item_id = i.id AND places.quantity > 0
      ), '') AS places_label,
      ${lastMovSelect},
      photo.photo_path AS photo_path,
      barcodes.barcodes_raw AS barcodes_raw
    FROM items i
    LEFT JOIN units u ON u.id = i.unit_id
    ${STOCK_JOINS}
    ${lastMovJoin}
    LEFT JOIN (
      SELECT item_id, file_path AS photo_path
      FROM item_photos
      WHERE id IN (SELECT MAX(id) FROM item_photos GROUP BY item_id)
    ) photo ON photo.item_id = i.id
    LEFT JOIN (
      SELECT item_id, GROUP_CONCAT(barcode, '|||') AS barcodes_raw
      FROM item_barcodes GROUP BY item_id
    ) barcodes ON barcodes.item_id = i.id
    WHERE i.id IN (${placeholders})
    ORDER BY i.name COLLATE NOCASE
  `;
  return { sql, params: ids };
}

function ensureListIndexes() {
  const db = getDb();
  db.exec(`
    CREATE INDEX IF NOT EXISTS idx_items_name ON items(name COLLATE NOCASE);
    CREATE INDEX IF NOT EXISTS idx_items_sku ON items(sku);
    CREATE INDEX IF NOT EXISTS idx_items_barcode ON items(barcode);
    CREATE INDEX IF NOT EXISTS idx_items_category ON items(category);
    CREATE INDEX IF NOT EXISTS idx_item_barcodes_barcode ON item_barcodes(barcode);
    CREATE INDEX IF NOT EXISTS idx_transactions_item_ts ON transactions(item_id, timestamp);
  `);
}

let indexesReady = false;

export function listItems(arg?: string | ItemsListQuery | null): any[] | ItemsListPage {
  if (!indexesReady) {
    try {
      ensureListIndexes();
      indexesReady = true;
    } catch {
      indexesReady = false;
    }
  }

  const q = normalizeQuery(arg);
  const parsed = parseSearch(q.search);
  const filter = (['all', 'stock', 'low', 'over', 'empty', 'new'].includes(String(q.filter || 'all'))
    ? String(q.filter || 'all')
    : 'all') as ItemsListFilter;
  const lite = Boolean(q.lite) || isPaged(q);
  const itemIds = Array.isArray(q.itemIds)
    ? q.itemIds.map(Number).filter((id) => Number.isInteger(id) && id > 0)
    : null;

  const paged = isPaged(q);
  const limit = paged ? Math.min(1000, Math.max(1, Math.floor(Number(q.limit) || 100))) : 0;
  const offset = paged ? Math.max(0, Math.floor(Number(q.offset) || 0)) : 0;

  const { whereSql, params } = buildWhere(parsed, filter, itemIds);
  const db = getDb();

  if (paged) {
    const total = Number((db.prepare(`
      SELECT COUNT(*) AS c FROM items i
      ${STOCK_JOINS}
      ${whereSql}
    `).get(...params) as any)?.c || 0);

    const idRows = db.prepare(`
      SELECT i.id FROM items i
      ${STOCK_JOINS}
      ${whereSql}
      ORDER BY i.name COLLATE NOCASE
      LIMIT ? OFFSET ?
    `).all(...params, limit, offset) as Array<{ id: number }>;

    const ids = idRows.map((r) => Number(r.id));
    if (!ids.length) {
      return { items: [], total, limit, offset, nextOffset: null };
    }
    const hydrated = hydrateSql(ids, lite);
    const rows = db.prepare(hydrated.sql).all(...hydrated.params) as any[];
    const byId = new Map(rows.map((row) => [Number(row.id), mapRow(row)]));
    const items = ids.map((id) => byId.get(id)).filter(Boolean);
    const nextOffset = offset + items.length < total ? offset + items.length : null;
    return { items, total, limit, offset, nextOffset };
  }

  const idRows = db.prepare(`
    SELECT i.id FROM items i
    ${STOCK_JOINS}
    ${whereSql}
    ORDER BY i.name COLLATE NOCASE
  `).all(...params) as Array<{ id: number }>;
  const ids = idRows.map((r) => Number(r.id));
  if (!ids.length) return [];

  const chunkSize = 800;
  const out: any[] = [];
  for (let i = 0; i < ids.length; i += chunkSize) {
    const chunk = ids.slice(i, i + chunkSize);
    const hydrated = hydrateSql(chunk, lite);
    const rows = db.prepare(hydrated.sql).all(...hydrated.params) as any[];
    const byId = new Map(rows.map((row) => [Number(row.id), mapRow(row)]));
    for (const id of chunk) {
      const row = byId.get(id);
      if (row) out.push(row);
    }
  }
  return out;
}
