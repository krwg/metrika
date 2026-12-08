import { net } from 'electron';
import { getDb } from './db';
import * as registry from './registry';
import { listItems } from './itemsList';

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
  const row = getDb().prepare('SELECT * FROM items WHERE id = ?').get(Number(id));
  if (!row) throw new Error('Товар не найден');
  return row;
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
    const before = db.prepare('SELECT id, name, sku, category, description, print_name, manufacturer, origin, supplier_sku, unit_id FROM items WHERE id = ?').get(id) as any;
    if (!before) {
      errors.push(`Товар #${id} не найден`);
      continue;
    }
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

  return { ok: errors.length === 0, errors, preview };
}

export function applyProposal(proposal: CatalogProposal, opts: { confirmed?: boolean } = {}) {
  requireSession();
  if (!opts.confirmed) throw new Error('Нужно подтверждение: confirmed=true');

  const validated = validateProposal(proposal);
  if (!validated.ok) {
    throw new Error(validated.errors.join('; ') || 'Proposal невалиден');
  }

  const db = getDb();
  const applied = { items: 0, categories: 0, moves: 0, created: [] as number[], deleted: [] as number[] };
  const hasItemWrites = (validated.preview.items || []).length > 0;
  const hasMoves = (validated.preview.moves || []).length > 0;
  if (hasItemWrites) registry.requirePerm('items_edit');
  if (hasMoves) registry.requirePerm('post_transfer');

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
        const r = db.prepare(`
          INSERT INTO items (name, sku, category, description, print_name, manufacturer, origin, supplier_sku, unit_id, min_stock)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0)
        `).run(name, sku, category, description, printName, manufacturer, origin, supplierSku, unitId);
        const newId = Number(r.lastInsertRowid);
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
      db.prepare(`
        UPDATE items SET
          name = ?, sku = ?, category = ?, description = ?, print_name = ?,
          manufacturer = ?, origin = ?, supplier_sku = ?, unit_id = ?
        WHERE id = ?
      `).run(name, sku, category, description, printName, manufacturer, origin, supplierSku, unitId, row.id);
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

  registry.logAudit('mep.applyProposal', {
    entity: 'catalog',
    detail: `items=${applied.items}; categories=${applied.categories}; moves=${applied.moves}`,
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
    locale: readMeta('setting:locale', 'ru') || 'ru',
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
  const locale = String(readMeta('setting:locale', 'ru') || 'ru');
  return locale === 'en' ? 'en' : 'ru';
}

export function setHostLocale(locale: string) {
  requireSession();
  const next = String(locale || '').toLowerCase() === 'en' ? 'en' : 'ru';
  writeMeta('setting:locale', next);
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
