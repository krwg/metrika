import fs from 'fs';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';
import { DatabaseSync } from 'node:sqlite';

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'metrika-items-list-'));
const dbPath = path.join(tmp, 'items.db');
const db = new DatabaseSync(dbPath);
db.exec('PRAGMA journal_mode = WAL');
db.exec(`
CREATE TABLE units (id INTEGER PRIMARY KEY, name TEXT, symbol TEXT, decimal_places INTEGER DEFAULT 0, is_active INTEGER DEFAULT 1);
CREATE TABLE items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  barcode TEXT, name TEXT NOT NULL, sku TEXT, category TEXT, brand TEXT,
  min_stock REAL DEFAULT 0, max_stock REAL, reorder_point REAL,
  cost_price REAL, sale_price REAL, unit_id INTEGER, item_type TEXT DEFAULT 'product',
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE locations (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, barcode TEXT);
CREATE TABLE inventory (
  item_id INTEGER NOT NULL, location_id INTEGER NOT NULL, lot_id INTEGER NOT NULL DEFAULT 0,
  quantity REAL NOT NULL DEFAULT 0,
  PRIMARY KEY (item_id, location_id, lot_id)
);
CREATE TABLE projects (id INTEGER PRIMARY KEY AUTOINCREMENT, status TEXT NOT NULL DEFAULT 'draft');
CREATE TABLE project_reservations (
  project_id INTEGER NOT NULL, item_id INTEGER NOT NULL, location_id INTEGER NOT NULL, quantity REAL NOT NULL,
  PRIMARY KEY (project_id, item_id, location_id)
);
CREATE TABLE item_conditions (item_id INTEGER NOT NULL, condition TEXT NOT NULL, quantity REAL NOT NULL);
CREATE TABLE item_barcodes (item_id INTEGER NOT NULL, barcode TEXT NOT NULL);
CREATE TABLE item_photos (id INTEGER PRIMARY KEY AUTOINCREMENT, item_id INTEGER NOT NULL, file_path TEXT);
CREATE TABLE transactions (
  id INTEGER PRIMARY KEY AUTOINCREMENT, item_id INTEGER, timestamp TEXT, reversed_at TEXT
);
INSERT INTO units (id, name, symbol) VALUES (1, 'шт', 'шт.');
INSERT INTO locations (name, barcode) VALUES ('A-01', 'LOC1');
`);

const N = Number(process.env.METRIKA_ITEMS_BENCH_N || 10000);
const insert = db.prepare(
  `INSERT INTO items (barcode, name, sku, category, brand, min_stock, unit_id) VALUES (?, ?, ?, ?, ?, ?, 1)`,
);
const inv = db.prepare(
  `INSERT INTO inventory (item_id, location_id, lot_id, quantity) VALUES (?, 1, 0, ?)`,
);
db.exec('BEGIN');
for (let i = 1; i <= N; i++) {
  insert.run(
    `BC${String(i).padStart(6, '0')}`,
    `Item ${String(i).padStart(5, '0')}`,
    `SKU-${i}`,
    i % 7 === 0 ? 'Fasteners' : 'General',
    i % 11 === 0 ? 'Acme' : null,
    i % 50 === 0 ? 10 : 0,
  );
  if (i % 3 === 0) inv.run(i, (i % 20) + 1);
}
db.exec('COMMIT');

db.exec(`
CREATE INDEX IF NOT EXISTS idx_items_name ON items(name COLLATE NOCASE);
CREATE INDEX IF NOT EXISTS idx_items_sku ON items(sku);
CREATE INDEX IF NOT EXISTS idx_items_barcode ON items(barcode);
CREATE INDEX IF NOT EXISTS idx_items_category ON items(category);
CREATE INDEX IF NOT EXISTS idx_item_barcodes_barcode ON item_barcodes(barcode);
`);

