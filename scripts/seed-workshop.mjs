import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const APPDATA = process.env.APPDATA || process.env.HOME || '';
const DEFAULT_DB = path.join(APPDATA, 'metrika', 'orgs', 'дом', 'warehouse.db');
const dbPath = path.resolve(process.argv[2] || DEFAULT_DB);

if (!fs.existsSync(dbPath)) {
  console.error('DB not found:', dbPath);
  process.exit(1);
}

const PARTS = [
  ['ESP32-WROOM-32E', 'МК / SoC', 'ESP-W32', '4600000000001', 48, 12],
  ['ESP32-C3-MINI', 'МК / SoC', 'ESP-C3', '4600000000002', 36, 10],
  ['STM32F103C8T6', 'МК / SoC', 'STM-F103', '4600000000003', 60, 15],
  ['STM32H743VIT6', 'МК / SoC', 'STM-H743', '4600000000004', 12, 4],
  ['RP2040', 'МК / SoC', 'RP-2040', '4600000000005', 40, 10],
  ['nRF52840', 'МК / SoC', 'NRF-840', '4600000000006', 18, 6],
  ['W25Q128JV', 'Память', 'W25-128', '4600000000010', 55, 15],
  ['AT24C256', 'Память', 'AT24-256', '4600000000011', 90, 25],
  ['ADS1115', 'Аналог', 'ADS-1115', '4600000000020', 28, 8],
  ['INA219', 'Аналог', 'INA-219', '4600000000021', 35, 10],
  ['LM358', 'Аналог', 'LM-358', '4600000000022', 120, 30],
  ['74HC595', 'Цифра / логика', 'HC-595', '4600000000030', 150, 40],
  ['PCA9685', 'Цифра / логика', 'PCA-9685', '4600000000031', 32, 8],
  ['AMS1117-3.3', 'Питание', '1117-33', '4600000000040', 180, 40],
  ['MP1584EN', 'Питание', 'MP-1584', '4600000000041', 55, 15],
  ['TP4056', 'Питание', 'TP-4056', '4600000000042', 90, 25],
  ['R 10k 1% 0805', 'Пассивные R', 'R10K-0805', '4600000000050', 5000, 500],
  ['R 1k 1% 0603', 'Пассивные R', 'R1K-0603', '4600000000051', 6000, 600],
  ['C 100n 50V 0805', 'Пассивные C', 'C100N-0805', '4600000000060', 8000, 800],
  ['C 10u 25V 1206', 'Пассивные C', 'C10U-1206', '4600000000061', 2500, 250],
  ['USB-C 16pin SMD', 'Разъёмы', 'USBC-16', '4600000000070', 120, 30],
  ['JST-XH 2.54 2p', 'Разъёмы', 'JST-XH2', '4600000000071', 300, 60],
  ['Pin header 2.54 40', 'Разъёмы', 'HDR-40', '4600000000072', 500, 100],
  ['OLED 0.96 I2C', 'Дисплеи', 'OLED-096', '4600000000080', 42, 10],
  ['LCD 1602 I2C', 'Дисплеи', 'LCD-1602', '4600000000081', 35, 10],
  ['BME280', 'Датчики', 'BME-280', '4600000000090', 30, 8],
  ['MPU6050', 'Датчики', 'MPU-6050', '4600000000091', 35, 10],
  ['HC-SR04', 'Датчики', 'HC-SR04', '4600000000092', 50, 12],
  ['MG90S servo', 'Механика', 'MG-90S', '4600000000100', 55, 15],
  ['NEMA17 42', 'Механика', 'NEMA-17', '4600000000101', 16, 4],
  ['Standoff M3 10mm', 'Механика', 'ST-M3-10', '4600000000102', 400, 80],
  ['Flux pen', 'Инструмент', 'FLUX-PEN', '4600000000110', 20, 5],
  ['Solder 0.6 Sn63', 'Расходники', 'SLD-06', '4600000000120', 25, 6],
  ['IPA 1L', 'Расходники', 'IPA-1L', '4600000000121', 10, 3],
  ['Zip bag 60x80', 'Расходники', 'BAG-6080', '4600000000122', 500, 100],
];

