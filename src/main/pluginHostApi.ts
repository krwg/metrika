import { net } from 'electron';
import { getDb } from './db';
import * as registry from './registry';
import { listItems } from './itemsList';
import { barcodesForItem, syncItemBarcodes } from './catalogExtras';
import { listItemCustomValues, saveItemCustomValues } from './customFields';
import { rustAbcByDays, rustReplenishmentSuggestions } from './nativeCore';

const ITEM_ALLOW = new Set([
  'name',
  'sku',
  'category',
  'description',
  'print_name',
  'manufacturer',
  'origin',
  'supplier_sku',
  'unit_symbol',
  'min_stock',
  'barcodes',
  'custom_fields',
  'sale_price',
  'cost_price',
]);

export type CatalogProposal = {
  items?: Array<{
    op?: 'update' | 'create' | 'delete';
    id?: number;
    patch?: Record<string, unknown>;
  }>;
  categories?: Array<{ op: 'create' | 'rename' | 'delete'; name: string; newName?: string }>;
  moves?: Array<{
    item_id: number;
    from_location_id: number;
    to_location_id: number;
    quantity: number;
  }>;
  /** Receipt / count adjustments — require confirmedStockWrites. */
  stock_ops?: Array<{
    op: 'receive' | 'adjust';
    item_id: number;
    location_id: number;
    quantity: number;
    note?: string;
  }>;
};

function requireSession() {
  registry.requireSession();
}

function readMeta(key: string, fallback = '') {
  try {
    return String((getDb().prepare('SELECT value FROM schema_meta WHERE key = ?').get(key) as any)?.value ?? fallback);
  } catch {
    return fallback;
  }
}

function writeMeta(key: string, value: string) {
  getDb().prepare(`
    INSERT INTO schema_meta (key, value) VALUES (?, ?)
    ON CONFLICT(key) DO UPDATE SET value = excluded.value
  `).run(key, value);
}

function ensureUnitId(db: ReturnType<typeof getDb>, symbol: string | null | undefined) {
  const s = String(symbol || '').trim();
  if (!s) return null;
  const existing = db.prepare('SELECT id FROM units WHERE lower(symbol) = lower(?) LIMIT 1').get(s) as any;
  if (existing?.id) return Number(existing.id);
  const r = db.prepare('INSERT INTO units (name, symbol) VALUES (?, ?)').run(s, s);
  return Number(r.lastInsertRowid);
}

function ensureCategoryName(db: ReturnType<typeof getDb>, name: string | null | undefined) {
  const n = String(name || '').trim();
  if (!n) return null;
  const row = db.prepare('SELECT name FROM categories WHERE lower(name) = lower(?) LIMIT 1').get(n) as any;
  if (row?.name) return String(row.name);
  db.prepare('INSERT INTO categories (name) VALUES (?)').run(n);
  return n;
}

export function assertPluginPermission(declared: string[] | undefined, need: string) {
  const set = new Set((declared || []).map(String));
  if (!set.has(need)) throw new Error(`Обработке не выдано право ${need}`);
}

export function catalogListItems(query?: any) {
  requireSession();
  if (!registry.hasPerm('items_view') && !registry.hasPerm('items_edit')) {
    registry.requirePerm('items_view');
  }
  const q = query && typeof query === 'object' ? query : {};
  const result = listItems({
    ...q,
    limit: Math.min(Number(q.limit) || 200, 500),
    offset: Number(q.offset) || 0,
  } as any);
  if (Array.isArray(result)) return result;
  return result;
}

