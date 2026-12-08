import { getDb } from './database';

export function listItemAnalogs(itemId: number) {
  return getDb().prepare(`
    SELECT a.analog_item_id AS id, a.note, i.name, i.sku, i.barcode, i.item_type,
      COALESCE((SELECT SUM(inv.quantity) FROM inventory inv WHERE inv.item_id = i.id), 0) AS on_hand
    FROM item_analogs a
    JOIN items i ON i.id = a.analog_item_id
    WHERE a.item_id = ?
    ORDER BY i.name
  `).all(Number(itemId)) as any[];
}

export function addItemAnalog(itemId: number, analogItemId: number, note?: string | null) {
  const a = Number(itemId);
  const b = Number(analogItemId);
  if (!a || !b || a === b) throw new Error('Выберите другой товар как аналог');
  const left = getDb().prepare('SELECT id FROM items WHERE id = ?').get(a);
  const right = getDb().prepare('SELECT id FROM items WHERE id = ?').get(b);
  if (!left || !right) throw new Error('Товар не найден');
  const insert = getDb().prepare(`INSERT OR IGNORE INTO item_analogs (item_id, analog_item_id, note) VALUES (?, ?, ?)`);
  const tx = getDb().transaction(() => {
    insert.run(a, b, note || null);
    insert.run(b, a, note || null);
  });
  tx();
  return listItemAnalogs(a);
}

export function removeItemAnalog(itemId: number, analogItemId: number) {
  const a = Number(itemId);
  const b = Number(analogItemId);
  const tx = getDb().transaction(() => {
    getDb().prepare('DELETE FROM item_analogs WHERE item_id = ? AND analog_item_id = ?').run(a, b);
    getDb().prepare('DELETE FROM item_analogs WHERE item_id = ? AND analog_item_id = ?').run(b, a);
  });
  tx();
  return listItemAnalogs(a);
}

export function listItemCharacteristics(itemId: number) {
  return getDb().prepare(`
    SELECT id, item_id, name, value, sort_order
    FROM item_characteristics
    WHERE item_id = ?
    ORDER BY sort_order, name COLLATE NOCASE
  `).all(Number(itemId)) as any[];
}

export function upsertItemCharacteristic(itemId: number, name: string, value: string) {
  const id = Number(itemId);
  const key = String(name || '').trim();
  const val = String(value ?? '').trim();
  if (!id) throw new Error('Товар не найден');
  if (!key) throw new Error('Укажите название характеристики');
  if (key.length > 80) throw new Error('Название характеристики слишком длинное');
  if (val.length > 500) throw new Error('Значение характеристики слишком длинное');
  const item = getDb().prepare('SELECT id FROM items WHERE id = ?').get(id);
  if (!item) throw new Error('Товар не найден');
  const maxOrder = (getDb().prepare('SELECT COALESCE(MAX(sort_order), 0) AS m FROM item_characteristics WHERE item_id = ?').get(id) as any)?.m || 0;
  getDb().prepare(`
    INSERT INTO item_characteristics (item_id, name, value, sort_order)
    VALUES (?, ?, ?, ?)
    ON CONFLICT(item_id, name) DO UPDATE SET value = excluded.value
  `).run(id, key, val, maxOrder + 1);
  return listItemCharacteristics(id);
}

export function removeItemCharacteristic(itemId: number, characteristicId: number) {
  const id = Number(itemId);
  getDb().prepare('DELETE FROM item_characteristics WHERE id = ? AND item_id = ?').run(Number(characteristicId), id);
  return listItemCharacteristics(id);
}

export function listCharacteristicNameHints(limit = 40) {
  return (getDb().prepare(`
    SELECT name, COUNT(*) AS uses
    FROM item_characteristics
    GROUP BY name
    ORDER BY uses DESC, name COLLATE NOCASE
    LIMIT ?
  `).all(Math.max(1, Number(limit) || 40)) as any[]).map((row) => String(row.name));
}

