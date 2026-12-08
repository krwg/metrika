import { createContext, useCallback, useContext, useEffect, useMemo, useState, ReactNode } from 'react';
import { productTitle, shortAppVersion } from '../shared/appVersion';

export type Locale = 'ru' | 'en';

type Dict = Record<string, string>;

/** Injected from package.json via Vite define; IPC can refresh later if needed. */
export function bundledAppVersion(): string {
  try {
    return typeof __APP_VERSION__ !== 'undefined' && __APP_VERSION__ ? String(__APP_VERSION__) : '0.0.0';
  } catch {
    return '0.0.0';
  }
}

export function bundledProductTitle(baseName = 'Metrika Home'): string {
  return productTitle(bundledAppVersion(), baseName);
}

export function bundledShortVersion(): string {
  return shortAppVersion(bundledAppVersion());
}

const RU: Dict = {
  appName: 'Metrika',
  appNameShort: 'Метрика Домашняя',
  appTitle: 'Метрика Домашняя',
  overview: 'Обзор',
  items: 'Товары',
  categories: 'Категории',
  units: 'Единицы',
  replenishment: 'Пополнение',
  purchases: 'Закупки',
  locations: 'Хранение',
  inventory: 'Ревизия',
  projects: 'Проекты',
  tsd: 'ТСД',
  analytics: 'Аналитика',
  templates: 'Шаблоны',
  quality: 'Качество',
  history: 'Журнал склада',
  info: 'Информация',
  settings: 'Настройки',
  config: 'Редактор',
  console: 'Командная строка',
  organizations: 'Организация',
  documents: 'Журнал документов',
  reserves: 'Резервы',
  audit: 'Журнал действий',
  navGroupDebug: 'Отладка и контроль',
  cabinet: 'Личный кабинет',
  employees: 'Сотрудники',
  edo: 'ЭДО',
  company: 'Компания',
  parties: 'Лица',
  assets: 'Оборудование / ОС',
  about: 'О программе',
  searchPlaceholder: 'Поиск товара, артикула, штрихкода',
  withoutSku: 'без артикула',
  recent: 'Недавние',
  favorites: 'Избранные',
  inFavorites: 'В избранном',
  addFavorite: 'В избранное',
  language: 'Язык интерфейса',
  russian: 'Русский',
  english: 'English',
  themeAuto: 'Авто',
  themeLight: 'Светлая',
  themeDark: 'Тёмная',
  themeOled: 'OLED',
  settingsIntro: 'Внешний вид, сканер, печать, артикулы и сохранность данных.',
  warehouseJournal: 'Журнал склада',
  warehouseJournalSub: 'Движения остатков',
  itemJournal: 'Журнал товара',
  whyBalance: 'Почему остаток такой?',
  journalEmpty: 'Журнал появится после первого изменения остатка.',
  bomTab: 'Спецификация — что нужно',
  pickTab: 'Комплектация — откуда взять',
  pickEmpty: 'Сначала зарезервируйте заказ — появится маршрут комплектации',
  pickEmptyActive: 'Список комплектации пуст',
  printPdf: 'Печать PDF',
  exportPdf: 'Экспорт PDF',
  exportCsv: 'Экспорт CSV',
  exportExcel: 'Экспорт Excel',
  skuLabel: 'Артикул',
  showSku: 'Показывать артикул',
  baudRate: 'Скорость порта',
  comPort: 'Порт сканера',
  scannerSection: 'Сканер',
  appearance: 'Оформление',
  printForms: 'Печатные формы',
  skuRules: 'Артикулы',
  customFields: 'Доп. поля',
  docSeries: 'Нумерация документов',
  printBuilder: 'Конструктор форм',
  workspace: 'Рабочая область',
  currencyStock: 'Валюта, остатки, резервы',
  backup: 'Резервные копии',
  updates: 'Обновления',
  automation: 'Автоматизация',
  integrations: 'Интеграции',
  extraProcessings: 'Дополнительные обработки',
  navGroupProcessings: 'Дополнительные обработки',
  supplier: 'Поставщик',
  supplierSku: 'Артикул поставщика',
  purchasePrice: 'Цена закупки',
  purchaseDate: 'Дата покупки',
  purchaseUrl: 'Ссылка',
  smartReplenishment: 'Пополнение',
  avgDaily: 'Средний расход',
  trend: 'Тренд',
  leadTime: 'Срок поставки',
  safetyStock: 'Страховой запас',
  moq: 'Минимальная партия',
  packMultiple: 'Кратность упаковки',
  alreadyOrdered: 'Уже заказано',
  reserved: 'Резерв',
  available: 'Доступный остаток',
  recommendation: 'Рекомендация',
  menuFile: 'Файл',
  menuEdit: 'Изменить',
  menuInfo: 'Информация',
  menuTerminal: 'Терминал',
  menuHelp: 'Помощь',
  menuNewItem: 'Новый товар',
  menuImportCsv: 'Импорт CSV',
  menuExportPdf: 'Экспорт PDF',
  menuBackup: 'Резервная копия',
  menuUpdateApp: 'Обновить приложение',
  menuRestore: 'Восстановить базу',
  menuExit: 'Выход',
  menuUndoLast: 'Отменить последнее движение',
  menuAbout: 'О программе',
  menuRefreshPorts: 'Обновить порты сканера',
  menuHelpGuide: 'Справка по разделам',
  menuConsole: 'Командная строка',
  warehouseAccounting: 'Складской учёт',
  navGroupHome: 'Главное',
  navGroupCatalog: 'Каталог',
  navGroupWarehouse: 'Склад',
  navGroupOps: 'Операции',
  navGroupAnalytics: 'Аналитика',
  navGroupCompany: 'Компания',
  navGroupSystem: 'Система',
  navGroupForms: 'Формы',
  close: 'Закрыть',
  save: 'Сохранить',
  cancel: 'Отмена',
  create: 'Создать',
  delete: 'Удалить',
  search: 'Поиск',
  all: 'Все',
};

