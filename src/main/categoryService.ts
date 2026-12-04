import type Database from 'better-sqlite3';

const PALETTE = ['#397c74', '#4f6f9f', '#9b5d65', '#9a7134', '#705c9c', '#497d50', '#397b91', '#a35d37'];

export type EnsuredCategory = {
  id: number;
  name: string;
  color: string;
  parent_id: number | null;
  archived: number;
};

export function normalizeCategoryName(raw: string | null | undefined): string {
  return String(raw || '').replace(/\s+/g, ' ').trim();
}

function colorFor(name: string): string {
  let hash = 0;
  for (let i = 0; i < name.length; i += 1) hash = ((hash << 5) - hash + name.charCodeAt(i)) | 0;
  return PALETTE[Math.abs(hash) % PALETTE.length];
}

function findByName(db: Database.Database, name: string): EnsuredCategory | null {
  const row = db.prepare(
    `SELECT id, name, color, parent_id, COALESCE(archived, 0) AS archived
     FROM categories WHERE lower(trim(name)) = lower(?) LIMIT 1`,
  ).get(name) as EnsuredCategory | undefined;
  return row || null;
}

/** Insert or revive a category row for a free-text name. Returns canonical spelling from the table. */
export function ensureCategory(
  db: Database.Database,
  rawName: string | null | undefined,
  opts: { color?: string; parentId?: number | null } = {},
): EnsuredCategory | null {
  const name = normalizeCategoryName(rawName);
  if (!name) return null;

  const existing = findByName(db, name);
  if (existing) {
    if (Number(existing.archived)) {
      db.prepare('UPDATE categories SET archived = 0 WHERE id = ?').run(existing.id);
      existing.archived = 0;
    }
    return existing;
  }

  const color = opts.color && /^#[0-9a-f]{6}$/i.test(opts.color) ? opts.color : colorFor(name);
  const parentId = opts.parentId != null && Number(opts.parentId) > 0 ? Number(opts.parentId) : null;
  try {
    const inserted = db.prepare(
      'INSERT INTO categories (name, color, parent_id, archived) VALUES (?, ?, ?, 0)',
    ).run(name, color, parentId);
    return {
      id: Number(inserted.lastInsertRowid),
      name,
      color,
      parent_id: parentId,
      archived: 0,
    };
  } catch (error: any) {
    if (String(error?.message || '').includes('UNIQUE')) {
      return findByName(db, name);
    }
    throw error;
  }
}

function mergeCategoryRows(db: Database.Database, sourceId: number, targetId: number) {
  if (sourceId === targetId) return;
  const source = db.prepare('SELECT id, name FROM categories WHERE id = ?').get(sourceId) as any;
  const target = db.prepare('SELECT id, name FROM categories WHERE id = ?').get(targetId) as any;
  if (!source || !target) return;
  db.prepare('UPDATE items SET category = ? WHERE category = ?').run(target.name, source.name);
  db.prepare('UPDATE item_templates SET category = ? WHERE category = ?').run(target.name, source.name);
  db.prepare('UPDATE categories SET parent_id = ? WHERE parent_id = ?').run(targetId, sourceId);
  db.prepare('DELETE FROM categories WHERE id = ?').run(sourceId);
}

/**
 * Keep categories table in sync with free-text names on items/templates:
 * ensure missing rows, fold case/spacing duplicates, normalize item strings to canonical names.
 */
export function reconcileCategories(db: Database.Database): { ensured: number; merged: number; normalized: number } {
  const run = db.transaction(() => {
    let ensured = 0;
    let merged = 0;
    let normalized = 0;

    const names = db.prepare(`
      SELECT DISTINCT TRIM(category) AS name FROM items
      WHERE category IS NOT NULL AND TRIM(category) != ''
      UNION
      SELECT DISTINCT TRIM(category) AS name FROM item_templates
      WHERE category IS NOT NULL AND TRIM(category) != ''
    `).all() as Array<{ name: string }>;

    for (const row of names) {
      const before = findByName(db, row.name);
      const ensuredRow = ensureCategory(db, row.name);
      if (ensuredRow && !before) ensured += 1;
    }

    const groups = db.prepare(`
      SELECT lower(trim(name)) AS key, GROUP_CONCAT(id) AS ids
      FROM categories
      GROUP BY lower(trim(name))
      HAVING COUNT(*) > 1
    `).all() as Array<{ key: string; ids: string }>;

    for (const group of groups) {
      const ids = String(group.ids || '')
        .split(',')
        .map((part) => Number(part))
        .filter((id) => id > 0);
      if (ids.length < 2) continue;

      const scored = ids.map((id) => {
        const row = db.prepare('SELECT id, name, COALESCE(archived, 0) AS archived FROM categories WHERE id = ?').get(id) as any;
        const itemCount = Number((db.prepare('SELECT COUNT(*) AS c FROM items WHERE category = ?').get(row?.name) as any)?.c || 0);
        return { id, archived: Number(row?.archived || 0), itemCount };
      }).sort((a, b) => {
        if (a.archived !== b.archived) return a.archived - b.archived;
        if (b.itemCount !== a.itemCount) return b.itemCount - a.itemCount;
        return a.id - b.id;
      });

      const keep = scored[0];
      for (const extra of scored.slice(1)) {
        mergeCategoryRows(db, extra.id, keep.id);
        merged += 1;
      }
    }

    const mismatch = db.prepare(`
      SELECT i.id AS item_id, i.category AS item_category, c.name AS canonical
      FROM items i
      JOIN categories c ON lower(trim(c.name)) = lower(trim(i.category))
      WHERE i.category IS NOT NULL AND TRIM(i.category) != '' AND i.category != c.name
    `).all() as Array<{ item_id: number; item_category: string; canonical: string }>;
    for (const row of mismatch) {
      db.prepare('UPDATE items SET category = ? WHERE id = ?').run(row.canonical, row.item_id);
      normalized += 1;
    }

    const templateMismatch = db.prepare(`
      SELECT t.id AS template_id, t.category AS item_category, c.name AS canonical
      FROM item_templates t
      JOIN categories c ON lower(trim(c.name)) = lower(trim(t.category))
      WHERE t.category IS NOT NULL AND TRIM(t.category) != '' AND t.category != c.name
    `).all() as Array<{ template_id: number; canonical: string }>;
    for (const row of templateMismatch) {
      db.prepare('UPDATE item_templates SET category = ? WHERE id = ?').run(row.canonical, row.template_id);
      normalized += 1;
    }

    return { ensured, merged, normalized };
  });

  return run();
}

export function listCategories(db: Database.Database) {
  reconcileCategories(db);
  return db.prepare(
    `SELECT c.*,
      (SELECT COUNT(*) FROM items i WHERE i.category = c.name) AS item_count,
      (SELECT COUNT(*) FROM categories child WHERE child.parent_id = c.id) AS child_count
     FROM categories c
     ORDER BY c.name COLLATE NOCASE`,
  ).all();
}
