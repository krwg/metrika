import Database from 'better-sqlite3';
import path from 'path';
import { app } from 'electron';
import fs from 'fs';
import { moneyQty, roundMoney, toPackagePrice, toUnitPrice } from './pricing';
import { applyMigrations } from './migrations/applyMigrations';
import { bindOpenDatabase, unbindDatabase } from './database';
import {
  ensureStockReservesView,
  purgeStaleReservations,
  backfillLegacyMoveEndpoints,
  rebuildInventoryFromLedger,
  listStaleReservations,
  summarizeStockReserves,
  listHungReserves,
  getReserveStaleDays,
  getExpiryWarnDays,
  isReserveAutoReleaseEnabled,
  autoReleaseHungReserves,
  listExpiringLots,
  normalizeQty,
  normalizeLotId,
  insertLedger,
  listInventoryLedgerDrift,
} from './stock';
import {
  normalizeChangeValue,
  type EntityChangeLine,
} from './customFields';
import { reconcileCategories } from './categoryService';
import { reconcileUnits } from './unitService';

let db: Database.Database;
let dbPath = '';

export function initDatabase(customPath?: string) {
  if (db) {
    try { db.close(); } catch {  }
  }
  dbPath = customPath || path.join(app.getPath('userData'), 'metrika.db');
  fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  try {
    const { closeNativeOrgDb, openNativeOrgDb } = require('./nativeCore') as typeof import('./nativeCore');
    closeNativeOrgDb();
    openNativeOrgDb(dbPath);
  } catch { /* native optional */ }
  db = new Database(dbPath);
  bindOpenDatabase(db, dbPath);

  applyMigrations(db, {
    onV70: () => {
      backfillLegacyMoveEndpoints();
      rebuildInventoryFromLedger();
    },
    afterMigrate: () => {
  try {
    healQuantityMigrationArtifacts();
    ensureStockReservesView();
    purgeStaleReservations();
    db.prepare('DELETE FROM inventory WHERE quantity <= 0').run();
    reconcileCategories(db);
    reconcileUnits(db);
  } catch (healError) {
    console.error('[Metrika] heal after migrate failed:', healError);
    try { healQuantityMigrationArtifacts(); } catch {  }
    try { reconcileCategories(db); } catch { /* category heal optional */ }
    try { reconcileUnits(db); } catch { /* unit heal optional */ }
  }
    },
  });

  try {

    const automation = require('./automation') as typeof import('./automation');
    automation.ensureDefaultAutomationRules();
  } catch {  }
}

export function healQuantityMigrationArtifacts() {
  if (!db) return;

  try { db.exec('DROP VIEW IF EXISTS stock_reserves'); } catch {  }
  const tableExists = (name: string) => {
    const row = db.prepare(`SELECT 1 AS ok FROM sqlite_master WHERE type = 'table' AND name = ?`).get(name) as any;
    return Boolean(row?.ok);
  };
  const renameIfNeeded = (from: string, to: string) => {
    if (tableExists(from) && !tableExists(to)) {
      db.exec(`ALTER TABLE "${from}" RENAME TO "${to}"`);
    } else if (tableExists(from) && tableExists(to)) {

      db.exec(`DROP TABLE IF EXISTS "${from}"`);
    }
  };

  for (const name of [
    'inventory',
    'transactions',
    'item_kit_components',
    'purchase_order_items',
    'project_items',
    'project_reservations',
    'inventory_counts',
    'item_conditions',
    'document_lines',
  ]) {
    renameIfNeeded(`${name}_v30`, name);
  }

  db.exec(`
    CREATE TABLE IF NOT EXISTS project_reservations (
      project_id INTEGER NOT NULL,
      item_id INTEGER NOT NULL,
      location_id INTEGER NOT NULL,
      quantity REAL NOT NULL DEFAULT 0,
      PRIMARY KEY (project_id, item_id, location_id)
    );
    CREATE TABLE IF NOT EXISTS project_items (
      project_id INTEGER NOT NULL,
      item_id INTEGER NOT NULL,
      quantity REAL NOT NULL DEFAULT 1,
      PRIMARY KEY (project_id, item_id)
    );
    CREATE TABLE IF NOT EXISTS inventory_counts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      session_id INTEGER NOT NULL,
      item_id INTEGER NOT NULL,
      counted_quantity REAL NOT NULL DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS item_conditions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      item_id INTEGER NOT NULL,
      condition TEXT NOT NULL,
      quantity REAL NOT NULL DEFAULT 0
    );
  `);
  db.exec('CREATE INDEX IF NOT EXISTS idx_project_reservations_item_loc ON project_reservations(item_id, location_id)');
}

