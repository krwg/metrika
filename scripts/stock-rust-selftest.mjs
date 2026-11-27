import fs from 'fs';
import os from 'os';
import path from 'path';
import { createRequire } from 'module';
import { fileURLToPath } from 'url';
import { DatabaseSync } from 'node:sqlite';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(path.join(root, 'package.json'));

let rust;
try {
  rust = require(path.join(root, 'crates/metrika-napi'));
} catch (error) {
  const msg = error instanceof Error ? error.message : String(error);
  console.log('stock-rust-selftest: addon missing:', msg);
  if (process.env.METRIKA_REQUIRE_RUST_STOCK === '1') process.exit(1);
  console.log(JSON.stringify({ ok: true, skipped: true }));
  process.exit(0);
}

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'metrika-rust-stock-'));
const dbPath = path.join(tmp, 'stock.db');
const db = new DatabaseSync(dbPath);
db.exec(`
PRAGMA foreign_keys = ON;
CREATE TABLE units (id INTEGER PRIMARY KEY, decimal_places INTEGER NOT NULL DEFAULT 0);
CREATE TABLE items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  unit_id INTEGER,
  track_lots INTEGER NOT NULL DEFAULT 0,
  lot_policy TEXT NOT NULL DEFAULT 'fifo',
  track_serials INTEGER NOT NULL DEFAULT 0,
  item_type TEXT NOT NULL DEFAULT 'product'
);
CREATE TABLE locations (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, capacity_qty REAL);
CREATE TABLE lots (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  item_id INTEGER NOT NULL,
  lot_no TEXT NOT NULL,
  expiry_date TEXT,
  unit_cost REAL,
  note TEXT,
  received_at TEXT DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(item_id, lot_no)
);
CREATE TABLE serial_numbers (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  item_id INTEGER NOT NULL,
  serial_no TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'in_stock',
  location_id INTEGER,
  lot_id INTEGER,
  document_ref_in TEXT,
  document_ref_out TEXT,
  note TEXT,
  received_at TEXT DEFAULT CURRENT_TIMESTAMP,
  issued_at TEXT,
  UNIQUE(item_id, serial_no)
);
CREATE TABLE inventory (
  item_id INTEGER NOT NULL,
  location_id INTEGER NOT NULL,
  lot_id INTEGER NOT NULL DEFAULT 0,
  quantity REAL NOT NULL DEFAULT 0,
  PRIMARY KEY (item_id, location_id, lot_id)
);
CREATE TABLE projects (id INTEGER PRIMARY KEY AUTOINCREMENT, status TEXT NOT NULL DEFAULT 'draft');
CREATE TABLE project_reservations (
  project_id INTEGER NOT NULL,
  item_id INTEGER NOT NULL,
  location_id INTEGER NOT NULL,
  quantity REAL NOT NULL,
  PRIMARY KEY (project_id, item_id, location_id)
);
CREATE TABLE transactions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  item_id INTEGER,
  location_id INTEGER,
  type TEXT,
  quantity REAL,
  comment TEXT,
  reason TEXT,
  source TEXT,
  from_location_id INTEGER,
  to_location_id INTEGER,
  document_ref TEXT,
  project_id INTEGER,
  user_name TEXT,
  lot_id INTEGER,
  timestamp TEXT DEFAULT CURRENT_TIMESTAMP
);
INSERT INTO items (name, track_lots, lot_policy) VALUES ('Widget', 1, 'fifo');
INSERT INTO locations (name) VALUES ('A');
INSERT INTO locations (name) VALUES ('B');
INSERT INTO lots (id, item_id, lot_no, received_at) VALUES (1, 1, 'L1', '2024-01-01');
INSERT INTO lots (id, item_id, lot_no, received_at) VALUES (2, 1, 'L2', '2024-02-01');
`);
db.close();

function assert(cond, msg) {
  if (!cond) throw new Error(msg);
}

assert(rust.ping() === 'pong', 'ping');
assert(rust.normalizeQty(1.2345, 2) === 1.23, 'normalizeQty');
if (typeof rust.openOrgDb === 'function') {
  rust.openOrgDb(dbPath);
  assert(rust.orgDbPath() === dbPath, 'owned path');
}

rust.setStockAtLocation(dbPath, 1, 1, 3, 1);
rust.setStockAtLocation(dbPath, 1, 1, 5, 2);
assert(rust.getStockAtLocation(dbPath, 1, 1) === 8, `on hand 8 got ${rust.getStockAtLocation(dbPath, 1, 1)}`);

let rejected = false;
try {
  rust.addStockAtLocation(dbPath, 1, 1, -100, 1);
} catch {
  rejected = true;
}
assert(rejected, 'reject negative stock');

const slices = rust.allocateLotsForIssue(dbPath, 1, 1, 4).map((s) => ({
  lot_id: Number(s.lot_id ?? s.lotId),
  quantity: Number(s.quantity),
}));
assert(slices.length === 2, `two slices got ${JSON.stringify(slices)}`);
assert(slices[0].lot_id === 1 && slices[0].quantity === 3, `fifo first lot ${JSON.stringify(slices[0])}`);
assert(slices[1].lot_id === 2 && slices[1].quantity === 1, `fifo second lot ${JSON.stringify(slices[1])}`);

rust.transferStock(dbPath, 1, 1, 2, 4, 'test-move', null);
assert(rust.getStockAtLocation(dbPath, 1, 1) === 4, 'after transfer from');
assert(rust.getStockAtLocation(dbPath, 1, 2) === 4, 'after transfer to');

const check = new DatabaseSync(dbPath);
const moves = check.prepare("SELECT COUNT(*) AS c FROM transactions WHERE type = 'move'").get().c;
check.close();
assert(Number(moves) === 2, 'two move ledger rows');

if (typeof rust.applyCountDeltaAtLocation === 'function') {
  const counted = rust.applyCountDeltaAtLocation(dbPath, {
    item_id: 1,
    location_id: 2,
    target_quantity: 6,
    comment: 'rev',
    reason: 'stocktake',
    source: 'TEST',
    skip_serials: true,
    auto_surplus_lot_no: 'REV-SELF',
  });
  assert(counted.target === 6 && counted.previous === 4, `count delta ${JSON.stringify(counted)}`);
  assert(rust.getStockAtLocation(dbPath, 1, 2) === 6, 'after count delta');
}

if (typeof rust.closeOrgDb === 'function') rust.closeOrgDb();
console.log(JSON.stringify({ ok: true, dbPath, moves: Number(moves), owned: true, countDelta: true }));