export function catalogGetItem(id: number) {
  requireSession();
  if (!registry.hasPerm('items_view') && !registry.hasPerm('items_edit')) {
    registry.requirePerm('items_view');
  }
  const db = getDb();
  const row = db.prepare(`
    SELECT i.*,
      COALESCE((SELECT SUM(inv.quantity) FROM inventory inv WHERE inv.item_id = i.id), 0) AS on_hand
    FROM items i WHERE i.id = ?
  `).get(Number(id)) as any;
  if (!row) throw new Error('Товар не найден');
  const locations = db.prepare(`
    SELECT inv.location_id, l.name AS location_name, inv.quantity
    FROM inventory inv
    LEFT JOIN locations l ON l.id = inv.location_id
    WHERE inv.item_id = ? AND inv.quantity != 0
    ORDER BY l.name COLLATE NOCASE
  `).all(Number(id));
  const custom = listItemCustomValues(Number(id));
  const photos = db.prepare(`
    SELECT id, file_path FROM item_photos WHERE item_id = ? ORDER BY id DESC
  `).all(Number(id)).map((p: any) => ({
    id: p.id,
    has_file: Boolean(p.file_path),
    file_name: p.file_path ? String(p.file_path).split(/[/\\]/).pop() : null,
  }));
  return {
    ...row,
    barcodes: barcodesForItem(Number(id)),
    locations,
    custom_fields: custom,
    sale_price: row.sale_price != null ? Number(row.sale_price) : null,
    cost_price: row.cost_price != null ? Number(row.cost_price) : null,
    photos,
    photo_count: photos.length,
    has_photo: photos.some((p: any) => p.has_file),
  };
}

export function catalogSearchItems(query?: any) {
  requireSession();
  if (!registry.hasPerm('items_view') && !registry.hasPerm('items_edit')) {
    registry.requirePerm('items_view');
  }
  const q = query && typeof query === 'object' ? query : {};
  const text = String(q.q || q.query || q.text || '').trim();
  const limit = Math.min(Number(q.limit) || 40, 100);
  const result = listItems({
    search: text || undefined,
    category: q.category || undefined,
    limit,
    offset: Number(q.offset) || 0,
    lite: true,
  } as any);
  const rows = Array.isArray(result) ? result : (result?.items || []);
  return rows.map((it: any) => ({
    id: it.id,
    name: it.name,
    sku: it.sku,
    category: it.category,
    barcode: it.barcode,
    min_stock: it.min_stock,
    on_hand: it.on_hand,
    places_label: it.places_label,
    description: it.description,
    sale_price: it.sale_price != null ? Number(it.sale_price) : null,
    cost_price: it.cost_price != null ? Number(it.cost_price) : null,
    has_photo: Boolean(it.has_photo || it.photo_url),
  }));
}

export function catalogListLowStock(limit = 40) {
  requireSession();
  if (!registry.hasPerm('items_view') && !registry.hasPerm('inventory')) {
    registry.requirePerm('items_view');
  }
  const n = Math.min(Math.max(Number(limit) || 40, 1), 200);
  return getDb().prepare(`
    SELECT i.id, i.name, i.sku, i.barcode, i.category, i.min_stock,
      COALESCE((SELECT SUM(inv.quantity) FROM inventory inv WHERE inv.item_id = i.id), 0) AS on_hand
    FROM items i
    WHERE COALESCE((SELECT SUM(inv.quantity) FROM inventory inv WHERE inv.item_id = i.id), 0) <= i.min_stock
    ORDER BY (i.min_stock - COALESCE((SELECT SUM(inv.quantity) FROM inventory inv WHERE inv.item_id = i.id), 0)) DESC,
      i.name COLLATE NOCASE
    LIMIT ?
  `).all(n);
}

export function catalogListMovements(opts?: any) {
  requireSession();
  if (!registry.hasPerm('inventory') && !registry.hasPerm('items_view')) {
    registry.requirePerm('inventory');
  }
  const limit = Math.min(Math.max(Number(opts?.limit) || 50, 1), 200);
  const itemId = opts?.item_id != null ? Number(opts.item_id) : null;
  if (itemId) {
    return getDb().prepare(`
      SELECT t.id, t.type, t.quantity, t.timestamp, t.item_id, i.name AS item_name,
        t.from_location_id, t.to_location_id, t.comment
      FROM transactions t
      LEFT JOIN items i ON i.id = t.item_id
      WHERE t.item_id = ? AND t.reversed_at IS NULL
      ORDER BY t.timestamp DESC, t.id DESC
      LIMIT ?
    `).all(itemId, limit);
  }
  return getDb().prepare(`
    SELECT t.id, t.type, t.quantity, t.timestamp, t.item_id, i.name AS item_name,
      t.from_location_id, t.to_location_id, t.comment
    FROM transactions t
    LEFT JOIN items i ON i.id = t.item_id
    WHERE t.reversed_at IS NULL
    ORDER BY t.timestamp DESC, t.id DESC
    LIMIT ?
  `).all(limit);
}

