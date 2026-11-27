const RAW_SQL_BLOCKED_TABLES = /\b(inventory|transactions|project_reservations|lots|serial_numbers|documents|document_lines|inventory_counts|inventory_sessions|item_barcodes)\b/i;

function assertDbRunAllowed(sql, allowRawSql) {
  const text = String(sql || '').trim();
  if (!text) throw new Error('Пустой SQL');
  if (/^(DROP|ATTACH|DETACH|VACUUM|REINDEX|ALTER|CREATE)\b/i.test(text)) {
    throw new Error('Опасная SQL-команда запрещена через db:run');
  }
  if (RAW_SQL_BLOCKED_TABLES.test(text)) {
    throw new Error('Учётные таблицы нельзя менять через db:run — используйте API склада/документов');
  }
  if (!allowRawSql) {
    throw new Error('Сырой SQL выключен. Включите security.allowRawSql=1 (только админ, с аудитом)');
  }
  return text;
}

function expectThrow(fn, re) {
  let threw = false;
  try { fn(); } catch (e) {
    threw = true;
    if (re && !re.test(String(e.message || e))) {
      throw new Error(`wrong error: ${e.message}`);
    }
  }
  if (!threw) throw new Error('expected throw');
}

expectThrow(() => assertDbRunAllowed('DELETE FROM inventory', false), /Учётные таблицы|Сырой SQL/);
expectThrow(() => assertDbRunAllowed('DELETE FROM inventory WHERE 1=1', true), /Учётные таблицы/);
expectThrow(() => assertDbRunAllowed('UPDATE transactions SET quantity = 0', true), /Учётные таблицы/);
expectThrow(() => assertDbRunAllowed('DROP TABLE categories', true), /Опасная/);
expectThrow(() => assertDbRunAllowed('UPDATE categories SET name = ?', false), /Сырой SQL выключен/);
assertDbRunAllowed('UPDATE categories SET name = ?', true);

console.log('sql-guard-selftest: OK');
