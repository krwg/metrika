import { getDb } from './database';

export type EntityChangeLine = {
  field: string;
  field_label: string;
  old_value: string | null;
  new_value: string | null;
};

export function normalizeChangeValue(value: unknown) {
  if (value == null || value === '') return null;
  if (typeof value === 'boolean') return value ? 'да' : 'нет';
  if (typeof value === 'number') return Number.isFinite(value) ? String(value) : null;
  const text = String(value);
  return text;
}

export function evaluateCustomFormula(formula: string, vars: Record<string, number>): number {
  const src = String(formula || '').trim();
  if (!src) throw new Error('Пустая формула');
  let i = 0;
  const peek = () => src[i] || '';
  const take = () => src[i++] || '';
  const skip = () => { while (/\s/.test(peek())) i += 1; };

  function parseNumber() {
    skip();
    let s = '';
    if (peek() === '+' || peek() === '-') s += take();
    while (/\d/.test(peek()) || peek() === '.' || peek() === ',') {
      const ch = take();
      s += ch === ',' ? '.' : ch;
    }
    const n = Number(s);
    if (!Number.isFinite(n)) throw new Error(`Число: «${s}»`);
    return n;
  }

  function parseIdent(): string {
    skip();
    let s = '';
    while (/[A-Za-zА-Яа-яЁё0-9_.]/.test(peek())) s += take();
    return s;
  }

  function parsePrimary(): number {
    skip();
    if (peek() === '(') {
      take();
      const v = parseExpr();
      skip();
      if (peek() !== ')') throw new Error('Ожидалась «)»');
      take();
      return v;
    }
    if (peek() === '{') {
      take();
      const name = parseIdent();
      skip();
      if (peek() !== '}') throw new Error('Ожидалась «}»');
      take();
      const key = name.toLowerCase();
      if (!(key in vars)) throw new Error(`Нет переменной «${name}»`);
      return Number(vars[key]) || 0;
    }
    if (/\d/.test(peek()) || ((peek() === '+' || peek() === '-') && /\d/.test(src[i + 1] || ''))) {
      return parseNumber();
    }
    const ident = parseIdent();
    if (!ident) throw new Error('Ожидалось значение');
    skip();
    if (peek() === '(') {
      take();
      const args: number[] = [];
      skip();
      if (peek() !== ')') {
        args.push(parseExpr());
        skip();
        while (peek() === ',') {
          take();
          args.push(parseExpr());
          skip();
        }
      }
      if (peek() !== ')') throw new Error('Ожидалась «)» у функции');
      take();
      const fn = ident.toLowerCase();
      if (fn === 'min') return Math.min(...args);
      if (fn === 'max') return Math.max(...args);
      if (fn === 'abs') return Math.abs(args[0] ?? 0);
      if (fn === 'round') {
        const digits = Math.min(6, Math.max(0, Math.floor(args[1] ?? 0)));
        const p = 10 ** digits;
        return Math.round((args[0] ?? 0) * p) / p;
      }
      throw new Error(`Неизвестная функция «${ident}»`);
    }
    const key = ident.toLowerCase();
    if (!(key in vars)) throw new Error(`Нет переменной «${ident}»`);
    return Number(vars[key]) || 0;
  }

  function parseUnary(): number {
    skip();
    if (peek() === '-') { take(); return -parseUnary(); }
    if (peek() === '+') { take(); return parseUnary(); }
    return parsePrimary();
  }

  function parseTerm(): number {
    let v = parseUnary();
    skip();
    while (peek() === '*' || peek() === '/') {
      const op = take();
      const r = parseUnary();
      v = op === '*' ? v * r : (r === 0 ? (() => { throw new Error('Деление на ноль'); })() : v / r);
      skip();
    }
    return v;
  }

  function parseExpr(): number {
    let v = parseTerm();
    skip();
    while (peek() === '+' || peek() === '-') {
      const op = take();
      const r = parseTerm();
      v = op === '+' ? v + r : v - r;
      skip();
    }
    return v;
  }

  const result = parseExpr();
  skip();
  if (i < src.length) throw new Error(`Лишний текст в формуле: «${src.slice(i)}»`);
  if (!Number.isFinite(result)) throw new Error('Результат не число');
  return Math.round(result * 1e6) / 1e6;
}

