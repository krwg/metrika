import { getDb } from './database';
import { nextCatalogCode } from './catalogExtras';
import { rustKitComponentDemandQty, rustResolveKitBomLines } from './nativeCore';
import { normalizeQty } from './stock';
import { moneyQty, roundMoney, toPackagePrice, toUnitPrice } from './pricing';

function nextBomVersionCode(kitItemId: number) {
  const rows = getDb().prepare('SELECT code FROM item_bom_versions WHERE kit_item_id = ?').all(Number(kitItemId)) as any[];
  let max = 0;
  for (const row of rows) {
    const m = String(row.code || '').match(/^(\d+)/);
    if (m) max = Math.max(max, Number(m[1]));
  }
  return `${max + 1}.0`;
}

export function ensureDefaultBomVersion(kitItemId: number): number {
  const kitId = Number(kitItemId);
  if (!kitId) throw new Error('Комплект не указан');
  const existing = getDb().prepare(`
    SELECT id FROM item_bom_versions
    WHERE kit_item_id = ? AND is_default = 1 AND is_active = 1
    ORDER BY id LIMIT 1
  `).get(kitId) as any;
  if (existing) return Number(existing.id);
  const any = getDb().prepare(`
    SELECT id FROM item_bom_versions WHERE kit_item_id = ? AND is_active = 1 ORDER BY id LIMIT 1
  `).get(kitId) as any;
  if (any) {
    getDb().prepare('UPDATE item_bom_versions SET is_default = CASE WHEN id = ? THEN 1 ELSE 0 END WHERE kit_item_id = ?')
      .run(Number(any.id), kitId);
    return Number(any.id);
  }
  const result = getDb().prepare(`
    INSERT INTO item_bom_versions (kit_item_id, code, name, is_default, is_active)
    VALUES (?, '1.0', 'Базовая', 1, 1)
  `).run(kitId);
  return Number(result.lastInsertRowid);
}

export function listBomVersions(kitItemId: number) {
  ensureDefaultBomVersion(Number(kitItemId));
  return getDb().prepare(`
    SELECT v.*,
      (SELECT COUNT(*) FROM item_kit_components c WHERE c.bom_version_id = v.id) AS component_count,
      (SELECT COALESCE(SUM(t.norm_minutes), 0) FROM item_tech_operations t
        WHERE t.kit_item_id = v.kit_item_id AND (t.bom_version_id = v.id OR t.bom_version_id IS NULL)) AS norm_minutes_total
    FROM item_bom_versions v
    WHERE v.kit_item_id = ?
    ORDER BY v.is_default DESC, v.id
  `).all(Number(kitItemId)) as any[];
}

export function saveBomVersion(data: {
  id?: number;
  kit_item_id: number;
  code?: string;
  name?: string;
  note?: string | null;
  is_default?: boolean;
  is_active?: boolean;
}) {
  const kitId = Number(data.kit_item_id);
  if (!kitId) throw new Error('Комплект не указан');
  const id = data.id ? Number(data.id) : 0;
  if (id) {
    const code = data.code !== undefined ? String(data.code || '').trim() : undefined;
    if (code !== undefined && !code) throw new Error('Укажите код версии');
    getDb().prepare(`
      UPDATE item_bom_versions SET
        code = COALESCE(?, code),
        name = COALESCE(?, name),
        note = CASE WHEN ? THEN ? ELSE note END,
        is_active = COALESCE(?, is_active)
      WHERE id = ? AND kit_item_id = ?
    `).run(
      code ?? null,
      data.name !== undefined ? (String(data.name || '').trim() || null) : null,
      data.note !== undefined ? 1 : 0,
      data.note !== undefined ? (String(data.note || '').trim() || null) : null,
      data.is_active === undefined ? null : (data.is_active ? 1 : 0),
      id, kitId,
    );
    if (data.is_default) {
      getDb().prepare('UPDATE item_bom_versions SET is_default = CASE WHEN id = ? THEN 1 ELSE 0 END WHERE kit_item_id = ?')
        .run(id, kitId);
    }
    return listBomVersions(kitId).find((v) => Number(v.id) === id);
  }
  const code = String(data.code || '').trim() || nextBomVersionCode(kitId);
  const result = getDb().prepare(`
    INSERT INTO item_bom_versions (kit_item_id, code, name, is_default, is_active, note)
    VALUES (?, ?, ?, 0, 1, ?)
  `).run(kitId, code, String(data.name || '').trim() || code, String(data.note || '').trim() || null);
  const newId = Number(result.lastInsertRowid);
  if (data.is_default !== false && !getDb().prepare('SELECT id FROM item_bom_versions WHERE kit_item_id = ? AND is_default = 1').get(kitId)) {
    getDb().prepare('UPDATE item_bom_versions SET is_default = 1 WHERE id = ?').run(newId);
  }
  return listBomVersions(kitId).find((v) => Number(v.id) === newId);
}

export function setDefaultBomVersion(kitItemId: number, versionId: number) {
  const kitId = Number(kitItemId);
  const vid = Number(versionId);
  const row = getDb().prepare('SELECT id FROM item_bom_versions WHERE id = ? AND kit_item_id = ?').get(vid, kitId);
  if (!row) throw new Error('Версия не найдена');
  getDb().prepare('UPDATE item_bom_versions SET is_default = CASE WHEN id = ? THEN 1 ELSE 0 END WHERE kit_item_id = ?')
    .run(vid, kitId);
  return listBomVersions(kitId);
}