export function catalogAbc(days = 90) {
  requireSession();
  if (!registry.hasPerm('items_view') && !registry.hasPerm('inventory')) {
    registry.requirePerm('items_view');
  }
  const d = Math.min(365, Math.max(7, Number(days) || 90));
  const rust = rustAbcByDays(d);
  if (rust) return rust.slice(0, 80);
  const dayParam = `-${d} days`;
  return getDb().prepare(`
    WITH usage AS (
      SELECT i.id, i.name, i.sku, i.category,
        COALESCE((SELECT SUM(t.quantity) FROM transactions t
          WHERE t.item_id = i.id AND t.type = 'out' AND t.reversed_at IS NULL
            AND t.timestamp >= datetime('now', ?)), 0) AS used_qty,
        COALESCE((SELECT SUM(inv.quantity) FROM inventory inv WHERE inv.item_id = i.id), 0) AS total_stock
      FROM items i
    ), totals AS (SELECT SUM(used_qty) AS total FROM usage),
    ranked AS (
      SELECT usage.*, SUM(used_qty) OVER (ORDER BY used_qty DESC, name ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW) AS running
      FROM usage
    )
    SELECT ranked.*,
      CASE WHEN COALESCE(totals.total, 0) = 0 THEN 'C'
           WHEN running * 1.0 / totals.total <= 0.8 THEN 'A'
           WHEN running * 1.0 / totals.total <= 0.95 THEN 'B'
           ELSE 'C' END AS abc_class
    FROM ranked, totals
    ORDER BY used_qty DESC, name
    LIMIT 80
  `).all(dayParam);
}

export function catalogReplenishment(opts?: { lead_time?: number; safety_days?: number }) {
  requireSession();
  if (!registry.hasPerm('items_view') && !registry.hasPerm('inventory')) {
    registry.requirePerm('items_view');
  }
  const lead = Math.min(120, Math.max(1, Number(opts?.lead_time) || 14));
  const safety = Math.min(60, Math.max(0, Number(opts?.safety_days) || 7));
  const rust = rustReplenishmentSuggestions(lead, safety);
  if (rust) return rust.slice(0, 80);
  const horizon = lead + safety;
  return getDb().prepare(`
    SELECT i.id, i.name, i.sku, i.category, i.min_stock,
      COALESCE((SELECT SUM(inv.quantity) FROM inventory inv WHERE inv.item_id = i.id), 0) AS on_hand,
      ROUND(COALESCE((SELECT SUM(t.quantity) FROM transactions t
        WHERE t.item_id = i.id AND t.type = 'out' AND t.reversed_at IS NULL
          AND t.timestamp >= datetime('now', '-90 days')), 0) / 90.0, 3) AS avg_daily
    FROM items i
    ORDER BY avg_daily DESC, i.name COLLATE NOCASE
    LIMIT 80
  `).all().map((row: any) => {
    const need = Math.max(0, Math.ceil(Number(row.avg_daily || 0) * horizon) + Number(row.min_stock || 0) - Number(row.on_hand || 0));
    return { ...row, suggest_qty: need, lead_time_days: lead, safety_days: safety };
  }).filter((row: any) => row.suggest_qty > 0 || Number(row.on_hand) <= Number(row.min_stock || 0));
}

export function catalogListCategories() {
  requireSession();
  if (!registry.hasPerm('items_view') && !registry.hasPerm('categories_edit') && !registry.hasPerm('items_edit')) {
    registry.requirePerm('items_view');
  }
  return getDb().prepare(`
    SELECT id, name, parent_id, sku_prefix, archived
    FROM categories
    ORDER BY name COLLATE NOCASE
  `).all();
}

export function catalogListLocations() {
  requireSession();
  if (!registry.hasPerm('inventory') && !registry.hasPerm('items_view') && !registry.hasPerm('items_edit')) {
    registry.requirePerm('inventory');
  }
  return getDb().prepare(`
    SELECT id, name, barcode, parent_id, location_type, capacity_qty
    FROM locations
    ORDER BY name COLLATE NOCASE
    LIMIT 500
  `).all();
}