export function buildItemFormulaVars(item: any, customByKey: Record<string, any> = {}) {
  const vars: Record<string, number> = {};
  for (const key of ITEM_FORMULA_FIELDS) {
    const n = Number(item?.[key]);
    vars[key] = Number.isFinite(n) ? n : 0;
  }

  if (!Number.isFinite(Number(item?.sell_price)) && Number.isFinite(Number(item?.sale_price))) {
    vars.sell_price = Number(item.sale_price) || 0;
  }
  if (!Number.isFinite(Number(item?.sale_price)) && Number.isFinite(Number(item?.sell_price))) {
    vars.sale_price = Number(item.sell_price) || 0;
  }
  for (const [key, raw] of Object.entries(customByKey || {})) {
    const k = String(key || '').toLowerCase();
    if (!k) continue;
    const n = Number(raw);
    vars[k] = Number.isFinite(n) ? n : 0;
    vars[`cf.${k}`] = vars[k];
  }
  return vars;
}

export function computeItemFormulaFields(item: any, customByKey: Record<string, any> = {}) {
  const defs = listCustomFieldDefs('item', false).filter((d) => d.field_type === 'formula' && String(d.formula || '').trim());
  const values = { ...customByKey };
  const out: Record<string, string> = {};

  for (let pass = 0; pass < defs.length + 1; pass += 1) {
    let changed = false;
    const vars = buildItemFormulaVars(item, values);
    for (const def of defs) {
      try {
        const n = evaluateCustomFormula(String(def.formula), vars);
        const text = String(n);
        if (values[def.field_key] !== text) {
          values[def.field_key] = text;
          out[def.field_key] = text;
          changed = true;
        }
      } catch {

      }
    }
    if (!changed) break;
  }
  return out;
}

const CUSTOM_FIELD_TYPES = new Set(['text', 'number', 'bool', 'date', 'select', 'formula']);

const ITEM_FORMULA_FIELDS = new Set([
  'cost_price', 'sale_price', 'sell_price', 'min_stock', 'max_stock', 'reorder_point',
  'package_qty', 'lead_time_days', 'weight_g', 'moq', 'pack_multiple',
  'on_hand', 'available', 'reserved', 'content_qty',
]);







function normalizeCustomFieldKey(raw: string) {
  return String(raw || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_а-яё]+/gi, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 48);
}





function listEntityCustomValueRows(entity: CustomFieldEntity, table: string, idColumn: string, recordId: number) {
  const rows = getDb().prepare(`
    SELECT v.field_id, v.value_text, d.field_key, d.label, d.field_type, d.required, d.options_json, d.sort_order
    FROM ${table} v
    JOIN custom_field_defs d ON d.id = v.field_id
    WHERE v.${idColumn} = ? AND d.entity = ?
    ORDER BY d.sort_order, d.id
  `).all(Number(recordId), entity) as any[];
  const defs = listCustomFieldDefs(entity, false);
  const known = new Set(rows.map((r) => String(r.field_key)));
  for (const def of defs) {
    if (known.has(String(def.field_key))) continue;
    rows.push({
      field_id: def.id,
      value_text: null,
      field_key: def.field_key,
      label: def.label,
      field_type: def.field_type,
      required: def.required,
      options_json: def.options_json,
      sort_order: def.sort_order,
    });
  }
  rows.sort((a, b) => (Number(a.sort_order) - Number(b.sort_order)) || (Number(a.field_id) - Number(b.field_id)));
  return rows;
}