export function copyBomVersion(kitItemId: number, fromVersionId: number, code?: string, name?: string) {
  const kitId = Number(kitItemId);
  const fromId = Number(fromVersionId);
  const src = getDb().prepare('SELECT * FROM item_bom_versions WHERE id = ? AND kit_item_id = ?').get(fromId, kitId) as any;
  if (!src) throw new Error('Исходная версия не найдена');
  const created = saveBomVersion({
    kit_item_id: kitId,
    code: code || nextBomVersionCode(kitId),
    name: name || `${src.name || src.code} (копия)`,
    is_default: false,
  });
  const toId = Number(created?.id);
  getDb().prepare(`
    INSERT INTO item_kit_components (kit_item_id, bom_version_id, component_item_id, quantity, scrap_pct, note)
    SELECT kit_item_id, ?, component_item_id, quantity, scrap_pct, note
    FROM item_kit_components WHERE kit_item_id = ? AND bom_version_id = ?
  `).run(toId, kitId, fromId);
  getDb().prepare(`
    INSERT INTO item_kit_alternatives (kit_item_id, bom_version_id, component_item_id, alt_item_id, priority, quantity_factor, note)
    SELECT kit_item_id, ?, component_item_id, alt_item_id, priority, quantity_factor, note
    FROM item_kit_alternatives WHERE kit_item_id = ? AND bom_version_id = ?
  `).run(toId, kitId, fromId);
  getDb().prepare(`
    INSERT INTO item_tech_operations (kit_item_id, bom_version_id, sort_order, title, norm_minutes, workplace, note)
    SELECT kit_item_id, ?, sort_order, title, norm_minutes, workplace, note
    FROM item_tech_operations WHERE kit_item_id = ? AND (bom_version_id = ? OR bom_version_id IS NULL)
  `).run(toId, kitId, fromId);
  return created;
}

export function deleteBomVersion(kitItemId: number, versionId: number) {
  const kitId = Number(kitItemId);
  const vid = Number(versionId);
  const row = getDb().prepare('SELECT * FROM item_bom_versions WHERE id = ? AND kit_item_id = ?').get(vid, kitId) as any;
  if (!row) throw new Error('Версия не найдена');
  const count = Number((getDb().prepare('SELECT COUNT(*) AS c FROM item_bom_versions WHERE kit_item_id = ?').get(kitId) as any)?.c || 0);
  if (count <= 1) throw new Error('Нельзя удалить единственную версию спецификации');
  getDb().prepare('DELETE FROM item_kit_alternatives WHERE bom_version_id = ?').run(vid);
  getDb().prepare('DELETE FROM item_kit_components WHERE bom_version_id = ?').run(vid);
  getDb().prepare('DELETE FROM item_tech_operations WHERE bom_version_id = ?').run(vid);
  getDb().prepare('DELETE FROM item_bom_versions WHERE id = ?').run(vid);
  if (row.is_default) ensureDefaultBomVersion(kitId);
  return listBomVersions(kitId);
}

export function listKitAlternatives(kitItemId: number, componentItemId?: number, bomVersionId?: number | null) {
  const kitId = Number(kitItemId);
  const versionId = bomVersionId != null ? Number(bomVersionId) : ensureDefaultBomVersion(kitId);
  const compId = componentItemId != null ? Number(componentItemId) : null;
  const sql = compId
    ? `SELECT a.component_item_id, a.alt_item_id AS id, a.priority, a.quantity_factor, a.note, a.bom_version_id,
         i.name, i.sku, i.barcode, i.item_type,
         COALESCE((SELECT SUM(inv.quantity) FROM inventory inv WHERE inv.item_id = i.id), 0) AS on_hand
       FROM item_kit_alternatives a
       JOIN items i ON i.id = a.alt_item_id
       WHERE a.kit_item_id = ? AND a.bom_version_id = ? AND a.component_item_id = ?
       ORDER BY a.priority, i.name COLLATE NOCASE`
    : `SELECT a.component_item_id, a.alt_item_id AS id, a.priority, a.quantity_factor, a.note, a.bom_version_id,
         i.name, i.sku, i.barcode, i.item_type,
         COALESCE((SELECT SUM(inv.quantity) FROM inventory inv WHERE inv.item_id = i.id), 0) AS on_hand
       FROM item_kit_alternatives a
       JOIN items i ON i.id = a.alt_item_id
       WHERE a.kit_item_id = ? AND a.bom_version_id = ?
       ORDER BY a.component_item_id, a.priority, i.name COLLATE NOCASE`;
  return (compId
    ? getDb().prepare(sql).all(kitId, versionId, compId)
    : getDb().prepare(sql).all(kitId, versionId)) as any[];
}

export function kitComponentDemandQty(quantity: number, scrapPct = 0, factor = 1) {
  const rust = rustKitComponentDemandQty(Number(quantity) || 0, Number(scrapPct) || 0, Number(factor) || 1);
  if (rust != null) return rust;
  const base = Math.max(0, Number(quantity) || 0);
  const scrap = Math.max(0, Math.min(100, Number(scrapPct) || 0));
  const mult = Math.max(0.0001, Number(factor) || 1);
  return normalizeQty(base * (1 + scrap / 100) * mult, 6);
}

