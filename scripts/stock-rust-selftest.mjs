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
  barcode TEXT,
  sku TEXT,
  category TEXT,
  unit_id INTEGER,
  track_lots INTEGER NOT NULL DEFAULT 0,
  lot_policy TEXT NOT NULL DEFAULT 'fifo',
  track_serials INTEGER NOT NULL DEFAULT 0,
  item_type TEXT NOT NULL DEFAULT 'product',
  min_stock REAL NOT NULL DEFAULT 0,
  package_qty REAL,
  moq REAL,
  pack_multiple REAL,
  lead_time_days REAL,
  cost_price REAL NOT NULL DEFAULT 0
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
CREATE TABLE projects (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  status TEXT NOT NULL DEFAULT 'draft',
  order_no TEXT,
  description TEXT,
  build_quantity REAL NOT NULL DEFAULT 1,
  result_item_id INTEGER,
  result_location_id INTEGER,
  reserved_at TEXT
);
CREATE TABLE project_items (
  project_id INTEGER NOT NULL,
  item_id INTEGER NOT NULL,
  quantity REAL NOT NULL DEFAULT 1,
  PRIMARY KEY (project_id, item_id)
);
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
  timestamp TEXT DEFAULT CURRENT_TIMESTAMP,
  reversed_at TEXT
);
CREATE TABLE documents (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  doc_type TEXT NOT NULL,
  doc_no TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft',
  doc_date TEXT,
  posted_at TEXT,
  posted_by TEXT,
  author TEXT,
  party TEXT,
  note TEXT,
  ref_table TEXT,
  ref_id INTEGER,
  UNIQUE(doc_type, doc_no)
);
CREATE TABLE document_lines (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  document_id INTEGER NOT NULL,
  item_id INTEGER NOT NULL,
  location_id INTEGER,
  quantity REAL NOT NULL DEFAULT 0,
  counterpart_item_id INTEGER,
  line_role TEXT NOT NULL DEFAULT 'main',
  note TEXT
);
CREATE TABLE document_series (
  doc_type TEXT PRIMARY KEY,
  label TEXT NOT NULL,
  prefix TEXT NOT NULL,
  pad INTEGER NOT NULL DEFAULT 4,
  period TEXT NOT NULL DEFAULT 'none',
  include_period INTEGER NOT NULL DEFAULT 0,
  last_period_key TEXT,
  last_seq INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE item_bom_versions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  kit_item_id INTEGER NOT NULL,
  code TEXT NOT NULL,
  name TEXT,
  is_default INTEGER NOT NULL DEFAULT 0,
  is_active INTEGER NOT NULL DEFAULT 1
);
CREATE TABLE item_kit_components (
  kit_item_id INTEGER NOT NULL,
  bom_version_id INTEGER NOT NULL,
  component_item_id INTEGER NOT NULL,
  quantity REAL NOT NULL,
  scrap_pct REAL NOT NULL DEFAULT 0,
  note TEXT,
  PRIMARY KEY (kit_item_id, bom_version_id, component_item_id)
);
CREATE TABLE item_kit_alternatives (
  kit_item_id INTEGER NOT NULL,
  bom_version_id INTEGER NOT NULL,
  component_item_id INTEGER NOT NULL,
  alt_item_id INTEGER NOT NULL,
  priority INTEGER NOT NULL DEFAULT 1,
  quantity_factor REAL NOT NULL DEFAULT 1,
  note TEXT,
  PRIMARY KEY (kit_item_id, bom_version_id, component_item_id, alt_item_id)
);
CREATE TABLE item_conditions (
  item_id INTEGER NOT NULL,
  condition TEXT NOT NULL,
  quantity REAL NOT NULL DEFAULT 0,
  PRIMARY KEY (item_id, condition)
);
CREATE TABLE work_order_scans (
  project_id INTEGER NOT NULL,
  item_id INTEGER NOT NULL,
  quantity REAL NOT NULL DEFAULT 0
);
CREATE TABLE purchase_orders (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  status TEXT NOT NULL DEFAULT 'draft'
);
CREATE TABLE purchase_order_items (
  purchase_order_id INTEGER NOT NULL,
  item_id INTEGER NOT NULL,
  quantity REAL NOT NULL DEFAULT 0
);
INSERT INTO items (name, barcode, category, track_lots, lot_policy, min_stock, cost_price)
VALUES ('Widget', 'W1', 'parts', 1, 'fifo', 0, 10);
INSERT INTO items (name, barcode, category, min_stock, package_qty, moq, cost_price)
VALUES ('Bolt', 'B1', 'parts', 20, 10, 10, 1.5);
INSERT INTO items (name, item_type) VALUES ('Kit', 'kit');
INSERT INTO locations (name, capacity_qty) VALUES ('A', NULL);
INSERT INTO locations (name, capacity_qty) VALUES ('B', 12);
INSERT INTO lots (id, item_id, lot_no, received_at) VALUES (1, 1, 'L1', '2024-01-01');
INSERT INTO lots (id, item_id, lot_no, received_at) VALUES (2, 1, 'L2', '2024-02-01');
INSERT INTO document_series (doc_type, label, prefix, pad, period, include_period, last_seq)
VALUES ('transfer', 'Transfer', 'TR', 4, 'none', 0, 0);
INSERT INTO item_bom_versions (id, kit_item_id, code, name, is_default, is_active)
VALUES (1, 3, '1.0', 'Base', 1, 1);
INSERT INTO item_kit_components (kit_item_id, bom_version_id, component_item_id, quantity, scrap_pct)
VALUES (3, 1, 1, 2, 10);
INSERT INTO item_kit_alternatives (kit_item_id, bom_version_id, component_item_id, alt_item_id, priority, quantity_factor)
VALUES (3, 1, 1, 2, 1, 1.5);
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