function saveEntityCustomValueRows(
  entity: CustomFieldEntity,
  table: string,
  idColumn: string,
  recordId: number,
  values: Record<string, any> | any[] | null | undefined,
): EntityChangeLine[] {
  const defs = listCustomFieldDefs(entity, false);
  if (!defs.length) return [];
  const byKey = new Map(defs.map((d) => [d.field_key, d]));
  const byId = new Map(defs.map((d) => [Number(d.id), d]));
  const incoming = new Map<number, string | null>();

  if (Array.isArray(values)) {
    for (const row of values) {
      const def = byId.get(Number(row.field_id)) || byKey.get(String(row.field_key || ''));
      if (!def) continue;
      incoming.set(Number(def.id), normalizeCustomValue(def, row.value ?? row.value_text));
    }
  } else if (values && typeof values === 'object') {
    for (const [key, value] of Object.entries(values)) {
      const def = byId.get(Number(key)) || byKey.get(key);
      if (!def) continue;
      incoming.set(Number(def.id), normalizeCustomValue(def, value));
    }
  }

  for (const def of defs) {
    if (!def.required) continue;
    const has = incoming.has(Number(def.id));
    const val = has ? incoming.get(Number(def.id)) : null;
    if (!has || val == null || val === '') {
      throw new Error(`Заполните обязательное поле «${def.label}»`);
    }
  }

  const readPrev = getDb().prepare(`SELECT value_text FROM ${table} WHERE ${idColumn} = ? AND field_id = ?`);
  const upsert = getDb().prepare(`INSERT INTO ${table} (${idColumn}, field_id, value_text) VALUES (?, ?, ?)
    ON CONFLICT(${idColumn}, field_id) DO UPDATE SET value_text = excluded.value_text`);
  const clear = getDb().prepare(`DELETE FROM ${table} WHERE ${idColumn} = ? AND field_id = ?`);
  const changes: EntityChangeLine[] = [];
  for (const def of defs) {
    const fieldId = Number(def.id);
    if (!incoming.has(fieldId)) continue;
    const value = incoming.get(fieldId);
    const prev = (readPrev.get(Number(recordId), fieldId) as any)?.value_text ?? null;
    const oldValue = normalizeChangeValue(prev);
    const newValue = normalizeChangeValue(value == null || value === '' ? null : value);
    if (oldValue !== newValue) {
      changes.push({
        field: `cf:${def.field_key}`,
        field_label: String(def.label || def.field_key),
        old_value: oldValue,
        new_value: newValue,
      });
    }
    if (value == null || value === '') clear.run(Number(recordId), fieldId);
    else upsert.run(Number(recordId), fieldId, value);
  }
  return changes;
}






function customByKeyFromIncoming(defs: any[], incoming: Map<number, string | null>, itemId: number) {
  const customByKey: Record<string, any> = {};
  for (const def of defs) {
    if (def.field_type === 'formula') continue;
    if (incoming.has(Number(def.id))) customByKey[def.field_key] = incoming.get(Number(def.id));
    else {
      const stored = getDb().prepare('SELECT value_text FROM item_custom_values WHERE item_id = ? AND field_id = ?')
        .get(itemId, Number(def.id)) as any;
      customByKey[def.field_key] = stored?.value_text ?? null;
    }
  }
  return customByKey;
}


function normalizeCustomValue(def: any, raw: any): string | null {
  if (raw === '' || raw == null) return null;
  const type = String(def.field_type || 'text');
  if (type === 'formula') return null;
  if (type === 'bool') return Number(raw) || raw === true || raw === 'true' || raw === '1' || raw === 'on' ? '1' : '0';
  if (type === 'number') {
    const n = Number(raw);
    if (!Number.isFinite(n)) throw new Error(`Поле «${def.label}» должно быть числом`);
    return String(n);
  }
  if (type === 'date') {
    const s = String(raw).trim().slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) throw new Error(`Поле «${def.label}» — дата YYYY-MM-DD`);
    return s;
  }
  if (type === 'select') {
    let opts: string[] = [];
    try { opts = JSON.parse(def.options_json || '[]'); } catch { opts = []; }
    const value = String(raw).trim();
    if (!opts.includes(value)) throw new Error(`Поле «${def.label}»: выберите значение из списка`);
    return value;
  }
  return String(raw).trim() || null;
}