export function listKitComponents(kitItemId: number, bomVersionId?: number | null) {
  const kitId = Number(kitItemId);
  const versionId = bomVersionId != null ? Number(bomVersionId) : ensureDefaultBomVersion(kitId);
  const rows = getDb().prepare(`
    SELECT k.component_item_id AS id, k.quantity,
      COALESCE(k.scrap_pct, 0) AS scrap_pct,
      k.note, k.bom_version_id,
      i.name, i.sku, i.barcode, i.item_type,
      COALESCE((SELECT SUM(inv.quantity) FROM inventory inv WHERE inv.item_id = i.id), 0) AS on_hand
    FROM item_kit_components k
    JOIN items i ON i.id = k.component_item_id
    WHERE k.kit_item_id = ? AND k.bom_version_id = ?
    ORDER BY i.name COLLATE NOCASE
  `).all(kitId, versionId) as any[];
  const alts = listKitAlternatives(kitId, undefined, versionId);
  const byComp = new Map<number, any[]>();
  for (const alt of alts) {
    const key = Number(alt.component_item_id);
    if (!byComp.has(key)) byComp.set(key, []);
    byComp.get(key)!.push(alt);
  }
  return rows.map((row) => ({
    ...row,
    bom_version_id: versionId,
    demand_qty: kitComponentDemandQty(row.quantity, row.scrap_pct, 1),
    alternatives: byComp.get(Number(row.id)) || [],
  }));
}

export function isBomItemType(type: any): boolean {
  return ['pack', 'set', 'kit'].includes(String(type || ''));
}

export function listItemParentKits(componentItemId: number) {
  return getDb().prepare(`
    SELECT k.kit_item_id AS id, k.quantity,
      i.name, i.sku, i.barcode, i.item_type, i.sale_price, i.cost_price,
      COALESCE((SELECT SUM(inv.quantity) FROM inventory inv WHERE inv.item_id = i.id), 0) AS on_hand
    FROM item_kit_components k
    JOIN items i ON i.id = k.kit_item_id
    WHERE k.component_item_id = ?
    ORDER BY i.name COLLATE NOCASE
  `).all(Number(componentItemId)) as any[];
}

export function upsertKitComponent(
  kitItemId: number,
  componentItemId: number,
  quantity: number,
  opts: { scrap_pct?: number; note?: string | null; bom_version_id?: number | null } = {},
) {
  const kitId = Number(kitItemId);
  const compId = Number(componentItemId);
  const versionId = opts.bom_version_id != null ? Number(opts.bom_version_id) : ensureDefaultBomVersion(kitId);
  const qty = normalizeQty(quantity, 3);
  if (!(qty > 0)) throw new Error('Количество компонента должно быть больше 0');
  if (!kitId || !compId || kitId === compId) throw new Error('Выберите другой товар как компонент');
  const kit = getDb().prepare('SELECT id, item_type FROM items WHERE id = ?').get(kitId) as any;
  const comp = getDb().prepare('SELECT id, item_type FROM items WHERE id = ?').get(compId) as any;
  if (!kit || !comp) throw new Error('Товар не найден');
  if (String(comp.item_type || 'product') === 'service') throw new Error('Услугу нельзя включить в состав');
  if (isBomItemType(comp.item_type)) throw new Error('Нельзя вложить упаковку/набор/комплект в другой состав — сначала разберите его');
  const reverse = getDb().prepare(
    'SELECT 1 FROM item_kit_components WHERE kit_item_id = ? AND component_item_id = ?',
  ).get(compId, kitId);
  if (reverse) throw new Error('Циклический состав: этот товар уже содержит текущий комплект');
  const existing = getDb().prepare(
    'SELECT scrap_pct, note FROM item_kit_components WHERE kit_item_id = ? AND bom_version_id = ? AND component_item_id = ?',
  ).get(kitId, versionId, compId) as any;
  const scrap = opts.scrap_pct !== undefined
    ? Math.max(0, Math.min(100, Number(opts.scrap_pct) || 0))
    : Math.max(0, Number(existing?.scrap_pct) || 0);
  const note = opts.note !== undefined
    ? (String(opts.note || '').trim() || null)
    : (existing?.note ?? null);
  getDb().prepare(`
    INSERT INTO item_kit_components (kit_item_id, bom_version_id, component_item_id, quantity, scrap_pct, note)
    VALUES (?, ?, ?, ?, ?, ?)
    ON CONFLICT(kit_item_id, bom_version_id, component_item_id) DO UPDATE SET
      quantity = excluded.quantity,
      scrap_pct = excluded.scrap_pct,
      note = excluded.note
  `).run(kitId, versionId, compId, qty, scrap, note);
  if (!isBomItemType(kit.item_type)) {
    getDb().prepare(`UPDATE items SET item_type = 'pack' WHERE id = ?`).run(kitId);
  }
  return listKitComponents(kitId, versionId);
}