export function diagnoseDatabase() {
  ensureStockReservesView();
  const purged = purgeStaleReservations();
  const integrity = (db.pragma('integrity_check') as any[])[0]?.integrity_check;
  const foreign = db.pragma('foreign_key_check') as any[];
  const negatives = db.prepare('SELECT COUNT(*) AS c FROM inventory WHERE quantity < 0').get() as any;
  const orphanInv = db.prepare(`SELECT COUNT(*) AS c FROM inventory i
    LEFT JOIN items it ON it.id = i.item_id WHERE it.id IS NULL`).get() as any;
  const orphanTx = db.prepare(`SELECT COUNT(*) AS c FROM transactions t
    LEFT JOIN items it ON it.id = t.item_id WHERE it.id IS NULL`).get() as any;
  const drift = listInventoryLedgerDrift();
  const staleReserves = listStaleReservations();
  const reserveSummary = summarizeStockReserves();
  const issues: string[] = [];
  if (integrity !== 'ok') issues.push(`integrity_check: ${integrity}`);
  if (foreign.length) issues.push(`foreign_key_check: ${foreign.length} нарушений`);
  if (Number(negatives?.c) > 0) issues.push(`Отрицательные остатки: ${negatives.c}`);
  if (Number(orphanInv?.c) > 0) issues.push(`Осиротевшие остатки: ${orphanInv.c}`);
  if (Number(orphanTx?.c) > 0) issues.push(`Осиротевшие движения: ${orphanTx.c}`);
  if (drift.length > 0) issues.push(`Расхождение inventory ↔ ledger: ${drift.length} ячеек`);
  if (staleReserves.length > 0) issues.push(`Устаревшие резервы (проект не активен): ${staleReserves.length}`);
  if ((reserveSummary.over_reserved || []).length > 0) {
    issues.push(`Резерв выше on_hand: ${reserveSummary.over_reserved.length} позиций`);
  }
  return {
    ok: issues.length === 0 && integrity === 'ok',
    integrity,
    foreign_keys: foreign.length,
    negative_stock: Number(negatives?.c || 0),
    orphan_inventory: Number(orphanInv?.c || 0),
    orphan_transactions: Number(orphanTx?.c || 0),
    ledger_drift: drift.length,
    ledger_drift_rows: drift.slice(0, 40),
    stale_reserves: staleReserves.length,
    purged_stale_reserves: purged,
    over_reserved: (reserveSummary.over_reserved || []).length,
    active_reserves: Number(reserveSummary.line_count || 0),
    issues,
    checked_at: new Date().toISOString(),
  };
}