export const CUSTOM_FIELD_ENTITIES = ['item', 'counterparty', 'employee', 'document'] as const;

export type CustomFieldEntity = (typeof CUSTOM_FIELD_ENTITIES)[number];

export function normalizeCustomFieldEntity(raw: any): CustomFieldEntity {
  const v = String(raw || 'item').trim().toLowerCase();
  return (CUSTOM_FIELD_ENTITIES as readonly string[]).includes(v) ? (v as CustomFieldEntity) : 'item';
}

export function listCustomFieldDefs(entity = 'item', includeArchived = false) {
  const ent = normalizeCustomFieldEntity(entity);
  const sql = includeArchived
    ? `SELECT * FROM custom_field_defs WHERE entity = ? ORDER BY sort_order, id`
    : `SELECT * FROM custom_field_defs WHERE entity = ? AND COALESCE(archived, 0) = 0 ORDER BY sort_order, id`;
  return getDb().prepare(sql).all(ent) as any[];
}

export function listItemCustomValues(itemId: number) {
  const rows = getDb().prepare(`
    SELECT v.field_id, v.value_text, d.field_key, d.label, d.field_type, d.required, d.options_json, d.sort_order, d.formula
    FROM item_custom_values v
    JOIN custom_field_defs d ON d.id = v.field_id
    WHERE v.item_id = ? AND d.entity = 'item'
    ORDER BY d.sort_order, d.id
  `).all(Number(itemId)) as any[];

  const defs = listCustomFieldDefs('item', false);
  const byKey: Record<string, any> = {};
  for (const row of rows) byKey[row.field_key] = row.value_text;

  for (const def of defs) {
    if (!(def.field_key in byKey)) byKey[def.field_key] = null;
  }

  const item = getDb().prepare(`SELECT i.*,
    COALESCE((SELECT SUM(inv.quantity) FROM inventory inv WHERE inv.item_id = i.id), 0) AS on_hand,
    COALESCE((SELECT SUM(pr.quantity) FROM project_reservations pr JOIN projects p ON p.id = pr.project_id WHERE pr.item_id = i.id AND p.status IN ('reserved','picking','picked','assembly')), 0) AS reserved
    FROM items i WHERE i.id = ?`).get(Number(itemId)) as any;
  if (item) {
    item.available = Math.max(0, Number(item.on_hand || 0) - Number(item.reserved || 0));
    const computed = computeItemFormulaFields(item, byKey);
    const known = new Map(rows.map((r) => [String(r.field_key), r]));
    for (const def of defs.filter((d) => d.field_type === 'formula')) {
      const value = computed[def.field_key];
      if (value == null) continue;
      const existing = known.get(String(def.field_key));
      if (existing) existing.value_text = value;
      else {
        rows.push({
          field_id: def.id,
          value_text: value,
          field_key: def.field_key,
          label: def.label,
          field_type: def.field_type,
          required: def.required,
          options_json: def.options_json,
          sort_order: def.sort_order,
          formula: def.formula,
        });
      }
    }
    rows.sort((a, b) => (Number(a.sort_order) - Number(b.sort_order)) || (Number(a.field_id) - Number(b.field_id)));
  }
  return rows;
}

