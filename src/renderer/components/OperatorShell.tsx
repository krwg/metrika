import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useI18n } from '../i18n';
import { askConfirm } from '../confirm';
import ScannerPanel, { ScanMode } from './ScannerPanel';
import StockOpsPanel from './StockOpsPanel';
import FloatingWidget from './FloatingWidget';
import InfoPage from './InfoPage';
import { getProcedure, PROCEDURES, unifiedSearch, type SearchHit } from '../procedureCatalog';
import { loadRecentProcedures, pushRecentProcedure } from '../procedureRecents';
import { greetingName } from '../userProfile';

type Props = {
  session: any;
  onLogout: () => void;
  onNotice: (message: string) => void;
  onOpenItem?: (ref: { id?: number; barcode?: string } | string) => void;
};

type OpMode = 'lookup' | 'receipt' | 'issue' | 'pair' | 'audit' | 'transfer';

type SessionLine = {
  id: string;
  itemId?: number;
  name: string;
  detail: string;
  qty: number;
  kind: 'in' | 'out' | 'lookup' | 'pair' | 'audit' | 'move';
};

const MODE_SCAN: Record<OpMode, ScanMode> = {
  lookup: 'item',
  receipt: 'receipt',
  issue: 'batch',
  pair: 'pair',
  audit: 'audit',
  transfer: 'item',
};