export function computeOrgHealth() {
  const diagnose = diagnoseDatabase();
  const overdueProjects = db.prepare(`
    SELECT id, order_no, name, target_name, due_date, status
    FROM projects
    WHERE due_date IS NOT NULL AND date(due_date) < date('now')
      AND status NOT IN ('consumed', 'finished', 'completed')
    ORDER BY due_date ASC
    LIMIT 40
  `).all() as any[];
  const overduePos = db.prepare(`
    SELECT po.id, po.order_no, po.expected_at, po.status, s.name AS supplier_name
    FROM purchase_orders po
    LEFT JOIN suppliers s ON s.id = po.supplier_id
    WHERE po.expected_at IS NOT NULL AND date(po.expected_at) < date('now')
      AND po.status IN ('ordered', 'partial')
    ORDER BY po.expected_at ASC
    LIMIT 40
  `).all() as any[];
  const hungReserves = listHungReserves(getReserveStaleDays());
  const overReserved = (summarizeStockReserves().over_reserved || []) as any[];
  const expiryRows = listExpiringLots(getExpiryWarnDays(), 60);
  const expiredLots = expiryRows.filter((row) => row.status === 'expired');
  const expiringLots = expiryRows.filter((row) => row.status === 'expiring');
  const staleDays = getReserveStaleDays();

  let autoReleased = 0;
  if (isReserveAutoReleaseEnabled() && hungReserves.length) {
    try {
      autoReleased = autoReleaseHungReserves(staleDays);
    } catch (e) {
      console.error('[Metrika] auto-release hung reserves failed:', e);
    }
  }

  let score = 100;
  const factors: Array<{ key: string; label: string; penalty: number; count: number }> = [];
  const penalize = (key: string, label: string, count: number, per: number, cap: number) => {
    if (!(count > 0)) return;
    const penalty = Math.min(cap, count * per);
    score -= penalty;
    factors.push({ key, label, penalty, count });
  };
  if (diagnose.integrity !== 'ok') penalize('integrity', 'Целостность SQLite', 1, 40, 40);
  penalize('fk', 'Нарушения FK', Number(diagnose.foreign_keys || 0), 5, 20);
  penalize('negative', 'Отрицательные остатки', Number(diagnose.negative_stock || 0), 4, 16);
  penalize('drift', 'Расхождение ledger', Number(diagnose.ledger_drift || 0), 2, 20);
  penalize('over_reserved', 'Резерв выше on_hand', Number(diagnose.over_reserved || 0), 3, 15);
  const hungAfter = autoReleased > 0 ? listHungReserves(staleDays) : hungReserves;
  penalize('hung_reserves', `Зависшие резервы (>${staleDays} дн.)`, hungAfter.length, 3, 18);
  penalize('overdue_projects', 'Просроченные заказы-наряды', overdueProjects.length, 2, 12);
  penalize('overdue_po', 'Просроченные поставки', overduePos.length, 2, 12);
  penalize('expired_lots', 'Просроченные партии', expiredLots.length, 4, 20);
  penalize('expiring_lots', 'Партии с истекающим сроком', expiringLots.length, 1, 10);
  score = Math.max(0, Math.min(100, Math.round(score)));

  let grade = 'A';
  if (score < 90) grade = 'B';
  if (score < 75) grade = 'C';
  if (score < 50) grade = 'D';
  if (score < 30) grade = 'F';

  return {
    score,
    grade,
    factors,
    diagnose,
    overdue_projects: overdueProjects,
    overdue_pos: overduePos,
    hung_reserves: hungAfter,
    over_reserved: overReserved,
    expired_lots: expiredLots,
    expiring_lots: expiringLots,
    expiry_warn_days: getExpiryWarnDays(),
    reserve_stale_days: staleDays,
    reserve_auto_released: autoReleased,
    checked_at: new Date().toISOString(),
  };
}

