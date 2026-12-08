import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Sidebar from './components/Sidebar';
import Dashboard from './components/Dashboard';
import NotificationCenter, { loadNotifications, pushNotification, saveNotifications, type AppNotification } from './components/NotificationCenter';
import ItemsTable from './components/ItemsTable';
import ScannerPanel, { ScanMode } from './components/ScannerPanel';
import LocationsPage from './components/LocationsPage';
import HistoryPage from './components/HistoryPage';
import InventoryPage from './components/InventoryPage';
import SettingsPage from './components/SettingsPage';
import ProjectsPage from './components/ProjectsPage';
import TsdPage from './components/TsdPage';
import AbcPage from './components/AbcPage';
import TemplatesPage from './components/TemplatesPage';
import CategoriesPage from './components/CategoriesPage';
import InfoPage from './components/InfoPage';
import ReplenishmentPage from './components/ReplenishmentPage';
import PurchasesPage from './components/PurchasesPage';
import UnitsPage from './components/UnitsPage';
import QualityPage from './components/QualityPage';
import ConsoleDock from './components/ConsoleDock';
import LauncherPage from './components/LauncherPage';
import OrganizationsPage from './components/OrganizationsPage';
import DocumentsPage from './components/DocumentsPage';
import AuditPage from './components/AuditPage';
import OperatorShell from './components/OperatorShell';
import ReservesPage from './components/ReservesPage';
import UserHome from './components/UserHome';
import AppMenu from './components/AppMenu';
import AccountMenu from './components/AccountMenu';
import CabinetPage from './components/CabinetPage';
import EmployeesPage from './components/EmployeesPage';
import EdoPage from './components/EdoPage';
import CompanyUnfPage from './components/CompanyUnfPage';
import PartiesPage from './components/PartiesPage';
import AssetsPage from './components/AssetsPage';
import CustomFormPage, { isCustomFormPage, customFormCodeFromPage } from './components/CustomFormPage';
import WorkspaceChrome, { PAGE_TITLES, Page, resolvePageTitle, type WorkspaceTab } from './components/WorkspaceChrome';
import { makeTab, PagePane, paneRole } from './components/WorkspacePane';
import PluginUiPage, { parseMepPageId } from './components/PluginUiPage';
import BatchCart from './components/BatchCart';
import LocationDialog from './components/LocationDialog';
import LocationContentsDialog from './components/LocationContentsDialog';
import FloatingWidget from './components/FloatingWidget';
import ItemDialog from './components/ItemDialog';
import CommandPalette from './components/CommandPalette';
import { bundledAppVersion, bundledShortVersion, useI18n } from './i18n';
import { resolveErrorEntry } from '../shared/errorCatalog';
import { can, canOpenPage, isAdmin, isOperator, isUser } from './permissions';
import type { ProcedureHit } from './procedureCatalog';
import { pushRecentProcedure } from './procedureRecents';
import { fullName } from './userProfile';
import { notifyCurrencyChanged } from './currency';
import {
  ALLOWED_THEMES,
  isDarkResolved,
  normalizeThemeId,
  resolveTheme,
  THEME_ALIASES,
  type ThemeId,
} from './theme';

function looksLikeAppError(message: string) {
  const text = String(message || '');
  if (/штрихкод не найден|barcode not found|добавьте новый товар|add a new item|новый товар по штрихкоду|new item from barcode/i.test(text)) {
    return false;
  }
  return /не удалось|ошибк|недостаточно|не найден|отклон|нельзя|запрещ|failed|error|invalid|denied/i.test(text);
}