export function nextCatalogCode(source: 'categories' | 'items' | 'suppliers' | 'locations' = 'categories'): string {
  const map: Record<string, { table: string; column: string }> = {
    categories: { table: 'categories', column: 'code' },
    items: { table: 'items', column: 'sku' },
    suppliers: { table: 'suppliers', column: 'code' },
    locations: { table: 'locations', column: 'code' },
  };
  const conf = map[source] || map.categories;
  const hasTable = Boolean(
    (getDb().prepare(`SELECT 1 AS ok FROM sqlite_master WHERE type = 'table' AND name = ?`).get(conf.table) as any)?.ok,
  );
  if (!hasTable) return '00-000001';
  const cols = new Set((getDb().prepare(`PRAGMA table_info(${conf.table})`).all() as Array<{ name: string }>).map((c) => c.name));
  if (!cols.has(conf.column)) return '00-000001';
  const rows = getDb().prepare(
    `SELECT ${conf.column} AS code FROM ${conf.table}
     WHERE ${conf.column} IS NOT NULL AND TRIM(${conf.column}) != ''`,
  ).all() as Array<{ code: string }>;
  let max = 0;
  for (const row of rows) {
    const m = String(row.code || '').trim().match(/^(\d{2})-(\d+)$/);
    if (m) max = Math.max(max, parseInt(m[2], 10));
  }
  return `00-${String(max + 1).padStart(6, '0')}`;
}

export function listItemVariants(parentId: number) {
  return getDb().prepare(`
    SELECT i.id, i.name, i.sku, i.barcode, i.variant_label, i.sale_price, i.cost_price, i.parent_item_id,
      COALESCE((SELECT SUM(inv.quantity) FROM inventory inv WHERE inv.item_id = i.id), 0) AS on_hand
    FROM items i
    WHERE i.parent_item_id = ?
    ORDER BY i.variant_label COLLATE NOCASE, i.name
  `).all(Number(parentId)) as any[];
}

