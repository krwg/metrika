import type Database from 'better-sqlite3';

export type MigrationHooks = {
  onV70: () => void;
  afterMigrate: () => void;
};

export function applyMigrations(db: Database.Database, hooks: MigrationHooks) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS schema_meta (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS zones (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT UNIQUE NOT NULL,
      description TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS categories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL COLLATE NOCASE UNIQUE,
      color TEXT NOT NULL DEFAULT '#4f7c68',
      parent_id INTEGER REFERENCES categories(id),
      sku_prefix TEXT,
      archived INTEGER NOT NULL DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS units (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL COLLATE NOCASE UNIQUE,
      symbol TEXT NOT NULL COLLATE NOCASE UNIQUE,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      barcode TEXT UNIQUE,
      name TEXT NOT NULL,
      sku TEXT,
      category TEXT,
      min_stock INTEGER DEFAULT 5,
      description TEXT,
      print_name TEXT,
      unit_id INTEGER REFERENCES units(id),
      sale_price REAL,
      cost_price REAL,
      origin TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS locations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      barcode TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      description TEXT,
      zone_id INTEGER REFERENCES zones(id),
      location_type TEXT NOT NULL DEFAULT 'cell',
      parent_location_id INTEGER REFERENCES locations(id)
    );

    CREATE TABLE IF NOT EXISTS inventory (
      item_id INTEGER,
      location_id INTEGER,
      quantity INTEGER DEFAULT 0,
      PRIMARY KEY (item_id, location_id),
      FOREIGN KEY (item_id) REFERENCES items(id),
      FOREIGN KEY (location_id) REFERENCES locations(id)
    );

    CREATE TABLE IF NOT EXISTS transactions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      item_id INTEGER,
      location_id INTEGER,
      type TEXT CHECK(type IN ('in', 'out', 'move')),
      quantity INTEGER,
      comment TEXT,
      timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
      user_name TEXT DEFAULT 'Оператор',
      reversed_at DATETIME
    );

    CREATE TABLE IF NOT EXISTS search_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      query TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS inventory_sessions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      location_id INTEGER NOT NULL,
      status TEXT NOT NULL DEFAULT 'open',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      completed_at DATETIME,
      FOREIGN KEY (location_id) REFERENCES locations(id)
    );

    CREATE TABLE IF NOT EXISTS inventory_counts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      session_id INTEGER NOT NULL,
      item_id INTEGER NOT NULL,
      counted_quantity INTEGER NOT NULL DEFAULT 0,
      FOREIGN KEY (session_id) REFERENCES inventory_sessions(id),
      FOREIGN KEY (item_id) REFERENCES items(id)
    );

    CREATE TABLE IF NOT EXISTS projects (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      description TEXT,
      status TEXT NOT NULL DEFAULT 'draft',
      order_no TEXT UNIQUE,
      target_name TEXT,
      build_quantity INTEGER NOT NULL DEFAULT 1,
      priority TEXT NOT NULL DEFAULT 'normal',
      due_date TEXT,
      reserved_at DATETIME,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS project_items (
      project_id INTEGER NOT NULL,
      item_id INTEGER NOT NULL,
      quantity INTEGER NOT NULL DEFAULT 1,
      PRIMARY KEY (project_id, item_id),
      FOREIGN KEY (project_id) REFERENCES projects(id),
      FOREIGN KEY (item_id) REFERENCES items(id)
    );

    CREATE TABLE IF NOT EXISTS project_reservations (
      project_id INTEGER NOT NULL,
      item_id INTEGER NOT NULL,
      location_id INTEGER NOT NULL,
      quantity INTEGER NOT NULL,
      PRIMARY KEY (project_id, item_id, location_id),
      FOREIGN KEY (project_id) REFERENCES projects(id),
      FOREIGN KEY (item_id) REFERENCES items(id),
      FOREIGN KEY (location_id) REFERENCES locations(id)
    );

    CREATE TABLE IF NOT EXISTS work_order_scans (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      project_id INTEGER NOT NULL,
      item_id INTEGER NOT NULL,
      quantity INTEGER NOT NULL DEFAULT 1,
      scanned_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (project_id) REFERENCES projects(id),
      FOREIGN KEY (item_id) REFERENCES items(id)
    );

    CREATE TABLE IF NOT EXISTS item_photos (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      item_id INTEGER NOT NULL,
      file_path TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (item_id) REFERENCES items(id)
    );

    CREATE TABLE IF NOT EXISTS item_templates (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT UNIQUE NOT NULL,
      category TEXT,
      sku_prefix TEXT,
      min_stock INTEGER NOT NULL DEFAULT 0,
      description TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS item_barcodes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      item_id INTEGER NOT NULL,
      barcode TEXT UNIQUE NOT NULL,
      is_primary INTEGER NOT NULL DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (item_id) REFERENCES items(id)
    );

    CREATE UNIQUE INDEX IF NOT EXISTS idx_inventory_counts_session_item ON inventory_counts(session_id, item_id);
    CREATE UNIQUE INDEX IF NOT EXISTS idx_item_barcodes_code ON item_barcodes(barcode);
    CREATE INDEX IF NOT EXISTS idx_item_barcodes_item ON item_barcodes(item_id);
  `);

  const columns = (table: string) => new Set((db.prepare(`PRAGMA table_info(${table})`).all() as any[]).map((column) => column.name));
  if (!columns('locations').has('zone_id')) db.exec('ALTER TABLE locations ADD COLUMN zone_id INTEGER REFERENCES zones(id)');
  if (!columns('locations').has('location_type')) db.exec("ALTER TABLE locations ADD COLUMN location_type TEXT NOT NULL DEFAULT 'cell'");
  if (!columns('locations').has('parent_location_id')) db.exec('ALTER TABLE locations ADD COLUMN parent_location_id INTEGER REFERENCES locations(id)');
  if (!columns('transactions').has('user_name')) db.exec("ALTER TABLE transactions ADD COLUMN user_name TEXT DEFAULT 'Оператор'");
  if (!columns('transactions').has('reversed_at')) db.exec('ALTER TABLE transactions ADD COLUMN reversed_at DATETIME');
  if (!columns('projects').has('order_no')) db.exec('ALTER TABLE projects ADD COLUMN order_no TEXT');
  if (!columns('projects').has('target_name')) db.exec('ALTER TABLE projects ADD COLUMN target_name TEXT');
  if (!columns('projects').has('build_quantity')) db.exec('ALTER TABLE projects ADD COLUMN build_quantity INTEGER NOT NULL DEFAULT 1');
  if (!columns('projects').has('priority')) db.exec("ALTER TABLE projects ADD COLUMN priority TEXT NOT NULL DEFAULT 'normal'");
  if (!columns('projects').has('due_date')) db.exec('ALTER TABLE projects ADD COLUMN due_date TEXT');
  if (!columns('projects').has('reserved_at')) db.exec('ALTER TABLE projects ADD COLUMN reserved_at DATETIME');
  if (!columns('items').has('description')) db.exec('ALTER TABLE items ADD COLUMN description TEXT');
  if (!columns('items').has('print_name')) db.exec('ALTER TABLE items ADD COLUMN print_name TEXT');
  if (!columns('items').has('unit_id')) db.exec('ALTER TABLE items ADD COLUMN unit_id INTEGER REFERENCES units(id)');
  if (!columns('items').has('sale_price')) db.exec('ALTER TABLE items ADD COLUMN sale_price REAL');
  if (!columns('items').has('cost_price')) db.exec('ALTER TABLE items ADD COLUMN cost_price REAL');
  if (!columns('items').has('origin')) db.exec('ALTER TABLE items ADD COLUMN origin TEXT');

  const version = Number((db.prepare("SELECT value FROM schema_meta WHERE key = 'version'").get() as any)?.value || 0);
  if (version < 1) {
    const zone = db.prepare('INSERT OR IGNORE INTO zones (name, description) VALUES (?, ?)').run('Основная зона', 'Основная зона хранения');
    const zoneId = zone.lastInsertRowid || (db.prepare('SELECT id FROM zones WHERE name = ?').get('Основная зона') as any).id;
    db.prepare('UPDATE locations SET zone_id = ? WHERE zone_id IS NULL').run(zoneId);
    db.prepare("INSERT INTO schema_meta (key, value) VALUES ('version', '1') ON CONFLICT(key) DO UPDATE SET value = excluded.value").run();
  }
  if (version < 2) {
    db.prepare("UPDATE projects SET order_no = 'WO-' || printf('%04d', id) WHERE order_no IS NULL").run();
    db.prepare("INSERT INTO schema_meta (key, value) VALUES ('version', '2') ON CONFLICT(key) DO UPDATE SET value = excluded.value").run();
  }
  if (version < 3) {
    db.prepare(`
      INSERT OR IGNORE INTO item_barcodes (item_id, barcode, is_primary)
      SELECT id, barcode, 1 FROM items WHERE barcode IS NOT NULL AND TRIM(barcode) != ''
    `).run();
    db.prepare("INSERT INTO schema_meta (key, value) VALUES ('version', '3') ON CONFLICT(key) DO UPDATE SET value = excluded.value").run();
  }
  if (version < 4) {
    db.prepare("INSERT INTO schema_meta (key, value) VALUES ('version', '4') ON CONFLICT(key) DO UPDATE SET value = excluded.value").run();
  }
  if (version < 5) {
    const colors = ['#397c74', '#4f6f9f', '#9b5d65', '#9a7134', '#705c9c', '#497d50', '#397b91', '#a35d37'];
    const existingCategories = db.prepare(`
      SELECT DISTINCT TRIM(category) AS name FROM items WHERE category IS NOT NULL AND TRIM(category) != ''
      UNION SELECT DISTINCT TRIM(category) AS name FROM item_templates WHERE category IS NOT NULL AND TRIM(category) != ''
      ORDER BY name COLLATE NOCASE
    `).all() as any[];
    const insertCategory = db.prepare('INSERT OR IGNORE INTO categories (name, color) VALUES (?, ?)');
    existingCategories.forEach((category, index) => insertCategory.run(category.name, colors[index % colors.length]));
    db.prepare("UPDATE items SET category = TRIM(category) WHERE category IS NOT NULL").run();
    db.prepare("UPDATE item_templates SET category = TRIM(category) WHERE category IS NOT NULL").run();
    db.prepare("INSERT INTO schema_meta (key, value) VALUES ('version', '5') ON CONFLICT(key) DO UPDATE SET value = excluded.value").run();
  }
  if (version < 6) {
    const missingCategories = db.prepare(`SELECT id, name FROM items WHERE category IS NULL OR TRIM(category) = ''`).all() as any[];
    const categoryRules: Array<[RegExp, string, string]> = [
      [/\b(hdd|ssd)\b|накопител/i, 'Накопитель', '#4f6f9f'],
      [/dupont|кабел|провод|перемыч/i, 'Кабель', '#397c74'],
      [/салфет|термопаст|расходн/i, 'Расходные материалы', '#9a7134'],
    ];
    const insertCategory = db.prepare('INSERT OR IGNORE INTO categories (name, color) VALUES (?, ?)');
    const setCategory = db.prepare('UPDATE items SET category = ? WHERE id = ? AND (category IS NULL OR TRIM(category) = ?)');
    for (const item of missingCategories) {
      const inferred = categoryRules.find(([pattern]) => pattern.test(item.name));
      if (!inferred) continue;
      const [, category, color] = inferred;
      insertCategory.run(category, color);
      setCategory.run(category, item.id, '');
    }

    const skuPrefixes: Record<string, string> = {
      'Тестер': 'TST', 'Контроллер': 'MCU', 'Переходники': 'ADP', 'Переходник': 'ADP',
      'Упаковка': 'PKG', 'Пакет': 'BAG', 'Блок питания': 'PSU', 'Кабель': 'CAB',
      'Модуль': 'MOD', 'Макетная плата': 'BRD', 'Пульт': 'RMT', 'Стяжки': 'TIE',
      'Сервопривод': 'SRV', 'Аккумулятор': 'BAT', 'ИК': 'IR', 'Экран': 'DSP',
      'Двигатель': 'MOT', 'Драйвер': 'DRV', 'ОЗУ': 'RAM', 'Резисторы': 'RES',
      'Индикатор': 'IND', 'Светодиоды': 'LED', 'Вентилятор': 'FAN', 'Термопаста': 'THP',
      'Накопитель': 'STO', 'Расходные материалы': 'CON',
    };
    const productsWithoutSku = db.prepare(`SELECT id, category FROM items WHERE sku IS NULL OR TRIM(sku) = ''`).all() as any[];
    const existingSkus = new Set((db.prepare('SELECT sku FROM items WHERE sku IS NOT NULL AND TRIM(sku) != ?').all('') as any[]).map((row) => String(row.sku).toUpperCase()));
    const updateSku = db.prepare('UPDATE items SET sku = ? WHERE id = ? AND (sku IS NULL OR TRIM(sku) = ?)');
    for (const item of productsWithoutSku) {
      const prefix = skuPrefixes[item.category] || 'SKU';
      let sku = `${prefix}-${String(item.id).padStart(4, '0')}`;
      while (existingSkus.has(sku.toUpperCase())) sku = `${prefix}-${String(item.id).padStart(4, '0')}-${existingSkus.size + 1}`;
      updateSku.run(sku, item.id, '');
      existingSkus.add(sku.toUpperCase());
    }
    db.prepare("INSERT INTO schema_meta (key, value) VALUES ('version', '6') ON CONFLICT(key) DO UPDATE SET value = excluded.value").run();
  }
  if (version < 7) {
    const units = [
      ['Штука', 'шт.'], ['Метр', 'м'], ['Килограмм', 'кг'], ['Грамм', 'г'],
      ['Литр', 'л'], ['Миллилитр', 'мл'], ['Упаковка', 'уп.'], ['Комплект', 'компл.'], ['Пара', 'пар'],
    ];
    const insertUnit = db.prepare('INSERT OR IGNORE INTO units (name, symbol) VALUES (?, ?)');
    units.forEach((unit) => insertUnit.run(...unit));
    const defaultUnit = db.prepare('SELECT id FROM units WHERE symbol = ?').get('шт.') as any;

    const barcodeColumn = (db.prepare('PRAGMA table_info(items)').all() as any[]).find((column) => column.name === 'barcode');
    if (barcodeColumn?.notnull) {
      db.pragma('foreign_keys = OFF');
      db.exec('BEGIN IMMEDIATE');
      try {
        db.exec(`CREATE TABLE items_rebuild (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          barcode TEXT UNIQUE,
          name TEXT NOT NULL,
          sku TEXT,
          category TEXT,
          min_stock INTEGER DEFAULT 5,
          description TEXT,
          print_name TEXT,
          unit_id INTEGER REFERENCES units(id),
          sale_price REAL,
          cost_price REAL,
          origin TEXT,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )`);
        db.exec(`INSERT INTO items_rebuild (id, barcode, name, sku, category, min_stock, description, print_name, unit_id, sale_price, cost_price, origin, created_at)
          SELECT id, barcode, name, sku, category, min_stock, description, print_name, unit_id, sale_price, cost_price, origin, created_at FROM items`);
        db.exec('DROP TABLE items');
        db.exec('ALTER TABLE items_rebuild RENAME TO items');
        db.exec('COMMIT');
      } catch (migrationError) {
        db.exec('ROLLBACK');
        throw migrationError;
      } finally {
        db.pragma('foreign_keys = ON');
      }
    }

    db.prepare('UPDATE items SET unit_id = ? WHERE unit_id IS NULL').run(defaultUnit.id);
    db.prepare("INSERT INTO schema_meta (key, value) VALUES ('version', '7') ON CONFLICT(key) DO UPDATE SET value = excluded.value").run();
  }
  if (version < 8) {
    const categoryColumns = columns('categories');
    if (!categoryColumns.has('parent_id')) db.exec('ALTER TABLE categories ADD COLUMN parent_id INTEGER REFERENCES categories(id)');
    if (!categoryColumns.has('sku_prefix')) db.exec('ALTER TABLE categories ADD COLUMN sku_prefix TEXT');
    if (!categoryColumns.has('archived')) db.exec('ALTER TABLE categories ADD COLUMN archived INTEGER NOT NULL DEFAULT 0');
    db.prepare("INSERT INTO schema_meta (key, value) VALUES ('version', '8') ON CONFLICT(key) DO UPDATE SET value = excluded.value").run();
  }
  if (version < 9) {
    const itemColumns = columns('items');
    if (!itemColumns.has('manufacturer')) db.exec('ALTER TABLE items ADD COLUMN manufacturer TEXT');
    if (!itemColumns.has('package_qty')) db.exec('ALTER TABLE items ADD COLUMN package_qty INTEGER');
    if (!itemColumns.has('weight_g')) db.exec('ALTER TABLE items ADD COLUMN weight_g REAL');
    if (!itemColumns.has('storage_note')) db.exec('ALTER TABLE items ADD COLUMN storage_note TEXT');
    const unitColumns = columns('units');
    if (!unitColumns.has('description')) db.exec('ALTER TABLE units ADD COLUMN description TEXT');
    if (!unitColumns.has('decimal_places')) db.exec('ALTER TABLE units ADD COLUMN decimal_places INTEGER NOT NULL DEFAULT 0');
    db.prepare("INSERT INTO schema_meta (key, value) VALUES ('version', '9') ON CONFLICT(key) DO UPDATE SET value = excluded.value").run();
  }
  if (version < 10) {
    const locationColumns = columns('locations');
    if (!locationColumns.has('capacity_qty')) db.exec('ALTER TABLE locations ADD COLUMN capacity_qty INTEGER');
    if (!locationColumns.has('aisle')) db.exec('ALTER TABLE locations ADD COLUMN aisle TEXT');
    if (!locationColumns.has('rack')) db.exec('ALTER TABLE locations ADD COLUMN rack TEXT');
    if (!locationColumns.has('shelf_level')) db.exec('ALTER TABLE locations ADD COLUMN shelf_level TEXT');
    const categoryColumns = columns('categories');
    if (!categoryColumns.has('description')) db.exec('ALTER TABLE categories ADD COLUMN description TEXT');
    if (!categoryColumns.has('default_min_stock')) db.exec('ALTER TABLE categories ADD COLUMN default_min_stock INTEGER');
    db.prepare("INSERT INTO schema_meta (key, value) VALUES ('version', '10') ON CONFLICT(key) DO UPDATE SET value = excluded.value").run();
  }
  if (version < 11) {
    const txColumns = columns('transactions');
    if (!txColumns.has('reason')) db.exec('ALTER TABLE transactions ADD COLUMN reason TEXT');
    if (!txColumns.has('source')) db.exec("ALTER TABLE transactions ADD COLUMN source TEXT DEFAULT 'MANUAL'");
    if (!txColumns.has('from_location_id')) db.exec('ALTER TABLE transactions ADD COLUMN from_location_id INTEGER');
    if (!txColumns.has('to_location_id')) db.exec('ALTER TABLE transactions ADD COLUMN to_location_id INTEGER');
    if (!txColumns.has('document_ref')) db.exec('ALTER TABLE transactions ADD COLUMN document_ref TEXT');
    if (!txColumns.has('project_id')) db.exec('ALTER TABLE transactions ADD COLUMN project_id INTEGER');
    db.pragma('foreign_keys = OFF');
    db.exec('BEGIN');
    try {
      db.exec(`CREATE TABLE transactions_rebuild (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        item_id INTEGER,
        location_id INTEGER,
        type TEXT CHECK(type IN ('in', 'out', 'move', 'adjustment', 'reserve', 'release')),
        quantity INTEGER,
        comment TEXT,
        timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
        user_name TEXT DEFAULT 'Оператор',
        reversed_at DATETIME,
        reason TEXT,
        source TEXT DEFAULT 'MANUAL',
        from_location_id INTEGER,
        to_location_id INTEGER,
        document_ref TEXT,
        project_id INTEGER
      )`);
      db.exec(`INSERT INTO transactions_rebuild (
        id, item_id, location_id, type, quantity, comment, timestamp, user_name, reversed_at,
        reason, source, from_location_id, to_location_id, document_ref, project_id
      ) SELECT
        id, item_id, location_id, type, quantity, comment, timestamp, user_name, reversed_at,
        reason, COALESCE(source, 'MANUAL'), from_location_id, to_location_id, document_ref, project_id
      FROM transactions`);
      db.exec('DROP TABLE transactions');
      db.exec('ALTER TABLE transactions_rebuild RENAME TO transactions');
      db.exec('COMMIT');
    } catch (migrationError) {
      db.exec('ROLLBACK');
      throw migrationError;
    } finally {
      db.pragma('foreign_keys = ON');
    }
    db.prepare("UPDATE transactions SET source = 'MANUAL' WHERE source IS NULL OR source = ''").run();
    db.prepare("INSERT INTO schema_meta (key, value) VALUES ('version', '11') ON CONFLICT(key) DO UPDATE SET value = excluded.value").run();
  }
  if (version < 12) {
    const itemColumns = columns('items');
    if (!itemColumns.has('lead_time_days')) db.exec('ALTER TABLE items ADD COLUMN lead_time_days INTEGER');
    if (!itemColumns.has('moq')) db.exec('ALTER TABLE items ADD COLUMN moq INTEGER');
    if (!itemColumns.has('pack_multiple')) db.exec('ALTER TABLE items ADD COLUMN pack_multiple INTEGER');
    if (!itemColumns.has('supplier_sku')) db.exec('ALTER TABLE items ADD COLUMN supplier_sku TEXT');
    if (!itemColumns.has('purchase_url')) db.exec('ALTER TABLE items ADD COLUMN purchase_url TEXT');

    db.exec(`CREATE TABLE IF NOT EXISTS item_conditions (
      item_id INTEGER NOT NULL,
      condition TEXT NOT NULL CHECK(condition IN ('ok', 'check', 'bad', 'repair', 'scrap')),
      quantity INTEGER NOT NULL DEFAULT 0,
      PRIMARY KEY (item_id, condition),
      FOREIGN KEY (item_id) REFERENCES items(id)
    )`);

    db.exec(`CREATE TABLE IF NOT EXISTS suppliers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      contact TEXT,
      note TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);

    db.exec(`CREATE TABLE IF NOT EXISTS supplier_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      supplier_id INTEGER NOT NULL,
      item_id INTEGER NOT NULL,
      supplier_sku TEXT,
      price REAL,
      lead_time_days INTEGER,
      moq INTEGER,
      pack_multiple INTEGER,
      url TEXT,
      last_purchase_date TEXT,
      UNIQUE(supplier_id, item_id),
      FOREIGN KEY (supplier_id) REFERENCES suppliers(id),
      FOREIGN KEY (item_id) REFERENCES items(id)
    )`);

    db.exec(`CREATE TABLE IF NOT EXISTS purchase_orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_no TEXT UNIQUE,
      supplier_id INTEGER,
      status TEXT NOT NULL DEFAULT 'draft',
      note TEXT,
      ordered_at TEXT,
      expected_at TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (supplier_id) REFERENCES suppliers(id)
    )`);

    db.exec(`CREATE TABLE IF NOT EXISTS purchase_order_items (
      purchase_order_id INTEGER NOT NULL,
      item_id INTEGER NOT NULL,
      quantity INTEGER NOT NULL DEFAULT 1,
      unit_price REAL,
      PRIMARY KEY (purchase_order_id, item_id),
      FOREIGN KEY (purchase_order_id) REFERENCES purchase_orders(id),
      FOREIGN KEY (item_id) REFERENCES items(id)
    )`);

    const stocks = db.prepare('SELECT item_id, SUM(quantity) AS qty FROM inventory GROUP BY item_id').all() as any[];
    const insertCondition = db.prepare(`INSERT OR IGNORE INTO item_conditions (item_id, condition, quantity) VALUES (?, 'ok', ?)`);
    for (const row of stocks) {
      if (Number(row.qty) > 0) insertCondition.run(row.item_id, Number(row.qty));
    }

    db.prepare("UPDATE projects SET status = 'finished' WHERE status = 'completed'").run();
    db.prepare("INSERT INTO schema_meta (key, value) VALUES ('version', '12') ON CONFLICT(key) DO UPDATE SET value = excluded.value").run();
  }

  if (version < 13) {
    db.exec(`CREATE TABLE IF NOT EXISTS organizations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      code TEXT,
      note TEXT,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);
    db.exec(`CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      organization_id INTEGER NOT NULL,
      login TEXT NOT NULL,
      display_name TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('admin', 'user')),
      permissions_json TEXT,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(organization_id, login),
      FOREIGN KEY (organization_id) REFERENCES organizations(id)
    )`);
    db.exec(`CREATE TABLE IF NOT EXISTS console_log (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      level TEXT NOT NULL DEFAULT 'info',
      source TEXT,
      message TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);

    // Do not seed default org/users into warehouse DB — launcher registry owns auth.
    // Fresh installs and new organizations start empty until the user creates them.

    db.prepare("INSERT INTO schema_meta (key, value) VALUES ('version', '13') ON CONFLICT(key) DO UPDATE SET value = excluded.value").run();
  }

  if (version < 14) {
    const poiCols = new Set((db.prepare('PRAGMA table_info(purchase_order_items)').all() as Array<{ name: string }>).map((c) => c.name));
    if (!poiCols.has('received_qty')) {
      db.exec('ALTER TABLE purchase_order_items ADD COLUMN received_qty INTEGER NOT NULL DEFAULT 0');
    }
    const poCols = new Set((db.prepare('PRAGMA table_info(purchase_orders)').all() as Array<{ name: string }>).map((c) => c.name));
    if (!poCols.has('receive_location_id')) {
      db.exec('ALTER TABLE purchase_orders ADD COLUMN receive_location_id INTEGER');
    }
    if (!poCols.has('posted_at')) {
      db.exec('ALTER TABLE purchase_orders ADD COLUMN posted_at DATETIME');
    }
    if (!poCols.has('posted_by')) {
      db.exec('ALTER TABLE purchase_orders ADD COLUMN posted_by TEXT');
    }
    db.prepare("INSERT INTO schema_meta (key, value) VALUES ('version', '14') ON CONFLICT(key) DO UPDATE SET value = excluded.value").run();
  }

  if (version < 15) {
    db.exec(`CREATE TABLE IF NOT EXISTS entity_changes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      entity TEXT NOT NULL,
      entity_id INTEGER NOT NULL,
      field TEXT NOT NULL,
      old_value TEXT,
      new_value TEXT,
      user_name TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);
    db.exec(`CREATE INDEX IF NOT EXISTS idx_entity_changes_entity ON entity_changes(entity, entity_id, id DESC)`);
    db.prepare("INSERT INTO schema_meta (key, value) VALUES ('version', '15') ON CONFLICT(key) DO UPDATE SET value = excluded.value").run();
  }

  if (version < 16) {
    const supplierCols = new Set((db.prepare('PRAGMA table_info(suppliers)').all() as Array<{ name: string }>).map((c) => c.name));
    const add = (name: string, ddl: string) => {
      if (!supplierCols.has(name)) db.exec(`ALTER TABLE suppliers ADD COLUMN ${ddl}`);
    };
    add('email', 'email TEXT');
    add('phone', 'phone TEXT');
    add('inn', 'inn TEXT');
    add('address', 'address TEXT');
    add('priority', 'priority INTEGER NOT NULL DEFAULT 100');
    add('default_lead_days', 'default_lead_days INTEGER');
    add('is_active', 'is_active INTEGER NOT NULL DEFAULT 1');
    db.prepare("INSERT INTO schema_meta (key, value) VALUES ('version', '16') ON CONFLICT(key) DO UPDATE SET value = excluded.value").run();
  }

  if (version < 17) {
    const poiCols = new Set((db.prepare('PRAGMA table_info(purchase_order_items)').all() as Array<{ name: string }>).map((c) => c.name));
    if (!poiCols.has('actual_unit_price')) {
      db.exec('ALTER TABLE purchase_order_items ADD COLUMN actual_unit_price REAL');
    }
    const poCols = new Set((db.prepare('PRAGMA table_info(purchase_orders)').all() as Array<{ name: string }>).map((c) => c.name));
    if (!poCols.has('actual_received_at')) {
      db.exec('ALTER TABLE purchase_orders ADD COLUMN actual_received_at TEXT');
    }
    db.exec(`CREATE TABLE IF NOT EXISTS documents (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      doc_type TEXT NOT NULL,
      doc_no TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'draft',
      doc_date TEXT,
      posted_at DATETIME,
      posted_by TEXT,
      cancelled_at DATETIME,
      cancelled_by TEXT,
      author TEXT,
      party TEXT,
      note TEXT,
      ref_table TEXT,
      ref_id INTEGER,
      amount REAL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(doc_type, doc_no)
    )`);
    db.exec(`CREATE INDEX IF NOT EXISTS idx_documents_status ON documents(status, doc_date DESC)`);
    db.prepare("INSERT INTO schema_meta (key, value) VALUES ('version', '17') ON CONFLICT(key) DO UPDATE SET value = excluded.value").run();
  }

  if (version < 18) {
    const docCols = new Set((db.prepare('PRAGMA table_info(documents)').all() as Array<{ name: string }>).map((c) => c.name));
    if (!docCols.has('parent_id')) {
      db.exec('ALTER TABLE documents ADD COLUMN parent_id INTEGER REFERENCES documents(id)');
    }
    db.exec(`CREATE TABLE IF NOT EXISTS document_lines (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      document_id INTEGER NOT NULL,
      item_id INTEGER NOT NULL,
      location_id INTEGER,
      quantity REAL NOT NULL DEFAULT 0,
      counterpart_item_id INTEGER,
      line_role TEXT NOT NULL DEFAULT 'main',
      note TEXT,
      FOREIGN KEY (document_id) REFERENCES documents(id) ON DELETE CASCADE,
      FOREIGN KEY (item_id) REFERENCES items(id)
    )`);
    db.exec('CREATE INDEX IF NOT EXISTS idx_document_lines_doc ON document_lines(document_id)');
    db.exec('CREATE INDEX IF NOT EXISTS idx_documents_parent ON documents(parent_id)');
    db.prepare("INSERT INTO schema_meta (key, value) VALUES ('version', '18') ON CONFLICT(key) DO UPDATE SET value = excluded.value").run();
  }

  if (version < 19) {
    db.exec(`CREATE TABLE IF NOT EXISTS document_series (
      doc_type TEXT PRIMARY KEY,
      label TEXT NOT NULL,
      prefix TEXT NOT NULL,
      pad INTEGER NOT NULL DEFAULT 4,
      period TEXT NOT NULL DEFAULT 'none',
      include_period INTEGER NOT NULL DEFAULT 0,
      last_period_key TEXT,
      last_seq INTEGER NOT NULL DEFAULT 0
    )`);
    const seed = db.prepare(`INSERT OR IGNORE INTO document_series
      (doc_type, label, prefix, pad, period, include_period, last_period_key, last_seq)
      VALUES (?, ?, ?, 4, 'none', 0, NULL, 0)`);
    const defaults: Array<[string, string, string]> = [
      ['writeoff', 'Списание', 'WOFF'],
      ['surplus', 'Оприходование излишков', 'SURP'],
      ['regrade', 'Пересортица', 'RGRD'],
      ['disassemble', 'Разукомплектация', 'DISA'],
      ['po', 'Заказ поставщику', 'PO'],
      ['revision', 'Ревизия', 'REV'],
      ['project', 'Заказ-наряд', 'WO'],
    ];
    for (const [docType, label, prefix] of defaults) seed.run(docType, label, prefix);
    db.prepare("INSERT INTO schema_meta (key, value) VALUES ('version', '19') ON CONFLICT(key) DO UPDATE SET value = excluded.value").run();
  }

  if (version < 20) {
    db.exec('CREATE INDEX IF NOT EXISTS idx_project_reservations_item_loc ON project_reservations(item_id, location_id)');
    db.prepare("INSERT INTO schema_meta (key, value) VALUES ('version', '20') ON CONFLICT(key) DO UPDATE SET value = excluded.value").run();
  }

  if (version < 21) {
    db.exec(`CREATE TABLE IF NOT EXISTS document_attachments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      document_id INTEGER NOT NULL,
      file_name TEXT NOT NULL,
      stored_name TEXT NOT NULL,
      mime_type TEXT,
      size_bytes INTEGER NOT NULL DEFAULT 0,
      version INTEGER NOT NULL DEFAULT 1,
      note TEXT,
      uploaded_by TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (document_id) REFERENCES documents(id) ON DELETE CASCADE,
      UNIQUE(document_id, file_name, version)
    )`);
    db.exec('CREATE INDEX IF NOT EXISTS idx_document_attachments_doc ON document_attachments(document_id)');
    db.prepare("INSERT INTO schema_meta (key, value) VALUES ('version', '21') ON CONFLICT(key) DO UPDATE SET value = excluded.value").run();
  }

  if (version < 22) {
    if (!columns('items').has('item_type')) {
      db.exec(`ALTER TABLE items ADD COLUMN item_type TEXT NOT NULL DEFAULT 'product'`);
    }
    db.prepare("UPDATE items SET item_type = 'product' WHERE item_type IS NULL OR TRIM(item_type) = ''").run();
    db.prepare("INSERT INTO schema_meta (key, value) VALUES ('version', '22') ON CONFLICT(key) DO UPDATE SET value = excluded.value").run();
  }

  if (version < 23) {
    db.exec(`CREATE TABLE IF NOT EXISTS item_analogs (
      item_id INTEGER NOT NULL,
      analog_item_id INTEGER NOT NULL,
      note TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (item_id, analog_item_id),
      FOREIGN KEY (item_id) REFERENCES items(id) ON DELETE CASCADE,
      FOREIGN KEY (analog_item_id) REFERENCES items(id) ON DELETE CASCADE,
      CHECK (item_id != analog_item_id)
    )`);
    db.exec('CREATE INDEX IF NOT EXISTS idx_item_analogs_analog ON item_analogs(analog_item_id)');
    db.prepare("INSERT INTO schema_meta (key, value) VALUES ('version', '23') ON CONFLICT(key) DO UPDATE SET value = excluded.value").run();
  }

  if (version < 24) {
    db.exec(`CREATE TABLE IF NOT EXISTS item_characteristics (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      item_id INTEGER NOT NULL,
      name TEXT NOT NULL,
      value TEXT NOT NULL DEFAULT '',
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (item_id) REFERENCES items(id) ON DELETE CASCADE,
      UNIQUE(item_id, name)
    )`);
    db.exec('CREATE INDEX IF NOT EXISTS idx_item_characteristics_item ON item_characteristics(item_id)');
    db.prepare("INSERT INTO schema_meta (key, value) VALUES ('version', '24') ON CONFLICT(key) DO UPDATE SET value = excluded.value").run();
  }

  if (version < 25) {
    db.exec(`CREATE TABLE IF NOT EXISTS item_kit_components (
      kit_item_id INTEGER NOT NULL,
      component_item_id INTEGER NOT NULL,
      quantity INTEGER NOT NULL DEFAULT 1,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (kit_item_id, component_item_id),
      FOREIGN KEY (kit_item_id) REFERENCES items(id) ON DELETE CASCADE,
      FOREIGN KEY (component_item_id) REFERENCES items(id) ON DELETE CASCADE,
      CHECK (kit_item_id != component_item_id),
      CHECK (quantity > 0)
    )`);
    db.exec('CREATE INDEX IF NOT EXISTS idx_item_kit_components_comp ON item_kit_components(component_item_id)');
    db.prepare("INSERT INTO schema_meta (key, value) VALUES ('version', '25') ON CONFLICT(key) DO UPDATE SET value = excluded.value").run();
  }

  if (version < 26) {
    const itemCols = columns('items');
    if (!itemCols.has('track_lots')) db.exec('ALTER TABLE items ADD COLUMN track_lots INTEGER NOT NULL DEFAULT 0');
    if (!itemCols.has('lot_policy')) db.exec(`ALTER TABLE items ADD COLUMN lot_policy TEXT NOT NULL DEFAULT 'fifo'`);
    db.exec(`CREATE TABLE IF NOT EXISTS lots (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      item_id INTEGER NOT NULL,
      lot_no TEXT NOT NULL,
      expiry_date TEXT,
      received_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      unit_cost REAL,
      note TEXT,
      FOREIGN KEY (item_id) REFERENCES items(id) ON DELETE CASCADE,
      UNIQUE(item_id, lot_no)
    )`);
    db.exec('CREATE INDEX IF NOT EXISTS idx_lots_item ON lots(item_id)');
    const txCols = columns('transactions');
    if (!txCols.has('lot_id')) db.exec('ALTER TABLE transactions ADD COLUMN lot_id INTEGER');

    db.pragma('foreign_keys = OFF');
    db.exec('BEGIN');
    try {
      db.exec(`CREATE TABLE inventory_rebuild (
        item_id INTEGER NOT NULL,
        location_id INTEGER NOT NULL,
        lot_id INTEGER NOT NULL DEFAULT 0,
        quantity INTEGER DEFAULT 0,
        PRIMARY KEY (item_id, location_id, lot_id),
        FOREIGN KEY (item_id) REFERENCES items(id),
        FOREIGN KEY (location_id) REFERENCES locations(id)
      )`);
      const hasLotCol = columns('inventory').has('lot_id');
      if (hasLotCol) {
        db.exec(`INSERT INTO inventory_rebuild (item_id, location_id, lot_id, quantity)
          SELECT item_id, location_id, COALESCE(lot_id, 0), quantity FROM inventory`);
      } else {
        db.exec(`INSERT INTO inventory_rebuild (item_id, location_id, lot_id, quantity)
          SELECT item_id, location_id, 0, quantity FROM inventory`);
      }
      db.exec('DROP TABLE inventory');
      db.exec('ALTER TABLE inventory_rebuild RENAME TO inventory');
      db.exec('CREATE INDEX IF NOT EXISTS idx_inventory_location ON inventory(location_id)');
      db.exec('CREATE INDEX IF NOT EXISTS idx_inventory_lot ON inventory(lot_id)');
      db.exec('COMMIT');
    } catch (migrationError) {
      db.exec('ROLLBACK');
      throw migrationError;
    } finally {
      db.pragma('foreign_keys = ON');
    }
    db.prepare("INSERT INTO schema_meta (key, value) VALUES ('version', '26') ON CONFLICT(key) DO UPDATE SET value = excluded.value").run();
  }

  if (version < 27) {
    const projectCols = columns('projects');
    if (!projectCols.has('result_item_id')) db.exec('ALTER TABLE projects ADD COLUMN result_item_id INTEGER REFERENCES items(id)');
    if (!projectCols.has('result_location_id')) db.exec('ALTER TABLE projects ADD COLUMN result_location_id INTEGER REFERENCES locations(id)');
    db.prepare(`INSERT OR IGNORE INTO document_series (doc_type, label, prefix, pad, period, include_period, last_period_key, last_seq)
      VALUES ('assemble', 'Комплектация', 'ASMB', 4, 'none', 0, '', 0)`).run();
    db.prepare("INSERT INTO schema_meta (key, value) VALUES ('version', '27') ON CONFLICT(key) DO UPDATE SET value = excluded.value").run();
  }

  if (version < 28) {
    const unitCols = columns('units');
    if (!unitCols.has('code')) db.exec('ALTER TABLE units ADD COLUMN code TEXT');
    if (!unitCols.has('is_base')) db.exec('ALTER TABLE units ADD COLUMN is_base INTEGER NOT NULL DEFAULT 0');

    const okei: Array<[string, string, string]> = [
      ['шт.', '796', 'Штука'],
      ['кг', '166', 'Килограмм'],
      ['г', '163', 'Грамм'],
      ['м', '006', 'Метр'],
      ['л', '112', 'Литр'],
      ['уп.', '778', 'Упаковка'],
      ['компл.', '839', 'Комплект'],
    ];
    for (const [symbol, code, name] of okei) {
      const row = db.prepare('SELECT id, code FROM units WHERE symbol = ? COLLATE NOCASE').get(symbol) as any;
      if (row && !row.code) {
        db.prepare('UPDATE units SET code = ? WHERE id = ?').run(code, row.id);
      } else if (!row) {
        try {
          db.prepare('INSERT INTO units (name, symbol, code, description, decimal_places, is_base) VALUES (?, ?, ?, ?, ?, 0)')
            .run(name, symbol, code, `ОКЕИ ${code}`, symbol === 'кг' || symbol === 'г' || symbol === 'л' || symbol === 'м' ? 3 : 0);
        } catch {  }
      }
    }
    const pcs = db.prepare("SELECT id FROM units WHERE symbol = 'шт.' COLLATE NOCASE").get() as any;
    if (pcs) db.prepare('UPDATE units SET is_base = 1 WHERE id = ?').run(pcs.id);
    const catCols = columns('categories');
    if (!catCols.has('code')) db.exec('ALTER TABLE categories ADD COLUMN code TEXT');
    db.prepare("INSERT INTO schema_meta (key, value) VALUES ('version', '28') ON CONFLICT(key) DO UPDATE SET value = excluded.value").run();
  }

  if (version < 29) {
    db.prepare(`INSERT OR IGNORE INTO document_series (doc_type, label, prefix, pad, period, include_period, last_period_key, last_seq)
      VALUES ('transfer', 'Перемещение', 'TR', 4, 'none', 0, '', 0)`).run();
    db.prepare("INSERT INTO schema_meta (key, value) VALUES ('version', '29') ON CONFLICT(key) DO UPDATE SET value = excluded.value").run();
  }

  if (version < 30) {

    const tableExistsSafe = (name: string) => Boolean(
      (db.prepare(`SELECT 1 AS ok FROM sqlite_master WHERE type = 'table' AND name = ?`).get(name) as any)?.ok,
    );
    const rebuildQtyTable = (table: string, createSql: string, copySql: string) => {
      db.exec(`DROP TABLE IF EXISTS ${table}_v30`);
      db.exec(createSql);
      db.exec(copySql);
      db.exec(`DROP TABLE ${table}`);
      db.exec(`ALTER TABLE ${table}_v30 RENAME TO ${table}`);
    };
    db.pragma('foreign_keys = OFF');
    db.exec('BEGIN');
    try {
      rebuildQtyTable(
        'inventory',
        `CREATE TABLE inventory_v30 (
          item_id INTEGER NOT NULL REFERENCES items(id),
          location_id INTEGER NOT NULL REFERENCES locations(id),
          lot_id INTEGER NOT NULL DEFAULT 0,
          quantity REAL NOT NULL DEFAULT 0,
          PRIMARY KEY (item_id, location_id, lot_id)
        )`,
        `INSERT INTO inventory_v30 (item_id, location_id, lot_id, quantity)
          SELECT item_id, location_id, COALESCE(lot_id, 0), CAST(quantity AS REAL) FROM inventory`,
      );
      db.exec('CREATE INDEX IF NOT EXISTS idx_inventory_location ON inventory(location_id)');
      db.exec('CREATE INDEX IF NOT EXISTS idx_inventory_lot ON inventory(lot_id)');

      if (columns('item_kit_components').has('quantity')) {
        db.exec(`CREATE TABLE item_kit_components_v30 (
          kit_item_id INTEGER NOT NULL REFERENCES items(id),
          component_item_id INTEGER NOT NULL REFERENCES items(id),
          quantity REAL NOT NULL DEFAULT 1,
          PRIMARY KEY (kit_item_id, component_item_id)
        )`);
        db.exec(`INSERT INTO item_kit_components_v30 SELECT kit_item_id, component_item_id, CAST(quantity AS REAL) FROM item_kit_components`);
        db.exec('DROP TABLE item_kit_components');
        db.exec('ALTER TABLE item_kit_components_v30 RENAME TO item_kit_components');
      }

      if (columns('purchase_order_items').has('quantity')) {
        const poiCols = db.prepare('PRAGMA table_info(purchase_order_items)').all() as any[];
        const names = poiCols.map((c) => c.name);
        const defs = poiCols.map((c) => {
          if (c.name === 'quantity') return 'quantity REAL NOT NULL DEFAULT 0';
          const typ = c.type || 'TEXT';
          const nn = c.notnull ? ' NOT NULL' : '';
          const dflt = c.dflt_value != null ? ` DEFAULT ${c.dflt_value}` : '';
          return `${c.name} ${typ}${nn}${dflt}`;
        });
        db.exec(`CREATE TABLE purchase_order_items_v30 (${defs.join(', ')})`);
        const selectCols = names.map((n) => (n === 'quantity' ? 'CAST(quantity AS REAL)' : n)).join(', ');
        db.exec(`INSERT INTO purchase_order_items_v30 (${names.join(', ')}) SELECT ${selectCols} FROM purchase_order_items`);
        db.exec('DROP TABLE purchase_order_items');
        db.exec('ALTER TABLE purchase_order_items_v30 RENAME TO purchase_order_items');
      }

      db.exec('DROP VIEW IF EXISTS stock_reserves');
      for (const table of ['project_items', 'project_reservations', 'inventory_counts', 'item_conditions'] as const) {
        if (!tableExistsSafe(table)) continue;
        if (!columns(table).has('quantity') && !(table === 'inventory_counts' && columns(table).has('counted_quantity'))) continue;
        const info = db.prepare(`PRAGMA table_info(${table})`).all() as any[];
        if (!info.length) continue;
        const qtyCol = table === 'inventory_counts' ? 'counted_quantity' : 'quantity';
        if (!info.some((c) => c.name === qtyCol)) continue;
        const names = info.map((c) => c.name);
        const defsNoPk = info.map((c) => {
          if (c.name === qtyCol) return `${qtyCol} REAL NOT NULL DEFAULT 0`;
          const typ = c.type || 'TEXT';
          const nn = c.notnull ? ' NOT NULL' : '';
          const dflt = c.dflt_value != null ? ` DEFAULT ${c.dflt_value}` : '';
          return `${c.name} ${typ}${nn}${dflt}`;
        });
        db.exec(`DROP TABLE IF EXISTS ${table}_v30`);
        db.exec(`CREATE TABLE ${table}_v30 (${defsNoPk.join(', ')})`);
        const selectCols = names.map((n) => (n === qtyCol ? `CAST(${qtyCol} AS REAL)` : n)).join(', ');
        db.exec(`INSERT INTO ${table}_v30 (${names.join(', ')}) SELECT ${selectCols} FROM ${table}`);
        db.exec(`DROP TABLE ${table}`);
        db.exec(`ALTER TABLE ${table}_v30 RENAME TO ${table}`);
      }

      if (columns('transactions').has('quantity')) {
        const info = db.prepare('PRAGMA table_info(transactions)').all() as any[];
        const names = info.map((c) => c.name);
        const defsNoPk = info.map((c) => {
          if (c.name === 'id') return 'id INTEGER PRIMARY KEY AUTOINCREMENT';
          if (c.name === 'quantity') return 'quantity REAL NOT NULL DEFAULT 0';
          const typ = c.type || 'TEXT';
          const nn = c.notnull ? ' NOT NULL' : '';
          const dflt = c.dflt_value != null ? ` DEFAULT ${c.dflt_value}` : '';
          return `${c.name} ${typ}${nn}${dflt}`;
        });
        db.exec(`CREATE TABLE transactions_v30 (${defsNoPk.join(', ')})`);
        const selectCols = names.map((n) => (n === 'quantity' ? 'CAST(quantity AS REAL)' : n)).join(', ');
        db.exec(`INSERT INTO transactions_v30 (${names.join(', ')}) SELECT ${selectCols} FROM transactions`);
        db.exec('DROP TABLE transactions');
        db.exec('ALTER TABLE transactions_v30 RENAME TO transactions');
      }

      db.prepare(`UPDATE units SET decimal_places = 3 WHERE symbol IN ('кг','г','л','м','м²','м³') AND decimal_places = 0`).run();

      db.exec('COMMIT');
    } catch (e) {
      db.exec('ROLLBACK');
      throw e;
    } finally {
      db.pragma('foreign_keys = ON');
    }
    db.prepare("INSERT INTO schema_meta (key, value) VALUES ('version', '30') ON CONFLICT(key) DO UPDATE SET value = excluded.value").run();
  }

  if (version < 31) {
    const dlCols = columns('document_lines');
    if (!dlCols.has('lot_id')) {
      db.exec('ALTER TABLE document_lines ADD COLUMN lot_id INTEGER');
    }
    db.prepare("INSERT INTO schema_meta (key, value) VALUES ('version', '31') ON CONFLICT(key) DO UPDATE SET value = excluded.value").run();
  }

  if (version < 32) {
    db.exec(`CREATE TABLE IF NOT EXISTS saved_reports (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      report_type TEXT NOT NULL,
      params_json TEXT NOT NULL DEFAULT '{}',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);
    db.exec('CREATE INDEX IF NOT EXISTS idx_saved_reports_type ON saved_reports(report_type)');
    db.prepare("INSERT INTO schema_meta (key, value) VALUES ('version', '32') ON CONFLICT(key) DO UPDATE SET value = excluded.value").run();
  }

  if (version < 33) {
    db.exec(`CREATE TABLE IF NOT EXISTS item_purchase_prices (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      item_id INTEGER NOT NULL REFERENCES items(id) ON DELETE CASCADE,
      supplier_id INTEGER REFERENCES suppliers(id) ON DELETE SET NULL,
      purchase_order_id INTEGER REFERENCES purchase_orders(id) ON DELETE SET NULL,
      document_ref TEXT,
      unit_price REAL NOT NULL,
      quantity REAL NOT NULL DEFAULT 0,
      received_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      source TEXT NOT NULL DEFAULT 'po_receive'
    )`);
    db.exec('CREATE INDEX IF NOT EXISTS idx_item_purchase_prices_item ON item_purchase_prices(item_id, received_at DESC)');
    db.exec('CREATE INDEX IF NOT EXISTS idx_item_purchase_prices_supplier ON item_purchase_prices(supplier_id, received_at DESC)');
    db.prepare("INSERT INTO schema_meta (key, value) VALUES ('version', '33') ON CONFLICT(key) DO UPDATE SET value = excluded.value").run();
  }

  if (version < 34) {
    const itemCols = columns('items');
    if (!itemCols.has('price_basis')) {
      db.exec(`ALTER TABLE items ADD COLUMN price_basis TEXT NOT NULL DEFAULT 'unit'`);
    }
    db.prepare("INSERT INTO schema_meta (key, value) VALUES ('version', '34') ON CONFLICT(key) DO UPDATE SET value = excluded.value").run();
  }

  if (version < 35) {
    db.exec(`CREATE TABLE IF NOT EXISTS saved_list_views (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      list_key TEXT NOT NULL,
      params_json TEXT NOT NULL DEFAULT '{}',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);
    db.exec('CREATE INDEX IF NOT EXISTS idx_saved_list_views_key ON saved_list_views(list_key, updated_at DESC)');
    db.prepare("INSERT INTO schema_meta (key, value) VALUES ('version', '35') ON CONFLICT(key) DO UPDATE SET value = excluded.value").run();
  }

  if (version < 36) {
    const itemCols = columns('items');
    if (!itemCols.has('track_serials')) {
      db.exec('ALTER TABLE items ADD COLUMN track_serials INTEGER NOT NULL DEFAULT 0');
    }
    db.exec(`CREATE TABLE IF NOT EXISTS serial_numbers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      item_id INTEGER NOT NULL REFERENCES items(id) ON DELETE CASCADE,
      serial_no TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'in_stock',
      location_id INTEGER REFERENCES locations(id) ON DELETE SET NULL,
      lot_id INTEGER,
      document_ref_in TEXT,
      document_ref_out TEXT,
      received_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      issued_at DATETIME,
      note TEXT,
      UNIQUE(item_id, serial_no)
    )`);
    db.exec('CREATE INDEX IF NOT EXISTS idx_serial_numbers_item ON serial_numbers(item_id, status)');
    db.exec('CREATE INDEX IF NOT EXISTS idx_serial_numbers_location ON serial_numbers(location_id, status)');
    db.prepare("INSERT INTO schema_meta (key, value) VALUES ('version', '36') ON CONFLICT(key) DO UPDATE SET value = excluded.value").run();
  }

  if (version < 37) {
    const itemCols = columns('items');
    if (!itemCols.has('parent_item_id')) {
      db.exec('ALTER TABLE items ADD COLUMN parent_item_id INTEGER REFERENCES items(id) ON DELETE SET NULL');
    }
    if (!itemCols.has('variant_label')) {
      db.exec('ALTER TABLE items ADD COLUMN variant_label TEXT');
    }
    db.exec('CREATE INDEX IF NOT EXISTS idx_items_parent ON items(parent_item_id)');
    db.prepare("INSERT INTO schema_meta (key, value) VALUES ('version', '37') ON CONFLICT(key) DO UPDATE SET value = excluded.value").run();
  }

  if (version < 38) {
    const itemCols = columns('items');
    if (!itemCols.has('brand')) {
      db.exec('ALTER TABLE items ADD COLUMN brand TEXT');
    }
    if (!itemCols.has('max_stock')) {
      db.exec('ALTER TABLE items ADD COLUMN max_stock INTEGER');
    }
    db.prepare("INSERT INTO schema_meta (key, value) VALUES ('setting:currency.code', 'RUB') ON CONFLICT(key) DO NOTHING").run();
    db.prepare("INSERT INTO schema_meta (key, value) VALUES ('setting:currency.symbol', '₽') ON CONFLICT(key) DO NOTHING").run();
    db.prepare("INSERT INTO schema_meta (key, value) VALUES ('setting:stock.warn_over_max', 'on') ON CONFLICT(key) DO NOTHING").run();
    db.prepare("INSERT INTO schema_meta (key, value) VALUES ('version', '38') ON CONFLICT(key) DO UPDATE SET value = excluded.value").run();
  }

  if (version < 39) {
    db.prepare("INSERT INTO schema_meta (key, value) VALUES ('setting:stock.expiry_warn_days', '30') ON CONFLICT(key) DO NOTHING").run();
    db.prepare("INSERT INTO schema_meta (key, value) VALUES ('version', '39') ON CONFLICT(key) DO UPDATE SET value = excluded.value").run();
  }

  if (version < 40) {
    const itemCols = columns('items');
    if (!itemCols.has('reorder_point')) {
      db.exec('ALTER TABLE items ADD COLUMN reorder_point INTEGER');
    }

    db.prepare("INSERT INTO schema_meta (key, value) VALUES ('version', '40') ON CONFLICT(key) DO UPDATE SET value = excluded.value").run();
  }

  if (version < 41) {
    db.exec(`CREATE TABLE IF NOT EXISTS purchase_order_shipments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      purchase_order_id INTEGER NOT NULL REFERENCES purchase_orders(id) ON DELETE CASCADE,
      carrier TEXT,
      tracking_no TEXT,
      shipped_at TEXT,
      expected_at TEXT,
      delivered_at TEXT,
      status TEXT NOT NULL DEFAULT 'planned',
      note TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);
    db.exec('CREATE INDEX IF NOT EXISTS idx_po_shipments_po ON purchase_order_shipments(purchase_order_id, status)');
    db.exec('CREATE INDEX IF NOT EXISTS idx_po_shipments_track ON purchase_order_shipments(tracking_no)');
    db.prepare("INSERT INTO schema_meta (key, value) VALUES ('version', '41') ON CONFLICT(key) DO UPDATE SET value = excluded.value").run();
  }

  if (version < 42) {
    db.prepare("INSERT INTO schema_meta (key, value) VALUES ('setting:stock.reserve_stale_days', '7') ON CONFLICT(key) DO NOTHING").run();
    db.prepare("INSERT INTO schema_meta (key, value) VALUES ('setting:stock.reserve_auto_release', 'off') ON CONFLICT(key) DO NOTHING").run();
    db.prepare("INSERT INTO schema_meta (key, value) VALUES ('version', '42') ON CONFLICT(key) DO UPDATE SET value = excluded.value").run();
  }

  if (version < 43) {
    const catCols = columns('categories');
    const addCat = (name: string, sql: string) => {
      if (!catCols.has(name)) db.exec(sql);
    };
    addCat('default_max_stock', 'ALTER TABLE categories ADD COLUMN default_max_stock INTEGER');
    addCat('default_reorder_point', 'ALTER TABLE categories ADD COLUMN default_reorder_point INTEGER');
    addCat('default_brand', 'ALTER TABLE categories ADD COLUMN default_brand TEXT');
    addCat('default_track_serials', 'ALTER TABLE categories ADD COLUMN default_track_serials INTEGER');
    addCat('default_track_lots', 'ALTER TABLE categories ADD COLUMN default_track_lots INTEGER');
    addCat('default_lot_policy', 'ALTER TABLE categories ADD COLUMN default_lot_policy TEXT');
    addCat('default_price_basis', 'ALTER TABLE categories ADD COLUMN default_price_basis TEXT');
    addCat('default_package_qty', 'ALTER TABLE categories ADD COLUMN default_package_qty INTEGER');
    addCat('default_unit_id', 'ALTER TABLE categories ADD COLUMN default_unit_id INTEGER');
    addCat('default_storage_note', 'ALTER TABLE categories ADD COLUMN default_storage_note TEXT');
    db.prepare("INSERT INTO schema_meta (key, value) VALUES ('version', '43') ON CONFLICT(key) DO UPDATE SET value = excluded.value").run();
  }

  if (version < 44) {
    db.prepare("INSERT INTO schema_meta (key, value) VALUES ('setting:docs.status_labels', ?) ON CONFLICT(key) DO NOTHING")
      .run(JSON.stringify({ draft: 'Черновик', posted: 'Проведён', cancelled: 'Отменён' }));
    db.prepare("INSERT INTO schema_meta (key, value) VALUES ('version', '44') ON CONFLICT(key) DO UPDATE SET value = excluded.value").run();
  }

  if (version < 45) {
    db.exec(`CREATE TABLE IF NOT EXISTS custom_field_defs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      entity TEXT NOT NULL DEFAULT 'item',
      field_key TEXT NOT NULL,
      label TEXT NOT NULL,
      field_type TEXT NOT NULL DEFAULT 'text',
      required INTEGER NOT NULL DEFAULT 0,
      options_json TEXT,
      sort_order INTEGER NOT NULL DEFAULT 0,
      archived INTEGER NOT NULL DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(entity, field_key)
    )`);
    db.exec(`CREATE TABLE IF NOT EXISTS item_custom_values (
      item_id INTEGER NOT NULL,
      field_id INTEGER NOT NULL,
      value_text TEXT,
      PRIMARY KEY (item_id, field_id),
      FOREIGN KEY (item_id) REFERENCES items(id) ON DELETE CASCADE,
      FOREIGN KEY (field_id) REFERENCES custom_field_defs(id) ON DELETE CASCADE
    )`);
    db.exec('CREATE INDEX IF NOT EXISTS idx_custom_field_defs_entity ON custom_field_defs(entity, archived, sort_order)');
    db.exec('CREATE INDEX IF NOT EXISTS idx_item_custom_values_field ON item_custom_values(field_id)');
    db.prepare("INSERT INTO schema_meta (key, value) VALUES ('version', '45') ON CONFLICT(key) DO UPDATE SET value = excluded.value").run();
  }

  if (version < 46) {
    try {
      const cols = db.prepare(`PRAGMA table_info(custom_field_defs)`).all() as any[];
      if (!cols.some((c) => c.name === 'formula')) {
        db.exec(`ALTER TABLE custom_field_defs ADD COLUMN formula TEXT`);
      }
    } catch {  }
    db.prepare("INSERT INTO schema_meta (key, value) VALUES ('version', '46') ON CONFLICT(key) DO UPDATE SET value = excluded.value").run();
  }

  if (version < 47) {
    const kitCols = columns('item_kit_components');
    if (!kitCols.has('scrap_pct')) db.exec('ALTER TABLE item_kit_components ADD COLUMN scrap_pct REAL NOT NULL DEFAULT 0');
    if (!kitCols.has('note')) db.exec('ALTER TABLE item_kit_components ADD COLUMN note TEXT');
    db.exec(`CREATE TABLE IF NOT EXISTS item_kit_alternatives (
      kit_item_id INTEGER NOT NULL,
      component_item_id INTEGER NOT NULL,
      alt_item_id INTEGER NOT NULL,
      priority INTEGER NOT NULL DEFAULT 1,
      quantity_factor REAL NOT NULL DEFAULT 1,
      note TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (kit_item_id, component_item_id, alt_item_id),
      FOREIGN KEY (kit_item_id) REFERENCES items(id) ON DELETE CASCADE,
      FOREIGN KEY (component_item_id) REFERENCES items(id) ON DELETE CASCADE,
      FOREIGN KEY (alt_item_id) REFERENCES items(id) ON DELETE CASCADE,
      CHECK (component_item_id != alt_item_id),
      CHECK (quantity_factor > 0)
    )`);
    db.exec('CREATE INDEX IF NOT EXISTS idx_kit_alts_comp ON item_kit_alternatives(kit_item_id, component_item_id, priority)');
    const docCols = columns('documents');
    if (!docCols.has('workflow_status')) db.exec('ALTER TABLE documents ADD COLUMN workflow_status TEXT');
    db.prepare("INSERT INTO schema_meta (key, value) VALUES ('setting:docs.workflow_extras', ?) ON CONFLICT(key) DO NOTHING")
      .run(JSON.stringify([
        { code: 'on_review', label: 'На согласовании', maps_to: 'draft' },
        { code: 'approved', label: 'Утверждён', maps_to: 'draft' },
      ]));
    db.prepare("INSERT INTO schema_meta (key, value) VALUES ('version', '47') ON CONFLICT(key) DO UPDATE SET value = excluded.value").run();
  }

  if (version < 48) {
    const projectCols = columns('projects');
    if (!projectCols.has('assignee_user_id')) db.exec('ALTER TABLE projects ADD COLUMN assignee_user_id INTEGER');
    if (!projectCols.has('assignee_name')) db.exec('ALTER TABLE projects ADD COLUMN assignee_name TEXT');
    if (!projectCols.has('planned_start')) db.exec('ALTER TABLE projects ADD COLUMN planned_start TEXT');
    if (!projectCols.has('control_note')) db.exec('ALTER TABLE projects ADD COLUMN control_note TEXT');
    db.exec(`CREATE TABLE IF NOT EXISTS project_operations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      project_id INTEGER NOT NULL,
      sort_order INTEGER NOT NULL DEFAULT 0,
      title TEXT NOT NULL,
      is_done INTEGER NOT NULL DEFAULT 0,
      done_at DATETIME,
      done_by TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE
    )`);
    db.exec('CREATE INDEX IF NOT EXISTS idx_project_ops_project ON project_operations(project_id, sort_order, id)');
    db.prepare("INSERT INTO schema_meta (key, value) VALUES ('version', '48') ON CONFLICT(key) DO UPDATE SET value = excluded.value").run();
  }

  if (version < 49) {
    const projectCols = columns('projects');
    if (!projectCols.has('planned_cost')) db.exec('ALTER TABLE projects ADD COLUMN planned_cost REAL');
    if (!projectCols.has('actual_cost')) db.exec('ALTER TABLE projects ADD COLUMN actual_cost REAL');
    if (!projectCols.has('wip_value')) db.exec('ALTER TABLE projects ADD COLUMN wip_value REAL');
    db.prepare("INSERT INTO schema_meta (key, value) VALUES ('version', '49') ON CONFLICT(key) DO UPDATE SET value = excluded.value").run();
  }

  if (version < 50) {

    db.exec(`CREATE TABLE IF NOT EXISTS employees (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      last_name TEXT NOT NULL,
      first_name TEXT NOT NULL,
      middle_name TEXT,
      position TEXT,
      department TEXT,
      phone TEXT,
      email TEXT,
      hire_date TEXT,
      fire_date TEXT,
      tab_no TEXT,
      notes TEXT,
      registry_user_id INTEGER,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);
    db.exec('CREATE INDEX IF NOT EXISTS idx_employees_active ON employees(is_active, last_name, first_name)');

    db.exec(`CREATE TABLE IF NOT EXISTS edo_documents (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      doc_no TEXT NOT NULL,
      form_type TEXT NOT NULL,
      title TEXT NOT NULL,
      body TEXT,
      status TEXT NOT NULL DEFAULT 'draft',
      author_user_id INTEGER,
      author_name TEXT,
      from_employee_id INTEGER,
      to_user_id INTEGER,
      to_user_name TEXT,
      to_employee_id INTEGER,
      signed_at DATETIME,
      signed_by_name TEXT,
      reject_reason TEXT,
      printed_at DATETIME,
      meta_json TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);
    db.exec('CREATE INDEX IF NOT EXISTS idx_edo_status ON edo_documents(status, to_user_id, created_at)');
    db.exec('CREATE INDEX IF NOT EXISTS idx_edo_author ON edo_documents(author_user_id, created_at)');

    db.exec(`CREATE TABLE IF NOT EXISTS counterparties (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      full_name TEXT,
      kind TEXT NOT NULL DEFAULT 'customer',
      inn TEXT,
      kpp TEXT,
      phone TEXT,
      email TEXT,
      address TEXT,
      contact_person TEXT,
      supplier_id INTEGER,
      notes TEXT,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);
    db.exec('CREATE INDEX IF NOT EXISTS idx_counterparties_name ON counterparties(is_active, name)');

    db.exec(`CREATE TABLE IF NOT EXISTS contracts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      number TEXT NOT NULL,
      title TEXT,
      counterparty_id INTEGER NOT NULL,
      direction_id INTEGER,
      date_from TEXT,
      date_to TEXT,
      amount REAL,
      status TEXT NOT NULL DEFAULT 'active',
      notes TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (counterparty_id) REFERENCES counterparties(id)
    )`);
    db.exec('CREATE INDEX IF NOT EXISTS idx_contracts_cp ON contracts(counterparty_id, status)');

    db.exec(`CREATE TABLE IF NOT EXISTS business_directions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT,
      name TEXT NOT NULL,
      description TEXT,
      is_active INTEGER NOT NULL DEFAULT 1,
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);

    db.exec(`CREATE TABLE IF NOT EXISTS price_types (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      currency TEXT,
      is_default INTEGER NOT NULL DEFAULT 0,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);
    db.exec(`CREATE TABLE IF NOT EXISTS item_price_list (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      item_id INTEGER NOT NULL,
      price_type_id INTEGER NOT NULL,
      price REAL NOT NULL DEFAULT 0,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(item_id, price_type_id),
      FOREIGN KEY (item_id) REFERENCES items(id) ON DELETE CASCADE,
      FOREIGN KEY (price_type_id) REFERENCES price_types(id) ON DELETE CASCADE
    )`);

    db.exec(`CREATE TABLE IF NOT EXISTS sales_orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_no TEXT NOT NULL,
      counterparty_id INTEGER,
      contract_id INTEGER,
      direction_id INTEGER,
      status TEXT NOT NULL DEFAULT 'draft',
      expected_at TEXT,
      comment TEXT,
      total_amount REAL NOT NULL DEFAULT 0,
      author_name TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);
    db.exec(`CREATE TABLE IF NOT EXISTS sales_order_lines (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER NOT NULL,
      item_id INTEGER,
      item_name TEXT,
      quantity REAL NOT NULL DEFAULT 1,
      price REAL NOT NULL DEFAULT 0,
      amount REAL NOT NULL DEFAULT 0,
      FOREIGN KEY (order_id) REFERENCES sales_orders(id) ON DELETE CASCADE
    )`);
    db.exec('CREATE INDEX IF NOT EXISTS idx_sales_orders_status ON sales_orders(status, created_at)');

    const ptCount = Number((db.prepare('SELECT COUNT(*) AS c FROM price_types').get() as any)?.c || 0);
    if (ptCount === 0) {
      db.prepare(`INSERT INTO price_types (name, is_default, is_active) VALUES ('Розничная', 1, 1)`).run();
      db.prepare(`INSERT INTO price_types (name, is_default, is_active) VALUES ('Оптовая', 0, 1)`).run();
    }
    const dirCount = Number((db.prepare('SELECT COUNT(*) AS c FROM business_directions').get() as any)?.c || 0);
    if (dirCount === 0) {
      db.prepare(`INSERT INTO business_directions (code, name, sort_order) VALUES ('MAIN', 'Основное направление', 0)`).run();
      db.prepare(`INSERT INTO business_directions (code, name, sort_order) VALUES ('WH', 'Склад и логистика', 1)`).run();
    }

    db.prepare("INSERT INTO schema_meta (key, value) VALUES ('version', '50') ON CONFLICT(key) DO UPDATE SET value = excluded.value").run();
  }

  if (version < 51) {
    db.exec(`CREATE TABLE IF NOT EXISTS automation_rules (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      enabled INTEGER NOT NULL DEFAULT 1,
      trigger_type TEXT NOT NULL,
      condition_json TEXT NOT NULL DEFAULT '{}',
      action_type TEXT NOT NULL DEFAULT 'notify',
      action_json TEXT NOT NULL DEFAULT '{}',
      cooldown_minutes INTEGER NOT NULL DEFAULT 60,
      last_fired_at DATETIME,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);
    db.exec(`CREATE TABLE IF NOT EXISTS automation_log (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      rule_id INTEGER,
      detail TEXT,
      entity TEXT,
      entity_id TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (rule_id) REFERENCES automation_rules(id) ON DELETE SET NULL
    )`);
    db.exec('CREATE INDEX IF NOT EXISTS idx_automation_log_rule ON automation_log(rule_id, id DESC)');
    db.exec(`CREATE TABLE IF NOT EXISTS app_notifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      text TEXT NOT NULL,
      level TEXT NOT NULL DEFAULT 'info',
      source TEXT,
      is_read INTEGER NOT NULL DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);
    db.exec('CREATE INDEX IF NOT EXISTS idx_app_notifications_unread ON app_notifications(is_read, id DESC)');
    db.prepare("INSERT INTO schema_meta (key, value) VALUES ('version', '51') ON CONFLICT(key) DO UPDATE SET value = excluded.value").run();
  }

  if (version < 52) {
    db.exec(`CREATE TABLE IF NOT EXISTS item_bom_versions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      kit_item_id INTEGER NOT NULL,
      code TEXT NOT NULL,
      name TEXT,
      is_default INTEGER NOT NULL DEFAULT 0,
      is_active INTEGER NOT NULL DEFAULT 1,
      note TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(kit_item_id, code),
      FOREIGN KEY (kit_item_id) REFERENCES items(id) ON DELETE CASCADE
    )`);
    db.exec(`CREATE TABLE IF NOT EXISTS item_tech_operations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      kit_item_id INTEGER NOT NULL,
      bom_version_id INTEGER,
      sort_order INTEGER NOT NULL DEFAULT 0,
      title TEXT NOT NULL,
      norm_minutes REAL NOT NULL DEFAULT 0,
      workplace TEXT,
      note TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (kit_item_id) REFERENCES items(id) ON DELETE CASCADE,
      FOREIGN KEY (bom_version_id) REFERENCES item_bom_versions(id) ON DELETE SET NULL
    )`);
    db.exec('CREATE INDEX IF NOT EXISTS idx_tech_ops_kit ON item_tech_operations(kit_item_id, bom_version_id, sort_order)');

    const kitCols = columns('item_kit_components');
    if (!kitCols.has('bom_version_id')) {

      db.exec(`CREATE TABLE item_kit_components_v52 (
        kit_item_id INTEGER NOT NULL,
        bom_version_id INTEGER NOT NULL,
        component_item_id INTEGER NOT NULL,
        quantity REAL NOT NULL DEFAULT 1,
        scrap_pct REAL NOT NULL DEFAULT 0,
        note TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (kit_item_id, bom_version_id, component_item_id),
        FOREIGN KEY (kit_item_id) REFERENCES items(id) ON DELETE CASCADE,
        FOREIGN KEY (bom_version_id) REFERENCES item_bom_versions(id) ON DELETE CASCADE,
        FOREIGN KEY (component_item_id) REFERENCES items(id) ON DELETE CASCADE,
        CHECK (kit_item_id != component_item_id),
        CHECK (quantity > 0)
      )`);
      const kitIds = (db.prepare('SELECT DISTINCT kit_item_id AS id FROM item_kit_components').all() as any[])
        .map((r) => Number(r.id));
      const insVer = db.prepare(`
        INSERT INTO item_bom_versions (kit_item_id, code, name, is_default, is_active)
        VALUES (?, '1.0', 'Базовая', 1, 1)
      `);
      const verByKit = new Map<number, number>();
      for (const kid of kitIds) {
        const result = insVer.run(kid);
        verByKit.set(kid, Number(result.lastInsertRowid));
      }
      const oldRows = db.prepare('SELECT * FROM item_kit_components').all() as any[];
      const insComp = db.prepare(`
        INSERT INTO item_kit_components_v52
          (kit_item_id, bom_version_id, component_item_id, quantity, scrap_pct, note, created_at)
        VALUES (?, ?, ?, ?, ?, ?, COALESCE(?, CURRENT_TIMESTAMP))
      `);
      for (const row of oldRows) {
        const vid = verByKit.get(Number(row.kit_item_id));
        if (!vid) continue;
        insComp.run(
          row.kit_item_id, vid, row.component_item_id, row.quantity,
          row.scrap_pct ?? 0, row.note ?? null, row.created_at ?? null,
        );
      }
      db.exec('DROP TABLE item_kit_components');
      db.exec('ALTER TABLE item_kit_components_v52 RENAME TO item_kit_components');
      db.exec('CREATE INDEX IF NOT EXISTS idx_item_kit_components_comp ON item_kit_components(component_item_id)');

      if (columns('item_kit_alternatives').size) {
        db.exec(`CREATE TABLE item_kit_alternatives_v52 (
          kit_item_id INTEGER NOT NULL,
          bom_version_id INTEGER NOT NULL,
          component_item_id INTEGER NOT NULL,
          alt_item_id INTEGER NOT NULL,
          priority INTEGER NOT NULL DEFAULT 1,
          quantity_factor REAL NOT NULL DEFAULT 1,
          note TEXT,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          PRIMARY KEY (kit_item_id, bom_version_id, component_item_id, alt_item_id),
          FOREIGN KEY (kit_item_id) REFERENCES items(id) ON DELETE CASCADE,
          FOREIGN KEY (bom_version_id) REFERENCES item_bom_versions(id) ON DELETE CASCADE,
          FOREIGN KEY (component_item_id) REFERENCES items(id) ON DELETE CASCADE,
          FOREIGN KEY (alt_item_id) REFERENCES items(id) ON DELETE CASCADE,
          CHECK (component_item_id != alt_item_id),
          CHECK (quantity_factor > 0)
        )`);
        const altRows = db.prepare('SELECT * FROM item_kit_alternatives').all() as any[];
        const insAlt = db.prepare(`
          INSERT INTO item_kit_alternatives_v52
            (kit_item_id, bom_version_id, component_item_id, alt_item_id, priority, quantity_factor, note, created_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, COALESCE(?, CURRENT_TIMESTAMP))
        `);
        for (const row of altRows) {
          const vid = verByKit.get(Number(row.kit_item_id));
          if (!vid) continue;
          insAlt.run(
            row.kit_item_id, vid, row.component_item_id, row.alt_item_id,
            row.priority ?? 1, row.quantity_factor ?? 1, row.note ?? null, row.created_at ?? null,
          );
        }
        db.exec('DROP TABLE item_kit_alternatives');
        db.exec('ALTER TABLE item_kit_alternatives_v52 RENAME TO item_kit_alternatives');
        db.exec('CREATE INDEX IF NOT EXISTS idx_kit_alts_comp ON item_kit_alternatives(kit_item_id, bom_version_id, component_item_id, priority)');
      }
    }

    const opCols = columns('project_operations');
    if (!opCols.has('norm_minutes')) db.exec('ALTER TABLE project_operations ADD COLUMN norm_minutes REAL NOT NULL DEFAULT 0');
    if (!opCols.has('tech_op_id')) db.exec('ALTER TABLE project_operations ADD COLUMN tech_op_id INTEGER');

    db.prepare("INSERT INTO schema_meta (key, value) VALUES ('version', '52') ON CONFLICT(key) DO UPDATE SET value = excluded.value").run();
  }

  if (version < 53) {

    db.exec(`CREATE TABLE IF NOT EXISTS assets (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      inventory_no TEXT NOT NULL,
      name TEXT NOT NULL,
      category TEXT,
      serial_no TEXT,
      barcode TEXT,
      status TEXT NOT NULL DEFAULT 'in_stock',
      location_id INTEGER,
      employee_id INTEGER,
      responsible_user_id INTEGER,
      responsible_name TEXT,
      linked_item_id INTEGER,
      purchase_date TEXT,
      warranty_until TEXT,
      cost REAL,
      manufacturer TEXT,
      model TEXT,
      notes TEXT,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(inventory_no)
    )`);
    db.exec('CREATE INDEX IF NOT EXISTS idx_assets_status ON assets(is_active, status, name)');
    db.exec('CREATE INDEX IF NOT EXISTS idx_assets_location ON assets(location_id)');
    db.exec(`CREATE TABLE IF NOT EXISTS asset_movements (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      asset_id INTEGER NOT NULL,
      kind TEXT NOT NULL,
      from_location_id INTEGER,
      to_location_id INTEGER,
      employee_id INTEGER,
      responsible_name TEXT,
      note TEXT,
      actor_name TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (asset_id) REFERENCES assets(id) ON DELETE CASCADE
    )`);
    db.exec('CREATE INDEX IF NOT EXISTS idx_asset_movements_asset ON asset_movements(asset_id, id DESC)');
    db.exec(`CREATE TABLE IF NOT EXISTS asset_maintenance (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      asset_id INTEGER NOT NULL,
      kind TEXT NOT NULL DEFAULT 'service',
      planned_at TEXT,
      done_at TEXT,
      status TEXT NOT NULL DEFAULT 'planned',
      cost REAL,
      vendor TEXT,
      note TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (asset_id) REFERENCES assets(id) ON DELETE CASCADE
    )`);
    db.exec('CREATE INDEX IF NOT EXISTS idx_asset_maint_asset ON asset_maintenance(asset_id, status, planned_at)');
    db.prepare("INSERT INTO schema_meta (key, value) VALUES ('version', '53') ON CONFLICT(key) DO UPDATE SET value = excluded.value").run();
  }

  if (version < 54) {

    db.exec(`CREATE TABLE IF NOT EXISTS edo_templates (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT,
      name TEXT NOT NULL,
      form_type TEXT NOT NULL DEFAULT 'other',
      title_template TEXT NOT NULL DEFAULT '',
      body_template TEXT NOT NULL DEFAULT '',
      description TEXT,
      is_active INTEGER NOT NULL DEFAULT 1,
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);
    db.exec('CREATE INDEX IF NOT EXISTS idx_edo_templates_active ON edo_templates(is_active, form_type, sort_order, name)');

    const salesCols = columns('sales_orders');
    if (!salesCols.has('linked_document_id')) {
      db.exec('ALTER TABLE sales_orders ADD COLUMN linked_document_id INTEGER');
    }
    if (!salesCols.has('shipped_at')) {
      db.exec('ALTER TABLE sales_orders ADD COLUMN shipped_at DATETIME');
    }

    const edoCols = columns('edo_documents');
    if (!edoCols.has('template_id')) {
      db.exec('ALTER TABLE edo_documents ADD COLUMN template_id INTEGER');
    }

    const seedCount = Number((db.prepare('SELECT COUNT(*) AS c FROM edo_templates').get() as any)?.c || 0);
    if (seedCount === 0) {
      const ins = db.prepare(`
        INSERT INTO edo_templates (code, name, form_type, title_template, body_template, description, sort_order)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `);
      ins.run(
        'svc_note', 'Служебная записка', 'service_note',
        'Служебная записка · {{date}}',
        'Кому: {{to_user}}\nОт: {{from_employee}}\nОрганизация: {{org}}\nДата: {{date}}\n\nПрошу рассмотреть:\n\n',
        'Базовый шаблон служебной записки', 10,
      );
      ins.run(
        'order', 'Приказ', 'order',
        'Приказ № {{doc_no}}',
        'Организация: {{org}}\nДата: {{date}}\n\nПРИКАЗЫВАЮ:\n\n1. …\n\nОснование: …\n\nОтветственный: {{from_employee}}\n',
        'Шаблон приказа', 20,
      );
      ins.run(
        'assignment', 'Поручение', 'assignment',
        'Поручение · {{date}}',
        'Исполнителю: {{to_employee}}\nОт: {{from_employee}}\nСрок: …\n\nСодержание поручения:\n\n',
        'Шаблон поручения сотруднику', 30,
      );
      ins.run(
        'application', 'Заявление', 'application',
        'Заявление',
        'В {{org}}\nот {{from_employee}}\n\nЗаявление\n\nПрошу …\n\nДата: {{date}}\n',
        'Шаблон заявления', 40,
      );
      ins.run(
        'act', 'Акт', 'act',
        'Акт · {{date}}',
        'Организация: {{org}}\nДата: {{date}}\n\nМы, нижеподписавшиеся, составили настоящий акт о том, что:\n\n…\n',
        'Шаблон акта', 50,
      );
    }

    db.prepare("INSERT INTO schema_meta (key, value) VALUES ('version', '54') ON CONFLICT(key) DO UPDATE SET value = excluded.value").run();
  }

  if (version < 55) {

    db.exec(`CREATE TABLE IF NOT EXISTS parties (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      kind TEXT NOT NULL DEFAULT 'person',
      display_name TEXT NOT NULL,
      last_name TEXT,
      first_name TEXT,
      middle_name TEXT,
      inn TEXT,
      kpp TEXT,
      phone TEXT,
      email TEXT,
      address TEXT,
      contact_person TEXT,
      position TEXT,
      department TEXT,
      notes TEXT,
      is_customer INTEGER NOT NULL DEFAULT 0,
      is_supplier INTEGER NOT NULL DEFAULT 0,
      is_partner INTEGER NOT NULL DEFAULT 0,
      is_employee INTEGER NOT NULL DEFAULT 0,
      is_user INTEGER NOT NULL DEFAULT 0,
      counterparty_id INTEGER,
      supplier_id INTEGER,
      employee_id INTEGER,
      registry_user_id INTEGER,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);
    db.exec('CREATE INDEX IF NOT EXISTS idx_parties_name ON parties(is_active, display_name)');
    db.exec('CREATE INDEX IF NOT EXISTS idx_parties_roles ON parties(is_customer, is_supplier, is_employee, is_user)');

    db.exec(`CREATE TABLE IF NOT EXISTS config_custom_forms (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT NOT NULL UNIQUE,
      title TEXT NOT NULL,
      nav_label TEXT,
      description TEXT,
      fields_json TEXT NOT NULL DEFAULT '[]',
      is_active INTEGER NOT NULL DEFAULT 1,
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);
    db.exec(`CREATE TABLE IF NOT EXISTS config_custom_form_rows (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      form_id INTEGER NOT NULL,
      data_json TEXT NOT NULL DEFAULT '{}',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (form_id) REFERENCES config_custom_forms(id) ON DELETE CASCADE
    )`);
    db.exec('CREATE INDEX IF NOT EXISTS idx_custom_form_rows ON config_custom_form_rows(form_id, id DESC)');

    try {

      const parties = require('../parties') as typeof import('../parties');
      parties.seedPartiesFromLegacy();
    } catch (e) {
      console.warn('[Metrika] parties seed skipped:', e);
    }

    db.prepare("INSERT INTO schema_meta (key, value) VALUES ('version', '55') ON CONFLICT(key) DO UPDATE SET value = excluded.value").run();
  }

  if (version < 56) {

    const cpCols = columns('counterparties');
    if (!cpCols.has('employee_id')) db.exec('ALTER TABLE counterparties ADD COLUMN employee_id INTEGER');
    if (!cpCols.has('registry_user_id')) db.exec('ALTER TABLE counterparties ADD COLUMN registry_user_id INTEGER');
    db.exec('CREATE INDEX IF NOT EXISTS idx_counterparties_links ON counterparties(supplier_id, employee_id, registry_user_id)');

    db.exec(`CREATE TABLE IF NOT EXISTS crm_threads (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      counterparty_id INTEGER NOT NULL,
      subject TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'open',
      assigned_user_id INTEGER,
      assigned_name TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (counterparty_id) REFERENCES counterparties(id)
    )`);
    db.exec('CREATE INDEX IF NOT EXISTS idx_crm_threads_cp ON crm_threads(counterparty_id, status, updated_at)');

    db.exec(`CREATE TABLE IF NOT EXISTS crm_messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      thread_id INTEGER NOT NULL,
      author_kind TEXT NOT NULL DEFAULT 'staff',
      author_user_id INTEGER,
      author_name TEXT,
      body TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (thread_id) REFERENCES crm_threads(id) ON DELETE CASCADE
    )`);
    db.exec('CREATE INDEX IF NOT EXISTS idx_crm_messages_thread ON crm_messages(thread_id, id)');

    db.exec(`CREATE TABLE IF NOT EXISTS crm_operator_modes (
      user_id INTEGER PRIMARY KEY,
      mode TEXT NOT NULL DEFAULT 'offline',
      note TEXT,
      since DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);

    db.prepare("INSERT INTO schema_meta (key, value) VALUES ('version', '56') ON CONFLICT(key) DO UPDATE SET value = excluded.value").run();
  }

  if (version < 57) {

    const tplCols = columns('edo_templates');
    if (!tplCols.has('category')) db.exec("ALTER TABLE edo_templates ADD COLUMN category TEXT");
    if (!tplCols.has('keywords')) db.exec("ALTER TABLE edo_templates ADD COLUMN keywords TEXT");
    if (!tplCols.has('fields_json')) db.exec("ALTER TABLE edo_templates ADD COLUMN fields_json TEXT");
    try {
      db.exec('CREATE UNIQUE INDEX IF NOT EXISTS idx_edo_templates_code ON edo_templates(code) WHERE code IS NOT NULL AND code != \'\'');
    } catch {  }

    const docCols = columns('edo_documents');
    if (!docCols.has('stamp_key')) db.exec('ALTER TABLE edo_documents ADD COLUMN stamp_key TEXT');
    if (!docCols.has('catalog_code')) db.exec('ALTER TABLE edo_documents ADD COLUMN catalog_code TEXT');
    if (!docCols.has('fields_json')) db.exec('ALTER TABLE edo_documents ADD COLUMN fields_json TEXT');

    try {

      const hub = require('../companyHub') as typeof import('../companyHub');
      hub.syncEdoCatalogTemplates();
    } catch (e) {
      console.warn('[Metrika] edo catalog sync skipped:', e);
    }

    db.prepare("INSERT INTO schema_meta (key, value) VALUES ('version', '57') ON CONFLICT(key) DO UPDATE SET value = excluded.value").run();
  }

  if (version < 58) {
    const soCols = columns('sales_orders');
    if (!soCols.has('ship_location_id')) {
      db.exec('ALTER TABLE sales_orders ADD COLUMN ship_location_id INTEGER');
    }
    db.prepare("INSERT INTO schema_meta (key, value) VALUES ('version', '58') ON CONFLICT(key) DO UPDATE SET value = excluded.value").run();
  }

  if (version < 59) {
    const docCols = columns('edo_documents');
    if (!docCols.has('stamp_valid_from')) db.exec('ALTER TABLE edo_documents ADD COLUMN stamp_valid_from TEXT');
    if (!docCols.has('stamp_valid_to')) db.exec('ALTER TABLE edo_documents ADD COLUMN stamp_valid_to TEXT');
    try {

      const hub = require('../companyHub') as typeof import('../companyHub');
      hub.syncEdoCatalogTemplates();
    } catch (e) {
      console.warn('[Metrika] edo catalog re-sync skipped:', e);
    }
    db.prepare("INSERT INTO schema_meta (key, value) VALUES ('version', '59') ON CONFLICT(key) DO UPDATE SET value = excluded.value").run();
  }

  if (version < 60) {

    const msgCols = columns('crm_messages');
    if (!msgCols.has('client_msg_id')) db.exec('ALTER TABLE crm_messages ADD COLUMN client_msg_id TEXT');
    if (!msgCols.has('is_internal')) db.exec('ALTER TABLE crm_messages ADD COLUMN is_internal INTEGER NOT NULL DEFAULT 0');
    try {
      db.exec('CREATE UNIQUE INDEX IF NOT EXISTS idx_crm_messages_idem ON crm_messages(thread_id, client_msg_id) WHERE client_msg_id IS NOT NULL AND client_msg_id != \'\'');
    } catch {  }

    db.exec(`CREATE TABLE IF NOT EXISTS crm_cases (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      counterparty_id INTEGER NOT NULL,
      thread_id INTEGER,
      subject TEXT NOT NULL,
      category TEXT,
      priority TEXT NOT NULL DEFAULT 'normal',
      status TEXT NOT NULL DEFAULT 'new',
      queue_id TEXT,
      assigned_user_id INTEGER,
      assigned_name TEXT,
      related_item_id INTEGER,
      related_purchase_order_id INTEGER,
      related_sales_order_id INTEGER,
      related_shipment_id INTEGER,
      related_edo_document_id INTEGER,
      resolution TEXT,
      wait_reason TEXT,
      sla_response_due TEXT,
      sla_resolve_due TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      closed_at DATETIME,
      FOREIGN KEY (counterparty_id) REFERENCES counterparties(id),
      FOREIGN KEY (thread_id) REFERENCES crm_threads(id) ON DELETE SET NULL
    )`);
    db.exec('CREATE INDEX IF NOT EXISTS idx_crm_cases_cp ON crm_cases(counterparty_id, status, updated_at)');
    db.exec('CREATE INDEX IF NOT EXISTS idx_crm_cases_thread ON crm_cases(thread_id)');
    db.exec('CREATE INDEX IF NOT EXISTS idx_crm_cases_assignee ON crm_cases(assigned_user_id, status)');

    db.exec(`CREATE TABLE IF NOT EXISTS crm_case_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      case_id INTEGER NOT NULL,
      event_kind TEXT NOT NULL,
      actor_kind TEXT,
      actor_user_id INTEGER,
      actor_name TEXT,
      detail TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (case_id) REFERENCES crm_cases(id) ON DELETE CASCADE
    )`);
    db.exec('CREATE INDEX IF NOT EXISTS idx_crm_case_events ON crm_case_events(case_id, id)');

    db.exec(`CREATE TABLE IF NOT EXISTS crm_transport_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      kind TEXT NOT NULL,
      thread_id INTEGER,
      case_id INTEGER,
      counterparty_id INTEGER,
      payload_json TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);
    db.exec('CREATE INDEX IF NOT EXISTS idx_crm_transport_events ON crm_transport_events(id)');

    try {
      db.exec('CREATE UNIQUE INDEX IF NOT EXISTS idx_counterparties_portal_user ON counterparties(registry_user_id) WHERE registry_user_id IS NOT NULL');
    } catch {  }

    try {
      db.exec(`
        INSERT INTO crm_cases (counterparty_id, thread_id, subject, status, assigned_user_id, assigned_name, created_at, updated_at)
        SELECT t.counterparty_id, t.id, t.subject,
          CASE t.status WHEN 'closed' THEN 'closed' WHEN 'pending' THEN 'waiting' ELSE 'open' END,
          t.assigned_user_id, t.assigned_name, t.created_at, t.updated_at
        FROM crm_threads t
        WHERE NOT EXISTS (SELECT 1 FROM crm_cases c WHERE c.thread_id = t.id)
      `);
    } catch (e) {
      console.warn('[Metrika] crm_cases backfill skipped:', e);
    }

    db.prepare("INSERT INTO schema_meta (key, value) VALUES ('version', '60') ON CONFLICT(key) DO UPDATE SET value = excluded.value").run();
  }

  if (version < 61) {

    db.exec(`CREATE TABLE IF NOT EXISTS crm_queues (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT NOT NULL UNIQUE,
      title TEXT NOT NULL,
      category TEXT,
      priority_boost INTEGER NOT NULL DEFAULT 0,
      is_active INTEGER NOT NULL DEFAULT 1,
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);
    db.exec(`CREATE TABLE IF NOT EXISTS crm_message_attachments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      message_id INTEGER NOT NULL,
      file_name TEXT NOT NULL,
      stored_name TEXT NOT NULL,
      mime_type TEXT,
      size_bytes INTEGER NOT NULL DEFAULT 0,
      uploaded_by TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (message_id) REFERENCES crm_messages(id) ON DELETE CASCADE
    )`);
    db.exec('CREATE INDEX IF NOT EXISTS idx_crm_msg_attach ON crm_message_attachments(message_id, id)');

    const qCount = Number((db.prepare('SELECT COUNT(*) AS c FROM crm_queues').get() as any)?.c || 0);
    if (qCount === 0) {
      const ins = db.prepare('INSERT INTO crm_queues (code, title, category, sort_order) VALUES (?, ?, ?, ?)');
      ins.run('general', 'Общая очередь', null, 10);
      ins.run('suppliers', 'Поставщики', 'portal', 20);
      ins.run('sales', 'Продажи', 'sales', 30);
    }

    db.prepare("INSERT INTO schema_meta (key, value) VALUES ('setting:crm.sla_response_hours', '4') ON CONFLICT(key) DO NOTHING").run();
    db.prepare("INSERT INTO schema_meta (key, value) VALUES ('setting:crm.sla_resolve_hours', '48') ON CONFLICT(key) DO NOTHING").run();
    db.prepare("INSERT INTO schema_meta (key, value) VALUES ('version', '61') ON CONFLICT(key) DO UPDATE SET value = excluded.value").run();
  }

  if (version < 62) {

    db.exec(`CREATE TABLE IF NOT EXISTS counterparty_custom_values (
      counterparty_id INTEGER NOT NULL,
      field_id INTEGER NOT NULL,
      value_text TEXT,
      PRIMARY KEY (counterparty_id, field_id),
      FOREIGN KEY (counterparty_id) REFERENCES counterparties(id) ON DELETE CASCADE,
      FOREIGN KEY (field_id) REFERENCES custom_field_defs(id) ON DELETE CASCADE
    )`);
    db.exec('CREATE INDEX IF NOT EXISTS idx_cp_custom_values_field ON counterparty_custom_values(field_id)');
    db.prepare("INSERT INTO schema_meta (key, value) VALUES ('version', '62') ON CONFLICT(key) DO UPDATE SET value = excluded.value").run();
  }

  if (version < 63) {
    db.exec(`CREATE TABLE IF NOT EXISTS employee_custom_values (
      employee_id INTEGER NOT NULL,
      field_id INTEGER NOT NULL,
      value_text TEXT,
      PRIMARY KEY (employee_id, field_id),
      FOREIGN KEY (employee_id) REFERENCES employees(id) ON DELETE CASCADE,
      FOREIGN KEY (field_id) REFERENCES custom_field_defs(id) ON DELETE CASCADE
    )`);
    db.exec('CREATE INDEX IF NOT EXISTS idx_emp_custom_values_field ON employee_custom_values(field_id)');
    db.exec(`CREATE TABLE IF NOT EXISTS document_custom_values (
      document_id INTEGER NOT NULL,
      field_id INTEGER NOT NULL,
      value_text TEXT,
      PRIMARY KEY (document_id, field_id),
      FOREIGN KEY (document_id) REFERENCES documents(id) ON DELETE CASCADE,
      FOREIGN KEY (field_id) REFERENCES custom_field_defs(id) ON DELETE CASCADE
    )`);
    db.exec('CREATE INDEX IF NOT EXISTS idx_doc_custom_values_field ON document_custom_values(field_id)');
    db.prepare("INSERT INTO schema_meta (key, value) VALUES ('version', '63') ON CONFLICT(key) DO UPDATE SET value = excluded.value").run();
  }

  if (version < 64) {

    try {
      db.exec('CREATE UNIQUE INDEX IF NOT EXISTS idx_counterparties_supplier_id ON counterparties(supplier_id) WHERE supplier_id IS NOT NULL');
    } catch (e) {
      console.warn('[Metrika] idx_counterparties_supplier_id skipped (возможны дубликаты supplier_id):', e);
    }
    db.prepare("INSERT INTO schema_meta (key, value) VALUES ('version', '64') ON CONFLICT(key) DO UPDATE SET value = excluded.value").run();
  }

  if (version < 65) {

    db.exec(`CREATE TABLE IF NOT EXISTS crm_portal_tokens (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      token_hash TEXT NOT NULL UNIQUE,
      token_prefix TEXT NOT NULL,
      counterparty_id INTEGER NOT NULL,
      registry_user_id INTEGER,
      label TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      last_used_at DATETIME,
      revoked_at DATETIME,
      FOREIGN KEY (counterparty_id) REFERENCES counterparties(id) ON DELETE CASCADE
    )`);
    db.exec('CREATE INDEX IF NOT EXISTS idx_crm_portal_tokens_cp ON crm_portal_tokens(counterparty_id, revoked_at)');
    db.prepare("INSERT INTO schema_meta (key, value) VALUES ('setting:crm.remote.port', '47831') ON CONFLICT(key) DO NOTHING").run();
    db.prepare("INSERT INTO schema_meta (key, value) VALUES ('setting:crm.remote.enabled', '0') ON CONFLICT(key) DO NOTHING").run();
    db.prepare("INSERT INTO schema_meta (key, value) VALUES ('version', '65') ON CONFLICT(key) DO UPDATE SET value = excluded.value").run();
  }

  if (version < 66) {

    db.exec(`CREATE TABLE IF NOT EXISTS miapi_tokens (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      token_hash TEXT NOT NULL UNIQUE,
      token_prefix TEXT NOT NULL,
      label TEXT,
      created_by_user_id INTEGER,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      last_used_at DATETIME,
      revoked_at DATETIME
    )`);
    db.exec('CREATE INDEX IF NOT EXISTS idx_miapi_tokens_active ON miapi_tokens(revoked_at)');
    db.prepare("INSERT INTO schema_meta (key, value) VALUES ('setting:miapi.port', '47832') ON CONFLICT(key) DO NOTHING").run();
    db.prepare("INSERT INTO schema_meta (key, value) VALUES ('setting:miapi.enabled', '0') ON CONFLICT(key) DO NOTHING").run();
    db.prepare("INSERT INTO schema_meta (key, value) VALUES ('setting:miapi.webhook_secret', '') ON CONFLICT(key) DO NOTHING").run();
    db.prepare("INSERT INTO schema_meta (key, value) VALUES ('setting:miapi.lan', '0') ON CONFLICT(key) DO NOTHING").run();
    db.prepare("INSERT INTO schema_meta (key, value) VALUES ('setting:miapi.cors_origins', '') ON CONFLICT(key) DO NOTHING").run();
    db.prepare("INSERT INTO schema_meta (key, value) VALUES ('version', '66') ON CONFLICT(key) DO UPDATE SET value = excluded.value").run();
  }

  if (version < 67) {

    db.exec(`CREATE TABLE IF NOT EXISTS tsd_outbox (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      client_op_id TEXT NOT NULL UNIQUE,
      op_type TEXT NOT NULL DEFAULT 'project_scan',
      project_id INTEGER NOT NULL,
      item_id INTEGER NOT NULL,
      barcode TEXT,
      qty REAL NOT NULL DEFAULT 1,
      device_id TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      status TEXT NOT NULL DEFAULT 'pending',
      error TEXT,
      applied_scan_id INTEGER,
      applied_at DATETIME
    )`);
    db.exec('CREATE INDEX IF NOT EXISTS idx_tsd_outbox_pending ON tsd_outbox(status, id)');
    db.prepare("INSERT INTO schema_meta (key, value) VALUES ('version', '67') ON CONFLICT(key) DO UPDATE SET value = excluded.value").run();
  }

  if (version < 68) {

    db.exec(`CREATE TABLE IF NOT EXISTS edo_legal_packages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      package_id TEXT NOT NULL UNIQUE,
      edo_document_id INTEGER NOT NULL,
      operator TEXT,
      status TEXT NOT NULL DEFAULT 'ready',
      package_dir TEXT,
      content_hash TEXT,
      meta_json TEXT,
      transport_json TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (edo_document_id) REFERENCES edo_documents(id) ON DELETE CASCADE
    )`);
    db.exec(`CREATE TABLE IF NOT EXISTS exchange_channels (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      kind TEXT NOT NULL,
      name TEXT NOT NULL,
      enabled INTEGER NOT NULL DEFAULT 1,
      config_json TEXT,
      last_sync_at DATETIME,
      last_error TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);
    db.exec(`CREATE TABLE IF NOT EXISTS marketplace_orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      channel_id INTEGER,
      external_id TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'new',
      customer_name TEXT,
      total_amount REAL,
      payload_json TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(channel_id, external_id)
    )`);
    db.exec(`CREATE TABLE IF NOT EXISTS marketplace_order_lines (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER NOT NULL,
      item_id INTEGER,
      sku TEXT,
      name TEXT,
      qty REAL NOT NULL DEFAULT 1,
      price REAL,
      FOREIGN KEY (order_id) REFERENCES marketplace_orders(id) ON DELETE CASCADE
    )`);
    db.exec(`CREATE TABLE IF NOT EXISTS doc_workflow_transitions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      from_status TEXT NOT NULL,
      to_status TEXT NOT NULL,
      label TEXT,
      roles_json TEXT,
      maps_to TEXT
    )`);
    db.exec(`CREATE TABLE IF NOT EXISTS tsd_stock_counts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      item_id INTEGER NOT NULL,
      location_id INTEGER NOT NULL,
      qty REAL NOT NULL DEFAULT 1,
      barcode TEXT,
      client_op_id TEXT,
      device_id TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);
    try {
      const poCols = new Set((db.prepare('PRAGMA table_info(purchase_orders)').all() as any[]).map((c) => c.name));
      if (!poCols.has('counterparty_id')) {
        db.exec('ALTER TABLE purchase_orders ADD COLUMN counterparty_id INTEGER');
      }
    } catch {  }

    try {
      db.exec(`
        UPDATE purchase_orders
        SET counterparty_id = (
          SELECT c.id FROM counterparties c
          WHERE c.supplier_id = purchase_orders.supplier_id
          LIMIT 1
        )
        WHERE counterparty_id IS NULL AND supplier_id IS NOT NULL
      `);
    } catch {  }
    db.prepare("INSERT INTO schema_meta (key, value) VALUES ('setting:edo.legal.operator', 'file') ON CONFLICT(key) DO NOTHING").run();
    db.prepare("INSERT INTO schema_meta (key, value) VALUES ('setting:devices.label.mode', 'os') ON CONFLICT(key) DO NOTHING").run();
    db.prepare("INSERT INTO schema_meta (key, value) VALUES ('version', '68') ON CONFLICT(key) DO UPDATE SET value = excluded.value").run();
  }

  if (version < 69) {

    const edoCols = new Set((db.prepare('PRAGMA table_info(edo_documents)').all() as any[]).map((c) => c.name));
    if (!edoCols.has('doc_tag')) db.exec('ALTER TABLE edo_documents ADD COLUMN doc_tag TEXT');
    if (!edoCols.has('reg_stream')) db.exec('ALTER TABLE edo_documents ADD COLUMN reg_stream TEXT');
    if (!edoCols.has('tags_json')) db.exec('ALTER TABLE edo_documents ADD COLUMN tags_json TEXT');
    db.exec('CREATE INDEX IF NOT EXISTS idx_edo_doc_tag ON edo_documents(doc_tag)');
    db.exec('CREATE INDEX IF NOT EXISTS idx_edo_reg_stream ON edo_documents(reg_stream)');
    db.prepare("INSERT INTO schema_meta (key, value) VALUES ('version', '69') ON CONFLICT(key) DO UPDATE SET value = excluded.value").run();
  }

  if (version < 70) {

    try { hooks.onV70(); } catch (e) { console.error('[Metrika] v70 legacy move heal failed:', e); }
    db.prepare("INSERT INTO schema_meta (key, value) VALUES ('version', '70') ON CONFLICT(key) DO UPDATE SET value = excluded.value").run();
  }

  if (version < 71) {
    const txInfo = db.prepare('PRAGMA table_info(transactions)').all() as Array<{ name: string; pk: number; type: string; notnull: number; dflt_value: any }>;
    const idCol = txInfo.find((c) => c.name === 'id');
    const needsPkHeal = !!idCol && Number(idCol.pk || 0) === 0;
    if (needsPkHeal) {
      db.pragma('foreign_keys = OFF');
      db.exec('BEGIN');
      try {
        const maxId = Number((db.prepare('SELECT COALESCE(MAX(id), 0) AS m FROM transactions').get() as any)?.m || 0);
        const nullRows = db.prepare('SELECT rowid FROM transactions WHERE id IS NULL ORDER BY rowid').all() as Array<{ rowid: number }>;
        let nextId = maxId + 1;
        const assign = db.prepare('UPDATE transactions SET id = ? WHERE rowid = ?');
        for (const row of nullRows) {
          assign.run(nextId++, row.rowid);
        }

        const defs = txInfo.map((c) => {
          if (c.name === 'id') return 'id INTEGER PRIMARY KEY AUTOINCREMENT';
          if (c.name === 'quantity') return 'quantity REAL NOT NULL DEFAULT 0';
          const typ = c.type || 'TEXT';
          const nn = c.notnull ? ' NOT NULL' : '';
          const dflt = c.dflt_value != null ? ` DEFAULT ${c.dflt_value}` : '';
          return `${c.name} ${typ}${nn}${dflt}`;
        });
        const names = txInfo.map((c) => c.name);
        db.exec('DROP TABLE IF EXISTS transactions_v71');
        db.exec(`CREATE TABLE transactions_v71 (${defs.join(', ')})`);
        db.exec(`INSERT INTO transactions_v71 (${names.join(', ')}) SELECT ${names.join(', ')} FROM transactions`);
        db.exec('DROP TABLE transactions');
        db.exec('ALTER TABLE transactions_v71 RENAME TO transactions');
        db.exec('COMMIT');
      } catch (e) {
        db.exec('ROLLBACK');
        throw e;
      } finally {
        db.pragma('foreign_keys = ON');
      }
    }

    db.prepare(`UPDATE items SET item_type = 'product'
      WHERE item_type IS NULL OR TRIM(item_type) = ''
         OR lower(trim(item_type)) NOT IN ('product', 'service', 'kit', 'pack', 'set')`).run();
    db.prepare(`UPDATE items SET item_type = lower(trim(item_type))
      WHERE item_type IS NOT NULL AND item_type != lower(trim(item_type))`).run();

    db.prepare("INSERT INTO schema_meta (key, value) VALUES ('version', '71') ON CONFLICT(key) DO UPDATE SET value = excluded.value").run();
  }

  if (version < 72) {
    const rows = db.prepare(`
      SELECT id, barcode FROM items
      WHERE barcode IS NOT NULL AND trim(barcode) != '' AND barcode GLOB '#*[0-9]*#*'
    `).all() as Array<{ id: number; barcode: string }>;
    const insert = db.prepare(`
      INSERT OR IGNORE INTO item_barcodes (item_id, barcode, is_primary)
      VALUES (?, ?, 0)
    `);
    for (const row of rows) {
      const stripped = String(row.barcode || '').replace(/^#\d+#/i, '').trim();
      if (!stripped || stripped === row.barcode) continue;
      const taken = db.prepare(`
        SELECT 1 AS ok FROM items WHERE barcode = ? AND id != ?
        UNION SELECT 1 FROM item_barcodes WHERE barcode = ? AND item_id != ?
        UNION SELECT 1 FROM locations WHERE barcode = ?
        LIMIT 1
      `).get(stripped, row.id, stripped, row.id, stripped) as { ok?: number } | undefined;
      if (taken?.ok) continue;
      insert.run(row.id, stripped);
    }
    db.prepare("INSERT INTO schema_meta (key, value) VALUES ('version', '72') ON CONFLICT(key) DO UPDATE SET value = excluded.value").run();
  }

  try {
    hooks.afterMigrate();
  } catch (healError) {
    console.error('[Metrika] heal after migrate failed:', healError);
  }
}