function sanitizeItemPatch(patch: Record<string, unknown>) {
  const out: Record<string, unknown> = {};
  const rejected: string[] = [];
  for (const [k, v] of Object.entries(patch || {})) {
    if (!ITEM_ALLOW.has(k)) {
      rejected.push(k);
      continue;
    }
    if (k === 'barcodes') {
      if (v == null) {
        out.barcodes = [];
        continue;
      }
      const list = Array.isArray(v) ? v : String(v).split(/[,;\n]+/);
      out.barcodes = list.map((x) => String(x || '').trim()).filter(Boolean);
      continue;
    }
    if (k === 'custom_fields') {
      if (v && typeof v === 'object' && !Array.isArray(v)) out.custom_fields = v;
      else if (v != null) rejected.push('custom_fields');
      continue;
    }
    if (k === 'min_stock') {
      const n = Number(v);
      if (!Number.isFinite(n) || n < 0) rejected.push('min_stock');
      else out.min_stock = Math.floor(n);
      continue;
    }
    if (k === 'sale_price' || k === 'cost_price') {
      if (v == null || v === '') {
        out[k] = null;
        continue;
      }
      const n = Number(v);
      if (!Number.isFinite(n) || n < 0) rejected.push(k);
      else out[k] = Math.round(n * 100) / 100;
      continue;
    }
    if (v == null) {
      out[k] = null;
      continue;
    }
    out[k] = typeof v === 'string' ? v.trim() : v;
  }
  return { patch: out, rejected };
}

