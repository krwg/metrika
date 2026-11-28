import type { Page } from './components/WorkspaceChrome';
import { can, canOpenPage, type PermKey } from './permissions';

export type AppCommand = {
  id: string;
  label: string;
  labelEn: string;
  aliases: string[];
  hint: string;
  hintEn: string;
  page: Page;
  
  inventoryTab?: 'cell' | 'free' | 'ops';
  
  stockOp?: 'writeoff' | 'surplus' | 'regrade' | 'disassemble' | 'assemble';
  perm?: PermKey;
};


export const APP_COMMANDS: AppCommand[] = [
  { id: 'cmd-receipt', label: 'Приход', labelEn: 'Receipt', aliases: ['оприходование', 'приемка', 'приход товара'], hint: 'Оприходовать на склад', hintEn: 'Receive to warehouse', page: 'inventory', inventoryTab: 'cell', perm: 'inventory' },
  { id: 'cmd-issue', label: 'Расход', labelEn: 'Issue', aliases: ['списать', 'выдача', 'отгрузка'], hint: 'Списать со склада', hintEn: 'Issue from warehouse', page: 'inventory', inventoryTab: 'cell', perm: 'inventory' },
  { id: 'cmd-audit', label: 'Ревизия', labelEn: 'Stocktake', aliases: ['инвентаризация', 'пересчёт', 'пересчет', 'аудит'], hint: 'Пересчёт ячейки', hintEn: 'Recount a bin', page: 'inventory', inventoryTab: 'cell', perm: 'inventory' },
  { id: 'cmd-stocktake', label: 'Быстрая инвентаризация', labelEn: 'Quick stocktake', aliases: ['стоктейк', 'свободное сканирование'], hint: 'Скан без ячейки', hintEn: 'Scan without bin', page: 'inventory', inventoryTab: 'free', perm: 'inventory' },
  { id: 'cmd-writeoff', label: 'Списание', labelEn: 'Write-off', aliases: ['writeoff', 'списать акт', 'акт списания'], hint: 'Складской акт списания', hintEn: 'Warehouse write-off', page: 'inventory', inventoryTab: 'ops', stockOp: 'writeoff', perm: 'inventory' },
  { id: 'cmd-surplus', label: 'Оприходование излишков', labelEn: 'Surplus receipt', aliases: ['излишки', 'surplus'], hint: 'Акт излишков', hintEn: 'Surplus act', page: 'inventory', inventoryTab: 'ops', stockOp: 'surplus', perm: 'inventory' },
  { id: 'cmd-regrade', label: 'Пересортица', labelEn: 'Regrade', aliases: ['regrade', 'замена товара'], hint: 'Один товар → другой', hintEn: 'One item → another', page: 'inventory', inventoryTab: 'ops', stockOp: 'regrade', perm: 'inventory' },
  { id: 'cmd-assemble', label: 'Комплектация', labelEn: 'Assembly', aliases: ['сборка комплекта', 'assemble', 'набор'], hint: 'Компоненты → комплект', hintEn: 'Components → kit', page: 'inventory', inventoryTab: 'ops', stockOp: 'assemble', perm: 'inventory' },
  { id: 'cmd-disassemble', label: 'Разукомплектация', labelEn: 'Disassembly', aliases: ['writeoff', 'списать акт', 'разборка'], hint: 'Комплект → компоненты', hintEn: 'Kit → components', page: 'inventory', inventoryTab: 'ops', stockOp: 'disassemble', perm: 'inventory' },
  { id: 'cmd-items', label: 'Товары', labelEn: 'Items', aliases: ['каталог', 'номенклатура'], hint: 'Каталог товаров', hintEn: 'Item catalog', page: 'items', perm: 'items_view' },
  { id: 'cmd-locations', label: 'Хранение', labelEn: 'Storage', aliases: ['ячейки', 'адреса', 'склады'], hint: 'Карта склада', hintEn: 'Warehouse map', page: 'locations', perm: 'inventory' },
  { id: 'cmd-projects', label: 'Проекты', labelEn: 'Projects', aliases: ['заказ-наряд', 'сборка'], hint: 'Резервы и сборка', hintEn: 'Reserves and assembly', page: 'projects', perm: 'projects' },
  { id: 'cmd-reserves', label: 'Регистр резервов', labelEn: 'Reserves register', aliases: ['резервы', 'резерв', 'удержание'], hint: 'Удерживаемый остаток', hintEn: 'Held stock', page: 'reserves', perm: 'projects' },
  { id: 'cmd-tsd', label: 'Терминал сбора', labelEn: 'Picking terminal', aliases: ['тсд', 'сканер заданий'], hint: 'Задания ТСД', hintEn: 'Handheld tasks', page: 'tsd', perm: 'projects' },
  { id: 'cmd-purchases', label: 'Закупки', labelEn: 'Purchasing', aliases: ['заказ поставщику', 'po'], hint: 'Заказы и приёмка', hintEn: 'POs and receiving', page: 'purchases', perm: 'purchases' },
  { id: 'cmd-repl', label: 'Пополнение', labelEn: 'Replenishment', aliases: ['заказать', 'минимум'], hint: 'Что нужно заказать', hintEn: 'What to order', page: 'replenishment', perm: 'replenishment' },
  { id: 'cmd-history', label: 'История', labelEn: 'History', aliases: ['движения', 'ledger'], hint: 'Журнал движений', hintEn: 'Movement journal', page: 'history', perm: 'history_view' },
  { id: 'cmd-documents', label: 'Журнал документов', labelEn: 'Document journal', aliases: ['документы', 'реестр'], hint: 'Документы организации', hintEn: 'Organization documents', page: 'documents', perm: 'documents' },
  { id: 'cmd-dashboard', label: 'Обзор', labelEn: 'Overview', aliases: ['главная', 'рабочий стол'], hint: 'Стартовая страница', hintEn: 'Start page', page: 'dashboard' },
  { id: 'cmd-categories', label: 'Категории', labelEn: 'Categories', aliases: ['группы', 'дерево'], hint: 'Иерархия категорий', hintEn: 'Category tree', page: 'categories', perm: 'items_view' },
  { id: 'cmd-units', label: 'Единицы', labelEn: 'Units', aliases: ['ед изм', 'uom'], hint: 'Справочник единиц', hintEn: 'Units directory', page: 'units', perm: 'items_view' },
  { id: 'cmd-quality', label: 'Центр качества', labelEn: 'Quality center', aliases: ['health', 'дубли', 'здоровье'], hint: 'Health score и проблемы данных', hintEn: 'Health score and data issues', page: 'quality' },
  { id: 'cmd-settings', label: 'Настройки', labelEn: 'Settings', aliases: ['параметры', 'серии'], hint: 'Настройки организации', hintEn: 'Organization settings', page: 'settings' },
  { id: 'cmd-audit', label: 'Журнал действий', labelEn: 'Activity log', aliases: ['аудит', 'логи'], hint: 'Кто что менял', hintEn: 'Who changed what', page: 'audit' },
  { id: 'cmd-abc', label: 'Аналитика', labelEn: 'Analytics', aliases: ['abc', 'kpi'], hint: 'ABC и показатели', hintEn: 'ABC and KPIs', page: 'abc' },
  { id: 'cmd-info', label: 'Справка', labelEn: 'Help', aliases: ['база знаний', 'help'], hint: 'Процедуры и FAQ', hintEn: 'Procedures and FAQ', page: 'info' },
];