function parseDetachedPageFromHash(hash: string): Page | null {
  const m = String(hash || '').match(/#detached\/([a-z][a-z0-9_-]{0,96})\b/i);
  if (!m) return null;
  return decodeURIComponent(m[1]) as Page;
}

function readDetachedPage(): Page | null {
  if (typeof window === 'undefined') return null;
  return parseDetachedPageFromHash(window.location.hash || '');
}

export default function App() {
  const [detachedPage, setDetachedPage] = useState<Page | null>(() => readDetachedPage());
  useEffect(() => {
    const sync = () => setDetachedPage(readDetachedPage());
    sync();
    window.addEventListener('hashchange', sync);
    return () => window.removeEventListener('hashchange', sync);
  }, []);
  return <WorkspaceApp detachedPage={detachedPage || undefined} />;
}

function WorkspaceApp({ detachedPage }: { detachedPage?: Page } = {}) {
  const { t, tr, locale } = useI18n();
  const isDetached = Boolean(detachedPage);
  const [tabs, setTabs] = useState<WorkspaceTab[]>(() => {
    if (detachedPage) {
      const label = String(detachedPage).startsWith('mep_')
        ? tr('Обработка', 'Processing')
        : undefined;
      return [makeTab(detachedPage, label, t)];
    }
    return [makeTab('dashboard', undefined, t)];
  });
  const [activeTabId, setActiveTabId] = useState(String(detachedPage || 'dashboard'));
  const page = (tabs.find((tab) => tab.id === activeTabId)?.page || detachedPage || 'dashboard') as Page;
  const openPages = useMemo(() => new Set(tabs.map((tab) => tab.page)), [tabs]);
  const [refreshToken, setRefreshToken] = useState(0);
  const [itemDialog, setItemDialog] = useState<{ item?: any; barcode?: string; receipt?: boolean } | null>(null);
  const [locationDialog, setLocationDialog] = useState<any | null>(null);
  const [inventoryFocus, setInventoryFocus] = useState<'cell' | 'free' | 'ops' | null>(null);
  const [historyFocusType, setHistoryFocusType] = useState<string | null>(null);
  const [settingsFocusSection, setSettingsFocusSection] = useState<string | null>(null);
  const [purchaseFocusId, setPurchaseFocusId] = useState<number | null>(null);
  const [projectFocusId, setProjectFocusId] = useState<number | null>(null);
  const [inventoryStockKind, setInventoryStockKind] = useState<'writeoff' | 'surplus' | 'regrade' | 'disassemble' | 'assemble' | null>(null);
  const [locationContents, setLocationContents] = useState<any | null>(null);
  const [batchCart, setBatchCart] = useState<any[]>([]);
  const [inventorySessionId, setInventorySessionId] = useState<number | null>(null);
  const [taskId, setTaskId] = useState<number | null>(null);
  const [notice, setNoticeState] = useState('');
  const [notifications, setNotifications] = useState<AppNotification[]>(() => loadNotifications());
  const [notifOpen, setNotifOpen] = useState(false);
  const [pairStatus, setPairStatus] = useState('');
  const [stocktakeCart, setStocktakeCart] = useState<any[]>([]);
  const pairPendingRef = useRef<{ kind: 'item' | 'location'; value: any } | null>(null);
  const pairQueueRef = useRef<Promise<void>>(Promise.resolve());
  const [theme, setTheme] = useState<ThemeId>('dark');
  const [resolvedTheme, setResolvedTheme] = useState(() => resolveTheme('dark'));
  const [favorites, setFavorites] = useState<Page[]>([]);
  const [recent, setRecent] = useState<Page[]>(['dashboard']);
  const [importTrigger, setImportTrigger] = useState(0);
  const [aboutOpen, setAboutOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [session, setSession] = useState<any | null>(null);
  const [consoleOpen, setConsoleOpen] = useState(false);
  const [consoleHeight, setConsoleHeight] = useState(260);
  const [navOpen, setNavOpen] = useState(false);
  const [operatorCabinet, setOperatorCabinet] = useState(false);
  const [splitPage, setSplitPage] = useState<Page | null>(null);
  const [splitRatio, setSplitRatio] = useState(0.55);
  /** Soft-refresh only active (+ split) panes — inactive tabs keep a frozen token. */
  const refreshFor = useCallback((pageId: Page) => (
    page === pageId || splitPage === pageId ? refreshToken : 0
  ), [page, splitPage, refreshToken]);
  const [appErrors, setAppErrors] = useState<Array<{ id: number; level: 'error' | 'warn'; text: string; at: string }>>([]);
  const appErrorId = useRef(1);
  const setNotice = useCallback((message: string) => {
    const text = String(message || '').trim();
    setNoticeState(text);
    if (!text) return;
    const level = looksLikeAppError(text)
      ? (/недостаточно|запрещ|denied/i.test(text) ? 'warn' : 'error')
      : 'info';
    setNotifications((current) => pushNotification(current, text, level));
    // Mirror every UI notice into the action journal (debug/control), with login from session.
    const action = level === 'error' ? 'ui.error' : level === 'warn' ? 'ui.warn' : 'ui.notify';
    const hit = resolveErrorEntry(text, action);
    void (window as any).api?.logAudit?.(action, text, hit?.entity || 'ui', null).catch(() => {});
  }, []);

  const clearNotifications = useCallback(() => {
    setNotifications([]);
    saveNotifications([]);
  }, []);

  const markNotificationsRead = useCallback(() => {
    setNotifications((current) => {
      const next = current.map((row) => (row.read ? row : { ...row, read: true }));
      saveNotifications(next);
      return next;
    });
  }, []);

  const refresh = () => setRefreshToken((value) => value + 1);
  const lastSoftRefresh = useRef(0);
  const softRefresh = useCallback(() => {
    const now = Date.now();
    if (now - lastSoftRefresh.current < 800) return;
    lastSoftRefresh.current = now;
    setRefreshToken((value) => value + 1);
  }, []);

  useEffect(() => {
    const off = (window as any).api.onDataChanged?.(() => softRefresh());
    const onFocus = () => softRefresh();
    const onVis = () => {
      if (document.visibilityState === 'visible') softRefresh();
    };
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onVis);
    return () => {
      try { off?.(); } catch {  }
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [softRefresh]);

  useEffect(() => {
    if (!session) return;
    let cancelled = false;
    (async () => {
      try {
        const inbox = await (window as any).api.listEdoDocuments?.({ inbox: true });
        if (!cancelled && Array.isArray(inbox) && inbox.length) {
          setNotifications((current) => {
            let next = current;
            for (const doc of inbox) {
              const text = `${tr('ЭДО на подпись', 'EDI awaiting signature')}: ${doc.doc_no} · ${doc.title}`;
              if (next.some((n) => n.text === text && !n.read)) continue;
              next = pushNotification(next, text, 'warn');
            }
            return next;
          });
        }
      } catch {  }
      try {
        const rows = await (window as any).api.listAppNotifications?.(60);
        if (cancelled || !Array.isArray(rows) || !rows.length) return;
        setNotifications((current) => {
          let next = current;
          for (const row of rows) {
            if (!row?.text) continue;
            if (next.some((n) => n.id === String(row.id) || (n.text === row.text && n.at === row.at))) continue;
            next = [{
              id: String(row.id),
              text: row.text,
              at: row.at || new Date().toISOString(),
              read: Boolean(row.read),
              level: row.level || 'info',
            }, ...next].slice(0, 80);
          }
          saveNotifications(next);
          return next;
        });
      } catch {  }
    })();
    return () => { cancelled = true; };
  }, [session?.user?.id, refreshToken]);

  const pushAppError = useCallback((message: string, level: 'error' | 'warn' = 'error') => {
    const text = String(message || '').trim();
    if (!text) return;
    setAppErrors((current) => [...current.slice(-200), {
      id: appErrorId.current++,
      level,
      text,
      at: new Date().toLocaleTimeString('ru-RU'),
    }]);
    const hit = resolveErrorEntry(text);
    void (window as any).api?.logClientEvent?.({ level, text, entity: hit?.entity }).catch(() => {});
  }, []);

  useEffect(() => {
    (window as any).api.getAuthSession?.().then((value: any) => {
      if (value) {
        setSession(value);
        notifyCurrencyChanged();
      }
    }).catch(() => {});
  }, [refreshToken]);

  const scannerPages = new Set(['items', 'locations', 'inventory', 'tsd']);
  const forcedScanMode = inventorySessionId
    ? 'audit' as const
    : page === 'tsd'
      ? 'tsd' as const
      : null;

  const openPage = useCallback((nextPage: Page, opts?: { historyType?: string; split?: boolean; settingsSection?: string; title?: string }) => {
    if (nextPage === 'config') {
      setNotice(tr('Раздел недоступен', 'Section unavailable'));
      return;
    }
    if (session && !canOpenPage(session, nextPage)) {
      setNotice(tr('Недостаточно прав для этого раздела', 'Insufficient permissions for this section'));
      return;
    }
    if (nextPage === 'history' && opts?.historyType) {
      setHistoryFocusType(opts.historyType);
    }
    if (nextPage === 'settings' && opts?.settingsSection) {
      setSettingsFocusSection(opts.settingsSection);
      try { sessionStorage.setItem('metrika.settings.section', opts.settingsSection); } catch { /* ignore */ }
    }
    const tabTitle = opts?.title || (String(nextPage).startsWith('mep_') ? resolvePageTitle(String(nextPage), undefined, t) : undefined);
    if (opts?.split) {
      if (nextPage === page) {
        setNotice(tr('Выберите другой раздел для второй половины экрана', 'Pick a different section for the split pane'));
        return;
      }
      setTabs((current) => {
        if (current.some((tab) => tab.page === nextPage)) return current;
        return [...current, makeTab(nextPage, tabTitle, t)];
      });
      setSplitPage(nextPage);
      setRecent((current) => [nextPage, ...current.filter((entry) => entry !== nextPage)].slice(0, 12));
      return;
    }
    setTabs((current) => {
      if (current.some((tab) => tab.page === nextPage)) {
        if (!tabTitle) return current;
        return current.map((tab) => (tab.page === nextPage && tabTitle ? { ...tab, title: tabTitle } : tab));
      }
      return [...current, makeTab(nextPage, tabTitle, t)];
    });
    setActiveTabId(nextPage);
    setRecent((current) => [nextPage, ...current.filter((entry) => entry !== nextPage)].slice(0, 12));
  }, [session, setNotice, page, t, tr]);

  useEffect(() => {
    const unsub = (window as any).api?.onFocusEntity?.((payload: any) => {
      const pageId = String(payload?.page || '') as Page;
      if (pageId && (PAGE_TITLES[pageId] || isCustomFormPage(pageId) || String(pageId).startsWith('mep_'))) {
        openPage(pageId);
        setNotice(`${tr('Переход', 'Open')}: ${resolvePageTitle(pageId, undefined, t)}`);
      }
    });
    return () => { try { unsub?.(); } catch {  } };
  }, [openPage, setNotice]);

  useEffect(() => {
    const unsub = (window as any).api?.onOpenPage?.((pageId: string) => {
      const id = String(pageId || '') as Page;
      if (!id) return;
      openPage(id);
    });
    return () => { try { unsub?.(); } catch {  } };
  }, [openPage]);

  const closeTab = useCallback((tabId: string) => {
    setTabs((current) => {
      if (current.length <= 1) return current;
      const index = current.findIndex((tab) => tab.id === tabId);
      if (index < 0) return current;
      const next = current.filter((tab) => tab.id !== tabId);
      if (activeTabId === tabId) {
        const fallback = next[Math.max(0, index - 1)] || next[0];
        setActiveTabId(fallback.id);
      }
      return next;
    });
  }, [activeTabId]);

  const closeOtherTabs = useCallback((tabId: string) => {
    setTabs((current) => {
      const keep = current.find((tab) => tab.id === tabId);
      if (!keep) return current;
      setActiveTabId(keep.id);
      if (splitPage && splitPage !== keep.page) setSplitPage(null);
      return [keep];
    });
  }, [splitPage]);

  const closeAllTabs = useCallback(() => {
    const home = makeTab('dashboard', undefined, t);
    setTabs([home]);
    setActiveTabId(home.id);
    setSplitPage(null);
  }, []);

  const closeTabsToRight = useCallback((tabId: string) => {
    setTabs((current) => {
      const index = current.findIndex((tab) => tab.id === tabId);
      if (index < 0) return current;
      const next = current.slice(0, index + 1);
      if (!next.some((tab) => tab.id === activeTabId)) setActiveTabId(next[next.length - 1].id);
      return next.length ? next : current;
    });
  }, [activeTabId]);

  const closeTabsToLeft = useCallback((tabId: string) => {
    setTabs((current) => {
      const index = current.findIndex((tab) => tab.id === tabId);
      if (index <= 0) return current;
      const next = current.slice(index);
      if (!next.some((tab) => tab.id === activeTabId)) setActiveTabId(next[0].id);
      return next;
    });
  }, [activeTabId]);

  const detachTab = useCallback(async (tabId: string) => {
    const tab = tabs.find((row) => row.id === tabId);
    if (!tab) return;
    try {
      const mep = parseMepPageId(String(tab.page));
      if (mep) {
        await (window as any).api.openPluginUi?.(mep.pluginId, mep.uiId);
      } else {
        await (window as any).api.openDetachedPage?.(tab.page, tab.title || resolvePageTitle(tab.page, undefined, t));
      }
      setNotice(locale === 'en'
        ? `Opened “${tab.title}” in a separate window`
        : `${tr('Раздел', 'Section')} «${tab.title}» ${tr('открыт в отдельном окне', 'opened in a separate window')}`);
      if (!isDetached && tabs.length > 1) {
        if (splitPage === tab.page) setSplitPage(null);
        closeTab(tabId);
      }
    } catch (e: any) {
      setNotice(e?.message || (locale === 'en' ? 'Could not detach tab' : 'Не удалось открепить вкладку'));
    }
  }, [tabs, locale, isDetached, splitPage, closeTab, t, tr]);

  const reorderTabs = useCallback((fromId: string, toId: string) => {
    if (!fromId || !toId || fromId === toId) return;
    setTabs((current) => {
      const from = current.findIndex((tab) => tab.id === fromId);
      const to = current.findIndex((tab) => tab.id === toId);
      if (from < 0 || to < 0) return current;
      const next = current.slice();
      const [row] = next.splice(from, 1);
      next.splice(to, 0, row);
      return next;
    });
  }, []);

  const handleScan = useCallback(async (barcode: string, mode: ScanMode) => {
    if (mode === 'pair') {
      pairQueueRef.current = pairQueueRef.current.then(async () => {
        const [item, location] = await Promise.all([
          (window as any).api.findItemByBarcode(barcode),
          (window as any).api.findLocationByBarcode(barcode),
        ]);
        if (!item && !location) { setNotice(tr('Штрихкод не найден среди товаров и адресов', 'Barcode not found among items or locations')); return; }
        const scanned = item ? { kind: 'item' as const, value: item } : { kind: 'location' as const, value: location };
        const pending = pairPendingRef.current;
        if (!pending || pending.kind === scanned.kind) {
          pairPendingRef.current = scanned;
          setPairStatus(scanned.kind === 'item' ? `${tr('Товар', 'Item')}: ${item.name}. ${tr('Теперь сканируйте ячейку.', 'Now scan a bin.')}` : `${tr('Ячейка', 'Bin')}: ${location.name}. ${tr('Теперь сканируйте товар.', 'Now scan an item.')}`);
          return;
        }
        const scannedItem = scanned.kind === 'item' ? scanned.value : pending.value;
        const scannedLocation = scanned.kind === 'location' ? scanned.value : pending.value;
        await (window as any).api.adjustInventory({ item_id: scannedItem.id, location_id: scannedLocation.id, delta: 1, comment: tr('Парное сканирование', 'Paired scan') });
        pairPendingRef.current = null;
        setPairStatus('');
        setNotice(`${scannedItem.name} · +1 ${tr('шт.', 'pcs')} · ${scannedLocation.name}`);
        refresh();
      }).catch((scanError: any) => setNotice(scanError?.message || tr('Не удалось обработать пару сканов', 'Could not process paired scans')));
      return;
    }
    if (mode === 'location') {
      const location = await (window as any).api.findLocationByBarcode(barcode);
      if (location) {
        openPage('locations');
        setLocationContents(location);
        setNotice(`${tr('Найдена ячейка', 'Bin found')}: ${location.name}`);
      } else {
        setNotice(tr('Ячейка не найдена. Создайте ее в разделе хранения.', 'Bin not found. Create it in Storage.'));
      }
      return;
    }
    if (mode === 'stocktake') {
      const item = await (window as any).api.findItemByBarcode(barcode);
      if (!item) { setNotice(tr('Товар не найден для быстрой инвентаризации', 'Item not found for quick stocktake')); return; }
      setStocktakeCart((current) => {
        const existing = current.find((entry) => entry.item.id === item.id);
        if (existing) return current.map((entry) => entry.item.id === item.id ? { ...entry, quantity: entry.quantity + 1 } : entry);
        return [...current, { item, quantity: 1 }];
      });
      setNotice(`${item.name}${tr(' добавлен в быструю инвентаризацию', ' added to quick stocktake')}`);
      return;
    }
    if (mode === 'tsd') {
      if (!taskId) { setNotice(tr('Сначала выберите задание терминала сбора', 'Select a data-terminal task first')); return; }
      const item = await (window as any).api.findItemByBarcode(barcode);
      if (!item) { setNotice(tr('Товар не найден в каталоге', 'Item not found in catalog')); return; }
      try {
        const result = await (window as any).api.tsdScanOrEnqueue?.(taskId, item.id, { barcode })
          ?? await (window as any).api.scanProject(taskId, item.id);
        if (result?.queued) {
          setNotice(`${item.name}: ${tr('в очереди ТСД', 'queued on terminal')} (${result.defer_reason || tr('офлайн', 'offline')})`);
        } else {
          setNotice(`${item.name}: ${result.scanned} ${tr('из', 'of')} ${result.required}`);
        }
        refresh();
      } catch (scanError: any) {
        setNotice(scanError?.message || tr('Скан не входит в задание', 'Scan is not part of the task'));
      }
      return;
    }
    if (mode === 'audit') {
      if (!inventorySessionId) { setNotice(tr('Сначала создайте акт ревизии и выберите ячейку', 'Create a stocktake act and select a bin first')); return; }
      const item = await (window as any).api.findItemByBarcode(barcode);
      if (!item) { setNotice(tr('Товар не найден и не добавлен в ревизию', 'Item not found; not added to stocktake')); return; }
      await (window as any).api.countInventory(inventorySessionId, item.id, 1);
      setNotice(`${item.name}${tr(' добавлен в фактический пересчет', ' added to physical count')}`);
      refresh();
      return;
    }
    if (mode === 'batch') {
      const item = await (window as any).api.findItemByBarcode(barcode);
      if (!item) { setNotice(tr('Товар не найден и не добавлен в корзину операции', 'Item not found; not added to operation cart')); return; }
      setBatchCart((current) => {
        const existing = current.find((entry) => entry.item.id === item.id);
        if (existing) return current.map((entry) => entry.item.id === item.id ? { ...entry, quantity: entry.quantity + 1 } : entry);
        return [...current, { item, quantity: 1 }];
      });
      setNotice(`${item.name}${tr(' добавлен в корзину операции', ' added to operation cart')}`);
      return;
    }
    const item = await (window as any).api.findItemByBarcode(barcode);
    if (item) {
      setItemDialog({ item, receipt: mode === 'receipt' });
      setNotice(`${tr('Найден товар', 'Item found')}: ${item.name}`);
    } else {
      setItemDialog({ barcode, receipt: mode === 'receipt' });
      setNotice(tr('Новый товар по штрихкоду. Заполните карточку.', 'New item from barcode. Fill in the card.'));
    }
    refresh();
  }, [inventorySessionId, taskId, openPage]);

  useEffect(() => {
    if (!notice) return;
    if (looksLikeAppError(notice)) {
      pushAppError(notice, /недостаточно|запрещ|denied/i.test(notice) ? 'warn' : 'error');
    }
    const timer = window.setTimeout(() => setNoticeState(''), 4000);
    return () => window.clearTimeout(timer);
  }, [notice, pushAppError]);

  useEffect(() => {
    const api = (window as any).api;
    if (!api) return;
    let lastAvailVersion = '';
    const offAvail = api.onUpdateAvailable?.((info: { version?: string }) => {
      const ver = String(info?.version || '').trim();
      if (!ver || ver === lastAvailVersion) return;
      lastAvailVersion = ver;
      setNotice(tr(
        `Доступна версия ${ver}. Файл → Обновить приложение или Настройки → Обновления.`,
        `Version ${ver} is available. File → Update application, or Settings → Updates.`,
      ));
    });
    const offDownloaded = api.onUpdateDownloaded?.((info: { version?: string }) => {
      const ver = String(info?.version || '').trim();
      setNotice(tr(
        ver ? `Обновление ${ver} загружено. Установите в Настройки → Обновления.` : 'Обновление загружено. Установите в Настройки → Обновления.',
        ver ? `Update ${ver} downloaded. Install from Settings → Updates.` : 'Update downloaded. Install from Settings → Updates.',
      ));
    });
    return () => {
      try { offAvail?.(); } catch { /* ignore */ }
      try { offDownloaded?.(); } catch { /* ignore */ }
    };
  }, [setNotice, tr]);

  async function loadWorkspaceState() {
    try {
      const favRaw = await (window as any).api.getSetting('workspace.favorites', '[]');
      const recentRaw = await (window as any).api.getSetting('workspace.recent', '["dashboard"]');
      const tabsRaw = await (window as any).api.getSetting('workspace.tabs', '[]');
      const activeRaw = await (window as any).api.getSetting('workspace.activeTab', 'dashboard');
      try { setFavorites(JSON.parse(favRaw || '[]')); } catch { setFavorites([]); }
      try { setRecent(JSON.parse(recentRaw || '["dashboard"]')); } catch { setRecent(['dashboard']); }
      try {
        const savedTabs = JSON.parse(tabsRaw || '[]') as Page[];
        if (Array.isArray(savedTabs) && savedTabs.length) {
          const nextTabs = savedTabs
            .filter((page) => (PAGE_TITLES[page] || isCustomFormPage(page)) && canOpenPage(session, page))
            .map((page) => makeTab(page, undefined, t));
          if (nextTabs.length) {
            setTabs(nextTabs);
            const activeCandidate = (PAGE_TITLES[activeRaw as Page] || isCustomFormPage(String(activeRaw)))
              && canOpenPage(session, activeRaw as Page)
              ? activeRaw
              : nextTabs[0].id;
            setActiveTabId(String(activeCandidate));
          } else {
            setTabs([makeTab('dashboard', undefined, t)]);
            setActiveTabId('dashboard');
          }
        }
      } catch {  }
    } catch {  }
  }

  useEffect(() => {
    (window as any).api.getSetting('theme', 'dark').then((value: string) => {
      const next = normalizeThemeId(THEME_ALIASES[value] || value);
      setTheme(next);
      if (next !== value) (window as any).api.setSetting('theme', next);
    });
  }, []);

  useEffect(() => {
    if (!session) return;
    // Detached window must keep its single section — do not restore main workspace tabs.
    if (isDetached) return;
    void loadWorkspaceState();
  }, [session?.organization?.id, isDetached]);

  useEffect(() => {
    const apply = () => setResolvedTheme(resolveTheme(theme));
    apply();
    if (theme !== 'auto') return undefined;
    const mq = window.matchMedia?.('(prefers-color-scheme: dark)');
    if (!mq) return undefined;
    const onChange = () => apply();
    mq.addEventListener?.('change', onChange);
    return () => mq.removeEventListener?.('change', onChange);
  }, [theme]);

  useEffect(() => {
    document.documentElement.dataset.theme = resolvedTheme;
    document.title = session ? t('appTitle') : tr('Вход', 'Sign in');
    (window as any).api.setTitleBarTheme?.(resolvedTheme).catch(() => {});
  }, [resolvedTheme, t, tr, session]);

  useEffect(() => {
    function onThemeEvent(event: Event) {
      const next = normalizeThemeId(String((event as CustomEvent).detail || ''));
      if (ALLOWED_THEMES.has(next)) setTheme(next);
    }
    window.addEventListener('metrika:theme', onThemeEvent as EventListener);
    const off = (window as any).api.onSettingsChanged?.((payload: { key: string; value: string }) => {
      if (payload?.key !== 'theme') return;
      const mapped = normalizeThemeId(THEME_ALIASES[payload.value] || payload.value);
      if (ALLOWED_THEMES.has(mapped)) setTheme(mapped);
    });
    return () => {
      window.removeEventListener('metrika:theme', onThemeEvent as EventListener);
      try { off?.(); } catch {  }
    };
  }, []);

  async function undoLastMovement() {
    try {
      await (window as any).api.undoLastTransaction();
      setNotice(t('menuUndoLast') + ' — OK');
      refresh();
    } catch (error: any) {
      setNotice(error?.message || tr('Не удалось отменить движение', 'Could not undo movement'));
    }
  }

  const runProcedure = useCallback((proc: ProcedureHit) => {
    pushRecentProcedure(session?.organization?.id, proc.id);
    if (proc.action === 'undo') {
      void undoLastMovement();
      return;
    }
    if (proc.page) {
      if (session && !canOpenPage(session, proc.page)) {
        setNotice(tr('Недостаточно прав для этой процедуры', 'Insufficient permissions for this procedure'));
        return;
      }
      if (proc.inventoryTab) setInventoryFocus(proc.inventoryTab);
      if (proc.stockKind) setInventoryStockKind(proc.stockKind);
      openPage(proc.page);
      setNotice(`${tr('Процедура', 'Procedure')}: ${proc.name}`);
    }
  }, [session, openPage, t, tr]);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (!session) return;
        setPaletteOpen((open) => !open);
      }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [session]);

  useEffect(() => {
    if (!session) return;
    const timer = window.setTimeout(() => {
      (window as any).api.setSetting('workspace.favorites', JSON.stringify(favorites));
    }, 400);
    return () => window.clearTimeout(timer);
  }, [favorites, session?.organization?.id]);
  useEffect(() => {
    if (!session) return;
    const timer = window.setTimeout(() => {
      (window as any).api.setSetting('workspace.recent', JSON.stringify(recent));
    }, 400);
    return () => window.clearTimeout(timer);
  }, [recent, session?.organization?.id]);
  useEffect(() => {
    if (!session) return;
    const timer = window.setTimeout(() => {
      (window as any).api.setSetting('workspace.tabs', JSON.stringify(tabs.map((tab) => tab.page)));
      (window as any).api.setSetting('workspace.activeTab', activeTabId);
    }, 400);
    return () => window.clearTimeout(timer);
  }, [tabs, activeTabId, session?.organization?.id]);

  async function openItem(ref: { id?: number; barcode?: string } | string) {
    try {
      if (typeof ref === 'string') {
        const code = String(ref || '').trim();
        const item = code ? await (window as any).api.findItemByBarcode(code) : null;
        setItemDialog(item ? { item } : { barcode: code || undefined });
        return;
      }
      if (ref.id) {
        const item = await (window as any).api.getItemById(ref.id);
        if (item) { setItemDialog({ item }); return; }
      }
      if (ref.barcode) {
        const code = String(ref.barcode || '').trim();
        const item = code ? await (window as any).api.findItemByBarcode(code) : null;
        setItemDialog(item ? { item } : { barcode: code || undefined });
      }
    } catch (error: any) {
      setNotice(error?.message || tr('Не удалось открыть товар', 'Could not open item'));
    }
  }

  function toggleFavorite(pageId: Page) {
    setFavorites((current) => current.includes(pageId) ? current.filter((entry) => entry !== pageId) : [...current, pageId]);
  }

  async function logoutToLauncher() {
    try { await (window as any).api.closeSession(); } catch {  }
    setSession(null);
    setTabs([makeTab('dashboard', undefined, t)]);
    setActiveTabId('dashboard');
    setFavorites([]);
    setRecent(['dashboard']);
    setItemDialog(null);
    setConsoleOpen(false);
  }

  function clearRecentPages() {
    setRecent([page]);
    (window as any).api.setSetting('workspace.recent', JSON.stringify([page]));
    setNotice(tr('Недавние очищены', 'Recent cleared'));
  }

  if (!session) {
    return (
      <div className="app-shell launcher-only">
        <div className="title-bar">
          <div className="title-bar-title">{tr('Вход', 'Sign in')}</div>
          <div className="title-bar-drag"></div>
        </div>
        <LauncherPage onOpened={(next, opts) => {
          setSession(next);
          notifyCurrencyChanged();
          const start = opts?.startPage && opts.startPage !== 'dashboard' ? opts.startPage : 'dashboard';
          setTabs([makeTab(start, undefined, t)]);
          setActiveTabId(start);
          setFavorites([]);
          setRecent([start]);
          if (opts?.settingsSection) {
            try { sessionStorage.setItem('metrika.settings.section', opts.settingsSection); } catch {  }
          }
          refresh();
          void loadWorkspaceState();
        }} />
      </div>
    );
  }

  const sessionLabel = fullName(session.user);

  if (isOperator(session)) {
    return (
      <div className="app-shell operator-app">
        <div className="title-bar">
          <div className="title-bar-title">{t('appTitle')}</div>
          <div className="title-bar-drag"></div>
          <NotificationCenter
            items={notifications}
            open={notifOpen}
            onOpenChange={setNotifOpen}
            onClear={clearNotifications}
            onMarkRead={markNotificationsRead}
          />
          <AccountMenu
            label={sessionLabel}
            subtitle={session.organization?.name}
            onOpenCabinet={() => setOperatorCabinet(true)}
            onOpenPage={() => setOperatorCabinet(true)}
            onSwitchAccount={() => { void logoutToLauncher(); }}
            onExit={() => { (window as any).api.quitApp?.(); }}
          />
        </div>
        <main className="main">
          {operatorCabinet ? (
            <CabinetPage
              session={session}
              refreshToken={refreshFor('cabinet')}
              onNotice={setNotice}
              onSession={setSession}
              onChanged={refresh}
            />
          ) : (
            <OperatorShell
              session={session}
              onLogout={() => { void logoutToLauncher(); }}
              onNotice={setNotice}
              onOpenItem={(ref) => { void openItem(ref); }}
            />
          )}
          {operatorCabinet && (
            <div style={{ padding: '0 16px 16px' }}>
              <button type="button" className="btn btn-secondary" onClick={() => setOperatorCabinet(false)}>{tr('← К операциям', '← Back to operations')}</button>
            </div>
          )}
          {itemDialog && (
            <ItemDialog
              item={itemDialog.item}
              barcode={itemDialog.barcode}
              receipt={itemDialog.receipt}
              canEdit={can(session, 'items_edit')}
              onClose={() => setItemDialog(null)}
              onNotice={setNotice}
              onChanged={refresh}
              onSaved={() => { setItemDialog(null); setNotice(tr('Изменения сохранены', 'Changes saved')); refresh(); }}
            />
          )}
        </main>
        {notice && <div className="toast">{notice}</div>}
      </div>
    );
  }

  return (
    <div className={`app-shell${isUser(session) ? ' user-arm-app' : ''}`}>
      <div className="title-bar">
        {!isDetached && (
          <button type="button" className="nav-toggle" onClick={() => setNavOpen((value) => !value)} aria-label={tr('Меню разделов', 'Section menu')}>☰</button>
        )}
        <div className="title-bar-title">{t('appTitle')}</div>
        {!isDetached && (
          <AppMenu
            onOpenPage={openPage}
            onNotice={setNotice}
            onReload={refresh}
            onNewItem={() => { if (!can(session, 'items_create')) { setNotice(`${tr('Недостаточно прав', 'Insufficient permissions')}: items_create`); return; } setItemDialog({}); }}
            onUndo={() => { void undoLastMovement(); }}
            onImportCsv={() => { if (!can(session, 'items_edit')) { setNotice(`${tr('Недостаточно прав', 'Insufficient permissions')}: items_edit`); return; } setImportTrigger((value) => value + 1); }}
            onAbout={() => setAboutOpen(true)}
            onToggleConsole={() => { if (!can(session, 'console')) { setNotice(`${tr('Недостаточно прав', 'Insufficient permissions')}: console`); return; } setConsoleOpen((value) => !value); }}
            onLogout={() => { void logoutToLauncher(); }}
          />
        )}
        <div className="title-bar-drag"></div>
        <NotificationCenter
          items={notifications}
          open={notifOpen}
          onOpenChange={setNotifOpen}
          onClear={clearNotifications}
          onMarkRead={markNotificationsRead}
        />
        <AccountMenu
          label={sessionLabel}
          subtitle={session.organization?.name}
          onOpenCabinet={() => openPage('cabinet')}
          onOpenPage={openPage}
          onSwitchAccount={() => { void logoutToLauncher(); }}
          onExit={() => { (window as any).api.quitApp?.(); }}
        />
      </div>
      <WorkspaceChrome
        tabs={tabs}
        activeTabId={activeTabId}
        detached={isDetached}
        onActivate={(tabId) => {
          setActiveTabId(tabId);
          if (splitPage && tabId === splitPage) setSplitPage(null);
        }}
        onClose={(tabId) => {
          if (isDetached) {
            window.close();
            return;
          }
          if (splitPage === tabId) setSplitPage(null);
          closeTab(tabId);
        }}
        onCloseOthers={isDetached ? undefined : closeOtherTabs}
        onCloseAll={isDetached ? undefined : closeAllTabs}
        onCloseToRight={isDetached ? undefined : closeTabsToRight}
        onCloseToLeft={isDetached ? undefined : closeTabsToLeft}
        onDetachTab={isDetached ? undefined : detachTab}
        onReorderTabs={isDetached ? undefined : reorderTabs}
        onOpenPage={openPage}
        favorites={favorites}
        recent={recent}
        onToggleFavorite={toggleFavorite}
        onSearchSelect={(item) => openItem({ id: item.id, barcode: item.barcode })}
        onSearchProcedure={runProcedure}
        onClearRecent={clearRecentPages}
        splitPage={isDetached ? null : splitPage}
        onPickSplit={isDetached ? undefined : (next) => openPage(next, { split: true })}
        onClearSplit={isDetached ? undefined : () => setSplitPage(null)}
      />
      <div className={`app ${isDarkResolved(resolvedTheme) ? 'dark' : ''}${isDetached ? ' is-detached' : ''}`}>
        {!isDetached && (
          <Sidebar page={page} onChange={openPage} open={navOpen} onClose={() => setNavOpen(false)} session={session} />
        )}
        <main
          className={`main${splitPage ? ' is-split' : ''}`}
          style={splitPage ? ({ ['--split-ratio' as string]: String(splitRatio) } as any) : undefined}
        >
          {splitPage && (
            <div
              className="main-split-resizer"
              role="separator"
              aria-orientation="vertical"
              title={tr('Тяните, чтобы изменить ширину', 'Drag to resize')}
              onMouseDown={(event) => {
                event.preventDefault();
                const startX = event.clientX;
                const start = splitRatio;
                const onMove = (ev: MouseEvent) => {
                  const root = (event.target as HTMLElement).closest('main.main') as HTMLElement | null;
                  const width = root?.clientWidth || 1;
                  const next = Math.min(0.75, Math.max(0.25, start + (ev.clientX - startX) / width));
                  setSplitRatio(next);
                };
                const onUp = () => {
                  window.removeEventListener('mousemove', onMove);
                  window.removeEventListener('mouseup', onUp);
                };
                window.addEventListener('mousemove', onMove);
                window.addEventListener('mouseup', onUp);
              }}
            />
          )}
          <ScannerPanel
            page={page}
            visible={scannerPages.has(page)}
            forcedMode={forcedScanMode}
            onScan={handleScan}
            pairStatus={pairStatus}
            activeHint={page === 'inventory' && !inventorySessionId ? tr('Свободное сканирование для быстрой инвентаризации', 'Free scan for quick stocktake') : page === 'tsd' ? (taskId ? tr('Сканируйте компоненты задания', 'Scan task components') : tr('Сначала выберите задание терминала', 'Select a terminal task first')) : ''}
          />
          {batchCart.length > 0 && <BatchCart items={batchCart} onChange={setBatchCart} onApplied={() => { setBatchCart([]); setNotice(tr('Пакетный расход применен', 'Batch issue applied')); refresh(); }} />}

          {openPages.has('dashboard') && (
            <PagePane active={page === 'dashboard' || splitPage === 'dashboard'} splitRole={paneRole('dashboard', page, splitPage)} pageId="dashboard">
{isUser(session) ? (
                <UserHome
                  session={session}
                  refreshToken={refreshFor('dashboard')}
                  onOpenPage={openPage}
                  onOpenItem={(code) => openItem(code)}
                  onNotice={setNotice}
                  onRunProcedure={runProcedure}
                />
              ) : (
                <Dashboard
                  refreshToken={refreshFor('dashboard')}
                  session={session}
                  onCreate={() => {
                    if (!can(session, 'items_create')) { setNotice(`${tr('Недостаточно прав', 'Insufficient permissions')}: items_create`); return; }
                    openPage('items');
                    setItemDialog({});
                  }}
                  onOpenItem={(code) => openItem(code)}
                  onOpenPage={(p, opts) => openPage(p as Page, opts)}
                  onNotice={setNotice}
                />
              )}
            
            </PagePane>
          )}
          {openPages.has('items') && (
            <PagePane active={page === 'items' || splitPage === 'items'} splitRole={paneRole('items', page, splitPage)} pageId="items">
<ItemsTable refreshToken={refreshFor('items')} importTrigger={importTrigger} session={session} onCreate={() => { if (!can(session, 'items_create')) { setNotice(`${tr('Недостаточно прав', 'Insufficient permissions')}: items_create`); return; } setItemDialog({}); }} onEdit={(item) => openItem({ id: item.id, barcode: item.barcode })} onImported={(message) => { setNotice(message); refresh(); }} />
            
            </PagePane>
          )}
          {openPages.has('categories') && (
            <PagePane active={page === 'categories' || splitPage === 'categories'} splitRole={paneRole('categories', page, splitPage)} pageId="categories">
<CategoriesPage refreshToken={refreshFor('categories')} onChanged={refresh} />
            
            </PagePane>
          )}
          {openPages.has('units') && (
            <PagePane active={page === 'units' || splitPage === 'units'} splitRole={paneRole('units', page, splitPage)} pageId="units">
<UnitsPage refreshToken={refreshFor('units')} onChanged={refresh} />
            
            </PagePane>
          )}
          {openPages.has('replenishment') && (
            <PagePane active={page === 'replenishment' || splitPage === 'replenishment'} splitRole={paneRole('replenishment', page, splitPage)} pageId="replenishment">
<ReplenishmentPage refreshToken={refreshFor('replenishment')} onNotice={setNotice} onOpenItem={(code) => openItem(code)} onChanged={refresh} />
            
            </PagePane>
          )}
          {openPages.has('purchases') && (
            <PagePane active={page === 'purchases' || splitPage === 'purchases'} splitRole={paneRole('purchases', page, splitPage)} pageId="purchases">
<PurchasesPage
                refreshToken={refreshFor('purchases')}
                onChanged={refresh}
                onNotice={setNotice}
                focusOrderId={purchaseFocusId}
                onFocusConsumed={() => setPurchaseFocusId(null)}
              />
            
            </PagePane>
          )}
          {openPages.has('locations') && (
            <PagePane active={page === 'locations' || splitPage === 'locations'} splitRole={paneRole('locations', page, splitPage)} pageId="locations">
<LocationsPage refreshToken={refreshFor('locations')} onOpen={(location) => setLocationContents(location)} onChanged={refresh} />
            
            </PagePane>
          )}
          {openPages.has('inventory') && (
            <PagePane active={page === 'inventory' || splitPage === 'inventory'} splitRole={paneRole('inventory', page, splitPage)} pageId="inventory">
<InventoryPage
                refreshToken={refreshFor('inventory')}
                sessionId={inventorySessionId}
                onSession={setInventorySessionId}
                onChanged={refresh}
                onOpenItem={(code) => openItem(code)}
                stocktakeCart={stocktakeCart}
                onStocktakeChange={setStocktakeCart}
                onNotice={setNotice}
                focusTab={inventoryFocus}
                launchStockKind={inventoryStockKind}
                onFocusConsumed={() => { setInventoryFocus(null); setInventoryStockKind(null); }}
                accentedOps={!isAdmin(session)}
              />
            
            </PagePane>
          )}
          {openPages.has('projects') && (
            <PagePane active={page === 'projects' || splitPage === 'projects'} splitRole={paneRole('projects', page, splitPage)} pageId="projects">
<ProjectsPage
                refreshToken={refreshFor('projects')}
                onChanged={refresh}
                focusProjectId={projectFocusId}
                onFocusConsumed={() => setProjectFocusId(null)}
              />
            
            </PagePane>
          )}
          {openPages.has('reserves') && (
            <PagePane active={page === 'reserves' || splitPage === 'reserves'} splitRole={paneRole('reserves', page, splitPage)} pageId="reserves">
<ReservesPage
                refreshToken={refreshFor('reserves')}
                onNotice={setNotice}
                onChanged={refresh}
                onOpenPage={(p) => openPage(p)}
              />
            
            </PagePane>
          )}
          {openPages.has('tsd') && (
            <PagePane active={page === 'tsd' || splitPage === 'tsd'} splitRole={paneRole('tsd', page, splitPage)} pageId="tsd">
<TsdPage refreshToken={refreshFor('tsd')} taskId={taskId} onTask={setTaskId} />
            
            </PagePane>
          )}
          {openPages.has('abc') && (
            <PagePane active={page === 'abc' || splitPage === 'abc'} splitRole={paneRole('abc', page, splitPage)} pageId="abc">
<AbcPage refreshToken={refreshFor('abc')} onOpenItem={(code) => openItem(code)} />
            
            </PagePane>
          )}
          {openPages.has('templates') && (
            <PagePane active={page === 'templates' || splitPage === 'templates'} splitRole={paneRole('templates', page, splitPage)} pageId="templates">
<TemplatesPage refreshToken={refreshFor('templates')} />
            
            </PagePane>
          )}
          {openPages.has('quality') && (
            <PagePane active={page === 'quality' || splitPage === 'quality'} splitRole={paneRole('quality', page, splitPage)} pageId="quality">
<QualityPage refreshToken={refreshFor('quality')} onOpenItem={(ref) => openItem(ref)} onChanged={refresh} onNotice={setNotice} />
            
            </PagePane>
          )}
          {openPages.has('documents') && (
            <PagePane active={page === 'documents' || splitPage === 'documents'} splitRole={paneRole('documents', page, splitPage)} pageId="documents">
<DocumentsPage
                refreshToken={refreshFor('documents')}
                onNotice={setNotice}
                onOpenPage={(next, opts) => {
                  if (next === 'purchases' && opts?.focusId != null) setPurchaseFocusId(Number(opts.focusId));
                  if (next === 'projects' && opts?.focusId != null) setProjectFocusId(Number(opts.focusId));
                  if (next === 'inventory' && opts?.focusId != null) setInventoryFocus('ops');
                  openPage(next);
                }}
              />
            
            </PagePane>
          )}
          {openPages.has('organizations') && (
            <PagePane active={page === 'organizations' || splitPage === 'organizations'} splitRole={paneRole('organizations', page, splitPage)} pageId="organizations">
<OrganizationsPage refreshToken={refreshFor('organizations')} onNotice={setNotice} onChanged={refresh} />
            
            </PagePane>
          )}
          {openPages.has('cabinet') && (
            <PagePane active={page === 'cabinet' || splitPage === 'cabinet'} splitRole={paneRole('cabinet', page, splitPage)} pageId="cabinet">
<CabinetPage
                session={session}
                refreshToken={refreshFor('cabinet')}
                onNotice={setNotice}
                onSession={setSession}
                onChanged={refresh}
              />
            
            </PagePane>
          )}
          {openPages.has('employees') && (
            <PagePane active={page === 'employees' || splitPage === 'employees'} splitRole={paneRole('employees', page, splitPage)} pageId="employees">
<EmployeesPage refreshToken={refreshFor('employees')} onNotice={setNotice} onChanged={refresh} session={session} />
            
            </PagePane>
          )}
          {openPages.has('parties') && (
            <PagePane active={page === 'parties' || splitPage === 'parties'} splitRole={paneRole('parties', page, splitPage)} pageId="parties">
<PartiesPage refreshToken={refreshFor('parties')} onNotice={setNotice} onChanged={refresh} session={session} />
            
            </PagePane>
          )}
          {openPages.has('edo') && (
            <PagePane active={page === 'edo' || splitPage === 'edo'} splitRole={paneRole('edo', page, splitPage)} pageId="edo">
<EdoPage refreshToken={refreshFor('edo')} onNotice={setNotice} onChanged={refresh} session={session} />
            
            </PagePane>
          )}
          {openPages.has('company') && (
            <PagePane active={page === 'company' || splitPage === 'company'} splitRole={paneRole('company', page, splitPage)} pageId="company">
<CompanyUnfPage refreshToken={refreshFor('company')} onNotice={setNotice} onChanged={refresh} />
            
            </PagePane>
          )}
          {openPages.has('assets') && (
            <PagePane active={page === 'assets' || splitPage === 'assets'} splitRole={paneRole('assets', page, splitPage)} pageId="assets">
<AssetsPage refreshToken={refreshFor('assets')} onNotice={setNotice} onChanged={refresh} />
            
            </PagePane>
          )}
          {openPages.has('audit') && (
            <PagePane active={page === 'audit' || splitPage === 'audit'} splitRole={paneRole('audit', page, splitPage)} pageId="audit">
<AuditPage refreshToken={refreshFor('audit')} onNotice={setNotice} />
            
            </PagePane>
          )}
          {Array.from(openPages).filter((p) => String(p).startsWith('mep_')).map((mepPage) => {
            const parsed = parseMepPageId(String(mepPage));
            if (!parsed) return null;
            const tab = tabs.find((row) => row.page === mepPage);
            return (
              <PagePane
                key={mepPage}
                active={page === mepPage || splitPage === mepPage}
                splitRole={paneRole(mepPage as Page, page, splitPage)}
                pageId={String(mepPage)}
              >
                <PluginUiPage
                  pluginId={parsed.pluginId}
                  uiId={parsed.uiId}
                  title={tab?.title}
                  onNotice={setNotice}
                  onOpenWindow={() => {
                    const tabRow = tabs.find((row) => row.page === mepPage);
                    if (tabRow) void detachTab(tabRow.id);
                    else void (window as any).api.openPluginUi?.(parsed.pluginId, parsed.uiId);
                  }}
                />
              </PagePane>
            );
          })}

          {openPages.has('settings') && (
            <PagePane active={page === 'settings' || splitPage === 'settings'} splitRole={paneRole('settings', page, splitPage)} pageId="settings">
              <SettingsPage
                theme={theme}
                onTheme={setTheme}
                onNotice={setNotice}
                onReload={refresh}
                focusSection={settingsFocusSection}
                onFocusSectionConsumed={() => setSettingsFocusSection(null)}
              />
            
            </PagePane>
          )}
          {openPages.has('history') && (
            <PagePane active={page === 'history' || splitPage === 'history'} splitRole={paneRole('history', page, splitPage)} pageId="history">
<HistoryPage
                refreshToken={refreshFor('history')}
                onOpenItem={(code) => openItem(code)}
                onChanged={refresh}
                initialType={historyFocusType}
                onInitialTypeConsumed={() => setHistoryFocusType(null)}
              />
            
            </PagePane>
          )}
          {openPages.has('info') && (
            <PagePane active={page === 'info' || splitPage === 'info'} splitRole={paneRole('info', page, splitPage)} pageId="info">
<InfoPage session={session} refreshToken={refreshFor('info')} onOpenPage={(p) => openPage(p as Page)} onRunProcedure={runProcedure} />
            
            </PagePane>
          )}
          {[...openPages].filter((p) => isCustomFormPage(p)).map((customPage) => (
            <PagePane
              key={customPage}
              active={page === customPage || splitPage === customPage}
              splitRole={paneRole(customPage as Page, page, splitPage)}
            >
              <CustomFormPage
                formCode={customFormCodeFromPage(customPage)}
                refreshToken={refreshFor(customPage as Page)}
                onNotice={setNotice}
              />
            </PagePane>
          ))}
        </main>
      </div>
      <ConsoleDock
        open={consoleOpen}
        height={consoleHeight}
        onHeight={setConsoleHeight}
        onClose={() => setConsoleOpen(false)}
        onNotice={setNotice}
        onOpenPage={(next) => openPage(next as Page)}
        onReload={refresh}
        appErrors={appErrors}
        onClearAppErrors={() => setAppErrors([])}
      />
      {notice && <div className="toast" role="status">{notice}</div>}
      {aboutOpen && (
        <FloatingWidget title={t('about')} open onClose={() => setAboutOpen(false)} width={560} zIndex={1800}>
          <div className="about-modal" style={{ padding: 0, border: 0, boxShadow: 'none' }}>
            <div className="section-label">{tr('Складской учёт для Windows', 'Warehouse inventory for Windows')}</div>
            <h2 style={{ marginTop: 4 }}>Metrika</h2>
            <p>
              {tr(
                'Настольная программа склада: номенклатура, адреса хранения, сканер, приход и расход, ревизия, сборка, закупки и аналитика. Данные организации хранятся локально.',
                'Desktop warehouse app: catalog, bin addresses, scanner, receipt and issue, stocktake, assembly, purchasing and analytics. Organization data stays local.',
              )}
            </p>
            <div className="about-grid">
              <div><span>{tr('Продукт', 'Product')}</span><strong>Metrika</strong></div>
              <div><span>{tr('Версия сборки', 'Build version')}</span><strong className="mono">{bundledAppVersion()}</strong></div>
              <div><span>{tr('Канал', 'Channel')}</span><strong className="mono">{bundledShortVersion()}</strong></div>
              <div><span>{tr('Редакция', 'Edition')}</span><strong>{locale === 'en' ? 'Home' : 'Домашняя'}</strong></div>
              <div><span>{tr('Платформа', 'Platform')}</span><strong>Windows 10 / 11 (x64)</strong></div>
              <div><span>{tr('Движок склада', 'Stock engine')}</span><strong>Rust + Electron</strong></div>
              <div><span>{tr('Данные', 'Data')}</span><strong className="mono">%APPDATA%\metrika\</strong></div>
              <div><span>{tr('Лицензия поставки', 'Distribution')}</span><strong>GitHub Releases</strong></div>
            </div>
            <p className="subtext" style={{ marginTop: 4 }}>
              {tr(
                'Репозиторий и заметки к версиям — на GitHub. Обновление: Настройки → Обновления.',
                'Repository and release notes are on GitHub. Updates: Settings → Updates.',
              )}
            </p>
            <div className="modal-actions" style={{ justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => { void (window as any).api.openExternal?.('https://github.com/krwg/metrika'); }}
              >
                {tr('Репозиторий', 'Repository')}
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => { void (window as any).api.openExternal?.('https://github.com/krwg/metrika/releases'); }}
              >
                {tr('Релизы', 'Releases')}
              </button>
              <button type="button" className="btn btn-primary" onClick={() => setAboutOpen(false)}>{t('close')}</button>
            </div>
          </div>
        </FloatingWidget>
      )}
      {itemDialog && <ItemDialog item={itemDialog.item} barcode={itemDialog.barcode} receipt={itemDialog.receipt} canEdit={can(session, 'items_edit')} onClose={() => setItemDialog(null)} onNotice={setNotice} onChanged={refresh} onSaved={() => { setItemDialog(null); setNotice(tr('Изменения сохранены', 'Changes saved')); refresh(); }} />}
      <CommandPalette
        open={paletteOpen && !!session}
        session={session}
        onClose={() => setPaletteOpen(false)}
        onRunProcedure={runProcedure}
        onOpenItem={(item) => openItem({ id: item.id, barcode: item.barcode })}
        onOpenPage={openPage}
      />
      {locationDialog && <LocationDialog location={locationDialog} onClose={() => setLocationDialog(null)} onSaved={() => { setLocationDialog(null); setNotice(tr('Ячейка обновлена', 'Bin updated')); refresh(); }} />}
      {locationContents && (
        <LocationContentsDialog
          location={locationContents}
          onClose={() => setLocationContents(null)}
          onCleared={() => { setLocationContents(null); setNotice(tr('Ячейка очищена', 'Bin cleared')); refresh(); }}
          onStartRevision={async () => {
            try {
              const result = await (window as any).api.startInventory(locationContents.id);
              setInventorySessionId(result.id);
              setLocationContents(null);
              openPage('inventory');
              setNotice(`${tr('Ревизия ячейки', 'Bin stocktake')} «${locationContents.name}» ${tr('начата', 'started')}`);
            } catch (startError: any) {
              setNotice(startError?.message || tr('Не удалось начать ревизию', 'Could not start stocktake'));
            }
          }}
        />
      )}
    </div>
  );
}
