import type Database from 'better-sqlite3';

export type EnsuredUnit = {
  id: number;
  name: string;
  symbol: string;
  code: string | null;
  is_base: number;
  is_active: number;
};

export function normalizeUnitSymbol(raw: string | null | undefined): string {
  return String(raw || '').replace(/\s+/g, ' ').trim();
}

function findBySymbol(db: Database.Database, symbol: string): EnsuredUnit | null {
  const row = db.prepare(
    `SELECT id, name, symbol, code, COALESCE(is_base, 0) AS is_base, COALESCE(is_active, 1) AS is_active
     FROM units WHERE lower(trim(symbol)) = lower(?) LIMIT 1`,
  ).get(symbol) as EnsuredUnit | undefined;
  return row || null;
}

function findByName(db: Database.Database, name: string): EnsuredUnit | null {
  const row = db.prepare(
    `SELECT id, name, symbol, code, COALESCE(is_base, 0) AS is_base, COALESCE(is_active, 1) AS is_active
     FROM units WHERE lower(trim(name)) = lower(?) LIMIT 1`,
  ).get(name) as EnsuredUnit | undefined;
  return row || null;
}

export function baseUnit(db: Database.Database): EnsuredUnit {
  const row = db.prepare(
    `SELECT id, name, symbol, code, COALESCE(is_base, 0) AS is_base, COALESCE(is_active, 1) AS is_active
     FROM units WHERE COALESCE(is_base, 0) = 1 AND COALESCE(is_active, 1) = 1 ORDER BY id LIMIT 1`,
  ).get() as EnsuredUnit | undefined;
  if (row) return row;
  const pcs = findBySymbol(db, 'шт.') || findBySymbol(db, 'шт');
  if (pcs) return pcs;
  const any = db.prepare(
    `SELECT id, name, symbol, code, COALESCE(is_base, 0) AS is_base, COALESCE(is_active, 1) AS is_active
     FROM units WHERE COALESCE(is_active, 1) = 1 ORDER BY id LIMIT 1`,
  ).get() as EnsuredUnit | undefined;
  if (any) return any;
  const inserted = db.prepare(
    `INSERT INTO units (name, symbol, code, is_base, is_active, decimal_places) VALUES (?, ?, ?, 1, 1, 0)`,
  ).run('Штука', 'шт.', '796');
  return {
    id: Number(inserted.lastInsertRowid),
    name: 'Штука',
    symbol: 'шт.',
    code: '796',
    is_base: 1,
    is_active: 1,
  };
}

/** Resolve unit by id, symbol, or name; create symbol row when needed. */
export function ensureUnit(
  db: Database.Database,
  raw: { unitId?: number | null; symbol?: string | null; name?: string | null } | string | number | null | undefined,
): EnsuredUnit {
  if (raw == null || raw === '') return baseUnit(db);
  if (typeof raw === 'number' || (typeof raw === 'string' && /^\d+$/.test(raw))) {
    const id = Number(raw);
    const byId = db.prepare(
      `SELECT id, name, symbol, code, COALESCE(is_base, 0) AS is_base, COALESCE(is_active, 1) AS is_active
       FROM units WHERE id = ? LIMIT 1`,
    ).get(id) as EnsuredUnit | undefined;
    if (byId) {
      if (!Number(byId.is_active)) db.prepare('UPDATE units SET is_active = 1 WHERE id = ?').run(byId.id);
      return byId;
    }
  }
  if (typeof raw === 'string') {
    const symbol = normalizeUnitSymbol(raw);
    if (!symbol) return baseUnit(db);
    const existing = findBySymbol(db, symbol) || findByName(db, symbol);
    if (existing) {
      if (!Number(existing.is_active)) db.prepare('UPDATE units SET is_active = 1 WHERE id = ?').run(existing.id);
      return existing;
    }
    const inserted = db.prepare(
      `INSERT INTO units (name, symbol, is_base, is_active, decimal_places) VALUES (?, ?, 0, 1, 0)`,
    ).run(symbol, symbol);
    return {
      id: Number(inserted.lastInsertRowid),
      name: symbol,
      symbol,
      code: null,
      is_base: 0,
      is_active: 1,
    };
  }
  const opts = raw as { unitId?: number | null; symbol?: string | null; name?: string | null };
  const unitId = opts.unitId != null ? Number(opts.unitId) : 0;
  if (unitId > 0) return ensureUnit(db, unitId);
  const symbol = normalizeUnitSymbol(opts.symbol || opts.name);
  if (symbol) return ensureUnit(db, symbol);
  return baseUnit(db);
}

function mergeUnitRows(db: Database.Database, sourceId: number, targetId: number) {
  if (sourceId === targetId) return;
  const source = db.prepare('SELECT id FROM units WHERE id = ?').get(sourceId) as any;
  const target = db.prepare('SELECT id FROM units WHERE id = ?').get(targetId) as any;
  if (!source || !target) return;
  db.prepare('UPDATE items SET unit_id = ? WHERE unit_id = ?').run(targetId, sourceId);
  try {
    db.prepare('UPDATE categories SET default_unit_id = ? WHERE default_unit_id = ?').run(targetId, sourceId);
  } catch { /* column may be absent on older DBs */ }
  db.prepare('UPDATE units SET is_active = 0 WHERE id = ?').run(sourceId);
}

/** Assign missing item units and fold case/spacing duplicate symbols. */
export function reconcileUnits(db: Database.Database): { assigned: number; merged: number } {
  const run = db.transaction(() => {
    let assigned = 0;
    let merged = 0;
    const fallback = baseUnit(db);
    const nullItems = db.prepare('SELECT id FROM items WHERE unit_id IS NULL').all() as Array<{ id: number }>;
    for (const row of nullItems) {
      db.prepare('UPDATE items SET unit_id = ? WHERE id = ?').run(fallback.id, row.id);
      assigned += 1;
    }

    const groups = db.prepare(`
      SELECT lower(trim(symbol)) AS key, GROUP_CONCAT(id) AS ids
      FROM units
      WHERE COALESCE(is_active, 1) = 1
      GROUP BY lower(trim(symbol))
      HAVING COUNT(*) > 1
    `).all() as Array<{ key: string; ids: string }>;

    for (const group of groups) {
      const ids = String(group.ids || '').split(',').map(Number).filter((id) => id > 0);
      if (ids.length < 2) continue;
      const scored = ids.map((id) => {
        const row = db.prepare('SELECT id, COALESCE(is_base, 0) AS is_base FROM units WHERE id = ?').get(id) as any;
        const itemCount = Number((db.prepare('SELECT COUNT(*) AS c FROM items WHERE unit_id = ?').get(id) as any)?.c || 0);
        return { id, isBase: Number(row?.is_base || 0), itemCount };
      }).sort((a, b) => {
        if (a.isBase !== b.isBase) return b.isBase - a.isBase;
        if (b.itemCount !== a.itemCount) return b.itemCount - a.itemCount;
        return a.id - b.id;
      });
      const keep = scored[0];
      for (const extra of scored.slice(1)) {
        mergeUnitRows(db, extra.id, keep.id);
        merged += 1;
      }
    }

    return { assigned, merged };
  });
  return run();
}

export function listUnits(db: Database.Database) {
  reconcileUnits(db);
  return db.prepare(
    `SELECT u.*, (SELECT COUNT(*) FROM items i WHERE i.unit_id = u.id) AS item_count
     FROM units u WHERE COALESCE(u.is_active, 1) = 1 ORDER BY u.id`,
  ).all();
}