export function removeKitComponent(kitItemId: number, componentItemId: number, bomVersionId?: number | null) {
  const kitId = Number(kitItemId);
  const versionId = bomVersionId != null ? Number(bomVersionId) : ensureDefaultBomVersion(kitId);
  getDb().prepare('DELETE FROM item_kit_alternatives WHERE kit_item_id = ? AND bom_version_id = ? AND component_item_id = ?')
    .run(kitId, versionId, Number(componentItemId));
  getDb().prepare('DELETE FROM item_kit_components WHERE kit_item_id = ? AND bom_version_id = ? AND component_item_id = ?')
    .run(kitId, versionId, Number(componentItemId));
  return listKitComponents(kitId, versionId);
}

export function upsertKitAlternative(
  kitItemId: number,
  componentItemId: number,
  altItemId: number,
  opts: { priority?: number; quantity_factor?: number; note?: string | null; bom_version_id?: number | null } = {},
) {
  const kitId = Number(kitItemId);
  const compId = Number(componentItemId);
  const altId = Number(altItemId);
  const versionId = opts.bom_version_id != null ? Number(opts.bom_version_id) : ensureDefaultBomVersion(kitId);
  if (!kitId || !compId || !altId) throw new Error('Укажите комплект, основной компонент и заменитель');
  if (compId === altId) throw new Error('Заменитель должен отличаться от основного компонента');
  if (altId === kitId) throw new Error('Комплект не может быть своим заменителем');
  const primary = getDb().prepare(
    'SELECT 1 FROM item_kit_components WHERE kit_item_id = ? AND bom_version_id = ? AND component_item_id = ?',
  ).get(kitId, versionId, compId);
  if (!primary) throw new Error('Сначала добавьте основной компонент в состав');
  const alt = getDb().prepare('SELECT id, item_type FROM items WHERE id = ?').get(altId) as any;
  if (!alt) throw new Error('Заменитель не найден');
  if (String(alt.item_type || 'product') === 'service') throw new Error('Услугу нельзя указать заменителем');
  if (isBomItemType(alt.item_type)) throw new Error('Заменителем не может быть упаковка/набор/комплект');
  const priority = Math.max(1, Math.min(99, Number(opts.priority) || 1));
  const factor = Math.max(0.0001, Number(opts.quantity_factor) || 1);
  const note = opts.note !== undefined ? (String(opts.note || '').trim() || null) : null;
  getDb().prepare(`
    INSERT INTO item_kit_alternatives (kit_item_id, bom_version_id, component_item_id, alt_item_id, priority, quantity_factor, note)
    VALUES (?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(kit_item_id, bom_version_id, component_item_id, alt_item_id) DO UPDATE SET
      priority = excluded.priority,
      quantity_factor = excluded.quantity_factor,
      note = excluded.note
  `).run(kitId, versionId, compId, altId, priority, factor, note);
  return listKitComponents(kitId, versionId);
}

export function removeKitAlternative(
  kitItemId: number,
  componentItemId: number,
  altItemId: number,
  bomVersionId?: number | null,
) {
  const kitId = Number(kitItemId);
  const versionId = bomVersionId != null ? Number(bomVersionId) : ensureDefaultBomVersion(kitId);
  getDb().prepare(
    'DELETE FROM item_kit_alternatives WHERE kit_item_id = ? AND bom_version_id = ? AND component_item_id = ? AND alt_item_id = ?',
  ).run(kitId, versionId, Number(componentItemId), Number(altItemId));
  return listKitComponents(kitId, versionId);
}

export function resolveKitBomLines(
  kitItemId: number,
  kitQty: number,
  opts: {
    overrides?: Record<string | number, number>;
    autoAlt?: boolean;
    locationId?: number | null;
    bom_version_id?: number | null;
  } = {},
) {
  const overrides = opts.overrides || {};
  const rustOverrides = Object.entries(overrides)
    .map(([primary, alt]) => ({ primary_id: Number(primary), alt_id: Number(alt) }))
    .filter((row) => row.primary_id && row.alt_id);
  const rust = rustResolveKitBomLines({
    kit_item_id: Number(kitItemId),
    kit_qty: Math.max(0, Number(kitQty) || 0),
    auto_alt: Boolean(opts.autoAlt),
    location_id: opts.locationId ?? null,
    bom_version_id: opts.bom_version_id ?? null,
    overrides: rustOverrides,
  });
  if (rust) {
    return rust.map((row) => ({
      primary_id: Number(row.primary_id),
      item_id: Number(row.item_id),
      name: String(row.name || ''),
      quantity: Number(row.quantity),
      scrap_pct: Number(row.scrap_pct) || 0,
      alt: row.alt
        ? {
          id: Number(row.alt.id),
          name: String(row.alt.name || ''),
          quantity_factor: Number(row.alt.quantity_factor) || 1,
        }
        : null,
    }));
  }
  const n = Math.max(0, Number(kitQty) || 0);
  const bom = listKitComponents(kitItemId, opts.bom_version_id);
  return bom.map((row) => {
    const primaryId = Number(row.id);
    const scrap = Number(row.scrap_pct) || 0;
    let useId = primaryId;
    let factor = 1;
    let usedAlt: any = null;
    const forced = Number(overrides[primaryId] || overrides[String(primaryId)] || 0);
    if (forced && forced !== primaryId) {
      const alt = (row.alternatives || []).find((a: any) => Number(a.id) === forced);
      if (!alt) throw new Error(`Заменитель #${forced} не задан для компонента «${row.name}»`);
      useId = Number(alt.id);
      factor = Number(alt.quantity_factor) || 1;
      usedAlt = alt;
    } else if (opts.autoAlt && opts.locationId) {
      const need = kitComponentDemandQty(Number(row.quantity) * n, scrap, 1);
      const onHand = Number(
        (getDb().prepare('SELECT COALESCE(SUM(quantity),0) AS q FROM inventory WHERE item_id = ? AND location_id = ?')
          .get(primaryId, Number(opts.locationId)) as any)?.q || 0,
      );
      if (onHand + 1e-9 < need) {
        for (const alt of row.alternatives || []) {
          const altNeed = kitComponentDemandQty(Number(row.quantity) * n, scrap, Number(alt.quantity_factor) || 1);
          const altHand = Number(
            (getDb().prepare('SELECT COALESCE(SUM(quantity),0) AS q FROM inventory WHERE item_id = ? AND location_id = ?')
              .get(Number(alt.id), Number(opts.locationId)) as any)?.q || 0,
          );
          if (altHand + 1e-9 >= altNeed) {
            useId = Number(alt.id);
            factor = Number(alt.quantity_factor) || 1;
            usedAlt = alt;
            break;
          }
        }
      }
    }
    const qty = kitComponentDemandQty(Number(row.quantity) * n, scrap, factor);
    const name = usedAlt?.name || row.name;
    return {
      primary_id: primaryId,
      item_id: useId,
      name,
      quantity: qty,
      scrap_pct: scrap,
      alt: usedAlt ? { id: Number(usedAlt.id), name: usedAlt.name, quantity_factor: factor } : null,
    };
  });
}

