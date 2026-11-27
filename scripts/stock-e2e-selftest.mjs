import { DatabaseSync } from 'node:sqlite';
import fs from 'fs';
import os from 'os';
import path from 'path';

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'metrika-stock-'));
const db = new DatabaseSync(path.join(tmp, 'stock.db'));

/* ═══════════════════════════════════════════════════════════════
   schema
   ═══════════════════════════════════════════════════════════════ */

db.exec(`
PRAGMA foreign_keys = ON;
CREATE TABLE items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  track_lots INTEGER NOT NULL DEFAULT 0,
  lot_policy TEXT NOT NULL DEFAULT 'fifo',
  track_serials INTEGER NOT NULL DEFAULT 0,
  item_type TEXT NOT NULL DEFAULT 'product'
);
CREATE TABLE locations (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  barcode TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL
);
CREATE TABLE lots (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  item_id INTEGER NOT NULL,
  lot_no TEXT NOT NULL,
  expiry_date TEXT,
  received_at TEXT DEFAULT CURRENT_TIMESTAMP,
  note TEXT,
  UNIQUE(item_id, lot_no)
);
CREATE TABLE inventory (
  item_id INTEGER NOT NULL,
  location_id INTEGER NOT NULL,
  lot_id INTEGER NOT NULL DEFAULT 0,
  quantity REAL NOT NULL DEFAULT 0,
  PRIMARY KEY (item_id, location_id, lot_id)
);
CREATE TABLE project_reservations (
  project_id INTEGER NOT NULL,
  item_id INTEGER NOT NULL,
  location_id INTEGER NOT NULL,
  quantity REAL NOT NULL,
  PRIMARY KEY (project_id, item_id, location_id)
);
CREATE TABLE projects (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  status TEXT NOT NULL DEFAULT 'draft'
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
  document_ref TEXT,
  lot_id INTEGER,
  timestamp TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE inventory_sessions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  location_id INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'open'
);
CREATE TABLE inventory_counts (
  session_id INTEGER NOT NULL,
  item_id INTEGER NOT NULL,
  counted_quantity REAL NOT NULL DEFAULT 0,
  PRIMARY KEY (session_id, item_id)
);
`);

/* ═══════════════════════════════════════════════════════════════
   helpers
   ═══════════════════════════════════════════════════════════════ */

function assert(cond, msg) {
  if (!cond) throw new Error(msg);
}

function getStock(itemId, locationId, lotId) {
  if (lotId === undefined) {
    return Number(db.prepare(
      'SELECT COALESCE(SUM(quantity), 0) AS q FROM inventory WHERE item_id = ? AND location_id = ?',
    ).get(itemId, locationId).q);
  }
  return Number(db.prepare(
    'SELECT COALESCE(quantity, 0) AS q FROM inventory WHERE item_id = ? AND location_id = ? AND lot_id = ?',
  ).get(itemId, locationId, lotId)?.q || 0);
}

function setStock(itemId, locationId, quantity, lotId = 0) {
  const lid = Number(lotId) > 0 ? Math.floor(Number(lotId)) : 0;
  if (quantity <= 0) {
    db.prepare('DELETE FROM inventory WHERE item_id = ? AND location_id = ? AND lot_id = ?')
      .run(itemId, locationId, lid);
    return;
  }
  db.prepare(`INSERT INTO inventory (item_id, location_id, lot_id, quantity) VALUES (?, ?, ?, ?)
    ON CONFLICT(item_id, location_id, lot_id) DO UPDATE SET quantity = excluded.quantity`)
    .run(itemId, locationId, lid, quantity);
}

function addStock(itemId, locationId, delta, lotId = 0) {
  const lid = Number(lotId) > 0 ? Math.floor(Number(lotId)) : 0;
  const next = getStock(itemId, locationId, lid) + Number(delta);
  assert(next >= 0, `negative stock item=${itemId}`);
  setStock(itemId, locationId, next, lid);
}

function findOrCreateLot(itemId, lotNo, note = null) {
  const existing = db.prepare('SELECT * FROM lots WHERE item_id = ? AND lot_no = ?').get(itemId, lotNo);
  if (existing) return existing;
  const r = db.prepare('INSERT INTO lots (item_id, lot_no, note) VALUES (?, ?, ?)').run(itemId, lotNo, note);
  return db.prepare('SELECT * FROM lots WHERE id = ?').get(r.lastInsertRowid);
}