export function validateProposal(proposal: CatalogProposal) {
  requireSession();
  const db = getDb();
  const errors: string[] = [];
  const preview: any = { items: [], categories: [], moves: [] };

  for (const row of proposal?.items || []) {
    const op = String(row?.op || (row?.id ? 'update' : 'create')) as 'update' | 'create' | 'delete';
    if (op === 'create') {
      const { patch, rejected } = sanitizeItemPatch(row.patch || {});
      if (rejected.length) errors.push(`create: поля вне allowlist: ${rejected.join(', ')}`);
      if (!String(patch.name || '').trim()) errors.push('create: нужно name');
      if (patch.sku != null && String(patch.sku).trim()) {
        const sku = String(patch.sku).trim();
        const clash = db.prepare('SELECT id FROM items WHERE upper(trim(sku)) = upper(trim(?)) LIMIT 1').get(sku) as any;
        if (clash) errors.push(`create: артикул «${sku}» уже у #${clash.id}`);
      }
      preview.items.push({ op, patch });
      continue;
    }

    const id = Number(row?.id);
    if (!id) {
      errors.push('Элемент без id');
      continue;
    }
    const before = db.prepare(`
      SELECT id, name, sku, category, description, print_name, manufacturer, origin, supplier_sku, unit_id, min_stock, barcode, sale_price, cost_price
      FROM items WHERE id = ?
    `).get(id) as any;
    if (!before) {
      errors.push(`Товар #${id} не найден`);
      continue;
    }
    before.barcodes = barcodesForItem(id);
    before.photo_count = Number((db.prepare('SELECT COUNT(*) AS c FROM item_photos WHERE item_id = ?').get(id) as any)?.c || 0);
    if (op === 'delete') {
      preview.items.push({ op, id, before });
      continue;
    }
    const { patch, rejected } = sanitizeItemPatch(row.patch || {});
    if (rejected.length) errors.push(`#${id}: поля вне allowlist: ${rejected.join(', ')}`);
    if (!Object.keys(patch).length) {
      errors.push(`#${id}: пустой patch`);
      continue;
    }
    if (patch.sku != null && String(patch.sku).trim()) {
      const sku = String(patch.sku).trim();
      const clash = db.prepare('SELECT id FROM items WHERE upper(trim(sku)) = upper(trim(?)) AND id != ? LIMIT 1').get(sku, id) as any;
      if (clash) errors.push(`#${id}: артикул «${sku}» уже у #${clash.id}`);
    }
    if (patch.name != null && !String(patch.name).trim()) {
      errors.push(`#${id}: пустое название`);
    }
    preview.items.push({ op: 'update', id, before, patch });
  }

  for (const cat of proposal?.categories || []) {
    const op = cat?.op;
    const name = String(cat?.name || '').trim();
    if (!name) {
      errors.push('Категория без имени');
      continue;
    }
    if (op === 'create') {
      const exists = db.prepare('SELECT id FROM categories WHERE lower(name) = lower(?) LIMIT 1').get(name);
      if (exists) errors.push(`Категория «${name}» уже есть`);
      preview.categories.push({ op, name });
    } else if (op === 'rename') {
      const newName = String(cat?.newName || '').trim();
      if (!newName) errors.push(`Переименование «${name}»: нет newName`);
      const exists = db.prepare('SELECT id FROM categories WHERE lower(name) = lower(?) LIMIT 1').get(name);
      if (!exists) errors.push(`Категория «${name}» не найдена`);
      preview.categories.push({ op, name, newName });
    } else if (op === 'delete') {
      const exists = db.prepare('SELECT id FROM categories WHERE lower(name) = lower(?) LIMIT 1').get(name);
      if (!exists) errors.push(`Категория «${name}» не найдена`);
      const used = db.prepare('SELECT COUNT(*) AS c FROM items WHERE lower(category) = lower(?)').get(name) as any;
      if (Number(used?.c || 0) > 0) errors.push(`Категория «${name}» используется товарами`);
      preview.categories.push({ op, name });
    } else {
      errors.push(`Неизвестная операция категории: ${op}`);
    }
  }

  for (const mv of proposal?.moves || []) {
    const itemId = Number(mv?.item_id);
    const fromId = Number(mv?.from_location_id);
    const toId = Number(mv?.to_location_id);
    const qty = Number(mv?.quantity);
    if (!itemId || !fromId || !toId || !(qty > 0)) {
      errors.push('move: нужны item_id, from_location_id, to_location_id, quantity>0');
      continue;
    }
    if (fromId === toId) {
      errors.push('move: склады совпадают');
      continue;
    }
    const item = db.prepare('SELECT id, name FROM items WHERE id = ?').get(itemId);
    if (!item) errors.push(`move: товар #${itemId} не найден`);
    const fromLoc = db.prepare('SELECT id, name FROM locations WHERE id = ?').get(fromId);
    const toLoc = db.prepare('SELECT id, name FROM locations WHERE id = ?').get(toId);
    if (!fromLoc) errors.push(`move: склад #${fromId} не найден`);
    if (!toLoc) errors.push(`move: склад #${toId} не найден`);
    preview.moves.push({ item_id: itemId, from_location_id: fromId, to_location_id: toId, quantity: qty, item, fromLoc, toLoc });
  }

  preview.stock_ops = [];
  for (const op of proposal?.stock_ops || []) {
    const kind = String(op?.op || '');
    const itemId = Number(op?.item_id);
    const locationId = Number(op?.location_id);
    const qty = Number(op?.quantity);
    if (kind !== 'receive' && kind !== 'adjust') {
      errors.push('stock_ops: op должен быть receive|adjust');
      continue;
    }
    if (!itemId || !locationId || !Number.isFinite(qty) || qty === 0) {
      errors.push('stock_ops: нужны item_id, location_id, quantity≠0');
      continue;
    }
    const item = db.prepare('SELECT id, name FROM items WHERE id = ?').get(itemId);
    const loc = db.prepare('SELECT id, name FROM locations WHERE id = ?').get(locationId);
    if (!item) errors.push(`stock_ops: товар #${itemId} не найден`);
    if (!loc) errors.push(`stock_ops: склад #${locationId} не найден`);
    preview.stock_ops.push({
      op: kind,
      item_id: itemId,
      location_id: locationId,
      quantity: qty,
      note: op?.note ? String(op.note).slice(0, 200) : undefined,
      item,
      loc,
    });
  }

  return { ok: errors.length === 0, errors, preview };
}

