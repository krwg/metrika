import type { Page } from './components/WorkspaceChrome';

export type ProcedureHit = {
  kind: 'procedure';
  id: string;
  name: string;
  nameEn: string;
  hint: string;
  hintEn: string;
  aliases: string[];
  page?: Page;
  inventoryTab?: 'cell' | 'free' | 'ops';
  operatorMode?: 'lookup' | 'receipt' | 'issue' | 'pair' | 'audit' | 'writeoff' | 'surplus' | 'regrade' | 'disassemble' | 'assemble' | 'transfer';
  stockKind?: 'writeoff' | 'surplus' | 'regrade' | 'disassemble' | 'assemble';

  action?: 'undo';
};

export const PROCEDURES: ProcedureHit[] = [
  {
    kind: 'procedure', id: 'receipt', name: 'Приход', nameEn: 'Receipt',
    hint: 'Оприходовать товар на ячейку', hintEn: 'Receive stock into a bin',
    aliases: ['приход', 'приемка', 'приёмка', 'оприходование', 'receipt', 'in'],
    page: 'inventory', inventoryTab: 'free', operatorMode: 'receipt',
  },
  {
    kind: 'procedure', id: 'issue', name: 'Расход', nameEn: 'Issue',
    hint: 'Списать товар со склада', hintEn: 'Issue stock from warehouse',
    aliases: ['расход', 'отгрузка', 'списание расхода', 'issue', 'out', 'отбор'],
    page: 'inventory', inventoryTab: 'cell', operatorMode: 'issue',
  },
  {
    kind: 'procedure', id: 'transfer', name: 'Перемещение', nameEn: 'Transfer',
    hint: 'С ячейки на ячейку', hintEn: 'Bin to bin',
    aliases: ['перемещение', 'переместить', 'transfer', 'move', 'между ячейками'],
    page: 'locations', operatorMode: 'transfer',
  },
  {
    kind: 'procedure', id: 'pair', name: 'Товар + ячейка', nameEn: 'Item + bin',
    hint: 'Два скана подряд (+1)', hintEn: 'Two scans in a row (+1)',
    aliases: ['пара', 'товар ячейка', 'размещение', 'pair', 'putaway'],
    page: 'inventory', inventoryTab: 'free', operatorMode: 'pair',
  },
  {
    kind: 'procedure', id: 'audit', name: 'Ревизия', nameEn: 'Stocktake',
    hint: 'Пересчёт факта по ячейке', hintEn: 'Recount a bin',
    aliases: ['ревизия', 'инвентаризация', 'пересчет', 'пересчёт', 'audit', 'inventory'],
    page: 'inventory', inventoryTab: 'cell', operatorMode: 'audit',
  },
  {
    kind: 'procedure', id: 'free-audit', name: 'Быстрая инвентаризация', nameEn: 'Quick stocktake',
    hint: 'Сканы без адреса, затем назначение', hintEn: 'Scan without location, then assign',
    aliases: ['быстрая инвентаризация', 'стоктейк', 'free', 'свободное сканирование'],
    page: 'inventory', inventoryTab: 'free',
  },
  {
    kind: 'procedure', id: 'writeoff', name: 'Списание', nameEn: 'Write-off',
    hint: 'Акт списания с основанием', hintEn: 'Write-off document with reason',
    aliases: ['списание', 'writeoff', 'списать', 'утрата', 'брак'],
    page: 'inventory', inventoryTab: 'ops', operatorMode: 'writeoff', stockKind: 'writeoff',
  },
  {
    kind: 'procedure', id: 'surplus', name: 'Оприходование излишков', nameEn: 'Surplus receipt',
    hint: 'Акт излишков по ячейке', hintEn: 'Surplus act for a bin',
    aliases: ['излишки', 'излишек', 'surplus', 'оприходование излишков'],
    page: 'inventory', inventoryTab: 'ops', operatorMode: 'surplus', stockKind: 'surplus',
  },
  {
    kind: 'procedure', id: 'regrade', name: 'Пересортица', nameEn: 'Regrade',
    hint: 'Один товар → другой', hintEn: 'One item → another',
    aliases: ['пересортица', 'regrade', 'пересорт'],
    page: 'inventory', inventoryTab: 'ops', operatorMode: 'regrade', stockKind: 'regrade',
  },
  {
    kind: 'procedure', id: 'assemble', name: 'Комплектация', nameEn: 'Assembly',
    hint: 'Компоненты → комплект на склад', hintEn: 'Components → kit on stock',
    aliases: ['комплектация', 'сборка комплекта', 'assemble', 'набор'],
    page: 'inventory', inventoryTab: 'ops', operatorMode: 'assemble', stockKind: 'assemble',
  },
  {
    kind: 'procedure', id: 'disassemble', name: 'Разукомплектация', nameEn: 'Disassembly',
    hint: 'Комплект → компоненты', hintEn: 'Kit → components',
    aliases: ['разукомплектация', 'разборка', 'disassemble', 'комплект'],
    page: 'inventory', inventoryTab: 'ops', operatorMode: 'disassemble', stockKind: 'disassemble',
  },
  {
    kind: 'procedure', id: 'lookup', name: 'Поиск товара', nameEn: 'Item lookup',
    hint: 'Открыть карточку по коду', hintEn: 'Open item card by code',
    aliases: ['поиск', 'карточка', 'lookup', 'найти товар'],
    page: 'items', operatorMode: 'lookup',
  },
  {
    kind: 'procedure', id: 'undo', name: 'Отменить последнее движение', nameEn: 'Undo last movement',
    hint: 'Сторно последней операции ledger', hintEn: 'Reverse the last ledger entry',
    aliases: ['отменить', 'undo', 'сторно', 'отмена движения', 'откатить'],
    action: 'undo',
  },
  {
    kind: 'procedure', id: 'locations', name: 'Ячейки', nameEn: 'Bins',
    hint: 'Адреса хранения', hintEn: 'Storage locations',
    aliases: ['ячейки', 'адреса', 'хранение', 'locations', 'склад'],
    page: 'locations',
  },
  {
    kind: 'procedure', id: 'replenishment', name: 'Пополнение', nameEn: 'Replenishment',
    hint: 'Что заказать поставщику', hintEn: 'What to order from suppliers',
    aliases: ['пополнение', 'заказ', 'recommen', 'replenishment', 'заказать'],
    page: 'replenishment',
  },
  {
    kind: 'procedure', id: 'purchases', name: 'Закупки', nameEn: 'Purchasing',
    hint: 'Заказы поставщику (PO)', hintEn: 'Purchase orders (PO)',
    aliases: ['закупки', 'по', 'po', 'поставщик', 'purchases'],
    page: 'purchases',
  },
  {
    kind: 'procedure', id: 'projects', name: 'Проекты', nameEn: 'Projects',
    hint: 'Заказ-наряды и резервы', hintEn: 'Work orders and reserves',
    aliases: ['проекты', 'сборка', 'заказ-наряд', 'wo', 'bom'],
    page: 'projects',
  },
  {
    kind: 'procedure', id: 'reserves', name: 'Регистр резервов', nameEn: 'Reserves register',
    hint: 'Удерживаемый остаток по проектам', hintEn: 'Stock held for projects',
    aliases: ['резервы', 'резерв', 'reserves', 'зарезервировано'],
    page: 'reserves',
  },
  {
    kind: 'procedure', id: 'tsd', name: 'ТСД', nameEn: 'Handheld',
    hint: 'Терминал сбора заданий', hintEn: 'Picking terminal tasks',
    aliases: ['тсд', 'терминал', 'сбор', 'tsd', 'пикинг'],
    page: 'tsd',
  },
  {
    kind: 'procedure', id: 'history', name: 'История', nameEn: 'History',
    hint: 'Движения склада', hintEn: 'Warehouse movements',
    aliases: ['история', 'движения', 'history', 'журнал движений'],
    page: 'history',
  },
  {
    kind: 'procedure', id: 'documents', name: 'Журнал документов', nameEn: 'Document journal',
    hint: 'Реестр документов организации', hintEn: 'Organization document register',
    aliases: ['документы', 'журнал документов', 'documents'],
    page: 'documents',
  },
  {
    kind: 'procedure', id: 'quality', name: 'Качество базы', nameEn: 'Data quality',
    hint: 'Дубли и проблемные записи', hintEn: 'Duplicates and data issues',
    aliases: ['качество', 'дубли', 'quality'],
    page: 'quality',
  },
  {
    kind: 'procedure', id: 'info', name: 'Справка', nameEn: 'Help',
    hint: 'База знаний по роли', hintEn: 'Role-based knowledge base',
    aliases: ['справка', 'помощь', 'инфо', 'knowledge', 'help', 'вики'],
    page: 'info',
  },
];