const EN: Dict = {
  appName: 'Metrika',
  appNameShort: 'Metrika Home',
  appTitle: 'Metrika Home',
  overview: 'Overview',
  items: 'Items',
  categories: 'Categories',
  units: 'Units',
  replenishment: 'Replenishment',
  purchases: 'Purchases',
  locations: 'Storage',
  inventory: 'Stocktake',
  projects: 'Projects',
  tsd: 'Handheld',
  analytics: 'Analytics',
  templates: 'Templates',
  quality: 'Quality',
  history: 'Warehouse journal',
  info: 'Information',
  settings: 'Settings',
  config: 'Editor',
  console: 'Command line',
  organizations: 'Organization',
  documents: 'Document journal',
  reserves: 'Reserves',
  audit: 'Action log',
  navGroupDebug: 'Debug and control',
  cabinet: 'Personal cabinet',
  employees: 'Employees',
  edo: 'EDI',
  company: 'Company',
  parties: 'Parties',
  assets: 'Assets / FA',
  about: 'About',
  searchPlaceholder: 'Search item, SKU, barcode',
  withoutSku: 'no SKU',
  recent: 'Recent',
  favorites: 'Favorites',
  inFavorites: 'Favorited',
  addFavorite: 'Favorite',
  language: 'Interface language',
  russian: 'Русский',
  english: 'English',
  themeAuto: 'Auto',
  themeLight: 'Light',
  themeDark: 'Dark',
  themeOled: 'OLED',
  settingsIntro: 'Appearance, scanner, print forms, SKU rules and data safety.',
  warehouseJournal: 'Warehouse journal',
  warehouseJournalSub: 'Stock movements',
  itemJournal: 'Item journal',
  whyBalance: 'Why is the balance like this?',
  journalEmpty: 'The journal appears after the first stock change.',
  bomTab: 'BOM — what is needed',
  pickTab: 'Pick list — where to take',
  pickEmpty: 'Reserve the order first to build a pick route',
  pickEmptyActive: 'Pick list is empty',
  printPdf: 'Print PDF',
  exportPdf: 'Export PDF',
  exportCsv: 'Export CSV',
  exportExcel: 'Export Excel',
  skuLabel: 'SKU',
  showSku: 'Show SKU',
  baudRate: 'Baud rate',
  comPort: 'Scanner port',
  scannerSection: 'Scanner',
  appearance: 'Appearance',
  printForms: 'Print forms',
  skuRules: 'SKU rules',
  customFields: 'Custom fields',
  docSeries: 'Document numbering',
  printBuilder: 'Form designer',
  workspace: 'Workspace',
  currencyStock: 'Currency, stock & reserves',
  backup: 'Backups',
  updates: 'Updates',
  automation: 'Automation',
  integrations: 'Integrations',
  extraProcessings: 'Additional processings',
  navGroupProcessings: 'Additional processings',
  supplier: 'Supplier',
  supplierSku: 'Supplier SKU',
  purchasePrice: 'Purchase price',
  purchaseDate: 'Purchase date',
  purchaseUrl: 'Link',
  smartReplenishment: 'Replenishment',
  avgDaily: 'Average usage',
  trend: 'Trend',
  leadTime: 'Lead time',
  safetyStock: 'Safety stock',
  moq: 'Minimum order qty',
  packMultiple: 'Pack multiple',
  alreadyOrdered: 'Already ordered',
  reserved: 'Reserved',
  available: 'Available',
  recommendation: 'Recommendation',
  menuFile: 'File',
  menuEdit: 'Edit',
  menuInfo: 'Information',
  menuTerminal: 'Terminal',
  menuHelp: 'Help',
  menuNewItem: 'New item',
  menuImportCsv: 'Import CSV',
  menuExportPdf: 'Export PDF',
  menuBackup: 'Backup',
  menuUpdateApp: 'Update application',
  menuRestore: 'Restore database',
  menuExit: 'Exit',
  menuUndoLast: 'Undo last movement',
  menuAbout: 'About',
  menuRefreshPorts: 'Refresh scanner ports',
  menuHelpGuide: 'Section guide',
  menuConsole: 'Command line',
  warehouseAccounting: 'Warehouse accounting',
  navGroupHome: 'Home',
  navGroupCatalog: 'Catalog',
  navGroupWarehouse: 'Warehouse',
  navGroupOps: 'Operations',
  navGroupAnalytics: 'Analytics',
  navGroupCompany: 'Company',
  navGroupSystem: 'System',
  navGroupForms: 'Forms',
  close: 'Close',
  save: 'Save',
  cancel: 'Cancel',
  create: 'Create',
  delete: 'Delete',
  search: 'Search',
  all: 'All',
};