export function createItemVariant(parentId: number, data: {
  variant_label: string;
  sku?: string | null;
  barcode?: string | null;
  sale_price?: number | null;
  cost_price?: number | null;
}) {
  const parent = getDb().prepare('SELECT * FROM items WHERE id = ?').get(Number(parentId)) as any;
  if (!parent) throw new Error('Родительский товар не найден');
  if (parent.parent_item_id) throw new Error('Нельзя создать вариант от другого варианта — выберите карточку-родителя');
  const label = String(data.variant_label || '').trim();
  if (!label) throw new Error('Укажите название варианта (цвет, размер, исполнение…)');
  if (label.length > 80) throw new Error('Название варианта слишком длинное');

  const dup = getDb().prepare(`
    SELECT id FROM items WHERE parent_item_id = ? AND lower(trim(variant_label)) = lower(trim(?)) LIMIT 1
  `).get(parent.id, label) as any;
  if (dup) throw new Error(`Вариант «${label}» уже есть у этого товара`);

  let sku = String(data.sku || '').trim();
  if (!sku) {
    const base = String(parent.sku || '').trim() || nextCatalogCode('items');
    const suffix = label
      .toUpperCase()
      .replace(/[^A-ZА-ЯЁ0-9]+/gi, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 12) || 'VAR';
    sku = `${base}-${suffix}`;
    let n = 2;
    while (getDb().prepare('SELECT 1 FROM items WHERE upper(trim(sku)) = upper(trim(?)) LIMIT 1').get(sku)) {
      sku = `${base}-${suffix}-${n}`;
      n += 1;
      if (n > 99) {
        sku = nextCatalogCode('items');
        break;
      }
    }
  } else if (getDb().prepare('SELECT 1 FROM items WHERE upper(trim(sku)) = upper(trim(?)) LIMIT 1').get(sku)) {
    throw new Error(`Артикул «${sku}» уже используется`);
  }

  const barcode = String(data.barcode || '').trim() || null;
  if (barcode) assertBarcodesAvailable([barcode]);

  const name = `${parent.name} · ${label}`;
  const sale = data.sale_price !== undefined && data.sale_price !== null && data.sale_price !== ('' as any)
    ? Number(data.sale_price)
    : parent.sale_price;
  const cost = data.cost_price !== undefined && data.cost_price !== null && data.cost_price !== ('' as any)
    ? Number(data.cost_price)
    : parent.cost_price;

  const result = getDb().prepare(`
    INSERT INTO items (
      barcode, name, sku, category, min_stock, max_stock, reorder_point, description, print_name, unit_id,
      sale_price, cost_price, origin, manufacturer, brand, package_qty, price_basis, weight_g, storage_note,
      supplier_sku, purchase_url, lead_time_days, moq, pack_multiple, item_type, track_lots, track_serials, lot_policy,
      parent_item_id, variant_label
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    barcode,
    name,
    sku,
    parent.category,
    parent.min_stock || 0,
    parent.max_stock != null ? Number(parent.max_stock) : null,
    parent.reorder_point != null ? Number(parent.reorder_point) : null,
    parent.description,
    parent.print_name ? `${parent.print_name} · ${label}` : name,
    parent.unit_id,
    sale != null && Number.isFinite(Number(sale)) ? Number(sale) : null,
    cost != null && Number.isFinite(Number(cost)) ? Number(cost) : null,
    parent.origin,
    parent.manufacturer,
    parent.brand,
    parent.package_qty,
    parent.price_basis || 'unit',
    parent.weight_g,
    parent.storage_note,
    parent.supplier_sku,
    parent.purchase_url,
    parent.lead_time_days,
    parent.moq,
    parent.pack_multiple,
    parent.item_type || 'product',
    Number(parent.track_lots) ? 1 : 0,
    Number(parent.track_serials) ? 1 : 0,
    parent.lot_policy || 'fifo',
    parent.id,
    label,
  );
  const id = Number(result.lastInsertRowid);
  if (barcode) syncItemBarcodes(id, [barcode]);
  return getDb().prepare('SELECT * FROM items WHERE id = ?').get(id) as any;
}

export function normalizeBarcodes(data: any): string[] {
  const primary = String(data?.barcode || '').trim();
  const extra = Array.isArray(data?.barcodes) ? data.barcodes : [];
  const all = [primary, ...extra].map((value) => String(value || '').trim()).filter(Boolean);
  return [...new Set(all)];
}

/** Strip label prefixes like `#70#` and whitespace so scan ↔ storage can match. */
export function barcodeCore(raw: string): string {
  return String(raw || '')
    .trim()
    .replace(/^#\d+#/i, '')
    .replace(/[\s-]+/g, '')
    .toUpperCase();
}

export function barcodeCandidates(raw: string): string[] {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return [];
  const out = new Set<string>([trimmed]);
  const core = barcodeCore(trimmed);
  if (core) out.add(core);
  if (/^\d+$/.test(core)) {
    const noLead = core.replace(/^0+/, '') || '0';
    out.add(noLead);
    if (core.length === 12) out.add(`0${core}`);
    if (core.length === 13 && core.startsWith('0')) out.add(core.slice(1));
  }
  return [...out];
}

export function expandBarcodesForStorage(codes: string[]): string[] {
  const out: string[] = [];
  for (const code of codes) {
    const trimmed = String(code || '').trim();
    if (!trimmed) continue;
    out.push(trimmed);
    const stripped = trimmed.replace(/^#\d+#/i, '').trim();
    if (stripped && stripped !== trimmed) out.push(stripped);
  }
  return [...new Set(out)];
}

export function findItemIdByBarcode(raw: string): number | null {
  const db = getDb();
  const candidates = barcodeCandidates(raw);
  if (!candidates.length) return null;

  const placeholders = candidates.map(() => '?').join(',');
  const exact = db.prepare(`
    SELECT id FROM (
      SELECT id FROM items WHERE barcode IN (${placeholders})
      UNION
      SELECT item_id AS id FROM item_barcodes WHERE barcode IN (${placeholders})
    ) LIMIT 1
  `).get(...candidates, ...candidates) as { id?: number } | undefined;
  if (exact?.id) return Number(exact.id);

  const core = barcodeCore(raw);
  if (core.length < 6) return null;

  const soft = db.prepare(`
    SELECT i.id FROM items i
    WHERE IFNULL(i.barcode, '') LIKE '%' || ?
       OR EXISTS (
         SELECT 1 FROM item_barcodes b
         WHERE b.item_id = i.id AND b.barcode LIKE '%' || ?
       )
    LIMIT 40
  `).all(core, core) as Array<{ id: number }>;

  for (const row of soft) {
    const primary = (db.prepare('SELECT barcode FROM items WHERE id = ?').get(row.id) as { barcode?: string } | undefined)?.barcode;
    const codes = [primary, ...barcodesForItem(row.id)].filter(Boolean) as string[];
    if (codes.some((code) => barcodeCore(code) === core || barcodeCandidates(code).some((c) => candidates.includes(c)))) {
      return Number(row.id);
    }
  }
  return null;
}

export function findLocationIdByBarcode(raw: string): number | null {
  const db = getDb();
  const candidates = barcodeCandidates(raw);
  if (!candidates.length) return null;
  const placeholders = candidates.map(() => '?').join(',');
  const exact = db.prepare(`SELECT id FROM locations WHERE barcode IN (${placeholders}) LIMIT 1`).get(...candidates) as { id?: number } | undefined;
  if (exact?.id) return Number(exact.id);

  const core = barcodeCore(raw);
  if (core.length < 4) return null;
  const soft = db.prepare(`SELECT id, barcode FROM locations WHERE IFNULL(barcode, '') LIKE '%' || ? LIMIT 20`).all(core) as Array<{ id: number; barcode: string }>;
  const hit = soft.find((row) => barcodeCore(row.barcode) === core);
  return hit ? Number(hit.id) : null;
}

export function assertBarcodesAvailable(codes: string[], itemId?: number, locationId?: number) {
  for (const code of codes) {
    const itemHit = getDb().prepare('SELECT id FROM items WHERE barcode = ? AND id != ?').get(code, itemId || 0) as any;
    const extraHit = getDb().prepare('SELECT item_id FROM item_barcodes WHERE barcode = ? AND item_id != ?').get(code, itemId || 0) as any;
    const locationHit = getDb().prepare('SELECT id FROM locations WHERE barcode = ? AND id != ?').get(code, locationId || 0) as any;
    if (itemHit || extraHit) throw new Error(`Штрихкод «${code}» уже привязан к другому товару`);
    if (locationHit) throw new Error(`Штрихкод «${code}» уже используется ячейкой хранения`);
  }
}

export function syncItemBarcodes(itemId: number, codes: string[]) {
  const barcodes = expandBarcodesForStorage(codes);
  assertBarcodesAvailable(barcodes, itemId);
  getDb().prepare('DELETE FROM item_barcodes WHERE item_id = ?').run(itemId);
  if (!barcodes.length) {
    getDb().prepare('UPDATE items SET barcode = NULL WHERE id = ?').run(itemId);
    return [];
  }
  const insert = getDb().prepare('INSERT INTO item_barcodes (item_id, barcode, is_primary) VALUES (?, ?, ?)');
  barcodes.forEach((code, index) => insert.run(itemId, code, index === 0 ? 1 : 0));
  getDb().prepare('UPDATE items SET barcode = ? WHERE id = ?').run(barcodes[0], itemId);
  return barcodes;
}

export function barcodesForItem(itemId: number): string[] {
  const rows = getDb().prepare('SELECT barcode FROM item_barcodes WHERE item_id = ? ORDER BY is_primary DESC, id').all(itemId) as any[];
  return rows.map((row) => row.barcode);
}

export function attachBarcodes<T extends { id: number; barcode?: string; barcodes_raw?: string }>(row: T) {
  const barcodes = row.barcodes_raw
    ? String(row.barcodes_raw).split('|||').filter(Boolean)
    : barcodesForItem(row.id);
  return { ...row, barcodes: barcodes.length ? barcodes : [row.barcode].filter(Boolean) };
}
