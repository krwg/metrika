import { getDb } from './database';

export type OnboardingStepId = 'location' | 'item' | 'stock';

export type OnboardingStep = {
  id: OnboardingStepId;
  title: string;
  titleEn: string;
  hint: string;
  hintEn: string;
  page: string;
  done: boolean;
};

export type OnboardingStatus = {
  dismissed: boolean;
  complete: boolean;
  location_count: number;
  warehouse_count: number;
  cell_count: number;
  item_count: number;
  stock_qty: number;
  suggested_bin_barcode: string;
  suggested_bin_name: string;
  steps: OnboardingStep[];
};

function isDismissed(): boolean {
  try {
    const row = getDb().prepare("SELECT value FROM schema_meta WHERE key = 'setting:onboarding.dismissed'").get() as any;
    return String(row?.value || '') === '1' || String(row?.value || '').toLowerCase() === 'true';
  } catch {
    return false;
  }
}

export function getOnboardingStatus(): OnboardingStatus {
  const db = getDb();
  const location_count = Number((db.prepare('SELECT COUNT(*) AS c FROM locations').get() as any)?.c || 0);
  const warehouse_count = Number((db.prepare(`SELECT COUNT(*) AS c FROM locations WHERE location_type = 'warehouse'`).get() as any)?.c || 0);
  const cell_count = Number((db.prepare(`SELECT COUNT(*) AS c FROM locations WHERE location_type = 'cell' OR location_type IS NULL OR location_type = ''`).get() as any)?.c || 0);
  const item_count = Number((db.prepare('SELECT COUNT(*) AS c FROM items').get() as any)?.c || 0);
  const stock_qty = Number((db.prepare('SELECT COALESCE(SUM(quantity), 0) AS q FROM inventory').get() as any)?.q || 0);
  const hasMove = Boolean(db.prepare(`SELECT 1 AS ok FROM transactions WHERE type IN ('in','move','adjustment') AND reversed_at IS NULL LIMIT 1`).get());

  const steps: OnboardingStep[] = [
    {
      id: 'location',
      title: 'Создайте ячейку хранения',
      titleEn: 'Create a storage bin',
      hint: 'Нужен хотя бы один адрес (склад + ячейка). Можно создать стартовый макет одной кнопкой.',
      hintEn: 'Need at least one address (warehouse + bin). One-click starter layout is available.',
      page: 'locations',
      done: location_count > 0,
    },
    {
      id: 'item',
      title: 'Добавьте первый товар',
      titleEn: 'Add the first item',
      hint: 'Карточка в каталоге или импорт CSV. Штрихкод желателен для сканера.',
      hintEn: 'Catalog card or CSV import. Barcode helps with the scanner.',
      page: 'items',
      done: item_count > 0,
    },
    {
      id: 'stock',
      title: 'Оприходуйте +1 на ячейку',
      titleEn: 'Receive +1 into a bin',
      hint: 'Панель сканера: режим «Товар + ячейка», либо приход из карточки товара.',
      hintEn: 'Scanner panel: Item+bin mode, or receive from the item card.',
      page: 'items',
      done: stock_qty > 0 || hasMove,
    },
  ];

  const complete = steps.every((s) => s.done);
  return {
    dismissed: isDismissed(),
    complete,
    location_count,
    warehouse_count,
    cell_count,
    item_count,
    stock_qty,
    suggested_bin_barcode: 'A-01-01',
    suggested_bin_name: 'Ячейка A-01-01',
    steps,
  };
}

export function bootstrapStarterLayout(): {
  zone_id: number | null;
  warehouse_id: number;
  cell_id: number;
  created: { warehouse: boolean; cell: boolean; zone: boolean };
} {
  const db = getDb();
  const created = { warehouse: false, cell: false, zone: false };
  let zoneId: number | null = Number((db.prepare('SELECT id FROM zones ORDER BY id LIMIT 1').get() as any)?.id) || null;
  if (!zoneId) {
    const z = db.prepare('INSERT INTO zones (name, description) VALUES (?, ?)').run('Основная зона', 'Стартовая зона');
    zoneId = Number(z.lastInsertRowid);
    created.zone = true;
  }

  let warehouseId = Number((db.prepare(`SELECT id FROM locations WHERE location_type = 'warehouse' ORDER BY id LIMIT 1`).get() as any)?.id) || 0;
  if (!warehouseId) {
    const wh = db.prepare(
      `INSERT INTO locations (barcode, name, description, zone_id, location_type, parent_location_id)
       VALUES (?, ?, ?, ?, 'warehouse', NULL)`,
    ).run('WH-MAIN', 'Основной склад', 'Стартовый склад', zoneId);
    warehouseId = Number(wh.lastInsertRowid);
    created.warehouse = true;
  }

  let cellId = Number((db.prepare(`
    SELECT id FROM locations
    WHERE barcode = 'A-01-01' OR (location_type = 'cell' AND parent_location_id = ?)
    ORDER BY id LIMIT 1
  `).get(warehouseId) as any)?.id) || 0;
  if (!cellId) {
    const cell = db.prepare(
      `INSERT INTO locations (barcode, name, description, zone_id, location_type, parent_location_id, aisle, rack, shelf_level)
       VALUES (?, ?, ?, ?, 'cell', ?, ?, ?, ?)`,
    ).run('A-01-01', 'Ячейка A-01-01', 'Стартовая ячейка', zoneId, warehouseId, 'A', '01', '01');
    cellId = Number(cell.lastInsertRowid);
    created.cell = true;
  }

  return { zone_id: zoneId, warehouse_id: warehouseId, cell_id: cellId, created };
}

export const SAMPLE_ITEMS_CSV = `\uFEFFШтрихкод;Название;Артикул;Категория;Минимум;Количество;Ячейка
4600000000001;Демо-товар 1;DEMO-001;Общее;1;;A-01-01
4600000000002;Демо-товар 2;DEMO-002;Общее;2;;A-01-01
`;