const FIELD_LABELS: Record<string, string> = {
  name: 'Название',
  sku: 'Артикул',
  barcode: 'Штрихкод',
  category: 'Категория',
  min_stock: 'Мин. остаток',
  max_stock: 'Макс. остаток',
  reorder_point: 'Точка заказа',
  description: 'Описание',
  print_name: 'Название для печати',
  unit_id: 'Ед. изм.',
  sale_price: 'Цена',
  cost_price: 'Учётная цена',
  origin: 'Страна',
  manufacturer: 'Производитель',
  brand: 'Бренд',
  parent_item_id: 'Родительский товар',
  variant_label: 'Вариант',
  item_type: 'Тип номенклатуры',
  track_lots: 'Партионный учёт',
  track_serials: 'Серийные номера',
  lot_policy: 'Политика партий',
  package_qty: 'Упаковка',
  price_basis: 'Базис цены',
  weight_g: 'Вес',
  storage_note: 'Хранение',
  supplier_sku: 'Артикул поставщика',
  purchase_url: 'Ссылка',
  lead_time_days: 'Срок поставки',
  moq: 'MOQ',
  pack_multiple: 'Кратность',
  contact: 'Контакт',
  note: 'Заметка',
  email: 'Email',
  phone: 'Телефон',
  inn: 'ИНН',
  address: 'Адрес',
  priority: 'Приоритет',
  default_lead_days: 'Срок поставки по умолч.',
  is_active: 'Активен',
  color: 'Цвет',
  location_type: 'Тип адреса',
  parent_location_id: 'Родитель',
  zone_id: 'Зона',
  capacity_qty: 'Вместимость',
  aisle: 'Проход',
  rack: 'Стеллаж',
  shelf_level: 'Полка',
  symbol: 'Обозначение',
  decimal_places: 'Знаков после запятой',
  code: 'Код',
  is_base: 'Базовая',
  supplier_id: 'Поставщик',
  expected_at: 'Ожидаемая дата',
  order_no: 'Номер заказа',
  status: 'Статус',
  prefix: 'Префикс',
  parent_id: 'Родитель',
  display_name: 'Имя',
  first_name: 'Имя (ФИО)',
  last_name: 'Фамилия',
  middle_name: 'Отчество',
  login: 'Логин',
  role: 'Роль',
  permissions_json: 'Права',
  location_scope_json: 'Склады (область)',
  password_hash: 'Пароль',
};

function displayChangeValue(field: string, value: string | null) {
  if (value == null || value === '') return '—';
  if (field === 'is_active') {
    if (value === '1' || value === 'true') return 'активен';
    if (value === '0' || value === 'false') return 'выключен';
  }
  if (field === 'role') {
    const roles: Record<string, string> = { admin: 'админ', user: 'пользователь', operator: 'оператор' };
    return roles[value] || value;
  }
  if (field === 'password_hash') return value ? 'задан' : 'не задан';
  if (field === 'permissions_json' || field === 'location_scope_json') {
    try {
      const parsed = JSON.parse(value);
      if (Array.isArray(parsed)) return parsed.length ? `${parsed.length} склад(ов)` : 'без ограничений';
      if (parsed && typeof parsed === 'object') {
        const on = Object.entries(parsed).filter(([, v]) => v === true).map(([k]) => k);
        return on.length ? on.slice(0, 8).join(', ') + (on.length > 8 ? '…' : '') : 'без отдельных прав';
      }
    } catch {  }
  }
  if (value.length > 120) return `${value.slice(0, 117)}…`;
  return value;
}

export function formatEntityChangeSummary(
  changes: EntityChangeLine[],
  opts: { subject?: string; verb?: string } = {},
) {
  if (!changes.length) return opts.subject ? `${opts.verb || 'Изменён'} ${opts.subject} (без изменения полей)` : 'Без изменения полей';
  const lines = changes.map((c) => {
    const from = displayChangeValue(c.field, c.old_value);
    const to = displayChangeValue(c.field, c.new_value);
    return `${c.field_label}: «${from}» → «${to}»`;
  });
  const head = opts.subject
    ? `${opts.verb || 'Изменён'} ${opts.subject}`
    : (opts.verb || 'Изменены поля');
  const body = lines.join('; ');
  const full = `${head}: ${body}`;
  return full.length > 1900 ? `${full.slice(0, 1897)}…` : full;
}