export function listProjectOperations(projectId: number) {
  return getDb().prepare(`
    SELECT * FROM project_operations
    WHERE project_id = ?
    ORDER BY sort_order, id
  `).all(Number(projectId)) as any[];
}

export function addProjectOperation(
  projectId: number,
  title: string,
  opts: { norm_minutes?: number; tech_op_id?: number | null } = {},
) {
  const text = String(title || '').trim();
  if (!text) throw new Error('Укажите название операции');
  const project = getDb().prepare('SELECT id FROM projects WHERE id = ?').get(Number(projectId));
  if (!project) throw new Error('Заказ-наряд не найден');
  const maxOrder = Number(
    (getDb().prepare('SELECT COALESCE(MAX(sort_order), 0) AS m FROM project_operations WHERE project_id = ?')
      .get(Number(projectId)) as any)?.m || 0,
  );
  const result = getDb().prepare(
    'INSERT INTO project_operations (project_id, sort_order, title, norm_minutes, tech_op_id) VALUES (?, ?, ?, ?, ?)',
  ).run(
    Number(projectId),
    maxOrder + 1,
    text,
    Math.max(0, Number(opts.norm_minutes) || 0),
    opts.tech_op_id != null ? Number(opts.tech_op_id) : null,
  );
  return listProjectOperations(Number(projectId)).find((row) => Number(row.id) === Number(result.lastInsertRowid))
    || listProjectOperations(Number(projectId));
}

export function listTechOperations(kitItemId: number, bomVersionId?: number | null) {
  const kitId = Number(kitItemId);
  const versionId = bomVersionId != null ? Number(bomVersionId) : ensureDefaultBomVersion(kitId);
  return getDb().prepare(`
    SELECT * FROM item_tech_operations
    WHERE kit_item_id = ? AND (bom_version_id = ? OR bom_version_id IS NULL)
    ORDER BY sort_order, id
  `).all(kitId, versionId) as any[];
}