export type SearchHit =
  | { kind: 'command'; command: AppCommand }
  | { kind: 'item'; item: any };

export function commandLabel(cmd: AppCommand, locale: 'ru' | 'en') {
  return locale === 'en' ? cmd.labelEn : cmd.label;
}

export function commandHint(cmd: AppCommand, locale: 'ru' | 'en') {
  return locale === 'en' ? cmd.hintEn : cmd.hint;
}

function matchCommand(cmd: AppCommand, q: string): boolean {
  const hay = [cmd.label, cmd.labelEn, cmd.hint, cmd.hintEn, ...cmd.aliases].join(' ').toLowerCase();
  return hay.includes(q);
}

export function searchCommands(query: string, session: any, limit = 8): AppCommand[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  return APP_COMMANDS
    .filter((cmd) => {
      if (!canOpenPage(session, cmd.page)) return false;
      if (cmd.perm && !can(session, cmd.perm) && session?.user?.role !== 'admin') return false;
      return matchCommand(cmd, q);
    })
    .slice(0, limit);
}

export async function searchGlobal(query: string, session: any): Promise<SearchHit[]> {
  const q = query.trim();
  if (!q) return [];
  const commands = searchCommands(q, session, 6).map((command) => ({ kind: 'command' as const, command }));
  let items: SearchHit[] = [];
  try {
    const rows = await (window as any).api.getItems(q);
    items = (rows || []).slice(0, 8).map((item: any) => ({ kind: 'item' as const, item }));
  } catch {
    items = [];
  }
  return [...commands, ...items];
}