export function collectEntityChanges(
  before: Record<string, unknown> | null | undefined,
  after: Record<string, unknown>,
  fields: string[],
): EntityChangeLine[] {
  if (!before) return [];
  const out: EntityChangeLine[] = [];
  for (const field of fields) {
    const oldValue = normalizeChangeValue(before[field]);
    const newValue = normalizeChangeValue(after[field]);
    if (oldValue === newValue) continue;
    out.push({
      field,
      field_label: fieldLabel(field),
      old_value: oldValue,
      new_value: newValue,
    });
  }
  return out;
}

export function logEntityChanges(
  entity: string,
  entityId: number,
  before: Record<string, unknown> | null | undefined,
  after: Record<string, unknown>,
  fields: string[],
  userName?: string | null,
): EntityChangeLine[] {
  const changes = collectEntityChanges(before, after, fields);
  if (!db || !entityId || !changes.length) return changes;
  const insert = db.prepare(`INSERT INTO entity_changes (entity, entity_id, field, old_value, new_value, user_name) VALUES (?, ?, ?, ?, ?, ?)`);
  for (const row of changes) {
    insert.run(entity, entityId, row.field, row.old_value, row.new_value, userName || null);
  }
  return changes;
}

export function listEntityChanges(filters: { entity?: string; entityId?: number; limit?: number } = {}) {
  const limit = Math.max(1, Math.min(500, Number(filters.limit) || 100));
  if (filters.entity && filters.entityId) {
    return db.prepare(`SELECT * FROM entity_changes WHERE entity = ? AND entity_id = ? ORDER BY id DESC LIMIT ?`)
      .all(filters.entity, Number(filters.entityId), limit);
  }
  if (filters.entity) {
    return db.prepare(`SELECT * FROM entity_changes WHERE entity = ? ORDER BY id DESC LIMIT ?`)
      .all(filters.entity, limit);
  }
  return db.prepare(`SELECT * FROM entity_changes ORDER BY id DESC LIMIT ?`).all(limit);
}

export function fieldLabel(field: string) {
  if (FIELD_LABELS[field]) return FIELD_LABELS[field];
  if (String(field || '').startsWith('cf:') && db) {
    const key = String(field).slice(3);
    try {
      const def = db.prepare(
        `SELECT label FROM custom_field_defs WHERE entity = 'item' AND field_key = ? LIMIT 1`,
      ).get(key) as any;
      if (def?.label) return String(def.label);
    } catch {  }
    return key || field;
  }
  return field;
}

export function persistEntityChangeLines(
  entity: string,
  entityId: number,
  lines: EntityChangeLine[],
  userName?: string | null,
): EntityChangeLine[] {
  if (!db || !entityId || !lines.length) return lines;
  const insert = db.prepare(
    `INSERT INTO entity_changes (entity, entity_id, field, old_value, new_value, user_name) VALUES (?, ?, ?, ?, ?, ?)`,
  );
  for (const row of lines) {
    insert.run(entity, entityId, row.field, row.old_value, row.new_value, userName || null);
  }
  return lines;
}

export function mapDbError(error: any): Error {
  const message = String(error?.message || error || '');
  if (message.includes('UNIQUE') && message.toLowerCase().includes('barcode')) {
    return new Error('Этот штрихкод уже используется');
  }
  if (message.includes('UNIQUE')) return new Error('Запись с такими данными уже существует');
  if (message.includes('FOREIGN KEY')) return new Error('Нельзя удалить запись: есть связанные данные');
  return error instanceof Error ? error : new Error(message || 'Ошибка базы данных');
}

export function getDb() {
  if (!db) throw new Error('База организации не открыта');
  return db;
}

export function getDatabasePath() {
  return dbPath;
}

export function closeDatabase() {
  try {
    const { closeNativeOrgDb } = require('./nativeCore') as typeof import('./nativeCore');
    closeNativeOrgDb();
  } catch { /* native optional */ }
  if (!db) return;
  try { db.pragma('wal_checkpoint(TRUNCATE)'); } catch {  }
  try { db.close(); } catch {  }
  db = undefined as any;
  dbPath = '';
  unbindDatabase();
}