function lineId() {
  return `line-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

export default function OperatorShell({ session, onLogout, onNotice, onOpenItem }: Props) {
  const { tr } = useI18n();
  const MODE_TITLE = useMemo<Record<OpMode, string>>(() => ({
    lookup: tr('Поиск товара', 'Item lookup'),
    receipt: tr('Приход', 'Receipt'),
    issue: tr('Расход', 'Issue'),
    pair: tr('Товар + ячейка', 'Item + bin'),
    audit: tr('Ревизия', 'Stocktake'),
    transfer: tr('Перемещение', 'Transfer'),
  }), [tr]);
  const MODE_META = useMemo<Record<OpMode, { label: string; hint: string; icon: string; tone: string; countKey?: string }>>(() => ({
    lookup: { label: tr('Поиск', 'Lookup'), hint: tr('Карточка по штрихкоду', 'Card by barcode'), icon: '⌕', tone: 'amber' },
    receipt: { label: tr('Приход', 'Receipt'), hint: tr('Оприходовать на ячейку', 'Receive into bin'), icon: '↓', tone: 'teal', countKey: 'month_received' },
    issue: { label: tr('Расход', 'Issue'), hint: tr('Списать со склада', 'Issue from warehouse'), icon: '↑', tone: 'coral', countKey: 'month_issued' },
    pair: { label: tr('Товар + ячейка', 'Item + bin'), hint: tr('Два скана подряд', 'Two scans in a row'), icon: '⇄', tone: 'sage' },
    audit: { label: tr('Ревизия', 'Stocktake'), hint: tr('Пересчёт факта', 'Recount on hand'), icon: '☰', tone: 'slate', countKey: 'low_stock_count' },
    transfer: { label: tr('Перемещение', 'Transfer'), hint: tr('С ячейки на ячейку', 'Bin to bin'), icon: '⇢', tone: 'slate' },
  }), [tr]);
  const [mode, setMode] = useState<OpMode | null>(null);
  const [lastItem, setLastItem] = useState<any | null>(null);
  const [locations, setLocations] = useState<any[]>([]);
  const [locationId, setLocationId] = useState('');
  const [toLocationId, setToLocationId] = useState('');
  const [qty, setQty] = useState(1);
  const [auditId, setAuditId] = useState<number | null>(null);
  const [pairStatus, setPairStatus] = useState('');
  const [refreshToken, setRefreshToken] = useState(0);
  const [query, setQuery] = useState('');
  const [searchHits, setSearchHits] = useState<SearchHit[]>([]);
  const [sessionLines, setSessionLines] = useState<SessionLine[]>([]);
  const [stockLaunch, setStockLaunch] = useState<'writeoff' | 'surplus' | 'regrade' | 'disassemble' | 'assemble' | 'transfer' | null>(null);
  const [helpOpen, setHelpOpen] = useState(false);
  const [recentIds, setRecentIds] = useState<string[]>(() => loadRecentProcedures(session?.organization?.id));
  const [transferDraft, setTransferDraft] = useState<Array<{ item_id: number; name: string; quantity: number }>>([]);
  const [transferBusy, setTransferBusy] = useState(false);
  const pairPending = useRef<{ kind: 'item' | 'location'; value: any } | null>(null);
  const searchRef = useRef<HTMLInputElement | null>(null);

  function rememberProc(id: string) {
    setRecentIds(pushRecentProcedure(session?.organization?.id, id) || loadRecentProcedures(session?.organization?.id));
  }

  useEffect(() => {
    (window as any).api.getLocations().then((rows: any[]) => setLocations(rows || [])).catch(() => setLocations([]));
  }, [refreshToken]);

  useEffect(() => {
    setRecentIds(loadRecentProcedures(session?.organization?.id));
  }, [session?.organization?.id]);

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

  const hello = useMemo(() => {
    const hour = new Date().getHours();
    if (hour >= 5 && hour < 12) return tr('Доброе утро', 'Good morning');
    if (hour >= 12 && hour < 17) return tr('Добрый день', 'Good afternoon');
    if (hour >= 17 && hour < 23) return tr('Добрый вечер', 'Good evening');
    return tr('Доброй ночи', 'Good night');
  }, [tr]);
  const name = greetingName(session?.user, tr('Оператор', 'Operator'));
  const org = session?.organization?.name || tr('Метрика', 'Metrika');

  const pushLine = useCallback((line: Omit<SessionLine, 'id'>) => {
    setSessionLines((current) => [{ ...line, id: lineId() }, ...current].slice(0, 40));
  }, []);

  const handleScan = useCallback(async (barcode: string) => {
    if (!mode) { onNotice(tr('Сначала выберите операцию', 'Select an operation first')); return; }
    const code = String(barcode || '').trim();
    if (!code) return;

    if (mode === 'audit') {
      if (!auditId) { onNotice(tr('Сначала откройте ревизию по адресу', 'Open a stocktake for this location first')); return; }
      const item = await (window as any).api.findItemByBarcode(code);
      if (!item) { onNotice(tr('Товар не найден', 'Item not found')); return; }
      await (window as any).api.countInventory(auditId, item.id, 1);
      setLastItem(item);
      pushLine({ itemId: item.id, name: item.name, detail: tr('Ревизия +1', 'Stocktake +1'), qty: 1, kind: 'audit' });
      onNotice(tr(`${item.name}: +1 в ревизию`, `${item.name}: +1 to stocktake`));
      return;
    }

    if (mode === 'pair') {
      const [item, location] = await Promise.all([
        (window as any).api.findItemByBarcode(code),
        (window as any).api.findLocationByBarcode(code),
      ]);
      if (!item && !location) { onNotice(tr('Код не найден', 'Code not recognized')); return; }
      const scanned = item ? { kind: 'item' as const, value: item } : { kind: 'location' as const, value: location };
      const pending = pairPending.current;
      if (!pending || pending.kind === scanned.kind) {
        if (scanned.kind === 'item') setLastItem(scanned.value);
        else setLocationId(String(scanned.value.id));
        pairPending.current = scanned;
        setPairStatus(scanned.kind === 'item'
          ? tr(`Товар: ${scanned.value.name}. Отсканируйте ячейку.`, `Item: ${scanned.value.name}. Scan bin.`)
          : tr(`Ячейка: ${scanned.value.name}. Отсканируйте товар.`, `Bin: ${scanned.value.name}. Scan item.`));
        return;
      }
      const scannedItem = scanned.kind === 'item' ? scanned.value : pending.value;
      const scannedLocation = scanned.kind === 'location' ? scanned.value : pending.value;
      try {
        await (window as any).api.adjustInventory({
          item_id: scannedItem.id,
          location_id: scannedLocation.id,
          delta: 1,
          comment: tr('Оператор: товар+ячейка', 'Operator: item+bin'),
        });
        setLastItem(scannedItem);
        setLocationId(String(scannedLocation.id));
        pushLine({
          itemId: scannedItem.id,
          name: scannedItem.name,
          detail: `→ ${scannedLocation.name}`,
          qty: 1,
          kind: 'pair',
        });
        onNotice(`${scannedItem.name} → ${scannedLocation.name} (+1)`);
        setPairStatus('');
        pairPending.current = null;
        setRefreshToken((v) => v + 1);
      } catch (e: any) {
        onNotice(e?.message || tr('Не удалось оприходовать', 'Could not receive'));
      }
      return;
    }

    const item = await (window as any).api.findItemByBarcode(code);
    if (!item) {
      setLastItem(null);
      onOpenItem?.(code);
      onNotice(tr('Новый товар по штрихкоду. Заполните карточку.', 'New item from barcode. Fill in the card.'));
      return;
    }
    setLastItem(item);

    if (mode === 'lookup') {
      pushLine({
        itemId: item.id,
        name: item.name,
        detail: (item.barcodes || [item.barcode]).filter(Boolean)[0] || item.sku || tr('карточка', 'card'),
        qty: 1,
        kind: 'lookup',
      });
      onNotice(tr(`Найден: ${item.name}`, `Found: ${item.name}`));
      onOpenItem?.(item);
      return;
    }

    if (mode === 'transfer') {
      if (!locationId || !toLocationId) { onNotice(tr('Выберите ячейку «откуда» и «куда»', 'Select from and to bins')); return; }
      if (String(locationId) === String(toLocationId)) { onNotice(tr('Ячейки должны отличаться', 'Bins must differ')); return; }
      const amount = Math.max(1, qty);
      const fromName = locations.find((l) => String(l.id) === String(locationId))?.name || tr('откуда', 'from');
      const toName = locations.find((l) => String(l.id) === String(toLocationId))?.name || tr('куда', 'to');
      setTransferDraft((current) => {
        const existing = current.find((row) => row.item_id === item.id);
        if (existing) {
          return current.map((row) => row.item_id === item.id
            ? { ...row, quantity: row.quantity + amount }
            : row);
        }
        return [...current, { item_id: item.id, name: item.name, quantity: amount }];
      });
      pushLine({
        itemId: item.id,
        name: item.name,
        detail: `${fromName} → ${toName} · ${tr('черновик', 'draft')}`,
        qty: amount,
        kind: 'move',
      });
      onNotice(tr(`В черновик TR: ${item.name} × ${amount}`, `TR draft: ${item.name} × ${amount}`));
      return;
    }

    if (!locationId) { onNotice(tr('Выберите ячейку', 'Select a bin')); return; }
    const delta = mode === 'issue' ? -Math.max(1, qty) : Math.max(1, qty);
    try {
      await (window as any).api.adjustInventory({
        item_id: item.id,
        location_id: Number(locationId),
        delta,
        comment: mode === 'issue' ? tr('Оператор: расход', 'Operator: issue') : tr('Оператор: приход', 'Operator: receipt'),
      });
      const locName = locations.find((l) => String(l.id) === String(locationId))?.name || tr('ячейка', 'bin');
      pushLine({
        itemId: item.id,
        name: item.name,
        detail: locName,
        qty: Math.abs(delta),
        kind: mode === 'issue' ? 'out' : 'in',
      });
      onNotice(`${mode === 'issue' ? tr('Расход', 'Issue') : tr('Приход', 'Receipt')}: ${item.name} × ${Math.abs(delta)}`);
      setRefreshToken((v) => v + 1);
    } catch (e: any) {
      onNotice(e?.message || tr('Операция отклонена', 'Operation rejected'));
    }
  }, [mode, auditId, locationId, toLocationId, qty, locations, onNotice, onOpenItem, pushLine]);

  async function startAudit() {
    if (!locationId) { onNotice(tr('Выберите адрес ревизии', 'Select stocktake location')); return; }
    try {
      const result = await (window as any).api.startInventory(Number(locationId));
      setAuditId(result.id);
      setMode('audit');
      onNotice(tr('Ревизия открыта', 'Stocktake opened'));
    } catch (e: any) {
      onNotice(e?.message || tr('Не удалось открыть ревизию', 'Could not open stocktake'));
    }
  }

  async function acceptAudit() {
    if (!auditId) return;
    if (!(await askConfirm(tr('Принять факт ревизии?', 'Accept stocktake counts?')))) return;
    try {
      await (window as any).api.acceptInventory(auditId);
      setAuditId(null);
      onNotice(tr('Ревизия принята', 'Stocktake accepted'));
      setRefreshToken((v) => v + 1);
    } catch (e: any) {
      onNotice(e?.message || tr('Не удалось принять ревизию', 'Could not accept stocktake'));
    }
  }

  async function postTransferDraft() {
    if (!locationId || !toLocationId) { onNotice(tr('Укажите ячейки', 'Specify bins')); return; }
    if (!transferDraft.length) { onNotice(tr('Добавьте товары в черновик сканом', 'Scan items into the draft')); return; }
    setTransferBusy(true);
    try {
      const result = await (window as any).api.transferInventory({
        from_location_id: Number(locationId),
        to_location_id: Number(toLocationId),
        note: tr('Оператор: перемещение', 'Operator: transfer'),
        lines: transferDraft.map((row) => ({ item_id: row.item_id, quantity: row.quantity })),
      });
      const fromName = locations.find((l) => String(l.id) === String(locationId))?.name || tr('откуда', 'from');
      const toName = locations.find((l) => String(l.id) === String(toLocationId))?.name || tr('куда', 'to');
      pushLine({
        name: result.doc_no,
        detail: `${fromName} → ${toName} · ${result.lines} ${tr('поз.', 'lines')}`,
        qty: result.quantity,
        kind: 'move',
      });
      setTransferDraft([]);
      onNotice(tr(`Проведено ${result.doc_no}: ${result.lines} поз. · ${result.quantity} ед.`, `Posted ${result.doc_no}: ${result.lines} lines · ${result.quantity} units`));
      setRefreshToken((v) => v + 1);
    } catch (e: any) {
      onNotice(e?.message || tr('Не удалось провести перемещение', 'Could not post transfer'));
    } finally {
      setTransferBusy(false);
    }
  }

  async function printLastItem() {
    if (!lastItem?.id) return;
    try {
      const result = await (window as any).api.printItemLabels(lastItem.id);
      if (result === 'printed') onNotice(tr('Этикетки отправлены', 'Labels sent to printer'));
      else if (result) onNotice(tr(`Этикетки: ${result}`, `Labels: ${result}`));
    } catch (e: any) {
      onNotice(e?.message || tr('Печать не выполнена', 'Print failed'));
    }
  }

  function pickSearchHit(hit: SearchHit) {
    setQuery('');
    setSearchHits([]);
    if (hit.kind === 'procedure') {
      rememberProc(hit.id);
      if (hit.action === 'undo') {
        void (async () => {
          try {
            await (window as any).api.undoLastTransaction();
            onNotice(tr('Последнее движение отменено', 'Last movement undone'));
            setRefreshToken((v) => v + 1);
          } catch (e: any) {
            onNotice(e?.message || tr('Не удалось отменить', 'Could not undo'));
          }
        })();
        return;
      }
      const op = hit.operatorMode;
      if (op === 'writeoff' || op === 'surplus' || op === 'regrade' || op === 'disassemble' || op === 'assemble') {
        setMode(null);
        setStockLaunch(op);
        onNotice(tr(`Процедура: ${hit.name}`, `Procedure: ${hit.name}`));
        return;
      }
      if (op === 'lookup' || op === 'receipt' || op === 'issue' || op === 'pair' || op === 'audit' || op === 'transfer') {
        setMode(op);
        onNotice(tr(`Процедура: ${hit.name}`, `Procedure: ${hit.name}`));
      }
      return;
    }
    const item = hit.item;
    setLastItem(item);
    if (!mode || mode === 'lookup') {
      setMode('lookup');
      pushLine({
        itemId: item.id,
        name: item.name,
        detail: (item.barcodes || [item.barcode]).filter(Boolean)[0] || item.sku || tr('поиск', 'lookup'),
        qty: 1,
        kind: 'lookup',
      });
      onOpenItem?.(item);
      return;
    }
    void handleScan(item.barcode || item.barcodes?.[0] || '');
  }

  const cells = locations.filter((l) => {
    const type = l.location_type || 'cell';
    return type === 'cell' || type === 'subwarehouse' || type === 'warehouse';
  });

  const sessionQty = sessionLines.reduce((sum, line) => sum + Number(line.qty || 0), 0);
  const draftQty = transferDraft.reduce((sum, row) => sum + Number(row.quantity || 0), 0);
  const primaryCta = !mode
    ? { label: tr('Выберите операцию', 'Select operation'), disabled: true, onClick: () => undefined }
    : mode === 'audit'
      ? auditId
        ? { label: tr('Принять ревизию', 'Accept stocktake'), disabled: false, onClick: () => void acceptAudit() }
        : { label: tr('Открыть ревизию', 'Open stocktake'), disabled: !locationId, onClick: () => void startAudit() }
      : mode === 'lookup'
        ? { label: lastItem ? tr('Открыть карточку', 'Open card') : tr('Сканируйте товар', 'Scan item'), disabled: !lastItem, onClick: () => lastItem && onOpenItem?.(lastItem) }
        : mode === 'transfer'
          ? (!locationId || !toLocationId)
            ? { label: tr('Укажите ячейки', 'Specify bins'), disabled: true, onClick: () => undefined }
            : transferDraft.length
              ? { label: transferBusy ? tr('Проведение', 'Posting') : tr(`Провести TR · ${transferDraft.length} поз. (${draftQty})`, `Post TR · ${transferDraft.length} lines (${draftQty})`), disabled: transferBusy, onClick: () => void postTransferDraft() }
              : { label: tr('Сканируйте товары в черновик', 'Scan items into draft'), disabled: false, onClick: () => searchRef.current?.focus() }
          : { label: `${MODE_TITLE[mode]} · ${tr('сканируйте', 'scan')}`, disabled: false, onClick: () => searchRef.current?.focus() };

  const modes: OpMode[] = ['lookup', 'receipt', 'issue', 'transfer', 'pair', 'audit'];
  const recentProcs = recentIds.map((id) => getProcedure(id)).filter(Boolean);

  function startMode(next: OpMode, procId?: string) {
    if (procId) rememberProc(procId);
    else {
      const match = PROCEDURES.find((p) => p.operatorMode === next);
      if (match) rememberProc(match.id);
    }
    if (next !== 'transfer') setTransferDraft([]);
    setMode(next);
  }

  return (
    <div className="op-pos">
      <header className="op-pos-header">
        <div className="op-pos-brand">
          <div className="section-label">{tr('Склад · оператор', 'Warehouse · operator')}</div>
          <h1>{mode ? MODE_TITLE[mode] : `${hello}, ${name}`}</h1>
          <p>{org} · {tr('рабочее место', 'workstation')}</p>
        </div>
        <div className="op-pos-search-wrap">
          <span className="op-pos-search-icon" aria-hidden="true">⌕</span>
          <input
            ref={searchRef}
            className="op-pos-search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={tr('Товар, ревизия, расход, списание', 'Item, stocktake, issue, write-off')}
            aria-label={tr('Поиск товаров и процедур', 'Search items and procedures')}
          />
          {(searchHits.length > 0 || query.trim()) && (
            <div className="op-pos-search-menu">
              {searchHits.length === 0 ? (
                <div className="op-pos-search-item" style={{ cursor: 'default' }}><span>{tr('Ничего не найдено', 'No results')}</span></div>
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
        <div className="op-pos-header-actions">
          <button type="button" className="btn btn-secondary" onClick={() => setHelpOpen(true)}>{tr('Справка', 'Help')}</button>
          {mode ? (
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => { setMode(null); setPairStatus(''); pairPending.current = null; }}
            >
              {tr('← Меню', '← Menu')}
            </button>
          ) : (
            <button type="button" className="btn btn-text" onClick={onLogout}>{tr('Выход', 'Sign out')}</button>
          )}
        </div>
      </header>

      {helpOpen && (
        <FloatingWidget title={tr('База знаний · оператор', 'Knowledge base · operator')} open onClose={() => setHelpOpen(false)} width={880} zIndex={1820}>
          <InfoPage
            session={session}
            compact
            onClose={() => setHelpOpen(false)}
            onRunProcedure={(proc) => pickSearchHit(proc)}
          />
        </FloatingWidget>
      )}

      {stockLaunch ? (
        <StockOpsPanel
          compact
          onNotice={onNotice}
          onChanged={() => setRefreshToken((v) => v + 1)}
          launchKind={stockLaunch}
          onClosed={() => setStockLaunch(null)}
        />
      ) : null}

      <div className="op-pos-body">
        <div className="op-pos-main">
          {!mode ? (
            <div className="op-pos-menu">
              {recentProcs.length > 0 && (
                <section className="arm-group">
                  <div className="arm-group-head"><h2>{tr('Недавние', 'Recent')}</h2></div>
                  <div className="op-pos-recent">
                    {recentProcs.map((proc) => (
                      <button
                        key={proc!.id}
                        type="button"
                        className="op-pos-recent-chip"
                        onClick={() => pickSearchHit(proc!)}
                      >
                        {proc!.name}
                      </button>
                    ))}
                  </div>
                </section>
              )}
              <section className="arm-group">
                <div className="arm-group-head"><h2>{tr('Приёмка и размещение', 'Receiving and putaway')}</h2></div>
                <div className="op-pos-tiles">
                  <button type="button" className="op-pos-tile tone-teal" onClick={() => startMode('receipt', 'receipt')}>
                    <span className="op-pos-tile-icon">↓</span>
                    <strong>{tr('Приход', 'Receipt')}</strong>
                    <span className="op-pos-tile-hint">{tr('Оприходовать на ячейку', 'Receive into bin')}</span>
                  </button>
                  <button type="button" className="op-pos-tile tone-sage" onClick={() => startMode('pair', 'pair')}>
                    <span className="op-pos-tile-icon">⇄</span>
                    <strong>{tr('Размещение', 'Putaway')}</strong>
                    <span className="op-pos-tile-hint">{tr('Товар + ячейка', 'Item + bin')}</span>
                  </button>
                  <button type="button" className="op-pos-tile tone-amber" onClick={() => { rememberProc('surplus'); setStockLaunch('surplus'); }}>
                    <span className="op-pos-tile-icon">＋</span>
                    <strong>{tr('Излишки', 'Surplus')}</strong>
                    <span className="op-pos-tile-hint">{tr('Акт оприходования', 'Surplus receipt act')}</span>
                  </button>
                </div>
              </section>
              <section className="arm-group">
                <div className="arm-group-head"><h2>{tr('Отгрузка и расход', 'Shipping and issue')}</h2></div>
                <div className="op-pos-tiles">
                  <button type="button" className="op-pos-tile tone-coral" onClick={() => startMode('issue', 'issue')}>
                    <span className="op-pos-tile-icon">↑</span>
                    <strong>{tr('Расход', 'Issue')}</strong>
                    <span className="op-pos-tile-hint">{tr('Списать со склада', 'Issue from warehouse')}</span>
                  </button>
                  <button type="button" className="op-pos-tile tone-coral" onClick={() => { rememberProc('writeoff'); setStockLaunch('writeoff'); }}>
                    <span className="op-pos-tile-icon">✕</span>
                    <strong>{tr('Списание', 'Write-off')}</strong>
                    <span className="op-pos-tile-hint">{tr('Акт с основанием', 'Write-off act')}</span>
                  </button>
                  <button type="button" className="op-pos-tile tone-slate" onClick={() => startMode('audit', 'audit')}>
                    <span className="op-pos-tile-icon">☰</span>
                    <strong>{tr('Ревизия', 'Stocktake')}</strong>
                    <span className="op-pos-tile-hint">{tr('Пересчёт факта', 'Recount on hand')}</span>
                  </button>
                </div>
              </section>
              <section className="arm-group">
                <div className="arm-group-head"><h2>{tr('Прочие операции', 'Other operations')}</h2></div>
                <div className="op-pos-tiles">
                  <button type="button" className="op-pos-tile tone-slate" onClick={() => startMode('transfer', 'transfer')}>
                    <span className="op-pos-tile-icon">⇢</span>
                    <strong>{tr('Перемещение', 'Transfer')}</strong>
                    <span className="op-pos-tile-hint">{tr('С ячейки на ячейку', 'Bin to bin')}</span>
                  </button>
                  <button type="button" className="op-pos-tile tone-amber" onClick={() => startMode('lookup', 'lookup')}>
                    <span className="op-pos-tile-icon">⌕</span>
                    <strong>{tr('Поиск', 'Lookup')}</strong>
                    <span className="op-pos-tile-hint">{tr('Карточка по скану', 'Card by scan')}</span>
                  </button>
                  <button type="button" className="op-pos-tile tone-sage" onClick={() => { rememberProc('regrade'); setStockLaunch('regrade'); }}>
                    <span className="op-pos-tile-icon">⇆</span>
                    <strong>{tr('Пересортица', 'Misgrade')}</strong>
                    <span className="op-pos-tile-hint">{tr('Товар → товар', 'Item → item')}</span>
                  </button>
                </div>
              </section>
            </div>
          ) : (
            <>
              <div className="op-pos-modebar">
                {modes.map((id) => (
                  <button
                    key={id}
                    type="button"
                    className={`op-pos-modechip ${mode === id ? 'active' : ''} tone-${MODE_META[id].tone}`}
                    onClick={() => startMode(id)}
                  >
                    {MODE_META[id].label}
                  </button>
                ))}
              </div>

              <section className="op-pos-work card">
                <div className="section-label">{tr('Режим', 'Mode')}</div>
                <h2>{MODE_TITLE[mode]}</h2>
                <p className="subtext">
                  {mode === 'pair'
                    ? (pairStatus || tr('Сканируйте товар и ячейку в любом порядке', 'Scan item and bin in any order'))
                    : mode === 'audit'
                      ? (auditId ? tr(`Акт #${auditId} · сканируйте товары`, `Act #${auditId} · scan items`) : tr('Выберите ячейку и откройте ревизию', 'Select bin and open stocktake'))
                      : mode === 'transfer'
                        ? transferDraft.length
                          ? tr(`Черновик: ${transferDraft.length} поз. · ${draftQty} ед. · проведите TR`, `Draft: ${transferDraft.length} lines · ${draftQty} units · post TR`)
                          : tr('Укажите ячейки, сканируйте товары в черновик, затем проведите TR', 'Set bins, scan items into draft, then post TR')
                        : tr('Сканируйте штрихкод или найдите товар сверху', 'Scan barcode or search above')}
                </p>

                <ScannerPanel
                  page="inventory"
                  visible
                  forcedMode={MODE_SCAN[mode]}
                  onScan={(code) => { void handleScan(code); }}
                  pairStatus={pairStatus}
                  activeHint={
                    mode === 'pair'
                      ? tr('Сканируйте товар и ячейку', 'Scan item and bin')
                      : mode === 'audit'
                        ? (auditId ? tr('Сканируйте товары ревизии', 'Scan stocktake items') : tr('Откройте ревизию', 'Open stocktake'))
                        : tr('Готов к скану', 'Ready to scan')
                  }
                />

                <div className="form-grid" style={{ marginTop: 12 }}>
                  {mode === 'transfer' ? (
                    <>
                      <label>{tr('Откуда', 'From')}
                        <select value={locationId} onChange={(e) => setLocationId(e.target.value)}>
                          <option value="">{tr('Ячейка-источник', 'Source bin')}</option>
                          {cells.map((l) => (
                            <option key={l.id} value={l.id}>
                              {l.name}{l.barcode ? ` · ${l.barcode}` : ''}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label>{tr('Куда', 'To')}
                        <select value={toLocationId} onChange={(e) => setToLocationId(e.target.value)}>
                          <option value="">{tr('Ячейка-приёмник', 'Destination bin')}</option>
                          {cells.map((l) => (
                            <option key={l.id} value={l.id}>
                              {l.name}{l.barcode ? ` · ${l.barcode}` : ''}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label>{tr('Количество', 'Quantity')}
                        <input type="number" min={1} value={qty} onChange={(e) => setQty(Math.max(1, Number(e.target.value) || 1))} />
                      </label>
                    </>
                  ) : (
                    <>
                      <label>{tr('Ячейка / адрес', 'Bin / location')}
                        <select value={locationId} onChange={(e) => setLocationId(e.target.value)}>
                          <option value="">{tr('Выберите адрес', 'Select location')}</option>
                          {cells.map((l) => (
                            <option key={l.id} value={l.id}>
                              {l.name}{l.barcode ? ` · ${l.barcode}` : ''}
                            </option>
                          ))}
                        </select>
                      </label>
                      {(mode === 'receipt' || mode === 'issue') && (
                        <label>{tr('Количество', 'Quantity')}
                          <input type="number" min={1} value={qty} onChange={(e) => setQty(Math.max(1, Number(e.target.value) || 1))} />
                        </label>
                      )}
                    </>
                  )}
                </div>

                {mode === 'audit' && (
                  <div className="op-pos-audit-actions">
                    {!auditId ? (
                      <button type="button" className="btn btn-primary" disabled={!locationId} onClick={() => void startAudit()}>
                        {tr('Открыть ревизию', 'Open stocktake')}
                      </button>
                    ) : (
                      <>
                        <span className="connection-state connected">{tr('Акт', 'Act')} #{auditId}</span>
                        <button type="button" className="btn btn-primary" onClick={() => void acceptAudit()}>{tr('Принять факт', 'Accept counts')}</button>
                        <button type="button" className="btn btn-text" onClick={() => setAuditId(null)}>{tr('Закрыть без принятия', 'Close without accepting')}</button>
                      </>
                    )}
                  </div>
                )}
              </section>

              {lastItem && (
                <section className="op-pos-last card">
                  <div className="section-label">{tr('Последний товар', 'Last item')}</div>
                  <button type="button" className="op-pos-last-btn" onClick={() => onOpenItem?.(lastItem)}>
                    {(lastItem.photo_url || lastItem.has_photo) && (
                      <img className="item-card-photo" src={lastItem.photo_url || `metrika-photo://${lastItem.id}`} alt="" />
                    )}
                    <div>
                      <strong>{lastItem.name}</strong>
                      <span className="mono">{(lastItem.barcodes || [lastItem.barcode]).filter(Boolean).join(' · ') || '—'}</span>
                      <span className="subtext">
                        {tr('Артикул', 'SKU')}: {lastItem.sku || '—'} · {tr('Доступно', 'Available')}: {lastItem.available ?? lastItem.total_qty ?? '—'} {lastItem.unit_symbol || tr('шт.', 'pcs')}
                      </span>
                    </div>
                  </button>
                  <div className="order-actions">
                    <button type="button" className="btn btn-secondary" onClick={() => onOpenItem?.(lastItem)}>{tr('Карточка', 'Card')}</button>
                    <button type="button" className="btn btn-secondary" onClick={() => void printLastItem()}>{tr('Этикетки', 'Labels')}</button>
                  </div>
                </section>
              )}
            </>
          )}
        </div>

        <aside className="op-pos-side">
          <div className="op-pos-side-head">
            <h2>{tr('Смена', 'Shift')}</h2>
            <span>{sessionLines.length ? tr(`${sessionQty} ед.`, `${sessionQty} units`) : tr('пусто', 'empty')}</span>
          </div>
          <div className="op-pos-side-list">
            {sessionLines.length === 0 ? (
              <div className="op-pos-side-empty">
                <p>{tr('Здесь появятся сканы и операции текущей смены.', 'Scans and operations for this shift appear here.')}</p>
              </div>
            ) : (
              sessionLines.map((line) => (
                <div className="op-pos-line" key={line.id}>
                  <div>
                    <strong>{line.name}</strong>
                    <span>{line.detail}</span>
                  </div>
                  <b className={`kind-${line.kind}`}>
                    {line.kind === 'out'
                      ? '−'
                      : line.kind === 'move'
                        ? '↔'
                        : line.kind === 'in' || line.kind === 'pair' || line.kind === 'audit'
                          ? '+'
                          : ''}
                    {line.qty}
                  </b>
                  <button
                    type="button"
                    className="op-pos-line-x"
                    title={tr('Убрать из списка смены', 'Remove from shift list')}
                    onClick={() => setSessionLines((rows) => rows.filter((row) => row.id !== line.id))}
                  >
                    ×
                  </button>
                </div>
              ))
            )}
          </div>
          <button
            type="button"
            className="op-pos-cta"
            disabled={primaryCta.disabled}
            onClick={primaryCta.onClick}
          >
            {primaryCta.label}
          </button>
          {transferDraft.length > 0 && mode === 'transfer' && (
            <button type="button" className="btn btn-text op-pos-clear" onClick={() => setTransferDraft([])}>
              {tr('Очистить черновик TR', 'Clear TR draft')} ({transferDraft.length})
            </button>
          )}
          {sessionLines.length > 0 && (
            <button type="button" className="btn btn-text op-pos-clear" onClick={() => setSessionLines([])}>
              {tr('Очистить список смены', 'Clear shift list')}
            </button>
          )}
        </aside>
      </div>
    </div>
  );
}