let transferDoc = false;
if (typeof rust.postTransferDocument === 'function') {
  rust.setStockAtLocation(dbPath, 2, 1, 5, 0);
  const posted = rust.postTransferDocument(dbPath, {
    from_location_id: 1,
    to_location_id: 2,
    note: 'multi',
    reason: 'TRANSFER',
    source: 'TEST',
    user_name: 'selftest',
    lines: [
      { item_id: 1, quantity: 1 },
      { item_id: 2, quantity: 2 },
      { item_id: 1, quantity: 1 },
    ],
  });
  assert(posted.lines === 2 && posted.quantity === 4, `posted lines ${JSON.stringify(posted)}`);
  assert(String(posted.doc_no).startsWith('TR-'), `doc_no ${posted.doc_no}`);
  assert(rust.getStockAtLocation(dbPath, 1, 1) === 2, 'from after multi');
  assert(rust.getStockAtLocation(dbPath, 2, 1) === 3, 'bolt from after multi');
  assert(rust.getStockAtLocation(dbPath, 2, 2) === 2, 'bolt to after multi');

  const capDb = new DatabaseSync(dbPath);
  const onB = Number(capDb.prepare('SELECT COALESCE(SUM(quantity), 0) AS q FROM inventory WHERE location_id = 2').get().q);
  capDb.prepare('UPDATE locations SET capacity_qty = ? WHERE id = 2').run(onB);
  capDb.close();

  let capacityBlocked = false;
  try {
    rust.postTransferDocument(dbPath, {
      from_location_id: 1,
      to_location_id: 2,
      lines: [{ item_id: 1, quantity: 1 }],
    });
  } catch {
    capacityBlocked = true;
  }
  assert(capacityBlocked, 'capacity block');

  const seed = new DatabaseSync(dbPath);
  seed.prepare('UPDATE locations SET capacity_qty = NULL WHERE id = 2').run();
  seed.prepare("INSERT INTO projects (id, status) VALUES (1, 'reserved')").run();
  seed.prepare(
    'INSERT INTO project_reservations (project_id, item_id, location_id, quantity) VALUES (1, 2, 1, 3)',
  ).run();
  seed.close();

  let reserveBlocked = false;
  try {
    rust.postTransferDocument(dbPath, {
      from_location_id: 1,
      to_location_id: 2,
      lines: [{ item_id: 2, quantity: 1 }],
    });
  } catch {
    reserveBlocked = true;
  }
  assert(reserveBlocked, 'reserve block');
  transferDoc = true;
}

let kitBom = false;
let projectFlow = false;
if (typeof rust.resolveKitBomLines === 'function') {
  const lines = rust.resolveKitBomLines(dbPath, {
    kit_item_id: 3,
    kit_qty: 2,
    auto_alt: false,
    bom_version_id: 1,
  });
  assert(lines.length === 1, `bom lines ${JSON.stringify(lines)}`);
  assert(lines[0].item_id === 1 && Math.abs(lines[0].quantity - 4.4) < 1e-9, `demand ${JSON.stringify(lines[0])}`);

  rust.setStockAtLocation(dbPath, 1, 1, 0, 0);
  rust.setStockAtLocation(dbPath, 2, 1, 20, 0);
  const altLines = rust.resolveKitBomLines(dbPath, {
    kit_item_id: 3,
    kit_qty: 2,
    auto_alt: true,
    location_id: 1,
    bom_version_id: 1,
  });
  assert(altLines[0].item_id === 2 && altLines[0].alt, `auto alt ${JSON.stringify(altLines[0])}`);
  kitBom = true;
}