const STOCK_JOINS = `
  LEFT JOIN (
    SELECT item_id, COALESCE(SUM(quantity), 0) AS on_hand
    FROM inventory GROUP BY item_id
  ) inv_agg ON inv_agg.item_id = i.id
  LEFT JOIN (
    SELECT pr.item_id AS item_id, COALESCE(SUM(pr.quantity), 0) AS reserved
    FROM project_reservations pr
    JOIN projects p ON p.id = pr.project_id
    WHERE p.status IN ('reserved','picking','picked','assembly')
    GROUP BY pr.item_id
  ) res_agg ON res_agg.item_id = i.id
  LEFT JOIN (
    SELECT item_id,
      COALESCE(SUM(CASE WHEN condition != 'ok' THEN quantity ELSE 0 END), 0) AS blocked_qty,
      COALESCE(SUM(CASE WHEN condition = 'ok' THEN quantity ELSE 0 END), 0) AS ok_qty
    FROM item_conditions GROUP BY item_id
  ) cond_agg ON cond_agg.item_id = i.id
`;

function pageFirst(limit = 200) {
  const t0 = process.hrtime.bigint();
  const total = db.prepare(`SELECT COUNT(*) AS c FROM items i ${STOCK_JOINS}`).get().c;
  const ids = db.prepare(`
    SELECT i.id FROM items i ${STOCK_JOINS}
    ORDER BY i.name COLLATE NOCASE LIMIT ? OFFSET 0
  `).all(limit).map((r) => r.id);
  const placeholders = ids.map(() => '?').join(',');
  const rows = db.prepare(`
    SELECT i.id, i.name, i.sku, i.barcode,
      COALESCE(inv_agg.on_hand, 0) AS on_hand,
      COALESCE(res_agg.reserved, 0) AS reserved,
      COALESCE((
        SELECT GROUP_CONCAT(l.name, ', ')
        FROM inventory places JOIN locations l ON l.id = places.location_id
        WHERE places.item_id = i.id AND places.quantity > 0
      ), '') AS places_label
    FROM items i
    ${STOCK_JOINS}
    WHERE i.id IN (${placeholders})
    ORDER BY i.name COLLATE NOCASE
  `).all(...ids);
  const ms = Number(process.hrtime.bigint() - t0) / 1e6;
  return { total: Number(total), rows: rows.length, ms };
}

function searchPrefix(mode, q, limit = 50) {
  let where = '1=1';
  const params = [];
  if (mode === 'barcode') {
    where = `(IFNULL(i.barcode,'') LIKE ? OR EXISTS (SELECT 1 FROM item_barcodes b WHERE b.item_id = i.id AND b.barcode LIKE ?))`;
    params.push(`%${q}%`, `%${q}%`);
  } else if (mode === 'name') {
    where = 'i.name LIKE ?';
    params.push(`%${q}%`);
  } else if (mode === 'category') {
    where = `IFNULL(i.category,'') LIKE ?`;
    params.push(`%${q}%`);
  }
  return db.prepare(`
    SELECT i.id FROM items i ${STOCK_JOINS} WHERE ${where}
    ORDER BY i.name COLLATE NOCASE LIMIT ?
  `).all(...params, limit);
}

pageFirst(200);
const coldish = pageFirst(200);
const budget = Number(process.env.METRIKA_ITEMS_LIST_BUDGET_MS || 100);
const nameHits = searchPrefix('name', 'Item 0001');
const barcodeHits = searchPrefix('barcode', 'BC00001');
const catHits = searchPrefix('category', 'Fasteners');

const ok =
  coldish.total === N
  && coldish.rows === 200
  && coldish.ms < budget
  && nameHits.length >= 1
  && barcodeHits.length >= 1
  && catHits.length >= 1;

const report = {
  ok,
  n: N,
  firstPageMs: Number(coldish.ms.toFixed(2)),
  budgetMs: budget,
  total: coldish.total,
  pageRows: coldish.rows,
  nameHits: nameHits.length,
  barcodeHits: barcodeHits.length,
  catHits: catHits.length,
  method: 'node:sqlite id-first page + hydrate; indexes on name/sku/barcode/category',
  dbPath,
  script: path.relative(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), fileURLToPath(import.meta.url)),
};

console.log(JSON.stringify(report, null, 2));
db.close();
if (!ok) process.exit(1);
