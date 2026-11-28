import { useEffect, useMemo, useRef, useState } from 'react';
import { can } from '../permissions';
import { getProcedure, PROCEDURES, unifiedSearch, type ProcedureHit, type SearchHit } from '../procedureCatalog';
import { loadRecentProcedures } from '../procedureRecents';
import type { Page } from './WorkspaceChrome';
import { greetingName } from '../userProfile';
import { useI18n } from '../i18n';

type Props = {
  session: any;
  refreshToken: number;
  onOpenPage: (page: Page) => void;
  onOpenItem: (barcode: string) => void;
  onNotice: (message: string) => void;
  onRunProcedure?: (proc: ProcedureHit) => void;
};


type Tile = {
  id: string;
  label: string;
  hint: string;
  tone: string;
  icon: string;
  onClick: () => void;
};

type Group = { id: string; title: string; tiles: Tile[] };

export default function UserHome({ session, refreshToken, onOpenPage, onOpenItem, onNotice, onRunProcedure }: Props) {
  const { tr, t, locale } = useI18n();
  const dateLocale = locale === 'ru' ? 'ru-RU' : 'en-US';
  const OP_LABEL = useMemo(() => ({
    in: tr('Приход', 'Receipt'),
    out: tr('Расход', 'Issue'),
    move: tr('Перемещение', 'Transfer'),
  }), [tr]);
  const hello = useMemo(() => {
    const hour = new Date().getHours();
    if (hour >= 5 && hour < 12) return tr('Доброе утро', 'Good morning');
    if (hour >= 12 && hour < 17) return tr('Добрый день', 'Good afternoon');
    if (hour >= 17 && hour < 23) return tr('Добрый вечер', 'Good evening');
    return tr('Доброй ночи', 'Good night');
  }, [tr]);
  const [data, setData] = useState<any | null>(null);
  const [query, setQuery] = useState('');
  const [searchHits, setSearchHits] = useState<SearchHit[]>([]);
  const [sideTab, setSideTab] = useState<'attention' | 'recent'>('attention');
  const [recentProcIds, setRecentProcIds] = useState<string[]>([]);
  const searchRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    let active = true;
    (window as any).api.getDashboardAnalytics()
      .then((result: any) => { if (active) setData(result); })
      .catch(() => { if (active) onNotice(tr('Не удалось загрузить сводку', 'Could not load summary')); });
    return () => { active = false; };
  }, [refreshToken, onNotice, tr]);

  useEffect(() => {
    setRecentProcIds(loadRecentProcedures(session?.organization?.id));
  }, [session?.organization?.id, refreshToken, query]);

  useEffect(() => {
    const value = query.trim();
    if (value.length < 1) {
      setSearchHits([]);
      return;
    }
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      try {
        const hits = await unifiedSearch(value);
        if (!cancelled) setSearchHits(hits);
      } catch {
        if (!cancelled) setSearchHits([]);
      }
    }, 220);
    return () => { cancelled = true; window.clearTimeout(timer); };
  }, [query]);

  const name = greetingName(session?.user);
  const org = session?.organization?.name || tr('Склад', 'Warehouse');
  const low = (data?.lowStock || []).slice(0, 8);
  const recent = (data?.recent || []).slice(0, 8);
  const cellN = Number(data?.cell_count) || Number(data?.location_count) || 0;
  const occN = Number(data?.occupied_cells) || Number(data?.occupied_locations) || 0;
  const occupancy = data?.occupancy_pct != null
    ? Number(data.occupancy_pct)
    : (cellN ? Math.round((occN / cellN) * 100) : 0);
  const fillHint = Number(data?.capacity_total) > 0
    ? `${Number(data.filled_capacity || 0)} / ${Number(data.capacity_total)} ${tr('вмест.', 'cap.')}`
    : (cellN > 0 ? `${occN} / ${cellN} ${tr('ячеек', 'bins')}` : (occN > 0 ? `${occN} ${tr('занято', 'occupied')}` : tr('нет ячеек', 'no bins')));

  const groups: Group[] = useMemo(() => {
    const go = (page: Page, procId?: string) => () => {
      const proc = procId ? PROCEDURES.find((p) => p.id === procId) : undefined;
      if (proc && onRunProcedure) onRunProcedure(proc);
      else onOpenPage(page);
    };
    const list: Group[] = [];

    if (can(session, 'inventory')) {
      list.push({
        id: 'in',
        title: tr('Приёмка и размещение', 'Receiving and putaway'),
        tiles: [
          { id: 'receipt', label: tr('Приход', 'Receipt'), hint: tr('Оприходовать на ячейку', 'Receive to bin'), tone: 'teal', icon: '↓', onClick: go('inventory', 'receipt') },
          { id: 'pair', label: tr('Размещение', 'Putaway'), hint: tr('Товар + ячейка', 'Item + bin'), tone: 'sage', icon: '⇄', onClick: go('inventory', 'pair') },
          { id: 'surplus', label: tr('Излишки', 'Surplus'), hint: tr('Акт оприходования', 'Surplus act'), tone: 'amber', icon: '＋', onClick: go('inventory', 'surplus') },
        ],
      });
      list.push({
        id: 'out',
        title: tr('Отгрузка, расход, перемещение', 'Shipping, issue, transfer'),
        tiles: [
          { id: 'issue', label: tr('Расход', 'Issue'), hint: tr('Списать со склада', 'Issue from warehouse'), tone: 'coral', icon: '↑', onClick: go('inventory', 'issue') },
          { id: 'writeoff', label: tr('Списание', 'Write-off'), hint: tr('Акт с основанием', 'Act with basis'), tone: 'coral', icon: '✕', onClick: go('inventory', 'writeoff') },
          { id: 'transfer', label: tr('Перемещение', 'Transfer'), hint: tr('С ячейки на ячейку', 'Bin to bin'), tone: 'slate', icon: '⇢', onClick: go('locations', 'transfer') },
        ],
      });
      list.push({
        id: 'control',
        title: tr('Контроль', 'Control'),
        tiles: [
          { id: 'audit', label: tr('Ревизия', 'Stocktake'), hint: tr('Пересчёт ячейки', 'Recount bin'), tone: 'slate', icon: '☰', onClick: go('inventory', 'audit') },
          { id: 'free', label: tr('Быстрая ревизия', 'Quick count'), hint: tr('Сканы без адреса', 'Scans without location'), tone: 'amber', icon: '⌁', onClick: go('inventory', 'free-audit') },
          { id: 'undo', label: tr('Отменить движение', 'Undo movement'), hint: tr('Сторно последней операции', 'Reverse last movement'), tone: 'coral', icon: '↶', onClick: () => {
            const proc = PROCEDURES.find((p) => p.id === 'undo');
            if (proc && onRunProcedure) onRunProcedure(proc);
          } },
        ],
      });
    }

    const more: Tile[] = [];
    if (can(session, 'items_view')) more.push({ id: 'items', label: tr('Товары', 'Items'), hint: tr('Каталог', 'Catalog'), tone: 'amber', icon: '⌕', onClick: () => onOpenPage('items') });
    if (can(session, 'inventory')) more.push({ id: 'locations', label: tr('Ячейки', 'Bins'), hint: tr('Адреса хранения', 'Storage locations'), tone: 'sage', icon: '▦', onClick: () => onOpenPage('locations') });
    if (can(session, 'projects')) {
      more.push({ id: 'tsd', label: tr('ТСД', 'Terminal'), hint: tr('Задания сканера', 'Scanner tasks'), tone: 'slate', icon: '▣', onClick: () => onOpenPage('tsd') });
      more.push({ id: 'projects', label: tr('Проекты', 'Projects'), hint: tr('Резервы и сборка', 'Reserves and assembly'), tone: 'teal', icon: '◎', onClick: () => onOpenPage('projects') });
      more.push({ id: 'reserves', label: tr('Резервы', 'Reserves'), hint: tr('Регистр удержаний', 'Hold register'), tone: 'coral', icon: '▣', onClick: () => onOpenPage('reserves') });
    }
    if (can(session, 'purchases')) more.push({ id: 'po', label: tr('Закупки', 'Purchases'), hint: tr('Заказы поставщику', 'Purchase orders'), tone: 'amber', icon: '▤', onClick: () => onOpenPage('purchases') });
    if (can(session, 'replenishment')) more.push({ id: 'repl', label: tr('Пополнение', 'Replenishment'), hint: tr('Что заказать', 'What to order'), tone: 'coral', icon: '↻', onClick: () => onOpenPage('replenishment') });
    if (can(session, 'documents')) more.push({ id: 'docs', label: tr('Документы', 'Documents'), hint: tr('Журнал', 'Journal'), tone: 'sage', icon: '▥', onClick: () => onOpenPage('documents') });
    if (can(session, 'history_view')) more.push({ id: 'history', label: tr('История', 'History'), hint: tr('Движения', 'Movements'), tone: 'slate', icon: '☰', onClick: () => onOpenPage('history') });
    if (more.length) list.push({ id: 'more', title: tr('Справочники и контроль', 'Reference data and control'), tiles: more.slice(0, 6) });
    return list;
  }, [session, onOpenPage, onRunProcedure, tr]);

  function pickSearchHit(hit: SearchHit) {
    setQuery('');
    setSearchHits([]);
    if (hit.kind === 'procedure') {
      if (onRunProcedure) onRunProcedure(hit);
      else if (hit.page) onOpenPage(hit.page);
      onNotice(tr(`Процедура: ${hit.name}`, `Procedure: ${hit.name}`));
      return;
    }
    onOpenItem(hit.item.barcode || hit.item.barcodes?.[0] || String(hit.item.id));
  }

  const kpis = [
    {
      id: 'items',
      label: tr('Товары', 'Items'),
      value: data?.item_count ?? '—',
      hint: tr('в каталоге', 'in catalog'),
      warn: false,
      onClick: () => can(session, 'items_view') && onOpenPage('items'),
    },
    {
      id: 'stock',
      label: tr('Остаток', 'Stock'),
      value: data?.total_units ?? '—',
      hint: tr('единиц на складе', 'units in warehouse'),
      warn: false,
      onClick: () => can(session, 'inventory') && onOpenPage('locations'),
    },
    {
      id: 'low',
      label: tr('Ниже мин.', 'Below min.'),
      value: data?.low_stock_count ?? '—',
      hint: tr('к пополнению', 'to replenish'),
      warn: Number(data?.low_stock_count) > 0,
      onClick: () => onOpenPage(can(session, 'replenishment') ? 'replenishment' : 'items'),
    },
    {
      id: 'fill',
      label: tr('Заполненность', 'Utilization'),
      value: `${occupancy}%`,
      hint: fillHint,
      warn: false,
      onClick: () => can(session, 'inventory') && onOpenPage('locations'),
    },
    {
      id: 'in',
      label: tr('Приход · мес.', 'Receipts · mo.'),
      value: data?.month_received ?? '—',
      hint: tr('принято', 'received'),
      warn: false,
      onClick: () => can(session, 'history_view') && onOpenPage('history'),
    },
    {
      id: 'out',
      label: tr('Расход · мес.', 'Issues · mo.'),
      value: data?.month_issued ?? '—',
      hint: tr('списано', 'issued'),
      warn: false,
      onClick: () => can(session, 'history_view') && onOpenPage('history'),
    },
  ];

  return (
    <div className="arm-home arm-home-fill user-arm">
      <header className="arm-home-top">
        <div className="arm-home-greet">
          <div className="section-label">{tr('Склад · пользователь', 'Warehouse · user')}</div>
          <h1>{hello}, {name}</h1>
          <p>{org} · {tr('сводка и операции', 'summary and operations')}</p>
        </div>
        <div className="op-pos-search-wrap arm-user-search">
          <span className="op-pos-search-icon" aria-hidden="true">⌕</span>
          <input
            ref={searchRef}
            className="op-pos-search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={tr('Товар или процедура: приход, ревизия, ТСД…', 'Item or procedure: receipt, stocktake, terminal…')}
            aria-label={tr('Поиск товаров и процедур', 'Search items and procedures')}
          />
          {(searchHits.length > 0 || query.trim()) && (
            <div className="op-pos-search-menu">
              {searchHits.length === 0 ? (
                <div className="op-pos-search-item" style={{ cursor: 'default' }}><span>{tr('Ничего не найдено', 'Nothing found')}</span></div>
              ) : searchHits.map((hit) => (
                <button key={`${hit.kind}-${hit.id}`} type="button" className="op-pos-search-item" onClick={() => pickSearchHit(hit)}>
                  <strong>
                    {hit.kind === 'procedure' ? <span className="search-hit-badge">{tr('Процедура', 'Procedure')}</span> : null}
                    {hit.name}
                  </strong>
                  <span>{hit.hint}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      </header>

      <section className="user-kpi-band" aria-label={tr('Сводка склада', 'Warehouse summary')}>
        {kpis.map((kpi) => (
          <button
            key={kpi.id}
            type="button"
            className={`user-kpi-card${kpi.warn ? ' warn' : ''}`}
            onClick={kpi.onClick}
          >
            <span>{kpi.label}</span>
            <strong>{kpi.value}</strong>
            <small>{kpi.hint}</small>
          </button>
        ))}
      </section>

      {recentProcIds.length > 0 && (
        <div className="op-pos-recent" aria-label={tr('Недавние процедуры', 'Recent procedures')}>
          {recentProcIds.map((id) => {
            const proc = getProcedure(id);
            if (!proc) return null;
            return (
              <button
                key={id}
                type="button"
                className="op-pos-recent-chip"
                onClick={() => {
                  if (onRunProcedure) onRunProcedure(proc);
                  else if (proc.page) onOpenPage(proc.page);
                }}
              >
                {proc.name}
              </button>
            );
          })}
        </div>
      )}

      <div className="arm-home-body">
        <div className="arm-home-main op-pos-menu">
          {groups.map((group) => (
            <section key={group.id} className="arm-group">
              <div className="arm-group-head">
                <h2>{group.title}</h2>
              </div>
              <div className="op-pos-tiles">
                {group.tiles.map((tile) => (
                  <button key={tile.id} type="button" className={`op-pos-tile tone-${tile.tone}`} onClick={tile.onClick}>
                    <span className="op-pos-tile-icon" aria-hidden="true">{tile.icon}</span>
                    <strong>{tile.label}</strong>
                    <span className="op-pos-tile-hint">{tile.hint}</span>
                  </button>
                ))}
              </div>
            </section>
          ))}
        </div>

        <aside className="op-pos-side user-arm-side">
          <div className="user-side-tabs" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={sideTab === 'attention'}
              className={sideTab === 'attention' ? 'active' : ''}
              onClick={() => setSideTab('attention')}
            >
              {tr('Внимание', 'Attention')}
              {Number(data?.low_stock_count) > 0 ? <b>{data.low_stock_count}</b> : null}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={sideTab === 'recent'}
              className={sideTab === 'recent' ? 'active' : ''}
              onClick={() => setSideTab('recent')}
            >
              {tr('Движения', 'Movements')}
            </button>
          </div>

          {sideTab === 'attention' ? (
            <>
              <div className="op-pos-side-list">
                {low.length === 0 ? (
                  <div className="op-pos-side-empty"><p>{tr('Пополнение не требуется.', 'No replenishment needed.')}</p></div>
                ) : low.map((item: any) => (
                  <button
                    key={item.id}
                    type="button"
                    className="arm-side-row"
                    onClick={() => onOpenItem(item.barcode || String(item.id))}
                  >
                    <div>
                      <strong>{item.name}</strong>
                      <span>{item.category || tr('Без категории', 'Uncategorized')} · {tr('мин.', 'min.')} {item.min_stock}</span>
                    </div>
                    <b>{item.available ?? item.total_qty}</b>
                  </button>
                ))}
              </div>
              {can(session, 'projects') && Number(data?.active_projects) > 0 && (
                <button type="button" className="user-side-note" onClick={() => onOpenPage('projects')}>
                  {tr('Активных проектов', 'Active projects')}: <strong>{data.active_projects}</strong>
                  {Number(data?.overdue_projects) > 0 ? ` · ${tr('просрочено', 'overdue')} ${data.overdue_projects}` : ''}
                </button>
              )}
              {low.length > 0 && can(session, 'replenishment') && (
                <button type="button" className="op-pos-cta" onClick={() => onOpenPage('replenishment')}>
                  {tr('Открыть пополнение', 'Open replenishment')}
                </button>
              )}
            </>
          ) : (
            <>
              <div className="op-pos-side-list">
                {recent.length === 0 ? (
                  <div className="op-pos-side-empty"><p>{tr('Движений пока нет.', 'No movements yet.')}</p></div>
                ) : recent.map((row: any) => (
                  <button
                    key={row.id}
                    type="button"
                    className="arm-side-row"
                    onClick={() => can(session, 'history_view') && onOpenPage('history')}
                  >
                    <div>
                      <strong>{row.item_name || '—'}</strong>
                      <span>
                        {OP_LABEL[row.type] || row.type}
                        {row.location_name ? ` · ${row.location_name}` : ''}
                      </span>
                    </div>
                    <b className={row.type === 'out' ? 'kind-out' : 'kind-in'}>
                      {row.type === 'out' ? '−' : '+'}{row.quantity}
                    </b>
                  </button>
                ))}
              </div>
              {can(session, 'history_view') && (
                <button type="button" className="btn btn-text op-pos-clear" onClick={() => onOpenPage('history')}>
                  {tr('Вся история', 'Full history')}
                </button>
              )}
            </>
          )}
        </aside>
      </div>
    </div>
  );
}