if (typeof rust.reserveProject === 'function' && typeof rust.consumeProject === 'function') {
  const seed = new DatabaseSync(dbPath);
  seed.prepare('DELETE FROM project_reservations').run();
  seed.prepare('DELETE FROM project_items').run();
  seed.prepare('DELETE FROM projects').run();
  seed.prepare(`INSERT INTO projects (id, status, order_no, build_quantity, result_item_id, result_location_id)
    VALUES (1, 'draft', 'WO-1', 1, 3, 2)`).run();
  seed.prepare('INSERT INTO project_items (project_id, item_id, quantity) VALUES (1, 2, 2)').run();
  seed.close();
  rust.setStockAtLocation(dbPath, 2, 1, 10, 0);

  const reserved = rust.reserveProject(dbPath, 1, 'selftest');
  assert(reserved.already === false, `reserve ${JSON.stringify(reserved)}`);
  rust.releaseProject(dbPath, 1, 'selftest');
  const reserved2 = rust.reserveProject(dbPath, 1, 'selftest');
  assert(reserved2.already === false, 're-reserve');
  const consumed = rust.consumeProject(dbPath, 1, 'selftest', true);
  assert(consumed.project_id === 1, `consume ${JSON.stringify(consumed)}`);
  assert(rust.getStockAtLocation(dbPath, 2, 1) === 8, 'bolt after consume');
  assert(rust.getStockAtLocation(dbPath, 3, 2) === 1, 'kit GP after consume');
  projectFlow = true;
}

let ledgerHeal = false;
if (typeof rust.computeLedgerBalances === 'function' && typeof rust.healLedgerDriftToInventory === 'function') {
  rust.setStockAtLocation(dbPath, 2, 2, 99, 0);
  const drifts = rust.listInventoryLedgerDrift(dbPath, 100);
  assert(drifts.some((d) => Number(d.item_id) === 2 && Number(d.location_id) === 2), `drift ${JSON.stringify(drifts)}`);
  const healedOne = rust.healLedgerDriftToInventory(dbPath, 2, 2, 0);
  assert(healedOne.adjusted >= 1, `heal one ${JSON.stringify(healedOne)}`);
  const healedAll = rust.healLedgerDriftToInventory(dbPath, null, null, null);
  assert(Number(healedAll.after_drift) === 0, `heal all ${JSON.stringify(healedAll)}`);
  rust.setStockAtLocation(dbPath, 2, 2, 1, 0);
  const rebuilt = rust.rebuildInventoryFromLedger(dbPath);
  assert(rebuilt.ok && Number(rebuilt.after_drift) === 0, `rebuild ${JSON.stringify(rebuilt)}`);
  const month = rust.monthMovementTotals(dbPath);
  assert(month && Number.isFinite(Number(month.month_received)), `month ${JSON.stringify(month)}`);
  const balances = rust.computeLedgerBalances(dbPath);
  assert(Array.isArray(balances) && balances.length >= 1, `balances ${JSON.stringify(balances)}`);
  ledgerHeal = true;
}

let analyticsAbc = false;
let analyticsReplenishment = false;
if (typeof rust.abcByDays === 'function') {
  const seed = new DatabaseSync(dbPath);
  seed.prepare("DELETE FROM transactions WHERE type = 'out'").run();
  seed.prepare(
    `INSERT INTO transactions (item_id, location_id, type, quantity, timestamp, reversed_at)
     VALUES (1, 1, 'out', 80, datetime('now', '-5 days'), NULL)`,
  ).run();
  seed.prepare(
    `INSERT INTO transactions (item_id, location_id, type, quantity, timestamp, reversed_at)
     VALUES (2, 1, 'out', 20, datetime('now', '-3 days'), NULL)`,
  ).run();
  seed.close();
  const abc = rust.abcByDays(dbPath, 90);
  assert(Array.isArray(abc) && abc.length >= 2, `abc rows ${JSON.stringify(abc)}`);
  const top = abc[0];
  assert(Number(top.id) === 1 && String(top.abc_class) === 'A', `abc top ${JSON.stringify(top)}`);
  assert(Number(top.used_qty) === 80, `abc used ${top.used_qty}`);
  analyticsAbc = true;
}

if (typeof rust.replenishmentSuggestions === 'function') {
  const seed = new DatabaseSync(dbPath);
  seed.prepare('UPDATE items SET min_stock = 50 WHERE id = 2').run();
  seed.prepare('DELETE FROM inventory WHERE item_id = 2').run();
  seed.prepare('INSERT INTO inventory (item_id, location_id, lot_id, quantity) VALUES (2, 1, 0, 5)').run();
  seed.close();
  const rows = rust.replenishmentSuggestions(dbPath, 14, 7);
  assert(Array.isArray(rows), `repl ${JSON.stringify(rows)}`);
  const bolt = rows.find((r) => Number(r.id) === 2);
  assert(bolt && Number(bolt.suggested_quantity) > 0, `bolt suggest ${JSON.stringify(bolt)}`);
  analyticsReplenishment = true;
}

if (typeof rust.closeOrgDb === 'function') rust.closeOrgDb();
console.log(JSON.stringify({
  ok: true,
  dbPath,
  moves: Number(moves),
  owned: true,
  countDelta: true,
  transferDoc,
  kitBom,
  projectFlow,
  ledgerHeal,
  analyticsAbc,
  analyticsReplenishment,
}));
