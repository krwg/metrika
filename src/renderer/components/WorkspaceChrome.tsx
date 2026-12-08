import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { pageTitle, useI18n } from '../i18n';
import { getWindowsVersion, listWindows, subscribeWindows } from '../windowRegistry';
import { unifiedSearch, type ProcedureHit, type SearchHit } from '../procedureCatalog';
import ContextMenu, { type ContextMenuItem } from './ContextMenu';

export type KnownPage =
  | 'dashboard' | 'items' | 'categories' | 'units' | 'replenishment' | 'purchases' | 'locations'
  | 'inventory' | 'projects' | 'reserves' | 'tsd' | 'abc' | 'templates' | 'history' | 'info' | 'settings' | 'quality'
  | 'console' | 'organizations' | 'documents' | 'audit' | 'config'
  | 'cabinet' | 'employees' | 'edo' | 'company' | 'assets' | 'parties';

export type Page = KnownPage | (string & {});

export const PAGE_TITLES: Record<string, string> = {
  dashboard: 'Overview',
  items: 'Items',
  categories: 'Categories',
  units: 'Units',
  replenishment: 'Replenishment',
  purchases: 'Purchases',
  locations: 'Storage',
  inventory: 'Stocktake',
  projects: 'Projects',
  reserves: 'Reserves',
  tsd: 'Data terminal',
  abc: 'Analytics',
  templates: 'Templates',
  history: 'History',
  info: 'Information',
  settings: 'Settings',
  quality: 'Quality',
  console: 'Command line',
  organizations: 'Organization',
  documents: 'Document journal',
  audit: 'Activity log',
  config: 'Editor',
  cabinet: 'Personal cabinet',
  employees: 'Employees',
  edo: 'EDI',
  company: 'Company',
  assets: 'Assets / FA',
  parties: 'Parties',
};

export function resolvePageTitle(page: string, customLabels?: Record<string, string>, tFn?: (key: string) => string) {
  if (customLabels?.[page]) return customLabels[page];
  if (PAGE_TITLES[page]) return tFn ? pageTitle(page, tFn) : PAGE_TITLES[page];
  if (page.startsWith('custom_')) return customLabels?.[page] || page.replace(/^custom_/, 'Form ');
  if (page.startsWith('mep_')) {
    const rest = page.slice(4);
    const idx = rest.lastIndexOf('_');
    const pluginId = idx > 0 ? rest.slice(0, idx) : rest;
    const pretty = String(pluginId || '')
      .split(/[-_]/g)
      .filter(Boolean)
      .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
      .join('-');
    return customLabels?.[page] || pretty || pluginId || page;
  }
  return page;
}

export type WorkspaceTab = { id: string; page: Page; title: string };

type Props = {
  tabs: WorkspaceTab[];
  activeTabId: string;
  onActivate: (tabId: string) => void;
  onClose: (tabId: string) => void;
  onCloseOthers?: (tabId: string) => void;
  onCloseAll?: () => void;
  onCloseToRight?: (tabId: string) => void;
  onCloseToLeft?: (tabId: string) => void;
  onDetachTab?: (tabId: string) => void;
  onReorderTabs?: (fromId: string, toId: string) => void;
  onOpenPage: (page: Page) => void;
  favorites: Page[];
  recent: Page[];
  onToggleFavorite: (page: Page) => void;
  onSearchSelect: (item: any) => void;
  onSearchProcedure?: (proc: ProcedureHit) => void;
  onClearRecent?: () => void;
  splitPage?: Page | null;
  onPickSplit?: (page: Page) => void;
  onClearSplit?: () => void;

  detached?: boolean;
};

type CtxState = { x: number; y: number; kind: 'tab' | 'strip' | 'split'; tabId?: string } | null;