export function upsertCustomFieldDef(data: any): any {
  const entity = normalizeCustomFieldEntity(data.entity);
  const label = String(data.label || '').trim();
  if (!label) throw new Error('Укажите название поля');
  let fieldType = CUSTOM_FIELD_TYPES.has(String(data.field_type || '')) ? String(data.field_type) : 'text';

  if (fieldType === 'formula' && entity !== 'item') {
    throw new Error('Тип «Формула» доступен только для товаров');
  }
  let fieldKey = normalizeCustomFieldKey(data.field_key || label);
  if (!fieldKey) fieldKey = `field_${Date.now().toString(36)}`;
  const required = fieldType === 'formula' ? 0 : (data.required ? 1 : 0);
  const sortOrder = Math.max(0, Number(data.sort_order) || 0);
  let optionsJson: string | null = null;
  let formula: string | null = null;
  if (fieldType === 'select') {
    const opts = Array.isArray(data.options)
      ? data.options.map((o: any) => String(o || '').trim()).filter(Boolean)
      : String(data.options_text || data.options_json || '')
        .split(/[\n,;]/)
        .map((o) => o.trim())
        .filter(Boolean);
    if (!opts.length) throw new Error('Для списка укажите хотя бы один вариант');
    optionsJson = JSON.stringify(opts);
  }
  if (fieldType === 'formula') {
    formula = String(data.formula || '').trim();
    if (!formula) throw new Error('Укажите формулу');

    try { evaluateCustomFormula(formula, buildItemFormulaVars({}, {})); }
    catch (e: any) {

      if (/Лишний текст|Ожидалась|Ожидалось|Пустая|Неизвестная функция|Число:/.test(String(e?.message || ''))) {
        throw new Error(`Формула: ${e.message}`);
      }
    }
  }
  const id = data.id ? Number(data.id) : 0;
  if (id) {
    const existing = getDb().prepare('SELECT * FROM custom_field_defs WHERE id = ?').get(id) as any;
    if (!existing) throw new Error('Поле не найдено');
    getDb().prepare(`UPDATE custom_field_defs SET label = ?, field_type = ?, required = ?, options_json = ?, sort_order = ?, archived = ?, formula = ?
      WHERE id = ?`).run(label, fieldType, required, optionsJson, sortOrder, data.archived ? 1 : 0, formula, id);
    return getDb().prepare('SELECT * FROM custom_field_defs WHERE id = ?').get(id) as any;
  }
  try {
    const result = getDb().prepare(`INSERT INTO custom_field_defs (entity, field_key, label, field_type, required, options_json, sort_order, formula)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)`).run(entity, fieldKey, label, fieldType, required, optionsJson, sortOrder, formula);
    return getDb().prepare('SELECT * FROM custom_field_defs WHERE id = ?').get(result.lastInsertRowid) as any;
  } catch (error: any) {
    if (String(error?.message).includes('UNIQUE')) throw new Error('Поле с таким ключом уже есть');
    throw error;
  }
}

export function archiveCustomFieldDef(id: number) {
  return getDb().prepare('UPDATE custom_field_defs SET archived = 1 WHERE id = ?').run(Number(id)).changes;
}

export function listCounterpartyCustomValues(counterpartyId: number) {
  const rows = getDb().prepare(`
    SELECT v.field_id, v.value_text, d.field_key, d.label, d.field_type, d.required, d.options_json, d.sort_order
    FROM counterparty_custom_values v
    JOIN custom_field_defs d ON d.id = v.field_id
    WHERE v.counterparty_id = ? AND d.entity = 'counterparty'
    ORDER BY d.sort_order, d.id
  `).all(Number(counterpartyId)) as any[];
  const defs = listCustomFieldDefs('counterparty', false);
  const known = new Set(rows.map((r) => String(r.field_key)));
  for (const def of defs) {
    if (known.has(String(def.field_key))) continue;
    rows.push({
      field_id: def.id,
      value_text: null,
      field_key: def.field_key,
      label: def.label,
      field_type: def.field_type,
      required: def.required,
      options_json: def.options_json,
      sort_order: def.sort_order,
    });
  }
  rows.sort((a, b) => (Number(a.sort_order) - Number(b.sort_order)) || (Number(a.field_id) - Number(b.field_id)));
  return rows;
}