export function applyProposal(
  proposal: CatalogProposal,
  opts: { confirmed?: boolean; confirmedStockWrites?: boolean } = {},
) {
  requireSession();
  if (!opts.confirmed) throw new Error('Нужно подтверждение: confirmed=true');

  const validated = validateProposal(proposal);
  if (!validated.ok) {
    throw new Error(validated.errors.join('; ') || 'Proposal невалиден');
  }

  const db = getDb();
  const applied = {
    items: 0,
    categories: 0,
    moves: 0,
    stock_ops: 0,
    created: [] as number[],
    deleted: [] as number[],
  };
  const hasItemWrites = (validated.preview.items || []).length > 0;
  const hasMoves = (validated.preview.moves || []).length > 0;
  const hasStockOps = (validated.preview.stock_ops || []).length > 0;
  if (hasStockOps && !opts.confirmedStockWrites) {
    throw new Error('Приёмка/инвентаризация требуют confirmedStockWrites=true');
  }
  if (hasItemWrites) registry.requirePerm('items_edit');
  if (hasMoves) registry.requirePerm('post_transfer');
  if (hasStockOps) registry.requirePerm('inventory');

  const run = db.transaction(() => {
    for (const cat of validated.preview.categories) {
      registry.requirePerm('categories_edit');
      if (cat.op === 'create') {
        db.prepare('INSERT INTO categories (name) VALUES (?)').run(cat.name);
        applied.categories += 1;
      } else if (cat.op === 'rename') {
        db.prepare('UPDATE categories SET name = ? WHERE lower(name) = lower(?)').run(cat.newName, cat.name);
        db.prepare('UPDATE items SET category = ? WHERE lower(category) = lower(?)').run(cat.newName, cat.name);
        applied.categories += 1;
      } else if (cat.op === 'delete') {
        db.prepare('DELETE FROM categories WHERE lower(name) = lower(?)').run(cat.name);
        applied.categories += 1;
      }
    }

    for (const row of validated.preview.items) {
      if (row.op === 'create') {
        const p = row.patch as Record<string, unknown>;
        const name = String(p.name || '').trim();
        const sku = p.sku != null ? (String(p.sku || '').trim() || null) : null;
        const category = p.category != null ? ensureCategoryName(db, String(p.category)) : null;
        const description = p.description != null ? (String(p.description || '').trim() || null) : null;
        const printName = p.print_name != null ? (String(p.print_name || '').trim() || null) : null;
        const manufacturer = p.manufacturer != null ? (String(p.manufacturer || '').trim() || null) : null;
        const origin = p.origin != null ? (String(p.origin || '').trim() || null) : null;
        const supplierSku = p.supplier_sku != null ? (String(p.supplier_sku || '').trim() || null) : null;
        const unitId = p.unit_symbol != null ? ensureUnitId(db, String(p.unit_symbol)) : null;
        const minStock = p.min_stock != null ? Number(p.min_stock) || 0 : 0;
        const salePrice = p.sale_price !== undefined ? (p.sale_price == null ? null : Number(p.sale_price)) : null;
        const costPrice = p.cost_price !== undefined ? (p.cost_price == null ? null : Number(p.cost_price)) : null;
        const r = db.prepare(`
          INSERT INTO items (name, sku, category, description, print_name, manufacturer, origin, supplier_sku, unit_id, min_stock, sale_price, cost_price)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `).run(name, sku, category, description, printName, manufacturer, origin, supplierSku, unitId, minStock, salePrice, costPrice);
        const newId = Number(r.lastInsertRowid);
        if (Array.isArray(p.barcodes)) syncItemBarcodes(newId, p.barcodes as string[]);
        if (p.custom_fields && typeof p.custom_fields === 'object') {
          saveItemCustomValues(newId, p.custom_fields as any);
        }
        applied.created.push(newId);
        applied.items += 1;
        continue;
      }
      if (row.op === 'delete') {
        registry.requirePerm('items_delete');
        db.prepare('DELETE FROM items WHERE id = ?').run(row.id);
        applied.deleted.push(Number(row.id));
        applied.items += 1;
        continue;
      }
      const before = db.prepare('SELECT * FROM items WHERE id = ?').get(row.id) as any;
      if (!before) continue;
      const p = row.patch as Record<string, unknown>;
      const name = p.name != null ? String(p.name).trim() : String(before.name || '');
      const sku = p.sku !== undefined ? (String(p.sku || '').trim() || null) : before.sku;
      const category = p.category !== undefined
        ? ensureCategoryName(db, p.category == null ? null : String(p.category))
        : before.category;
      const description = p.description !== undefined
        ? (String(p.description || '').trim() || null)
        : before.description;
      const printName = p.print_name !== undefined
        ? (String(p.print_name || '').trim() || null)
        : before.print_name;
      const manufacturer = p.manufacturer !== undefined
        ? (String(p.manufacturer || '').trim() || null)
        : before.manufacturer;
      const origin = p.origin !== undefined
        ? (String(p.origin || '').trim() || null)
        : before.origin;
      const supplierSku = p.supplier_sku !== undefined
        ? (String(p.supplier_sku || '').trim() || null)
        : before.supplier_sku;
      let unitId = before.unit_id;
      if (p.unit_symbol !== undefined) {
        unitId = ensureUnitId(db, p.unit_symbol == null ? null : String(p.unit_symbol)) ?? before.unit_id;
      }
      const minStock = p.min_stock !== undefined ? Number(p.min_stock) || 0 : before.min_stock;
      const salePrice = p.sale_price !== undefined
        ? (p.sale_price == null ? null : Number(p.sale_price))
        : before.sale_price;
      const costPrice = p.cost_price !== undefined
        ? (p.cost_price == null ? null : Number(p.cost_price))
        : before.cost_price;
      db.prepare(`
        UPDATE items SET
          name = ?, sku = ?, category = ?, description = ?, print_name = ?,
          manufacturer = ?, origin = ?, supplier_sku = ?, unit_id = ?, min_stock = ?,
          sale_price = ?, cost_price = ?
        WHERE id = ?
      `).run(name, sku, category, description, printName, manufacturer, origin, supplierSku, unitId, minStock, salePrice, costPrice, row.id);
      if (Array.isArray(p.barcodes)) syncItemBarcodes(Number(row.id), p.barcodes as string[]);
      if (p.custom_fields && typeof p.custom_fields === 'object') {
        saveItemCustomValues(Number(row.id), p.custom_fields as any);
      }
      applied.items += 1;
    }
  });

  run();

  // Stock moves use the same transfer path as the warehouse UI.
  if (hasMoves) {
    const { transferStockRustPreferred } = require('./stock') as typeof import('./stock');
    for (const mv of validated.preview.moves) {
      transferStockRustPreferred(
        Number(mv.item_id),
        Number(mv.from_location_id),
        Number(mv.to_location_id),
        Number(mv.quantity),
        'MEP',
        null,
      );
      applied.moves += 1;
    }
  }

  if (hasStockOps) {
    const stock = require('./stock') as typeof import('./stock');
    for (const op of validated.preview.stock_ops) {
      const itemId = Number(op.item_id);
      const locationId = Number(op.location_id);
      const qty = Number(op.quantity);
      if (op.op === 'receive') {
        const delta = Math.abs(qty);
        stock.addStockAtLocation(itemId, locationId, delta, 0);
        stock.insertLedger({
          item_id: itemId,
          location_id: locationId,
          type: 'in',
          quantity: delta,
          comment: op.note || 'MEP receive',
          source: 'MEP',
        });
      } else {
        // adjust: absolute target quantity at location
        stock.applyCountDeltaAtLocation({
          item_id: itemId,
          location_id: locationId,
          target_quantity: Math.max(0, qty),
          comment: op.note || 'MEP adjust',
          reason: 'mep_adjust',
          source: 'MEP',
          skip_serials: true,
        });
      }
      applied.stock_ops += 1;
    }
  }

  registry.logAudit('mep.applyProposal', {
    entity: 'catalog',
    detail: `items=${applied.items}; categories=${applied.categories}; moves=${applied.moves}; stock_ops=${applied.stock_ops}`,
  });
  return { ok: true, ...applied, preview: validated.preview };
}