const DICTS: Record<Locale, Dict> = { ru: RU, en: EN };

type I18nContextValue = {
  locale: Locale;
  setLocale: (locale: Locale) => void;
  t: (key: string) => string;
  tr: (ru: string, en: string) => string;
};

const I18nContext = createContext<I18nContextValue>({
  locale: 'ru',
  setLocale: () => {},
  t: (key) => RU[key] || key,
  tr: (ru) => ru,
});

export function I18nProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>('ru');

  useEffect(() => {
    (window as any).api.getSetting('ui.locale', 'ru').then((value: string) => {
      setLocaleState(value === 'en' ? 'en' : 'ru');
    }).catch(() => {});
  }, []);

  const setLocale = useCallback((next: Locale) => {
    setLocaleState(next);
    (window as any).api.setSetting('ui.locale', next);
    document.documentElement.lang = next;
  }, []);

  useEffect(() => { document.documentElement.lang = locale; }, [locale]);

  const t = useCallback((key: string) => {
    if (key === 'appTitle') {
      return bundledProductTitle(DICTS[locale].appNameShort || DICTS.ru.appNameShort || 'Metrika Home');
    }
    return DICTS[locale][key] || DICTS.ru[key] || key;
  }, [locale]);
  const tr = useCallback((ru: string, en: string) => (locale === 'en' ? en : ru), [locale]);

  const value = useMemo(() => ({ locale, setLocale, t, tr }), [locale, setLocale, t, tr]);
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  return useContext(I18nContext);
}

export function pageTitle(page: string, t: (key: string) => string): string {
  const map: Record<string, string> = {
    dashboard: t('overview'),
    items: t('items'),
    categories: t('categories'),
    units: t('units'),
    replenishment: t('replenishment'),
    purchases: t('purchases'),
    locations: t('locations'),
    inventory: t('inventory'),
    projects: t('projects'),
    reserves: t('reserves'),
    tsd: t('tsd'),
    abc: t('analytics'),
    templates: t('templates'),
    history: t('history'),
    info: t('info'),
    settings: t('settings'),
    config: t('config'),
    quality: t('quality'),
    console: t('console'),
    organizations: t('organizations'),
    documents: t('documents'),
    audit: t('audit'),
    cabinet: t('cabinet'),
    employees: t('employees'),
    edo: t('edo'),
    company: t('company'),
    parties: t('parties'),
    assets: t('assets'),
  };
  return map[page] || page;
}