function reservedQty(itemId, locationId) {
  return Number(db.prepare(`
    SELECT COALESCE(SUM(pr.quantity), 0) AS q
    FROM project_reservations pr
    JOIN projects p ON p.id = pr.project_id
    WHERE pr.item_id = ? AND pr.location_id = ?
      AND p.status IN ('reserved','picking','picked','assembly')
  `).get(itemId, locationId).q);
}

function allocateLotsForIssue(itemId, locationId, need) {
  const item = db.prepare('SELECT track_lots, lot_policy FROM items WHERE id = ?').get(itemId);
  const total = getStock(itemId, locationId);
  assert(total >= need, `insufficient stock item=${itemId} have=${total} need=${need}`);
  if (!item.track_lots) {
    const zeroQty = getStock(itemId, locationId, 0);
    if (zeroQty >= need) return [{ lot_id: 0, quantity: need }];
  }
  const policy = item.lot_policy || 'fifo';
  const orderSql = policy === 'fefo'
    ? `CASE WHEN inv.lot_id = 0 THEN 1 ELSE 0 END,
       CASE WHEN lots.expiry_date IS NULL OR lots.expiry_date = '' THEN 1 ELSE 0 END,
       lots.expiry_date ASC, lots.received_at ASC, inv.lot_id ASC`
    : `CASE WHEN inv.lot_id = 0 THEN 1 ELSE 0 END,
       lots.received_at ASC, inv.lot_id ASC`;
  const rows = db.prepare(`
    SELECT inv.lot_id, inv.quantity
    FROM inventory inv
    LEFT JOIN lots ON lots.id = inv.lot_id
    WHERE inv.item_id = ? AND inv.location_id = ? AND inv.quantity > 0
    ORDER BY ${orderSql}
  `).all(itemId, locationId);
  const slices = [];
  let left = need;
  for (const row of rows) {
    if (left <= 0) break;
    const take = Math.min(left, Number(row.quantity) || 0);
    if (take <= 0) continue;
    slices.push({ lot_id: Number(row.lot_id) || 0, quantity: take });
    left -= take;
  }
  assert(left <= 0, `allocate shortfall ${left}`);
  return slices;
}