export function proxyFetch(url: string, init: any = {}) {
  requireSession();
  const target = String(url || '').trim();
  if (!/^https?:\/\//i.test(target)) throw new Error('Разрешены только http(s) URL');
  const method = String(init?.method || 'GET').toUpperCase();
  const headers = init?.headers && typeof init.headers === 'object' ? init.headers : {};
  const body = init?.body != null ? String(init.body) : undefined;
  return net.fetch(target, { method, headers, body }).then(async (res) => {
    const text = await res.text();
    return {
      ok: res.ok,
      status: res.status,
      headers: Object.fromEntries(res.headers.entries()),
      body: text,
    };
  });
}

const THEME_ALIASES: Record<string, string> = {
  '1c-light': 'light',
  '1c-dark': 'dark',
  graphite: 'dark',
  aurora: 'dark',
  base: 'light',
  blue: 'light',
  'blue-light': 'light',
  'blue-dark': 'dark',
};

const THEME_TOKENS: Record<string, Record<string, string>> = {
  light: {
    primary: '#ffd83d',
    primaryDark: '#9a7b00',
    surface: '#f5f5f0',
    surfaceMuted: '#ecece4',
    border: '#cfcfc4',
    text: '#2a2a2a',
    muted: '#5a5a52',
    bg: '#e8e8e0',
    titlebarBg: '#ffd83d',
    radius: '2px',
    font: 'Roboto, "Segoe UI", Arial, sans-serif',
    controlHeight: '32px',
  },
  dark: {
    primary: '#e6c200',
    primaryDark: '#ffd83d',
    surface: '#2b2b28',
    surfaceMuted: '#353530',
    border: '#4a4a42',
    text: '#f0f0e8',
    muted: '#b8b8a8',
    bg: '#22221e',
    titlebarBg: '#3a3a30',
    radius: '2px',
    font: 'Roboto, "Segoe UI", Arial, sans-serif',
    controlHeight: '32px',
  },
  oled: {
    primary: '#ffd83d',
    primaryDark: '#e6c200',
    surface: '#000000',
    surfaceMuted: '#0a0a0a',
    border: '#222218',
    text: '#f0f0e8',
    muted: '#a8a898',
    bg: '#000000',
    titlebarBg: '#000000',
    radius: '2px',
    font: 'Roboto, "Segoe UI", Arial, sans-serif',
    controlHeight: '32px',
  },
};

function normalizeHostTheme(raw: string | null | undefined) {
  const value = String(raw || '').trim();
  const mapped = THEME_ALIASES[value] || value;
  return ['auto', 'light', 'dark', 'oled'].includes(mapped) ? mapped : 'dark';
}

function resolveHostTheme(theme: string) {
  const id = normalizeHostTheme(theme);
  if (id !== 'auto') return id;
  try {
    const { nativeTheme } = require('electron') as typeof import('electron');
    return nativeTheme.shouldUseDarkColors ? 'dark' : 'light';
  } catch {
    return 'dark';
  }
}

function broadcastSetting(key: string, value: string) {
  try {
    const { webContents } = require('electron') as typeof import('electron');
    for (const wc of webContents.getAllWebContents()) {
      if (wc.isDestroyed()) continue;
      try { wc.send('settings:changed', { key, value: String(value) }); } catch { /* ignore */ }
    }
  } catch { /* ignore */ }
}

export function getThemeTokens() {
  requireSession();
  const theme = normalizeHostTheme(readMeta('setting:theme', 'dark') || 'dark');
  const resolved = resolveHostTheme(theme);
  return {
    theme,
    resolved,
    locale: readMeta('setting:ui.locale', readMeta('setting:locale', 'ru') || 'ru') || 'ru',
    tokens: THEME_TOKENS[resolved] || THEME_TOKENS.dark,
  };
}

export function setHostTheme(theme: string) {
  requireSession();
  const next = normalizeHostTheme(theme);
  writeMeta('setting:theme', next);
  broadcastSetting('theme', next);
  const payload = getThemeTokens();
  try {
    const { BrowserWindow } = require('electron') as typeof import('electron');
    const { titleBarOverlayOptions, titleBarWindowBackground } = require('./titlebarTheme') as typeof import('./titlebarTheme');
    const resolved = String(payload.resolved || 'dark');
    for (const win of BrowserWindow.getAllWindows()) {
      if (win.isDestroyed()) continue;
      try {
        win.setTitleBarOverlay(titleBarOverlayOptions(resolved));
        win.setBackgroundColor(titleBarWindowBackground(resolved));
      } catch { /* ignore */ }
    }
  } catch { /* ignore */ }
  return payload;
}

export function getHostLocale() {
  requireSession();
  const locale = String(readMeta('setting:ui.locale', readMeta('setting:locale', 'ru') || 'ru') || 'ru');
  return locale === 'en' ? 'en' : 'ru';
}

export function setHostLocale(locale: string) {
  requireSession();
  const next = String(locale || '').toLowerCase() === 'en' ? 'en' : 'ru';
  writeMeta('setting:locale', next);
  writeMeta('setting:ui.locale', next);
  broadcastSetting('locale', next);
  return { locale: next };
}

export function pluginSettingKey(pluginId: string, key: string) {
  return `setting:mep.${pluginId}.${key}`;
}

export function getPluginSetting(pluginId: string, key: string, fallback = '') {
  requireSession();
  return readMeta(pluginSettingKey(pluginId, key), fallback);
}

export function setPluginSetting(pluginId: string, key: string, value: string) {
  requireSession();
  writeMeta(pluginSettingKey(pluginId, key), String(value ?? ''));
  return { ok: true };
}