export function stampedFileName(base: string, ext: string) {
  const cleanBase = String(base || 'metrika').replace(/[\\/:*?"<>|]+/g, '-').replace(/\s+/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '') || 'metrika';
  const cleanExt = String(ext || 'dat').replace(/^\./, '');
  const now = new Date();
  const pad = (value: number) => String(value).padStart(2, '0');
  const stamp = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`;
  return `${cleanBase}_${stamp}.${cleanExt}`;
}

/** Prefer SQLite Online Backup API; fall back to checkpoint + copy. */
export async function backupDatabase(destination: string) {
  if (!db) throw new Error('База организации не открыта');
  fs.mkdirSync(path.dirname(destination), { recursive: true });
  try {
    await db.backup(destination);
    return destination;
  } catch (error) {
    console.warn('[Metrika] Database#backup failed, using checkpoint copy:', error);
    db.pragma('wal_checkpoint(TRUNCATE)');
    fs.copyFileSync(dbPath, destination);
    return destination;
  }
}

export async function restoreDatabase(source: string) {
  if (path.resolve(source) === path.resolve(dbPath)) throw new Error('Выберите файл резервной копии, а не активную базу');
  const stagedPath = `${dbPath}.restore-${Date.now()}`;
  const safetyPath = path.join(path.dirname(dbPath), 'backups', `metrika-before-import-${new Date().toISOString().replace(/[:.]/g, '-')}.db`);
  fs.mkdirSync(path.dirname(safetyPath), { recursive: true });
  let sourceDb: Database.Database | null = null;
  try {
    sourceDb = new Database(source, { readonly: true, fileMustExist: true });
    const integrity = (sourceDb.pragma('integrity_check') as any[])[0]?.integrity_check;
    if (integrity !== 'ok') throw new Error('Файл базы данных поврежден');
    const tables = new Set((sourceDb.prepare("SELECT name FROM sqlite_master WHERE type = 'table'").all() as any[]).map((row) => row.name));
    for (const table of ['items', 'locations', 'inventory', 'transactions']) {
      if (!tables.has(table)) throw new Error('Файл не похож на резервную копию Metrika: отсутствуют основные таблицы');
    }
    await sourceDb.backup(stagedPath);
  } catch (error) {
    if (sourceDb?.open) sourceDb.close();
    if (fs.existsSync(stagedPath)) fs.rmSync(stagedPath, { force: true });
    throw error instanceof Error ? error : new Error('Не удалось прочитать резервную копию');
  }
  if (sourceDb?.open) sourceDb.close();

  const stagedDb = new Database(stagedPath, { readonly: true, fileMustExist: true });
  const stagedIntegrity = (stagedDb.pragma('integrity_check') as any[])[0]?.integrity_check;
  stagedDb.close();
  if (stagedIntegrity !== 'ok') {
    fs.rmSync(stagedPath, { force: true });
    throw new Error('Не удалось проверить подготовленную базу');
  }

  db.pragma('wal_checkpoint(TRUNCATE)');
  const currentPath = dbPath;
  db.close();
  try {
    fs.copyFileSync(currentPath, safetyPath);
    fs.copyFileSync(stagedPath, currentPath);
    initDatabase(currentPath);
    fs.rmSync(stagedPath, { force: true });
    return safetyPath;
  } catch (error) {
    if (db?.open) db.close();
    if (fs.existsSync(safetyPath)) fs.copyFileSync(safetyPath, currentPath);
    initDatabase(currentPath);
    if (fs.existsSync(stagedPath)) fs.rmSync(stagedPath, { force: true });
    throw error instanceof Error ? error : new Error('Не удалось восстановить резервную копию');
  }
}

export {
  normalizeQty,
  decimalPlacesForItem,
  normalizeQtyForItem,
  normalizeLotId,
  getStockAtLocation,
  setStockAtLocation,
  addStockAtLocation,
  findOrCreateLot,
  listItemLots,
  listExpiringLots,
  getExpiryWarnDays,
  getReserveStaleDays,
  isReserveAutoReleaseEnabled,
  listHungReserves,
  autoReleaseHungReserves,
  listLotsAtLocation,
  applyCountDeltaAtLocation,
  allocateLotsForIssue,
  parseSerialList,
  listItemSerials,
  listSerialsAtLocation,
  receiveSerials,
  issueSerials,
  transferSerials,
  ensureStockReservesView,
  purgeStaleReservations,
  ACTIVE_RESERVE_STATUSES,
  getReservedQty,
  listStockReserves,
  summarizeStockReserves,
  listStaleReservations,
  reserveStatusSql,
  insertLedger,
  backfillLegacyMoveEndpoints,
  computeLedgerBalances,
  listInventoryLedgerDrift,
  rebuildInventoryFromLedger,
  healLedgerDriftToInventory,
  transferStockRustPreferred,
} from './stock';
export type { LedgerEntry } from './stock';

export {
  ensureDefaultBomVersion,
  listBomVersions,
  saveBomVersion,
  setDefaultBomVersion,
  copyBomVersion,
  deleteBomVersion,
  listKitAlternatives,
  kitComponentDemandQty,
  listKitComponents,
  isBomItemType,
  listItemParentKits,
  upsertKitComponent,
  removeKitComponent,
  upsertKitAlternative,
  removeKitAlternative,
  resolveKitBomLines,
  listProjectOperations,
  addProjectOperation,
  listTechOperations,
  saveTechOperation,
  deleteTechOperation,
  applyTechOpsToProject,
  setProjectOperationDone,
  removeProjectOperation,
  computeProjectPlannedCost,
  computeProjectWipValue,
  computeProjectActualCostFromReservations,
  refreshProjectCostFields,
  applyFinishedGoodCost,
  summarizeOrgWip,
  assignProject,
  resolveUnpackComponents,
  createPackFromItem,
} from './bom';

export {
  listItemAnalogs,
  addItemAnalog,
  removeItemAnalog,
  listItemCharacteristics,
  upsertItemCharacteristic,
  removeItemCharacteristic,
  listCharacteristicNameHints,
  nextCatalogCode,
  listItemVariants,
  createItemVariant,
  normalizeBarcodes,
  barcodeCore,
  barcodeCandidates,
  expandBarcodesForStorage,
  findItemIdByBarcode,
  findLocationIdByBarcode,
  assertBarcodesAvailable,
  syncItemBarcodes,
  barcodesForItem,
  attachBarcodes,
} from './catalogExtras';

export {
  CUSTOM_FIELD_ENTITIES,
  evaluateCustomFormula,
  buildItemFormulaVars,
  computeItemFormulaFields,
  normalizeCustomFieldEntity,
  listCustomFieldDefs,
  listItemCustomValues,
  upsertCustomFieldDef,
  archiveCustomFieldDef,
  listCounterpartyCustomValues,
  saveCounterpartyCustomValues,
  listEmployeeCustomValues,
  saveEmployeeCustomValues,
  listDocumentCustomValues,
  saveDocumentCustomValues,
  saveItemCustomValues,
  recomputeItemFormulaValues,
} from './customFields';
export type { CustomFieldEntity } from './customFields';

export {
  getDocStatusLabels,
  getDocWorkflowExtras,
  displayDocumentStatus,
  setDocumentWorkflowStatus,
  getAttachmentsRoot,
  attachmentAbsPath,
  listDocumentAttachments,
  getDocumentAttachment,
  nextAttachmentVersion,
  insertDocumentAttachment,
  deleteDocumentAttachment,
  nextDocumentNo,
  listDocumentSeries,
  saveDocumentSeries,
  previewNextDocumentNo,
  resetDocumentSeriesCounter,
  upsertDocument,
  getDocumentById,
  listDocumentChildren,
} from './documentsDb';
export type { DocWorkflowExtra } from './documentsDb';

export type { EntityChangeLine } from './customFields';