export function saveCounterpartyCustomValues(
  counterpartyId: number,
  values: Record<string, any> | any[] | null | undefined,
): EntityChangeLine[] {
  const defs = listCustomFieldDefs('counterparty', false);
  if (!defs.length) return [];
  const byKey = new Map(defs.map((d) => [d.field_key, d]));
  const byId = new Map(defs.map((d) => [Number(d.id), d]));
  const incoming = new Map<number, string | null>();

  if (Array.isArray(values)) {
    for (const row of values) {
      const def = byId.get(Number(row.field_id)) || byKey.get(String(row.field_key || ''));
      if (!def) continue;
      incoming.set(Number(def.id), normalizeCustomValue(def, row.value ?? row.value_text));
    }
  } else if (values && typeof values === 'object') {
    for (const [key, value] of Object.entries(values)) {
      const def = byId.get(Number(key)) || byKey.get(key);
      if (!def) continue;
      incoming.set(Number(def.id), normalizeCustomValue(def, value));
    }
  }

  for (const def of defs) {
    if (!def.required) continue;
    const has = incoming.has(Number(def.id));
    const val = has ? incoming.get(Number(def.id)) : null;
    if (!has || val == null || val === '') {
      throw new Error(`Заполните обязательное поле «${def.label}»`);
    }
  }

  const readPrev = getDb().prepare('SELECT value_text FROM counterparty_custom_values WHERE counterparty_id = ? AND field_id = ?');
  const upsert = getDb().prepare(`INSERT INTO counterparty_custom_values (counterparty_id, field_id, value_text) VALUES (?, ?, ?)
    ON CONFLICT(counterparty_id, field_id) DO UPDATE SET value_text = excluded.value_text`);
  const clear = getDb().prepare('DELETE FROM counterparty_custom_values WHERE counterparty_id = ? AND field_id = ?');
  const changes: EntityChangeLine[] = [];
  for (const def of defs) {
    const fieldId = Number(def.id);
    if (!incoming.has(fieldId)) continue;
    const value = incoming.get(fieldId);
    const prev = (readPrev.get(Number(counterpartyId), fieldId) as any)?.value_text ?? null;
    const oldValue = normalizeChangeValue(prev);
    const newValue = normalizeChangeValue(value == null || value === '' ? null : value);
    if (oldValue !== newValue) {
      changes.push({
        field: `cf:${def.field_key}`,
        field_label: String(def.label || def.field_key),
        old_value: oldValue,
        new_value: newValue,
      });
    }
    if (value == null || value === '') clear.run(Number(counterpartyId), fieldId);
    else upsert.run(Number(counterpartyId), fieldId, value);
  }
  return changes;
}

export function listEmployeeCustomValues(employeeId: number) {
  return listEntityCustomValueRows('employee', 'employee_custom_values', 'employee_id', Number(employeeId));
}

export function saveEmployeeCustomValues(
  employeeId: number,
  values: Record<string, any> | any[] | null | undefined,
) {
  return saveEntityCustomValueRows('employee', 'employee_custom_values', 'employee_id', Number(employeeId), values);
}

export function listDocumentCustomValues(documentId: number) {
  return listEntityCustomValueRows('document', 'document_custom_values', 'document_id', Number(documentId));
}

export function saveDocumentCustomValues(
  documentId: number,
  values: Record<string, any> | any[] | null | undefined,
) {
  return saveEntityCustomValueRows('document', 'document_custom_values', 'document_id', Number(documentId), values);
}

