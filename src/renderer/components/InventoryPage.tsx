import { useEffect, useState } from 'react';
import LocationPicker from './LocationPicker';
import StockOpsPanel from './StockOpsPanel';
import { useI18n } from '../i18n';
import { askConfirm, askPrompt } from '../confirm';
import { useIpcLoad } from '../useIpcLoad';

type Props = {
  refreshToken: number;
  sessionId: number | null;
  onSession: (id: number | null) => void;
  onChanged: () => void;
  onOpenItem: (barcode: string) => void;
  stocktakeCart: Array<{ item: any; quantity: number }>;
  onStocktakeChange: (items: Array<{ item: any; quantity: number }>) => void;
  onNotice: (message: string) => void;
  focusTab?: 'cell' | 'free' | 'ops' | null;
  launchStockKind?: 'writeoff' | 'surplus' | 'regrade' | 'disassemble' | 'assemble' | null;
  onFocusConsumed?: () => void;

  accentedOps?: boolean;
};

export default function InventoryPage({
  refreshToken,
  sessionId,
  onSession,
  onChanged,
  onOpenItem,
  stocktakeCart,
  onStocktakeChange,
  onNotice,
  focusTab = null,
  launchStockKind = null,
  onFocusConsumed,
  accentedOps = false,
}: Props) {
  const { tr, t } = useI18n();
  const defaultUnit = tr('шт.', 'pcs');
  const [locationId, setLocationId] = useState('');
  const [stocktakeLocationId, setStocktakeLocationId] = useState('');
  const [rows, setRows] = useState<any[]>([]);
  const [serialDrafts, setSerialDrafts] = useState<Record<number, string>>({});
  const [stocktakeSerials, setStocktakeSerials] = useState<Record<number, string>>({});
  const [error, setError] = useState('');
  const [tab, setTab] = useState<'cell' | 'free' | 'ops'>('cell');
  const [stockLaunch, setStockLaunch] = useState<'writeoff' | 'surplus' | 'regrade' | 'disassemble' | 'assemble' | 'transfer' | null>(null);

  useEffect(() => {
    if (!focusTab && !launchStockKind) return;
    if (focusTab) setTab(focusTab);
    if (launchStockKind) {
      setTab('ops');
      setStockLaunch(launchStockKind);
    }
    onFocusConsumed?.();
  }, [focusTab, launchStockKind, onFocusConsumed]);

  const compareLoad = useIpcLoad(
    async (signal) => {
      if (!sessionId) return null;
      const next = (await window.api.compareInventory(sessionId)) || [];
      if (signal.cancelled) return null;
      return next as any[];
    },
    [refreshToken, sessionId],
    {
      initial: null as any[] | null,
      enabled: Boolean(sessionId),
      onError: (message) => onNotice(message || tr('Не удалось обновить ревизию', 'Could not refresh stocktake')),
    },
  );

  useEffect(() => {
    if (compareLoad.data) setRows(compareLoad.data);
  }, [compareLoad.data]);

  async function start() {
    if (!locationId) { setError(tr('Выберите адрес хранения', 'Select a storage location')); return; }
    const result = await (window as any).api.startInventory(Number(locationId));
    onSession(result.id);
    setRows([]);
    setError('');
    onNotice(tr('Ревизия открыта — сканер в режиме ревизии.', 'Stocktake opened — scanner in stocktake mode.'));
  }

  async function compare() {
    if (sessionId) {
      setRows((await (window as any).api.compareInventory(sessionId)) || []);
      setSerialDrafts({});
    }
  }

  async function accept() {
    if (!sessionId || !(await askConfirm(tr('Применить фактические количества? Партии сохраняются; недостача списывается FIFO/FEFO.', 'Apply counted quantities? Lots are preserved; shortage is issued FIFO/FEFO.')))) return;
    try {
      const serialsByItem: Record<string, string> = {};
      for (const row of rows) {
        if (Number(row.track_serials) && Number(row.difference) > 0) {
          serialsByItem[String(row.item_id)] = serialDrafts[row.item_id] || '';
        } else if (Number(row.track_serials) && Number(row.difference) < 0 && serialDrafts[row.item_id]) {
          serialsByItem[String(row.item_id)] = serialDrafts[row.item_id];
        }
      }
      await (window as any).api.acceptInventory(sessionId, { serialsByItem });
      onSession(null);
      setRows([]);
      setSerialDrafts({});
      onChanged();
      onNotice(tr('Ревизия принята — партии сохранены, корректировки в журнале', 'Stocktake accepted — lots kept, adjustments in the journal'));
    } catch (acceptError: any) {
      setError(acceptError?.message || tr('Не удалось принять ревизию', 'Could not accept stocktake'));
    }
  }

  async function assignStocktake() {
    if (!stocktakeLocationId) { setError(tr('Выберите ячейку назначения', 'Select target bin')); return; }
    if (!stocktakeCart.length) { setError(tr('Сначала отсканируйте товары', 'Scan items first')); return; }
    if (!(await askConfirm(tr(`Назначить ${stocktakeCart.length} позиций в выбранную ячейку? Партии не схлопываются.`, `Assign ${stocktakeCart.length} lines to the selected bin? Lots are not merged.`)))) return;
    try {
      await (window as any).api.assignStocktake(
        Number(stocktakeLocationId),
        stocktakeCart.map((entry) => ({
          item_id: entry.item.id,
          quantity: entry.quantity,
          serials: Number(entry.item.track_serials) ? (stocktakeSerials[entry.item.id] || '') : undefined,
        })),
      );
      onStocktakeChange([]);
      setStocktakeSerials({});
      setError('');
      onChanged();
      onNotice(tr('Быстрая инвентаризация записана', 'Quick count saved'));
    } catch (assignError: any) {
      setError(assignError?.message || tr('Не удалось назначить остатки', 'Could not assign stock'));
    }
  }

  const pickEmpty = tr('Выберите склад / подсклад / ячейку', 'Select warehouse / sub-warehouse / bin');

  return <>
    <div className="page-header">
      <div>
        <div className="section-label">{tr('Склад', 'Warehouse')}</div>
        <h1>{t('inventory')}</h1>
        <p>{tr('Пересчёт ячейки, быстрый счёт и складские акты', 'Bin recount, quick count, and warehouse acts')}</p>
      </div>
      <div className="filter-row">
        <button className={`filter-chip ${tab === 'cell' ? 'active' : ''}`} onClick={() => setTab('cell')}>{tr('Ревизия ячейки', 'Bin stocktake')}</button>
        <button className={`filter-chip ${tab === 'free' ? 'active' : ''}`} onClick={() => setTab('free')}>{tr('Быстрый счёт', 'Quick count')}</button>
        <button className={`filter-chip ${tab === 'ops' ? 'active' : ''}`} onClick={() => setTab('ops')}>{tr('Складские акты', 'Warehouse acts')}</button>
      </div>
    </div>

    {tab === 'cell' && (
      <section className="card audit-panel">
        <div className="scanner-controls inventory-location-controls">
          <LocationPicker
            label={tr('Адрес ревизии', 'Stocktake location')}
            value={locationId}
            onChange={setLocationId}
            disabled={Boolean(sessionId)}
            emptyLabel={pickEmpty}
          />
          {!sessionId ? (
            <button className="btn btn-primary" onClick={start}>{tr('Начать ревизию', 'Start stocktake')}</button>
          ) : (
            <>
              <span className="connection-state connected">{tr('Акт открыт — сканер в режиме ревизии', 'Session open — scanner in stocktake mode')}</span>
              <button className="btn btn-secondary" onClick={compare}>{tr('Показать расхождения', 'Show variances')}</button>
              <button className="btn btn-danger" onClick={accept}>{tr('Принять факт', 'Accept counts')}</button>
              <button className="btn btn-text" onClick={() => onSession(null)}>{tr('Закрыть акт', 'Close session')}</button>
            </>
          )}
        </div>
        {sessionId && (
          <p className="audit-hint">
            {tr(
              'Скан в выбранной ячейке: +1 к факту. При принятии партии не схлопываются; недостача — FIFO/FEFO; для излишка серийных укажите S/N в таблице.',
              'Scan in the selected bin: +1 to count. On accept lots stay separate; shortage uses FIFO/FEFO; for serial surplus enter S/N in the table.',
            )}
          </p>
        )}
        {error && tab === 'cell' && <div className="form-error">{error}</div>}
      </section>
    )}

    {tab === 'cell' && sessionId && (
      <section className="table-wrap">
        <div className="table-header">
          <div><div className="section-label">{tr('Сверка', 'Reconciliation')}</div><h2>{tr('Расхождения', 'Variances')}</h2></div>
          <div className="table-caption">{tr('Позиции', 'Lines')}: {rows.length}</div>
        </div>
        {rows.length === 0 ? (
          <div className="empty"><h3>{tr('Расхождений пока нет', 'No variances yet')}</h3><p>{tr('После сканов нажмите «Показать расхождения».', 'After scanning, click “Show variances”.')}</p></div>
        ) : (
          <div className="table-scroll">
            <table>
              <thead><tr><th>{tr('Товар', 'Item')}</th><th>{tr('Ожидалось', 'Expected')}</th><th>{tr('Факт', 'Counted')}</th><th>{tr('Разница', 'Variance')}</th><th>{tr('Серии (излишек / опц. недостача)', 'Serials (surplus / opt. shortage)')}</th></tr></thead>
              <tbody>
                {rows.map((row) => {
                  const needsSurplusSerials = Number(row.track_serials) && Number(row.difference) > 0;
                  const optionalShortageSerials = Number(row.track_serials) && Number(row.difference) < 0;
                  return (
                    <tr key={row.item_id}>
                      <td className="strong clickable-row" onClick={() => onOpenItem(row.barcode)}>
                        {row.name}
                        <div className="subtext">{row.barcode}{Number(row.track_lots) ? tr(', партии', ', lots') : ''}{Number(row.track_serials) ? ', S/N' : ''}</div>
                      </td>
                      <td>{row.base_quantity}</td>
                      <td>{row.counted_quantity}</td>
                      <td className={row.difference < 0 ? 'negative-difference' : 'positive-difference'}>{row.difference > 0 ? '+' : ''}{row.difference}</td>
                      <td>
                        {(needsSurplusSerials || optionalShortageSerials) ? (
                          <textarea
                            rows={2}
                            placeholder={needsSurplusSerials
                              ? tr(`Ровно ${row.difference} серий, каждая с новой строки`, `Exactly ${row.difference} serials, one per line`)
                              : tr('Пусто = старейшие на ячейке; или перечислите серии', 'Empty = oldest in bin; or list serials')}
                            value={serialDrafts[row.item_id] || ''}
                            onChange={(e) => setSerialDrafts((cur) => ({ ...cur, [row.item_id]: e.target.value }))}
                          />
                        ) : (
                          <span className="subtext">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    )}

    {tab === 'ops' && (
      <StockOpsPanel
        onNotice={onNotice}
        onChanged={onChanged}
        launchKind={stockLaunch}
        onLaunchConsumed={() => setStockLaunch(null)}
        accented={accentedOps}
      />
    )}

    {tab === 'free' && (
      <section className="card audit-panel">
        <p className="audit-hint">
          {tr(
            'Скан в корзину, затем назначение в ячейку. Партии не схлопываются; для серийного излишка укажите S/N.',
            'Scan into the cart, then assign to a bin. Lots stay separate; for serial surplus enter S/N.',
          )}
        </p>
        <div className="scanner-controls inventory-location-controls">
          <LocationPicker
            label={tr('Адрес назначения', 'Target location')}
            value={stocktakeLocationId}
            onChange={setStocktakeLocationId}
            emptyLabel={pickEmpty}
          />
          <button className="btn btn-primary" onClick={assignStocktake} disabled={!stocktakeCart.length}>{tr('Назначить всё в ячейку', 'Assign all to bin')}</button>
          <button className="btn btn-text" onClick={() => { onStocktakeChange([]); setStocktakeSerials({}); }} disabled={!stocktakeCart.length}>{tr('Очистить список', 'Clear list')}</button>
        </div>
        {error && tab === 'free' && <div className="form-error">{error}</div>}
        <div className="table-scroll" style={{ marginTop: 16 }}>
          <table>
            <thead><tr><th>{tr('Товар', 'Item')}</th><th>{tr('Отсканировано', 'Scanned')}</th><th>{tr('Серии', 'Serials')}</th><th></th></tr></thead>
            <tbody>
              {stocktakeCart.length === 0 && <tr><td colSpan={4} style={{ textAlign: 'center', color: 'var(--muted)', padding: 24 }}>{tr('Пока пусто — сканируйте штрихкоды', 'Empty — scan barcodes')}</td></tr>}
              {stocktakeCart.map((entry) => (
                <tr key={entry.item.id}>
                  <td className="strong">{entry.item.name}<div className="subtext">{entry.item.barcode || tr('Ещё не задан', 'Not set yet')}{Number(entry.item.track_serials) ? ', S/N' : ''}</div></td>
                  <td><strong>{entry.quantity}</strong> {entry.item.unit_symbol || defaultUnit}</td>
                  <td>
                    {Number(entry.item.track_serials) ? (
                      <textarea
                        rows={2}
                        placeholder={tr('S/N при излишке (по числу шт.)', 'S/N when adding stock (one per unit)')}
                        value={stocktakeSerials[entry.item.id] || ''}
                        onChange={(e) => setStocktakeSerials((cur) => ({ ...cur, [entry.item.id]: e.target.value }))}
                      />
                    ) : <span className="subtext">—</span>}
                  </td>
                  <td><button className="btn btn-danger" onClick={() => onStocktakeChange(stocktakeCart.filter((row) => row.item.id !== entry.item.id))}>{tr('Убрать', 'Remove')}</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    )}
  </>;
}