export type SearchHit =
  | ProcedureHit
  | { kind: 'item'; id: number; name: string; hint: string; item: any };

export function getProcedure(id: string) {
  return PROCEDURES.find((p) => p.id === id);
}

export function procedureDisplayName(proc: ProcedureHit, locale: 'ru' | 'en') {
  return locale === 'en' ? proc.nameEn : proc.name;
}

export function procedureDisplayHint(proc: ProcedureHit, locale: 'ru' | 'en') {
  return locale === 'en' ? proc.hintEn : proc.hint;
}

export function searchProcedures(query: string, limit = 8): ProcedureHit[] {
  const q = query.trim().toLocaleLowerCase();
  if (!q) return [];
  const scored = PROCEDURES.map((proc) => {
    const hay = [proc.name, proc.nameEn, proc.hint, proc.hintEn, ...proc.aliases].join(' ').toLocaleLowerCase();
    let score = 0;
    if (proc.name.toLocaleLowerCase().startsWith(q) || proc.nameEn.toLocaleLowerCase().startsWith(q)) score += 100;
    else if (proc.aliases.some((a) => a.startsWith(q))) score += 80;
    else if (hay.includes(q)) score += 40;
    return { proc, score };
  }).filter((row) => row.score > 0);
  scored.sort((a, b) => b.score - a.score || a.proc.name.localeCompare(b.proc.name, 'ru'));
  return scored.slice(0, limit).map((row) => row.proc);
}

export async function unifiedSearch(query: string, locale: 'ru' | 'en' = 'ru'): Promise<SearchHit[]> {
  const q = query.trim();
  if (!q) return [];
  const procedures = searchProcedures(q, 6);
  let items: any[] = [];
  try {
    items = (await (window as any).api.getItems(q)) || [];
  } catch {
    items = [];
  }
  const noSku = locale === 'en' ? 'no SKU' : 'без артикула';
  const itemHits: SearchHit[] = items.slice(0, 10).map((item: any) => ({
    kind: 'item' as const,
    id: item.id,
    name: item.name,
    hint: `${item.sku || noSku} · ${(item.barcodes || [item.barcode]).filter(Boolean)[0] || '—'}`,
    item,
  }));
  const procFirst = q.length <= 12 || procedures.some((p) => p.name.toLocaleLowerCase().includes(q.toLocaleLowerCase()) || p.nameEn.toLocaleLowerCase().includes(q.toLocaleLowerCase()));
  return procFirst ? [...procedures, ...itemHits] : [...itemHits, ...procedures];
}