export function saveItemCustomValues(itemId: number, values: Record<string, any> | any[] | null | undefined): EntityChangeLine[] {
  const defs = listCustomFieldDefs('item', false);
  const byKey = new Map(defs.map((d) => [d.field_key, d]));
  const byId = new Map(defs.map((d) => [Number(d.id), d]));
  const incoming = new Map<number, string | null>();

  if (Array.isArray(values)) {
    for (const row of values) {
      const def = byId.get(Number(row.field_id)) || byKey.get(String(row.field_key || ''));
      if (!def || def.field_type === 'formula') continue;
      incoming.set(Number(def.id), normalizeCustomValue(def, row.value ?? row.value_text));
    }
  } else if (values && typeof values === 'object') {
    for (const [key, value] of Object.entries(values)) {
      const def = byId.get(Number(key)) || byKey.get(key);
      if (!def || def.field_type === 'formula') continue;
      incoming.set(Number(def.id), normalizeCustomValue(def, value));
    }
  }

  for (const def of defs) {
    if (!def.required || def.field_type === 'formula') continue;
    const has = incoming.has(Number(def.id));
    const val = has ? incoming.get(Number(def.id)) : null;
    if (!has || val == null || val === '') {
      throw new Error(`Заполните обязательное поле «${def.label}»`);
    }
  }

  const readPrev = getDb().prepare('SELECT value_text FROM item_custom_values WHERE item_id = ? AND field_id = ?');
  const upsert = getDb().prepare(`INSERT INTO item_custom_values (item_id, field_id, value_text) VALUES (?, ?, ?)
    ON CONFLICT(item_id, field_id) DO UPDATE SET value_text = excluded.value_text`);
  const clear = getDb().prepare('DELETE FROM item_custom_values WHERE item_id = ? AND field_id = ?');
  const changes: EntityChangeLine[] = [];
  for (const def of defs) {
    if (def.field_type === 'formula') continue;
    const fieldId = Number(def.id);
    if (!incoming.has(fieldId)) continue;
    const value = incoming.get(fieldId);
    const prev = (readPrev.get(Number(itemId), fieldId) as any)?.value_text ?? null;
    const oldValue = normalizeChangeValue(prev);
    const newValue = normalizeChangeValue(value == null || value === '' ? null : value);
    if (oldValue !== newValue) {
      changes.push({
        field: `cf:${def.field_key}`,
        field_label: String(def.label || def.field_key),
        old_value: oldValue,
        new_value: newValue,
      });
    }
    if (value == null || value === '') clear.run(Number(itemId), fieldId);
    else upsert.run(Number(itemId), fieldId, value);
  }

  recomputeItemFormulaValues(Number(itemId), customByKeyFromIncoming(defs, incoming, Number(itemId)));
  return changes;
}

export function recomputeItemFormulaValues(itemId: number, customByKey?: Record<string, any>) {
  const defs = listCustomFieldDefs('item', false);
  if (!defs.some((d) => d.field_type === 'formula')) return;
  const item = getDb().prepare(`SELECT i.*,
    COALESCE((SELECT SUM(inv.quantity) FROM inventory inv WHERE inv.item_id = i.id), 0) AS on_hand,
    COALESCE((SELECT SUM(pr.quantity) FROM project_reservations pr JOIN projects p ON p.id = pr.project_id WHERE pr.item_id = i.id AND p.status IN ('reserved','picking','picked','assembly')), 0) AS reserved
    FROM items i WHERE i.id = ?`).get(Number(itemId)) as any;
  if (!item) return;
  item.available = Math.max(0, Number(item.on_hand || 0) - Number(item.reserved || 0));
  const values = customByKey || customByKeyFromIncoming(defs, new Map(), Number(itemId));
  const computed = computeItemFormulaFields(item, values);
  const upsert = getDb().prepare(`INSERT INTO item_custom_values (item_id, field_id, value_text) VALUES (?, ?, ?)
    ON CONFLICT(item_id, field_id) DO UPDATE SET value_text = excluded.value_text`);
  const clear = getDb().prepare('DELETE FROM item_custom_values WHERE item_id = ? AND field_id = ?');
  for (const def of defs.filter((d) => d.field_type === 'formula')) {
    const value = computed[def.field_key];
    if (value == null || value === '') clear.run(Number(itemId), Number(def.id));
    else upsert.run(Number(itemId), Number(def.id), value);
  }
}