const CELLS = [
  ['WH-MAIN', 'Основной склад', 'warehouse', null],
  ['SW-A', 'Подсклад A · электроника', 'subwarehouse', 'WH-MAIN'],
  ['SW-B', 'Подсклад B · механика', 'subwarehouse', 'WH-MAIN'],
  ['A-01-01', 'Стеллаж A / полка 1 / ячейка 01', 'cell', 'SW-A'],
  ['A-01-02', 'Стеллаж A / полка 1 / ячейка 02', 'cell', 'SW-A'],
  ['A-02-01', 'Стеллаж A / полка 2 / ячейка 01', 'cell', 'SW-A'],
  ['A-02-02', 'Стеллаж A / полка 2 / ячейка 02', 'cell', 'SW-A'],
  ['B-01-01', 'Стеллаж B / полка 1 / ячейка 01', 'cell', 'SW-B'],
  ['B-01-02', 'Стеллаж B / полка 1 / ячейка 02', 'cell', 'SW-B'],
  ['B-02-01', 'Стеллаж B / полка 2 / ячейка 01', 'cell', 'SW-B'],
];

const db = new DatabaseSync(dbPath);
db.exec('PRAGMA foreign_keys = ON');

const cols = db.prepare(`PRAGMA table_info(items)`).all().map((c) => c.name);
const hasUnit = cols.includes('unit_id');
const hasPrint = cols.includes('print_name');
const hasCost = cols.includes('cost_price');
const hasSale = cols.includes('sale_price');

let unitId = null;
try {
  const u = db.prepare(`SELECT id FROM units WHERE code = 'pcs' OR name LIKE '%шт%' LIMIT 1`).get();
  unitId = u?.id ?? null;
  if (unitId == null) {
    const ins = db.prepare(`INSERT INTO units (name, code, factor) VALUES ('шт', 'pcs', 1)`).run();
    unitId = Number(ins.lastInsertRowid);
  }
} catch {
  unitId = null;
}

const locByCode = new Map();
const insertLoc = db.prepare(`
  INSERT INTO locations (barcode, name, description, location_type, parent_location_id)
  VALUES (?, ?, ?, ?, ?)
  ON CONFLICT(barcode) DO UPDATE SET
    name = excluded.name,
    description = excluded.description,
    location_type = excluded.location_type
`);

for (const [code, name, type, parentCode] of CELLS) {
  const parentId = parentCode ? locByCode.get(parentCode) ?? null : null;
  insertLoc.run(code, name, name, type, parentId);
  const row = db.prepare(`SELECT id FROM locations WHERE barcode = ?`).get(code);
  locByCode.set(code, row.id);
}

const itemFields = ['barcode', 'name', 'sku', 'category', 'min_stock'];
if (hasPrint) itemFields.push('print_name');
if (hasUnit) itemFields.push('unit_id');
if (hasSale) itemFields.push('sale_price');
if (hasCost) itemFields.push('cost_price');

const placeholders = itemFields.map(() => '?').join(', ');
const insertItem = db.prepare(
  `INSERT INTO items (${itemFields.join(', ')}) VALUES (${placeholders})
   ON CONFLICT(barcode) DO UPDATE SET
     name = excluded.name,
     sku = excluded.sku,
     category = excluded.category,
     min_stock = excluded.min_stock`,
);

const cellIds = CELLS.filter((c) => c[2] === 'cell').map((c) => locByCode.get(c[0]));

const upsertInv = db.prepare(`
  INSERT INTO inventory (item_id, location_id, lot_id, quantity) VALUES (?, ?, 0, ?)
  ON CONFLICT(item_id, location_id, lot_id) DO UPDATE SET quantity = excluded.quantity
`);

db.exec('BEGIN');
let seeded = 0;
try {
  for (let i = 0; i < PARTS.length; i++) {
    const [name, cat, sku, barcode, qty, min] = PARTS[i];
    const values = [barcode, name, sku, cat, min];
    if (hasPrint) values.push(name);
    if (hasUnit) values.push(unitId);
    if (hasSale) values.push(Math.round((2 + (i % 9) * 1.7) * 100) / 100);
    if (hasCost) values.push(Math.round((0.8 + (i % 7) * 0.9) * 100) / 100);
    insertItem.run(...values);
    const item = db.prepare(`SELECT id FROM items WHERE barcode = ?`).get(barcode);
    const locId = cellIds[i % cellIds.length];
    upsertInv.run(item.id, locId, qty);
    seeded += 1;
  }
  db.exec('COMMIT');
} catch (err) {
  db.exec('ROLLBACK');
  throw err;
}
const itemCount = db.prepare(`SELECT COUNT(*) AS c FROM items`).get().c;
const locCount = db.prepare(`SELECT COUNT(*) AS c FROM locations`).get().c;
const invCount = db.prepare(`SELECT COUNT(*) AS c FROM inventory WHERE quantity > 0`).get().c;

console.log(JSON.stringify({
  ok: true,
  dbPath,
  seeded,
  itemCount,
  locCount,
  invWithStock: invCount,
}, null, 2));