export function saveTechOperation(data: {
  id?: number;
  kit_item_id: number;
  bom_version_id?: number | null;
  title: string;
  norm_minutes?: number;
  workplace?: string | null;
  note?: string | null;
  sort_order?: number;
}) {
  const kitId = Number(data.kit_item_id);
  const title = String(data.title || '').trim();
  if (!kitId || !title) throw new Error('Укажите комплект и название операции');
  const versionId = data.bom_version_id != null ? Number(data.bom_version_id) : ensureDefaultBomVersion(kitId);
  const norm = Math.max(0, Number(data.norm_minutes) || 0);
  const workplace = String(data.workplace || '').trim() || null;
  const note = String(data.note || '').trim() || null;
  const id = data.id ? Number(data.id) : 0;
  if (id) {
    getDb().prepare(`
      UPDATE item_tech_operations SET
        title = ?, norm_minutes = ?, workplace = ?, note = ?,
        sort_order = COALESCE(?, sort_order), bom_version_id = ?
      WHERE id = ? AND kit_item_id = ?
    `).run(
      title, norm, workplace, note,
      data.sort_order != null ? Number(data.sort_order) : null,
      versionId, id, kitId,
    );
    return listTechOperations(kitId, versionId).find((r) => Number(r.id) === id);
  }
  const sort = data.sort_order != null
    ? Number(data.sort_order)
    : Number((getDb().prepare(
      'SELECT COALESCE(MAX(sort_order), 0) AS m FROM item_tech_operations WHERE kit_item_id = ? AND bom_version_id = ?',
    ).get(kitId, versionId) as any)?.m || 0) + 1;
  const result = getDb().prepare(`
    INSERT INTO item_tech_operations (kit_item_id, bom_version_id, sort_order, title, norm_minutes, workplace, note)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(kitId, versionId, sort, title, norm, workplace, note);
  return listTechOperations(kitId, versionId).find((r) => Number(r.id) === Number(result.lastInsertRowid));
}

export function deleteTechOperation(id: number) {
  const row = getDb().prepare('SELECT kit_item_id, bom_version_id FROM item_tech_operations WHERE id = ?').get(Number(id)) as any;
  if (!row) return [];
  getDb().prepare('DELETE FROM item_tech_operations WHERE id = ?').run(Number(id));
  return listTechOperations(Number(row.kit_item_id), row.bom_version_id);
}

export function applyTechOpsToProject(projectId: number, kitItemId?: number | null, bomVersionId?: number | null) {
  const pid = Number(projectId);
  const project = getDb().prepare('SELECT id, result_item_id FROM projects WHERE id = ?').get(pid) as any;
  if (!project) throw new Error('Заказ-наряд не найден');
  const kitId = kitItemId != null ? Number(kitItemId) : Number(project.result_item_id);
  if (!kitId) throw new Error('Укажите изделие (ГП) со спецификацией');
  const ops = listTechOperations(kitId, bomVersionId);
  if (!ops.length) throw new Error('У спецификации нет техопераций');
  const existing = listProjectOperations(pid);
  const have = new Set(existing.map((o) => Number(o.tech_op_id)).filter(Boolean));
  for (const op of ops) {
    if (have.has(Number(op.id))) continue;
    addProjectOperation(pid, op.title, { norm_minutes: op.norm_minutes, tech_op_id: op.id });
  }
  return listProjectOperations(pid);
}

export function setProjectOperationDone(operationId: number, done: boolean, doneBy?: string | null) {
  const row = getDb().prepare('SELECT * FROM project_operations WHERE id = ?').get(Number(operationId)) as any;
  if (!row) throw new Error('Операция не найдена');
  getDb().prepare(`
    UPDATE project_operations SET
      is_done = ?,
      done_at = CASE WHEN ? THEN CURRENT_TIMESTAMP ELSE NULL END,
      done_by = CASE WHEN ? THEN ? ELSE NULL END
    WHERE id = ?
  `).run(done ? 1 : 0, done ? 1 : 0, done ? 1 : 0, doneBy || null, Number(operationId));
  return listProjectOperations(Number(row.project_id));
}

export function removeProjectOperation(operationId: number) {
  const row = getDb().prepare('SELECT project_id FROM project_operations WHERE id = ?').get(Number(operationId)) as any;
  if (!row) throw new Error('Операция не найдена');
  getDb().prepare('DELETE FROM project_operations WHERE id = ?').run(Number(operationId));
  return listProjectOperations(Number(row.project_id));
}

export function computeProjectPlannedCost(projectId: number): number {
  const rows = getDb().prepare(`
    SELECT pi.quantity * p.build_quantity AS qty, i.cost_price, i.package_qty, i.price_basis
    FROM project_items pi
    JOIN projects p ON p.id = pi.project_id
    JOIN items i ON i.id = pi.item_id
    WHERE pi.project_id = ?
  `).all(Number(projectId)) as any[];
  let total = 0;
  for (const row of rows) {
    const line = moneyQty(row.qty, row.cost_price, row);
    if (line != null) total += line;
  }
  return roundMoney(total, 4);
}

export function computeProjectWipValue(projectId: number): number {
  const rows = getDb().prepare(`
    SELECT pr.quantity AS qty, i.cost_price, i.package_qty, i.price_basis
    FROM project_reservations pr
    JOIN items i ON i.id = pr.item_id
    WHERE pr.project_id = ?
  `).all(Number(projectId)) as any[];
  let total = 0;
  for (const row of rows) {
    const line = moneyQty(row.qty, row.cost_price, row);
    if (line != null) total += line;
  }
  return roundMoney(total, 4);
}

export function computeProjectActualCostFromReservations(projectId: number): number {
  const rows = getDb().prepare(`
    SELECT pr.item_id, pr.location_id, pr.quantity AS qty,
      i.cost_price, i.package_qty, i.price_basis
    FROM project_reservations pr
    JOIN items i ON i.id = pr.item_id
    WHERE pr.project_id = ?
  `).all(Number(projectId)) as any[];
  let total = 0;
  for (const row of rows) {

    const lots = getDb().prepare(`
      SELECT inv.quantity, l.unit_cost
      FROM inventory inv
      LEFT JOIN lots l ON l.id = inv.lot_id AND inv.lot_id != 0
      WHERE inv.item_id = ? AND inv.location_id = ? AND inv.quantity > 0
      ORDER BY COALESCE(l.expiry_date, '9999-12-31'), COALESCE(inv.lot_id, 0)
    `).all(Number(row.item_id), Number(row.location_id)) as any[];
    let remaining = Number(row.qty) || 0;
    if (lots.length) {
      for (const lot of lots) {
        if (remaining <= 0) break;
        const take = Math.min(remaining, Number(lot.quantity) || 0);
        const unit = lot.unit_cost != null && Number.isFinite(Number(lot.unit_cost))
          ? Number(lot.unit_cost)
          : (toUnitPrice(row.cost_price, row) || 0);
        total += take * unit;
        remaining -= take;
      }
    }
    if (remaining > 0) {
      const unit = toUnitPrice(row.cost_price, row) || 0;
      total += remaining * unit;
    }
  }
  return roundMoney(total, 4);
}

export function refreshProjectCostFields(projectId: number, opts: { setActual?: number | null; clearWip?: boolean } = {}) {
  const project = getDb().prepare('SELECT status FROM projects WHERE id = ?').get(Number(projectId)) as any;
  if (!project) return null;
  const planned = computeProjectPlannedCost(Number(projectId));
  const holding = ['reserved', 'picking', 'picked', 'assembly'].includes(String(project.status));
  const wip = opts.clearWip ? 0 : (holding ? computeProjectWipValue(Number(projectId)) : 0);
  const actual = opts.setActual !== undefined
    ? opts.setActual
    : ((getDb().prepare('SELECT actual_cost FROM projects WHERE id = ?').get(Number(projectId)) as any)?.actual_cost ?? null);
  getDb().prepare(`
    UPDATE projects SET planned_cost = ?, wip_value = ?, actual_cost = ? WHERE id = ?
  `).run(planned, wip, actual, Number(projectId));
  return {
    planned_cost: planned,
    wip_value: wip,
    actual_cost: actual,
    variance: actual != null ? roundMoney(Number(actual) - planned, 4) : null,
  };
}

export function applyFinishedGoodCost(resultItemId: number, buildQty: number, actualCost: number) {
  const item = getDb().prepare('SELECT id, cost_price, package_qty, price_basis FROM items WHERE id = ?').get(Number(resultItemId)) as any;
  if (!item || !(buildQty > 0)) return;
  const unit = roundMoney(actualCost / buildQty, 6);
  const cardPrice = toPackagePrice(unit, item);
  if (cardPrice == null || !Number.isFinite(cardPrice)) return;
  getDb().prepare('UPDATE items SET cost_price = ? WHERE id = ?').run(cardPrice, Number(resultItemId));
}

export function summarizeOrgWip() {
  const row = getDb().prepare(`
    SELECT
      COALESCE(SUM(CASE WHEN status IN ('reserved','picking','picked','assembly') THEN COALESCE(wip_value, 0) ELSE 0 END), 0) AS wip_total,
      COALESCE(SUM(CASE WHEN status IN ('reserved','picking','picked','assembly') THEN 1 ELSE 0 END), 0) AS wip_orders,
      COALESCE(SUM(CASE WHEN status IN ('consumed','finished','completed') THEN COALESCE(actual_cost, 0) ELSE 0 END), 0) AS actual_total,
      COALESCE(SUM(COALESCE(planned_cost, 0)), 0) AS planned_total
    FROM projects
  `).get() as any;
  return {
    wip_total: roundMoney(Number(row?.wip_total) || 0, 2),
    wip_orders: Number(row?.wip_orders) || 0,
    actual_total: roundMoney(Number(row?.actual_total) || 0, 2),
    planned_total: roundMoney(Number(row?.planned_total) || 0, 2),
  };
}

export function assignProject(projectId: number, data: any = {}) {
  const project = getDb().prepare('SELECT * FROM projects WHERE id = ?').get(Number(projectId)) as any;
  if (!project) throw new Error('Заказ-наряд не найден');
  const assigneeUserId = data.assignee_user_id === undefined
    ? project.assignee_user_id
    : (data.assignee_user_id == null || data.assignee_user_id === '' ? null : Number(data.assignee_user_id));
  const assigneeName = data.assignee_name === undefined
    ? project.assignee_name
    : (String(data.assignee_name || '').trim() || null);
  const plannedStart = data.planned_start === undefined
    ? project.planned_start
    : (String(data.planned_start || '').trim().slice(0, 10) || null);
  const dueDate = data.due_date === undefined
    ? project.due_date
    : (String(data.due_date || '').trim().slice(0, 10) || null);
  const controlNote = data.control_note === undefined
    ? project.control_note
    : (String(data.control_note || '').trim() || null);
  getDb().prepare(`
    UPDATE projects SET
      assignee_user_id = ?,
      assignee_name = ?,
      planned_start = ?,
      due_date = ?,
      control_note = ?
    WHERE id = ?
  `).run(assigneeUserId, assigneeName, plannedStart, dueDate, controlNote, Number(projectId));
  return getDb().prepare('SELECT * FROM projects WHERE id = ?').get(Number(projectId)) as any;
}

export function resolveUnpackComponents(
  kitItemId: number,
  packQty: number,
  contentQtyOverride?: number | null,
) {
  const bom = listKitComponents(kitItemId);
  if (!bom.length) throw new Error('У упаковки не задан состав — добавьте компоненты');
  const packN = Math.max(0, Number(packQty) || 0);
  if (!(packN > 0)) {
    return { components: [] as Array<{ id: number; name: string; quantity: number }>, contentQty: 0, updateBomQty: null as number | null };
  }
  const bomTotal = bom.reduce((s, c) => s + Number(c.quantity || 0), 0);
  const override = contentQtyOverride != null && Number(contentQtyOverride) > 0
    ? Number(contentQtyOverride)
    : null;

  if (bom.length === 1) {
    const piecesPerPack = override ?? (Number(bom[0].quantity) || 1);
    return {
      contentQty: piecesPerPack,
      components: [{ id: Number(bom[0].id), name: String(bom[0].name || ''), quantity: piecesPerPack * packN }],
      updateBomQty: override != null && Math.abs(override - Number(bom[0].quantity || 0)) > 1e-9 ? override : null,
    };
  }

  const scale = override != null && bomTotal > 0 ? override / bomTotal : 1;
  const contentQty = override ?? bomTotal;
  return {
    contentQty,
    components: bom.map((c) => ({
      id: Number(c.id),
      name: String(c.name || ''),
      quantity: Number(c.quantity || 0) * scale * packN,
    })),
    updateBomQty: null as number | null,
  };
}

export function createPackFromItem(componentId: number, data: {
  quantity: number;
  sale_price?: number | null;
  cost_price?: number | null;
  name?: string | null;
  sku?: string | null;
  item_type?: 'pack' | 'set' | 'kit';
}) {
  const parent = getDb().prepare('SELECT * FROM items WHERE id = ?').get(Number(componentId)) as any;
  if (!parent) throw new Error('Базовый товар не найден');
  if (String(parent.item_type || 'product') === 'service') throw new Error('Из услуги нельзя сделать упаковку');
  if (isBomItemType(parent.item_type)) throw new Error('Выберите обычный товар (не упаковку/набор/комплект)');

  const qty = normalizeQty(data.quantity, 3);
  if (!(qty > 0)) throw new Error('Укажите сколько единиц входит в упаковку');
  const kind = ['pack', 'set', 'kit'].includes(String(data.item_type || ''))
    ? String(data.item_type)
    : 'pack';
  const kindRu = kind === 'set' ? 'набор' : kind === 'kit' ? 'комплект' : 'уп.';
  const label = String(data.name || '').trim() || `${parent.name} · ${kindRu}. ${qty}`;
  let sku = String(data.sku || '').trim();
  if (!sku) {
    const base = String(parent.sku || '').trim() || nextCatalogCode('items');
    sku = `${base}-P${Math.round(qty)}`;
    let n = 2;
    while (getDb().prepare('SELECT 1 FROM items WHERE upper(trim(sku)) = upper(trim(?)) LIMIT 1').get(sku)) {
      sku = `${base}-P${Math.round(qty)}-${n}`;
      n += 1;
      if (n > 99) {
        sku = nextCatalogCode('items');
        break;
      }
    }
  } else if (getDb().prepare('SELECT 1 FROM items WHERE upper(trim(sku)) = upper(trim(?)) LIMIT 1').get(sku)) {
    throw new Error(`Артикул «${sku}» уже используется`);
  }

  const sale = data.sale_price !== undefined && data.sale_price !== null && data.sale_price !== ('' as any)
    ? Number(data.sale_price)
    : null;
  const cost = data.cost_price !== undefined && data.cost_price !== null && data.cost_price !== ('' as any)
    ? Number(data.cost_price)
    : (parent.cost_price != null && Number.isFinite(Number(parent.cost_price))
      ? Math.round(Number(parent.cost_price) * qty * 10000) / 10000
      : null);
  if (sale != null && (!Number.isFinite(sale) || sale < 0)) throw new Error('Цена упаковки должна быть числом ≥ 0');
  if (cost != null && (!Number.isFinite(cost) || cost < 0)) throw new Error('Учётная цена должна быть числом ≥ 0');

  const create = getDb().transaction(() => {
    const result = getDb().prepare(`
      INSERT INTO items (
        barcode, name, sku, category, min_stock, max_stock, reorder_point, description, print_name, unit_id,
        sale_price, cost_price, origin, manufacturer, brand, package_qty, price_basis, weight_g, storage_note,
        supplier_sku, purchase_url, lead_time_days, moq, pack_multiple, item_type, track_lots, track_serials, lot_policy
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'unit', ?, ?, ?, ?, ?, ?, ?, ?, 0, 0, 'fifo')
    `).run(
      null,
      label,
      sku,
      parent.category,
      Math.max(0, Math.ceil((Number(parent.min_stock) || 0) / qty)),
      parent.max_stock != null ? Math.max(0, Math.ceil(Number(parent.max_stock) / qty)) : null,
      parent.reorder_point != null ? Math.max(0, Math.ceil(Number(parent.reorder_point) / qty)) : null,
      parent.description,
      label,
      parent.unit_id,
      sale,
      cost,
      parent.origin,
      parent.manufacturer,
      parent.brand,
      qty,
      parent.weight_g != null ? Number(parent.weight_g) * qty : null,
      parent.storage_note,
      parent.supplier_sku,
      parent.purchase_url,
      parent.lead_time_days,
      parent.moq,
      parent.pack_multiple,
      kind,
    );
    const id = Number(result.lastInsertRowid);
    upsertKitComponent(id, parent.id, qty);
    return id;
  });
  const id = create();
  return getDb().prepare('SELECT * FROM items WHERE id = ?').get(id) as any;
}