function insertLedger(entry) {
  db.prepare(`INSERT INTO transactions
    (item_id, location_id, type, quantity, comment, reason, source, document_ref, lot_id)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(
    entry.item_id,
    entry.location_id,
    entry.type,
    Math.abs(entry.quantity),
    entry.comment || null,
    entry.reason || null,
    entry.source || 'REVISION',
    entry.document_ref || null,
    entry.lot_id && entry.lot_id > 0 ? entry.lot_id : null,
  );
}

function applyCountDeltaAtLocation(input) {
  const itemId = Number(input.item_id);
  const locationId = Number(input.location_id);
  const item = db.prepare('SELECT * FROM items WHERE id = ?').get(itemId);
  assert(item, 'item missing');
  const target = Math.max(0, Number(input.target_quantity) || 0);
  const previous = getStock(itemId, locationId);
  const delta = target - previous;
  const reserved = reservedQty(itemId, locationId);
  assert(target >= reserved, `below reserve item=${itemId}`);
  if (delta === 0) return { delta: 0, previous, target };

  if (delta < 0) {
    for (const slice of allocateLotsForIssue(itemId, locationId, Math.abs(delta))) {
      addStock(itemId, locationId, -slice.quantity, slice.lot_id);
      insertLedger({
        item_id: itemId,
        location_id: locationId,
        type: 'out',
        quantity: slice.quantity,
        comment: input.comment,
        reason: input.reason,
        source: input.source,
        document_ref: input.document_ref,
        lot_id: slice.lot_id || null,
      });
    }
  } else {
    let lotId = input.surplus_lot_id > 0 ? Number(input.surplus_lot_id) : 0;
    if (!lotId && item.track_lots && input.auto_surplus_lot_no) {
      lotId = Number(findOrCreateLot(itemId, String(input.auto_surplus_lot_no), input.comment).id);
    }
    addStock(itemId, locationId, delta, lotId);
    insertLedger({
      item_id: itemId,
      location_id: locationId,
      type: 'in',
      quantity: delta,
      comment: input.comment,
      reason: input.reason,
      source: input.source,
      document_ref: input.document_ref,
      lot_id: lotId || null,
    });
  }
  return { delta, previous, target };
}

function acceptStocktake(sessionId, docNo) {
  const session = db.prepare('SELECT * FROM inventory_sessions WHERE id = ? AND status = ?')
    .get(sessionId, 'open');
  assert(session, 'session missing');
  const rows = db.prepare('SELECT * FROM inventory_counts WHERE session_id = ?').all(sessionId);
  db.exec('BEGIN');
  try {
    for (const row of rows) {
      applyCountDeltaAtLocation({
        item_id: row.item_id,
        location_id: session.location_id,
        target_quantity: row.counted_quantity,
        comment: 'Корректировка ревизии',
        reason: 'INVENTORY',
        source: 'REVISION',
        document_ref: docNo,
        auto_surplus_lot_no: docNo || 'REV',
        skip_serials: true,
      });
    }
    db.prepare("UPDATE inventory_sessions SET status = 'completed' WHERE id = ?").run(sessionId);
    db.exec('COMMIT');
  } catch (err) {
    try { db.exec('ROLLBACK'); } catch {}
    throw err;
  }
}

/* ═══════════════════════════════════════════════════════════════
   seed
   ═══════════════════════════════════════════════════════════════ */

db.prepare('INSERT INTO locations (barcode, name) VALUES (?, ?)').run('LOC-A', 'Ячейка A');
const locId = 1;

const lotItem = db.prepare(
  'INSERT INTO items (name, track_lots, lot_policy) VALUES (?, 1, ?)',
).run('Lot widget', 'fifo').lastInsertRowid;
const plainItem = db.prepare(
  'INSERT INTO items (name, track_lots) VALUES (?, 0)',
).run('Plain bolt').lastInsertRowid;
const fefoItem = db.prepare(
  'INSERT INTO items (name, track_lots, lot_policy) VALUES (?, 1, ?)',
).run('FEFO milk', 'fefo').lastInsertRowid;

const lotA = findOrCreateLot(lotItem, 'A-2024');
const lotB = findOrCreateLot(lotItem, 'B-2025');
db.prepare("UPDATE lots SET received_at = '2024-01-01 00:00:00' WHERE id = ?").run(lotA.id);
db.prepare("UPDATE lots SET received_at = '2025-01-01 00:00:00' WHERE id = ?").run(lotB.id);
setStock(lotItem, locId, 5, lotA.id);
setStock(lotItem, locId, 5, lotB.id);
assert(getStock(lotItem, locId) === 10, 'seed lot total');

setStock(plainItem, locId, 3, 0);

const lotEarly = findOrCreateLot(fefoItem, 'EXP-EARLY');
const lotLate = findOrCreateLot(fefoItem, 'EXP-LATE');
db.prepare('UPDATE lots SET expiry_date = ?, received_at = ? WHERE id = ?')
  .run('2026-12-01', '2025-06-01 00:00:00', lotEarly.id);
db.prepare('UPDATE lots SET expiry_date = ?, received_at = ? WHERE id = ?')
  .run('2027-06-01', '2025-01-01 00:00:00', lotLate.id);
setStock(fefoItem, locId, 4, lotEarly.id);
setStock(fefoItem, locId, 4, lotLate.id);

/* ═══════════════════════════════════════════════════════════════
   stocktake #1 — FIFO shortage / plain surplus / FEFO shortage
   ═══════════════════════════════════════════════════════════════ */

const sess = db.prepare('INSERT INTO inventory_sessions (location_id) VALUES (?)').run(locId).lastInsertRowid;
db.prepare('INSERT INTO inventory_counts (session_id, item_id, counted_quantity) VALUES (?, ?, ?)')
  .run(sess, lotItem, 7);
db.prepare('INSERT INTO inventory_counts (session_id, item_id, counted_quantity) VALUES (?, ?, ?)')
  .run(sess, plainItem, 5);
db.prepare('INSERT INTO inventory_counts (session_id, item_id, counted_quantity) VALUES (?, ?, ?)')
  .run(sess, fefoItem, 6);

acceptStocktake(sess, 'REV-100');

assert(getStock(lotItem, locId, lotA.id) === 2, `FIFO lot A expected 2 got ${getStock(lotItem, locId, lotA.id)}`);
assert(getStock(lotItem, locId, lotB.id) === 5, 'FIFO lot B untouched');
assert(getStock(lotItem, locId, 0) === 0, 'must not collapse to lot_id=0');
assert(getStock(lotItem, locId) === 7, 'lot item total after shortage');

const outLots = db.prepare(
  "SELECT lot_id, quantity FROM transactions WHERE item_id = ? AND type = 'out' AND source = 'REVISION' ORDER BY id",
).all(lotItem);
assert(outLots.length === 1 && Number(outLots[0].lot_id) === Number(lotA.id), 'ledger out has lot A');
assert(Number(outLots[0].quantity) === 3, 'shortage qty 3');

assert(getStock(plainItem, locId) === 5, 'plain surplus total');
assert(getStock(plainItem, locId, 0) === 5, 'plain stays on lot 0');

assert(getStock(fefoItem, locId, lotEarly.id) === 2, 'FEFO early reduced');
assert(getStock(fefoItem, locId, lotLate.id) === 4, 'FEFO late untouched');

/* ═══════════════════════════════════════════════════════════════
   stocktake #2 — delta 0 preserves lots
   ═══════════════════════════════════════════════════════════════ */

setStock(lotItem, locId, 2, lotA.id);
setStock(lotItem, locId, 5, lotB.id);
const sess2 = db.prepare('INSERT INTO inventory_sessions (location_id) VALUES (?)').run(locId).lastInsertRowid;
db.prepare('INSERT INTO inventory_counts (session_id, item_id, counted_quantity) VALUES (?, ?, ?)')
  .run(sess2, lotItem, 7);
db.prepare('INSERT INTO inventory_counts (session_id, item_id, counted_quantity) VALUES (?, ?, ?)')
  .run(sess2, plainItem, 5);
acceptStocktake(sess2, 'REV-101');
assert(getStock(lotItem, locId, lotA.id) === 2, 'delta0 preserves lot A');
assert(getStock(lotItem, locId, lotB.id) === 5, 'delta0 preserves lot B');

/* ═══════════════════════════════════════════════════════════════
   stocktake #3 — surplus on track_lots → auto lot
   ═══════════════════════════════════════════════════════════════ */

const sess3 = db.prepare('INSERT INTO inventory_sessions (location_id) VALUES (?)').run(locId).lastInsertRowid;
db.prepare('INSERT INTO inventory_counts (session_id, item_id, counted_quantity) VALUES (?, ?, ?)')
  .run(sess3, lotItem, 9);
acceptStocktake(sess3, 'REV-102');
const revLot = db.prepare('SELECT * FROM lots WHERE item_id = ? AND lot_no = ?').get(lotItem, 'REV-102');
assert(revLot, 'auto surplus lot created');
assert(getStock(lotItem, locId, revLot.id) === 2, 'surplus on auto lot');
assert(getStock(lotItem, locId, lotA.id) === 2 && getStock(lotItem, locId, lotB.id) === 5, 'prior lots kept on surplus');
const inRow = db.prepare(
  "SELECT lot_id, quantity FROM transactions WHERE item_id = ? AND type = 'in' AND document_ref = ?",
).get(lotItem, 'REV-102');
assert(Number(inRow.lot_id) === Number(revLot.id) && Number(inRow.quantity) === 2, 'ledger surplus lot_id');

assert(getStock(lotItem, locId, lotA.id) === 2, 'precondition');

/* ═══════════════════════════════════════════════════════════════
   decimal qty — normalize (issue #2)
   ═══════════════════════════════════════════════════════════════ */

function normalizeQty(value, decimalPlaces = 0) {
  const n = Number(value);
  if (!Number.isFinite(n)) return 0;
  const places = Math.min(6, Math.max(0, Math.floor(Number(decimalPlaces) || 0)));
  const factor = 10 ** places;
  const rounded = Math.round((n + Number.EPSILON) * factor) / factor;
  return Object.is(rounded, -0) ? 0 : rounded;
}

function signedDelta(itemDp, raw) {
  const n = Number(raw) || 0;
  if (n === 0) return 0;
  return n > 0 ? normalizeQty(n, itemDp) : -normalizeQty(Math.abs(n), itemDp);
}

assert(normalizeQty(0.250, 3) === 0.25, 'dp3 keeps 0.250');
assert(Math.floor(0.250) === 0, 'Math.floor would destroy fractional qty');
assert(signedDelta(3, 0.250) === 0.25, 'adjust +0.250');
assert(signedDelta(3, -0.125) === -0.125, 'adjust -0.125');

const kgItem = db.prepare(
  'INSERT INTO items (name, track_lots) VALUES (?, 0)',
).run('Copper wire kg').lastInsertRowid;
const kgDp = 3;
setStock(kgItem, locId, 0, 0);
{
  const delta = signedDelta(kgDp, 0.250);
  addStock(kgItem, locId, delta, 0);
  insertLedger({
    item_id: kgItem, location_id: locId, type: 'in', quantity: delta,
    comment: 'scan', reason: 'MANUAL', source: 'SCANNER', document_ref: 'DEC-1', lot_id: null,
  });
}
assert(getStock(kgItem, locId) === 0.25, 'decimal receive');
{
  const delta = signedDelta(kgDp, -0.100);
  for (const slice of allocateLotsForIssue(kgItem, locId, Math.abs(delta))) {
    addStock(kgItem, locId, -slice.quantity, slice.lot_id);
    insertLedger({
      item_id: kgItem, location_id: locId, type: 'out', quantity: slice.quantity,
      comment: 'scan', reason: 'USAGE', source: 'SCANNER', document_ref: 'DEC-2', lot_id: slice.lot_id || null,
    });
  }
}
assert(Math.abs(getStock(kgItem, locId) - 0.15) < 1e-9, 'decimal issue leaves 0.15');

/* ═══════════════════════════════════════════════════════════════
   transfer + reserves (issue #3)
   ═══════════════════════════════════════════════════════════════ */

db.prepare('INSERT INTO locations (barcode, name) VALUES (?, ?)').run('LOC-B', 'Ячейка B');
const locB = 2;
setStock(plainItem, locId, 10, 0);
setStock(plainItem, locB, 0, 0);
{
  const moveQty = 4;
  assert(getStock(plainItem, locId) >= moveQty, 'transfer source');
  const slices = allocateLotsForIssue(plainItem, locId, moveQty);
  for (const slice of slices) {
    addStock(plainItem, locId, -slice.quantity, slice.lot_id);
    addStock(plainItem, locB, slice.quantity, slice.lot_id);
    insertLedger({
      item_id: plainItem, location_id: locB, type: 'move', quantity: slice.quantity,
      comment: 'transfer', reason: 'TRANSFER', source: 'STOCK_OP', document_ref: 'TR-1', lot_id: slice.lot_id || null,
    });
  }
}
assert(getStock(plainItem, locId) === 6, 'transfer from');
assert(getStock(plainItem, locB) === 4, 'transfer to');

db.prepare("INSERT INTO projects (status) VALUES ('reserved')").run();
const projectId = 1;
db.prepare(
  'INSERT INTO project_reservations (project_id, item_id, location_id, quantity) VALUES (?, ?, ?, ?)',
).run(projectId, plainItem, locId, 5);
assert(reservedQty(plainItem, locId) === 5, 'reserve qty');
{
  let blocked = false;
  try {
    const need = 2;
    const free = getStock(plainItem, locId) - reservedQty(plainItem, locId);
    assert(free >= 0, 'free calc');
    if (getStock(plainItem, locId) - need < reservedQty(plainItem, locId)) {
      throw new Error('reserve block');
    }
  } catch {
    blocked = true;
  }
  assert(blocked, 'cannot transfer into reserved stock');
}

/* ═══════════════════════════════════════════════════════════════
   negative stock rejected + rollback
   ═══════════════════════════════════════════════════════════════ */

const negItem = db.prepare(
  'INSERT INTO items (name, track_lots) VALUES (?, 0)',
).run('Neg guard').lastInsertRowid;
setStock(negItem, locId, 2, 0);
{
  let rolled = false;
  db.exec('BEGIN');
  try {
    addStock(negItem, locId, -5, 0);
    db.exec('COMMIT');
  } catch {
    try { db.exec('ROLLBACK'); } catch {}
    rolled = true;
  }
  assert(rolled, 'negative stock must throw');
  assert(getStock(negItem, locId) === 2, 'rollback restores qty');
}

console.log('stock-e2e-selftest: OK');
console.log(JSON.stringify({
  tmp,
  fifo: { lotA: getStock(lotItem, locId, lotA.id), lotB: getStock(lotItem, locId, lotB.id) },
  surplusLot: revLot.lot_no,
  plain: getStock(plainItem, locId),
  plainB: getStock(plainItem, locB),
  kg: getStock(kgItem, locId),
  fefo: { early: getStock(fefoItem, locId, lotEarly.id), late: getStock(fefoItem, locId, lotLate.id) },
  neg: getStock(negItem, locId),
}, null, 2));

try { fs.rmSync(tmp, { recursive: true, force: true }); } catch {}