export default function WorkspaceChrome({
  tabs,
  activeTabId,
  onActivate,
  onClose,
  onCloseOthers,
  onCloseAll,
  onCloseToRight,
  onCloseToLeft,
  onDetachTab,
  onReorderTabs,
  onOpenPage,
  favorites,
  recent,
  onToggleFavorite,
  onSearchSelect,
  onSearchProcedure,
  onClearRecent,
  splitPage = null,
  onPickSplit,
  onClearSplit,
  detached = false,
}: Props) {
  const { t, locale } = useI18n();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchHit[]>([]);
  const [menu, setMenu] = useState<'none' | 'recent' | 'favorites' | 'search' | 'split'>('none');
  const [ctx, setCtx] = useState<CtxState>(null);
  const windowsVersion = useSyncExternalStore(subscribeWindows, getWindowsVersion, getWindowsVersion);
  const windowTabs = useMemo(() => listWindows(), [windowsVersion]);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const tabsStripRef = useRef<HTMLDivElement | null>(null);
  const dragTabIdRef = useRef<string | null>(null);
  const active = tabs.find((tab) => tab.id === activeTabId);
  const isRu = locale !== 'en';

  useEffect(() => {
    function onDocClick(event: MouseEvent) {
      if (!rootRef.current?.contains(event.target as Node)) setMenu('none');
    }
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  useEffect(() => {
    const value = query.trim();
    if (value.length < 1) {
      setResults([]);
      return;
    }
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      try {
        const hits = await unifiedSearch(value);
        if (cancelled) return;
        setResults(hits);
        setMenu('search');
      } catch {
        if (!cancelled) setResults([]);
      }
    }, 220);
    return () => { cancelled = true; window.clearTimeout(timer); };
  }, [query]);

  const favoriteSet = useMemo(() => new Set(favorites), [favorites]);

  const ctxItems: ContextMenuItem[] = useMemo(() => {
    if (!ctx) return [];
    if (ctx.kind === 'split') {
      const items: ContextMenuItem[] = tabs
        .filter((tab) => tab.id !== activeTabId)
        .map((tab) => ({
          id: `split:${tab.page}`,
          label: isRu ? `Справа: ${pageTitle(tab.page, t)}` : `Right: ${pageTitle(tab.page, t)}`,
        }));
      if (splitPage) {
        items.push({ id: 'sep', label: '', separator: true });
        items.push({ id: 'split-clear', label: isRu ? 'Закрыть разделение' : 'Clear split' });
      }
      return items.length ? items : [{ id: 'noop', label: isRu ? 'Нет других вкладок' : 'No other tabs', disabled: true }];
    }
    if (ctx.kind === 'strip') {
      if (detached) {
        return [
          { id: 'close', label: isRu ? 'Закрыть окно' : 'Close window' },
          { id: 'reload-hint', label: isRu ? 'Обновить данные раздела' : 'Refresh section' },
        ];
      }
      const strip: ContextMenuItem[] = [
        { id: 'close-all', label: isRu ? 'Закрыть все вкладки' : 'Close all tabs', disabled: tabs.length <= 1 },
        { id: 'sep1', label: '', separator: true },
        { id: 'split-menu', label: isRu ? 'Разделить экран' : 'Split screen' },
      ];
      return strip;
    }
    const tabId = ctx.tabId || activeTabId;
    const index = tabs.findIndex((tab) => tab.id === tabId);
    const tab = tabs[index];
    if (detached) {
      return [
        { id: 'close', label: isRu ? 'Закрыть окно' : 'Close window' },
        { id: 'sep1', label: '', separator: true },
        { id: 'reload-hint', label: isRu ? 'Обновить данные раздела' : 'Refresh section' },
      ];
    }
    return [
      { id: 'close', label: isRu ? 'Закрыть' : 'Close', disabled: tabs.length <= 1 },
      { id: 'close-others', label: isRu ? 'Закрыть другие' : 'Close others', disabled: tabs.length <= 1 },
      { id: 'close-all', label: isRu ? 'Закрыть все' : 'Close all', disabled: tabs.length <= 1 },
      { id: 'sep1', label: '', separator: true },
      { id: 'close-left', label: isRu ? 'Закрыть слева' : 'Close to the left', disabled: index <= 0 },
      { id: 'close-right', label: isRu ? 'Закрыть справа' : 'Close to the right', disabled: index < 0 || index >= tabs.length - 1 },
      { id: 'sep2', label: '', separator: true },
      {
        id: 'detach',
        label: isRu ? 'Открыть в отдельном окне' : 'Open in separate window',
        disabled: !tab || !onDetachTab,
      },
      {
        id: 'favorite',
        label: tab && favoriteSet.has(tab.page)
          ? (isRu ? 'Убрать из избранного' : 'Remove favorite')
          : (isRu ? 'В избранное' : 'Add to favorites'),
      },
      {
        id: 'split-with',
        label: isRu ? 'Открыть справа (разделение)' : 'Open on the right (split)',
        disabled: !tab || tab.id === activeTabId,
      },
      { id: 'sep3', label: '', separator: true },
      { id: 'reload-hint', label: isRu ? 'Обновить данные раздела' : 'Refresh section', disabled: false },
    ];
  }, [ctx, tabs, activeTabId, splitPage, favoriteSet, isRu, t, detached, onDetachTab]);

  function runCtx(id: string) {
    const tabId = ctx?.tabId || activeTabId;
    const tab = tabs.find((row) => row.id === tabId);
    if (id.startsWith('split:')) {
      const page = id.slice(6) as Page;
      onPickSplit?.(page);
      return;
    }
    switch (id) {
      case 'close':
        onClose(tabId);
        break;
      case 'close-others':
        onCloseOthers?.(tabId);
        break;
      case 'close-all':
        onCloseAll?.();
        break;
      case 'close-left':
        onCloseToLeft?.(tabId);
        break;
      case 'close-right':
        onCloseToRight?.(tabId);
        break;
      case 'detach':
        onDetachTab?.(tabId);
        break;
      case 'favorite':
        if (tab) onToggleFavorite(tab.page);
        break;
      case 'split-with':
        if (tab) onPickSplit?.(tab.page);
        break;
      case 'split-clear':
        onClearSplit?.();
        break;
      case 'split-menu':
        setMenu('split');
        break;
      case 'reload-hint':
        window.dispatchEvent(new CustomEvent('metrika:refresh-section'));
        break;
      default:
        break;
    }
  }

  return (
    <div className="workspace-chrome" ref={rootRef}>
      <div
        className="workspace-tabs"
        ref={tabsStripRef}
        role="tablist"
        aria-label={isRu ? 'Открытые разделы и окна' : 'Open sections'}
        onContextMenu={(event) => {
          if ((event.target as HTMLElement).closest('.workspace-tab')) return;
          event.preventDefault();
          setCtx({ x: event.clientX, y: event.clientY, kind: 'strip' });
        }}
        onDragOver={(event) => {
          if ([...event.dataTransfer.types].includes('application/x-metrika-dock-mep')
            || [...event.dataTransfer.types].includes('application/x-metrika-tab')) {
            event.preventDefault();
            event.dataTransfer.dropEffect = 'move';
          }
        }}
        onDrop={(event) => {
          event.preventDefault();
          const mepRaw = event.dataTransfer.getData('application/x-metrika-dock-mep');
          if (mepRaw) {
            const [pluginId, uiId] = mepRaw.split('\t');
            if (pluginId) onOpenPage(`mep_${pluginId}_${uiId || 'main'}` as Page);
            return;
          }
          const fromId = event.dataTransfer.getData('application/x-metrika-tab') || dragTabIdRef.current;
          const target = (event.target as HTMLElement).closest('.workspace-tab') as HTMLElement | null;
          const toId = target?.dataset.tabId;
          if (fromId && toId && fromId !== toId) onReorderTabs?.(fromId, toId);
          dragTabIdRef.current = null;
        }}
      >
        {tabs.map((tab) => (
          <div
            key={tab.id}
            data-tab-id={tab.id}
            className={`workspace-tab ${tab.id === activeTabId ? 'active' : ''}${splitPage === tab.page ? ' is-split-side' : ''}`}
            role="tab"
            aria-selected={tab.id === activeTabId}
            draggable={!detached}
            title={isRu ? 'Перетащите: порядок или в окно' : 'Drag to reorder or detach'}
            onClick={() => onActivate(tab.id)}
            onContextMenu={(event) => {
              event.preventDefault();
              event.stopPropagation();
              setCtx({ x: event.clientX, y: event.clientY, kind: 'tab', tabId: tab.id });
            }}
            onMouseDown={(event) => {
              if (event.button === 1) {
                event.preventDefault();
                onClose(tab.id);
              }
            }}
            onDragStart={(event) => {
              if (detached) return;
              dragTabIdRef.current = tab.id;
              event.dataTransfer.setData('application/x-metrika-tab', tab.id);
              event.dataTransfer.setData('text/plain', String(tab.page));
              event.dataTransfer.effectAllowed = 'move';
            }}
            onDragEnd={(event) => {
              const id = dragTabIdRef.current;
              dragTabIdRef.current = null;
              if (!id || detached || !onDetachTab) return;
              const strip = tabsStripRef.current?.getBoundingClientRect();
              if (!strip) return;
              const outside = event.clientY > strip.bottom + 28
                || event.clientY < strip.top - 40
                || event.clientX < strip.left - 40
                || event.clientX > strip.right + 40;
              if (outside) onDetachTab(id);
            }}
          >
            <span className="workspace-tab-title">{tab.title || resolvePageTitle(tab.page, undefined, t)}</span>
            {tabs.length > 1 && (
              <button
                type="button"
                className="workspace-tab-close"
                title={isRu ? 'Закрыть' : 'Close'}
                onClick={(event) => { event.stopPropagation(); onClose(tab.id); }}
              >
                ×
              </button>
            )}
          </div>
        ))}

        {windowTabs.length > 0 && <span className="workspace-tabs-sep" aria-hidden="true" />}

        {windowTabs.map((win) => (
          <div
            key={win.id}
            className={`workspace-tab workspace-window-tab ${win.minimized ? 'is-hidden' : 'active'}`}
            role="tab"
            title={win.minimized ? `${win.title} (${isRu ? 'скрыто' : 'hidden'})` : win.title}
            onClick={() => (win.minimized ? win.restore() : win.focus())}
            onContextMenu={(event) => {
              event.preventDefault();
              setCtx({
                x: event.clientX,
                y: event.clientY,
                kind: 'strip',
              });
            }}
            onMouseDown={(event) => {
              if (event.button === 1) {
                event.preventDefault();
                win.close();
              }
            }}
          >
            <span className="workspace-tab-title">{win.title}</span>
            {win.minimized && <span className="workspace-tab-badge">{isRu ? 'скрыто' : 'hidden'}</span>}
            <button
              type="button"
              className="workspace-tab-close"
              title={isRu ? 'Закрыть окно' : 'Close window'}
              onClick={(event) => { event.stopPropagation(); win.close(); }}
            >
              ×
            </button>
          </div>
        ))}
      </div>

      <div className="workspace-tools">
        <div className="workspace-search">
          <input
            aria-label={isRu ? 'Глобальный поиск' : 'Global search'}
            placeholder={isRu ? 'Товар, ревизия, расход, списание' : 'Item, stocktake, issue'}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onFocus={() => { if (results.length || query.trim()) setMenu('search'); }}
          />
          {menu === 'search' && (results.length > 0 || query.trim()) && (
            <div className="workspace-menu">
              {results.length === 0 ? (
                <div className="workspace-menu-empty">{isRu ? 'Ничего не найдено' : 'Nothing found'}</div>
              ) : results.map((hit) => (
                <button
                  key={`${hit.kind}-${hit.id}`}
                  type="button"
                  className={`workspace-menu-item ${hit.kind === 'procedure' ? 'is-procedure' : ''}`}
                  onClick={() => {
                    if (hit.kind === 'procedure') {
                      onSearchProcedure?.(hit);
                    } else {
                      onSearchSelect(hit.item);
                      onOpenPage('items');
                    }
                    setQuery('');
                    setResults([]);
                    setMenu('none');
                  }}
                >
                  <strong>
                    {hit.kind === 'procedure' ? <span className="search-hit-badge">{isRu ? 'Процедура' : 'Procedure'}</span> : null}
                    {hit.name}
                  </strong>
                  <span>{hit.hint}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        <button type="button" className={`btn btn-text ${menu === 'recent' ? 'active' : ''}`} onClick={() => setMenu(menu === 'recent' ? 'none' : 'recent')}>
          {t('recent')}
        </button>
        <button type="button" className={`btn btn-text ${menu === 'favorites' ? 'active' : ''}`} onClick={() => setMenu(menu === 'favorites' ? 'none' : 'favorites')}>
          {t('favorites')}
        </button>
        {active && (
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => onToggleFavorite(active.page)}
            title={favoriteSet.has(active.page) ? t('inFavorites') : t('addFavorite')}
          >
            {favoriteSet.has(active.page) ? t('inFavorites') : t('addFavorite')}
          </button>
        )}

        <div className="workspace-split-wrap">
          <button
            type="button"
            className={`btn btn-secondary${splitPage || menu === 'split' ? ' active' : ''}`}
            onClick={() => setMenu(menu === 'split' ? 'none' : 'split')}
            onContextMenu={(event) => {
              event.preventDefault();
              setCtx({ x: event.clientX, y: event.clientY, kind: 'split' });
            }}
            title={splitPage
              ? (isRu ? `Разделение: ${pageTitle(splitPage, t)}` : `Split: ${pageTitle(splitPage, t)}`)
              : (isRu ? 'Разделить экран — выбрать вкладку справа' : 'Split screen — pick right tab')}
          >
            {isRu ? (splitPage ? 'Разделение' : 'Разделить') : (splitPage ? 'Split on' : 'Split')}
          </button>
          {menu === 'split' && (
            <div className="workspace-menu workspace-menu-fixed">
              <div className="workspace-menu-empty">
                {isRu ? 'Какой раздел открыть справа?' : 'Which section on the right?'}
              </div>
              {tabs.filter((tab) => tab.id !== activeTabId).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  className="workspace-menu-item"
                  onClick={() => {
                    onPickSplit?.(tab.page);
                    setMenu('none');
                  }}
                >
                  <strong>{pageTitle(tab.page, t)}</strong>
                </button>
              ))}
              {tabs.filter((tab) => tab.id !== activeTabId).length === 0 && (
                <div className="workspace-menu-empty">
                  {isRu ? 'Откройте ещё одну вкладку, затем разделите экран' : 'Open another tab first'}
                </div>
              )}
              {splitPage && (
                <button
                  type="button"
                  className="workspace-menu-item workspace-menu-clear"
                  onClick={() => { onClearSplit?.(); setMenu('none'); }}
                >
                  <strong>{isRu ? 'Закрыть разделение' : 'Clear split'}</strong>
                </button>
              )}
            </div>
          )}
        </div>

        {splitPage && onClearSplit && (
          <button type="button" className="btn btn-text" onClick={() => onClearSplit()} title={isRu ? 'Закрыть вторую панель' : 'Close split pane'}>
            {isRu ? 'Снять разделение' : 'Clear split'}
          </button>
        )}
        {menu === 'recent' && (
          <div className="workspace-menu workspace-menu-fixed">
            {recent.length === 0 ? <div className="workspace-menu-empty">{isRu ? 'Пока пусто' : 'Empty'}</div> : recent.map((page) => (
              <button key={page} type="button" className="workspace-menu-item" onClick={() => { onOpenPage(page); setMenu('none'); }}>
                <strong>{pageTitle(page, t)}</strong>
              </button>
            ))}
            {recent.length > 0 && onClearRecent && (
              <button type="button" className="workspace-menu-item workspace-menu-clear" onClick={() => { onClearRecent(); setMenu('none'); }}>
                <strong>{isRu ? 'Очистить недавние' : 'Clear recent'}</strong>
              </button>
            )}
          </div>
        )}
        {menu === 'favorites' && (
          <div className="workspace-menu workspace-menu-fixed">
            {favorites.length === 0 ? <div className="workspace-menu-empty">{isRu ? 'Добавьте разделы в избранное' : 'Add favorites'}</div> : favorites.map((page) => (
              <button key={page} type="button" className="workspace-menu-item" onClick={() => { onOpenPage(page); setMenu('none'); }}>
                <strong>{pageTitle(page, t)}</strong>
              </button>
            ))}
          </div>
        )}
      </div>

      {ctx && ctxItems.length > 0 && (
        <ContextMenu
          x={ctx.x}
          y={ctx.y}
          items={ctxItems}
          onClose={() => setCtx(null)}
          onSelect={runCtx}
        />
      )}
    </div>
  );
}
