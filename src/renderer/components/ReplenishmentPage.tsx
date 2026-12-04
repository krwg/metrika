import { useEffect, useMemo, useState } from 'react';
import { useCurrency } from '../currency';
import { useI18n } from '../i18n';

type Props = {
  refreshToken: number;
  onNotice: (message: string) => void;
  onOpenItem: (barcode: string) => void;
  onChanged?: () => void;
};

export default function ReplenishmentPage({ refreshToken, onNotice, onOpenItem, onChanged }: Props) {
  const { tr, locale } = useI18n();
  const numberLocale = locale === 'en' ? 'en-US' : 'ru-RU';
  const { symbol } = useCurrency();
  const [leadDays, setLeadDays] = useState(14);
  const [safetyDays, setSafetyDays] = useState(7);
  const [rows, setRows] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [onlyCritical, setOnlyCritical] = useState(false);
  const [onlySuggested, setOnlySuggested] = useState(true);
  const [selected, setSelected] = useState<Record<number, boolean>>({});
  const [excluded, setExcluded] = useState<Record<number, boolean>>({});
  const [suppliers, setSuppliers] = useState<any[]>([]);
  const [supplierId, setSupplierId] = useState('');
  const [savedViews, setSavedViews] = useState<any[]>([]);
  const [viewName, setViewName] = useState('');
  const [activeViewId, setActiveViewId] = useState<number | null>(null);

  async function reloadViews() {
    try {
      const next = await (window as any).api.listSavedListViews('replenishment');
      setSavedViews(Array.isArray(next) ? next : []);
    } catch {
      setSavedViews([]);
    }
  }

  useEffect(() => { void reloadViews(); }, [refreshToken]);

  function applyView(row: any) {
    try {
      const params = typeof row.params_json === 'string' ? JSON.parse(row.params_json || '{}') : (row.params || {});
      setSearch(String(params.search || ''));
      setOnlyCritical(Boolean(params.onlyCritical));
      setOnlySuggested(params.onlySuggested !== false);
      setLeadDays(Math.min(90, Math.max(1, Number(params.leadDays) || 14)));
      setSafetyDays(Math.min(60, Math.max(0, Number(params.safetyDays) || 7)));
      setSupplierId(params.supplierId != null ? String(params.supplierId) : '');
      setActiveViewId(Number(row.id) || null);
    } catch {
      setError(tr('Не удалось применить представление', 'Failed to apply view'));
    }
  }

  async function saveCurrentView() {
    const name = viewName.trim()
      || (search.trim() ? `${tr('Поиск', 'Search')}: ${search.trim()}` : onlyCritical ? tr('Критичные', 'Critical') : tr('План пополнения', 'Replenishment plan'));
    try {
      await (window as any).api.saveListView({
        name,
        list_key: 'replenishment',
        params: { search, onlyCritical, onlySuggested, leadDays, safetyDays, supplierId },
      });
      setViewName('');
      await reloadViews();
      onNotice(tr(`Представление «${name}» сохранено`, `View «${name}» saved`));
    } catch (e: any) {
      setError(e?.message || tr('Не удалось сохранить представление', 'Failed to save view'));
    }
  }

  async function removeView(id: number) {
    try {
      await (window as any).api.deleteSavedListView(id);
      if (activeViewId === id) setActiveViewId(null);
      await reloadViews();
    } catch (e: any) {
      setError(e?.message || tr('Не удалось удалить представление', 'Failed to delete view'));
    }
  }

  useEffect(() => {
    let active = true;
    setLoading(true);
    Promise.all([
      (window as any).api.getReplenishmentPlan(
        leadDays,
        safetyDays,
        supplierId ? Number(supplierId) : null,
        { onlySuggested, forecastDays: leadDays + safetyDays },
      ),
      (window as any).api.getSuppliers(),
    ])
      .then(([result, supplierList]) => {
        if (!active) return;
        setRows(result || []);
        setSuppliers(supplierList || []);
        setError('');
      })
      .catch((loadError: any) => { if (active) setError(loadError?.message || tr('Не удалось рассчитать план', 'Failed to calculate plan')); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [leadDays, safetyDays, supplierId, onlySuggested, refreshToken, tr]);

  const visible = useMemo(() => {
    const q = search.trim().toLocaleLowerCase();
    return rows.filter((row) => {
      if (excluded[row.id]) return false;
      if (onlyCritical && !(
        Number(row.coverage_days) <= leadDays
        || Number(row.available) <= Number(row.min_stock || 0)
        || (row.reorder_point != null && Number(row.available) <= Number(row.reorder_point))
      )) return false;
      return !q || `${row.name} ${row.sku || ''} ${row.category || ''}`.toLocaleLowerCase().includes(q);
    });
  }, [rows, search, onlyCritical, leadDays, excluded]);

  const selectedRows = visible.filter((row) => selected[row.id]);
  const totalUnits = selectedRows.length
    ? selectedRows.reduce((sum, row) => sum + Number(row.suggested_quantity || 0), 0)
    : visible.reduce((sum, row) => sum + Number(row.suggested_quantity || 0), 0);
  const totalCost = selectedRows.length
    ? selectedRows.reduce((sum, row) => sum + Number(row.estimated_cost || 0), 0)
    : visible.reduce((sum, row) => sum + Number(row.estimated_cost || 0), 0);
  const critical = visible.filter((row) => Number(row.coverage_days) != null && Number(row.coverage_days) <= leadDays).length;

  function toggleAll(value: boolean) {
    const next: Record<number, boolean> = {};
    visible.forEach((row) => { next[row.id] = value; });
    setSelected(next);
  }

  async function exportPlan() {
    const source = selectedRows.length ? selectedRows : visible;
    const file = await (window as any).api.exportCsv(source.map((row) => ({
      [tr('Артикул', 'SKU')]: row.sku,
      [tr('Товар', 'Item')]: row.name,
      [tr('Категория', 'Category')]: row.category,
      [tr('Доступно', 'Available')]: row.available,
      [tr('Резерв', 'Reserved')]: row.reserved,
      [tr('Уже в PO', 'Already on PO')]: row.already_ordered,
      [tr('Среднее/день', 'Avg/day')]: row.average_daily,
      [tr('Тренд', 'Trend')]: `${row.trend_pct}%`,
      [tr('Сезонность', 'Seasonality')]: row.seasonal_factor,
      Lead: row.lead_days_used,
      [tr('Цель', 'Target')]: row.target_stock,
      [tr('Заказать', 'Order qty')]: row.suggested_quantity,
      [tr('Оценка стоимости', 'Est. cost')]: row.estimated_cost,
    })), 'metrika-replenishment-plan');
    if (file) onNotice(tr(`План экспортирован: ${file}`, `Plan exported: ${file}`));
  }

  async function createPurchaseFromSelection() {
    const source = selectedRows.length ? selectedRows : visible.slice(0, 30);
    if (!source.length) { onNotice(tr('Нет позиций для заказа', 'No lines to order')); return; }
    try {
      const created = await (window as any).api.createPurchaseOrder({
        supplier_id: supplierId ? Number(supplierId) : null,
        note: tr(`План пополнения: поставка ${leadDays} дн., страховой ${safetyDays} дн.`, `Replenishment plan: lead ${leadDays}d, safety ${safetyDays}d`),
      });
      for (const row of source) {
        await (window as any).api.addPurchaseItem(
          created.id,
          row.id,
          row.suggested_quantity,
          row.supplier_unit_price ?? row.unit_price ?? undefined,
        );
      }
      onNotice(tr(`Создан PO с ${source.length} позициями`, `PO created with ${source.length} lines`));
      onChanged?.();
      setSelected({});
    } catch (e: any) {
      setError(e?.message || tr('Не удалось создать заказ на закупку', 'Failed to create purchase order'));
    }
  }

  return (
    <>
      <div className="page-header">
        <div>
          <div className="section-label">{tr('Склад', 'Warehouse')}</div>
          <h1>{tr('Пополнение', 'Replenishment')}</h1>
          <p>{tr('Потребность по расходу, резервам и открытым заказам', 'Need from usage, reserves, and open purchase orders')}</p>
        </div>
        <div className="order-actions">
          <button className="btn btn-secondary" onClick={exportPlan} disabled={!visible.length}>{tr('Экспорт CSV', 'Export CSV')}</button>
          <button className="btn btn-primary" onClick={createPurchaseFromSelection} disabled={!visible.length}>{tr('Создать PO', 'Create PO')}</button>
        </div>
      </div>

      <section className="card warehouse-panel">
        <div className="warehouse-toolbar">
          <label className="warehouse-field">
            <span>{tr('Поставка, дн.', 'Lead, days')}</span>
            <input type="number" min="1" max="90" value={leadDays} onChange={(e) => setLeadDays(Number(e.target.value) || 1)} />
          </label>
          <label className="warehouse-field">
            <span>{tr('Страховой, дн.', 'Safety, days')}</span>
            <input type="number" min="0" max="60" value={safetyDays} onChange={(e) => setSafetyDays(Number(e.target.value) || 0)} />
          </label>
          <label className="warehouse-field warehouse-field-grow">
            <span>{tr('Поиск', 'Search')}</span>
            <input
              value={search}
              onChange={(e) => { setSearch(e.target.value); setActiveViewId(null); }}
              placeholder={tr('Товар, артикул, категория', 'Item, SKU, category')}
            />
          </label>
          <label className="warehouse-field">
            <span>{tr('Поставщик PO', 'PO supplier')}</span>
            <select value={supplierId} onChange={(e) => { setSupplierId(e.target.value); setActiveViewId(null); }}>
              <option value="">{tr('Не выбран', 'Not selected')}</option>
              {suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </label>
          <label className="warehouse-field">
            <span>{tr('Срез', 'View')}</span>
            <input
              value={viewName}
              onChange={(e) => setViewName(e.target.value)}
              placeholder={tr('Название', 'Name')}
              onKeyDown={(e) => { if (e.key === 'Enter') void saveCurrentView(); }}
            />
          </label>
          <div className="warehouse-toolbar-actions">
            <button type="button" className="btn btn-secondary" onClick={() => void saveCurrentView()}>{tr('Сохранить', 'Save')}</button>
          </div>
        </div>
        <div className="warehouse-toolbar-filters">
          <label className={`warehouse-toggle ${onlySuggested ? 'is-on' : ''}`}>
            <input type="checkbox" checked={onlySuggested} onChange={(e) => { setOnlySuggested(e.target.checked); setActiveViewId(null); }} />
            {tr('Только к заказу', 'To order only')}
          </label>
          <label className={`warehouse-toggle ${onlyCritical ? 'is-on' : ''}`}>
            <input type="checkbox" checked={onlyCritical} onChange={(e) => { setOnlyCritical(e.target.checked); setActiveViewId(null); }} />
            {tr('Только критичные', 'Critical only')}
          </label>
          {savedViews.map((row) => (
            <span key={row.id} className={`filter-chip ${activeViewId === row.id ? 'active' : ''}`}>
              <button type="button" className="btn btn-text warehouse-view-name" onClick={() => applyView(row)}>{row.name}</button>
              <button type="button" className="btn btn-text warehouse-view-remove" title={tr('Удалить', 'Delete')} onClick={() => void removeView(row.id)}>×</button>
            </span>
          ))}
        </div>
      </section>

      {error && <div className="form-error page-error">{error}</div>}

      <div className="warehouse-stats">
        <div className="stat-card">
          <div className="stat-label">{tr('К заказу', 'To order')}</div>
          <div className="stat-value">{visible.length}</div>
          <div className="stat-hint">{tr('позиций', 'lines')}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">{tr('Единиц', 'Units')}</div>
          <div className="stat-value">{totalUnits}</div>
          <div className="stat-hint">{selectedRows.length ? tr('выбрано', 'selected') : tr('все видимые', 'all visible')}</div>
        </div>
        <div className="stat-card warning">
          <div className="stat-label">{tr('Критичные', 'Critical')}</div>
          <div className="stat-value">{critical}</div>
          <div className="stat-hint">{tr('покрытие ≤ поставки', 'coverage ≤ lead')}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">{tr('Оценка', 'Estimate')}</div>
          <div className="stat-value">{Math.round(totalCost).toLocaleString(numberLocale)}</div>
          <div className="stat-hint">{symbol}</div>
        </div>
      </div>

      <section className="table-wrap warehouse-panel">
        <div className="table-header">
          <div>
            <div className="section-label">{tr('План', 'Plan')}</div>
            <h2>{tr('Что заказать', 'What to order')}</h2>
          </div>
          <div className="table-actions">
            <button type="button" className="btn btn-text" onClick={() => toggleAll(true)}>{tr('Выбрать все', 'Select all')}</button>
            <button type="button" className="btn btn-text" onClick={() => toggleAll(false)}>{tr('Снять', 'Clear')}</button>
            <span className="warehouse-count">{loading ? tr('Расчёт', 'Calculating') : `${visible.length}`}</span>
          </div>
        </div>
        {visible.length ? (
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th></th>
                  <th>{tr('Товар', 'Item')}</th>
                  <th>{tr('Доступно', 'Available')}</th>
                  <th>{tr('В PO', 'On PO')}</th>
                  <th>{tr('Ср/день', 'Avg/day')}</th>
                  <th>{tr('Тренд', 'Trend')}</th>
                  <th>{tr('Сезон', 'Season')}</th>
                  <th>{tr('Прогноз', 'Forecast')}</th>
                  <th>{tr('Покрытие', 'Coverage')}</th>
                  <th>{tr('Цель', 'Target')}</th>
                  <th>{tr('Заказать', 'Order')}</th>
                  <th>{symbol}/{tr('шт', 'pc')}</th>
                  <th>{symbol}</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {visible.map((row) => (
                  <tr key={row.id} className={selected[row.id] ? 'row-selected' : ''}>
                    <td>
                      <input
                        type="checkbox"
                        checked={Boolean(selected[row.id])}
                        onChange={(e) => setSelected({ ...selected, [row.id]: e.target.checked })}
                      />
                    </td>
                    <td className="strong clickable-row" onClick={() => onOpenItem(row.barcode)}>
                      {row.name}
                      <div className="subtext mono">{row.sku || '—'}, {row.category || tr('Без категории', 'No category')}</div>
                    </td>
                    <td>
                      {row.available}
                      <div className="subtext">
                        {tr('резерв', 'resv')} {row.reserved}
                        {row.reorder_point != null ? `, ${tr('точка', 'ROP')} ${row.reorder_point}` : ''}
                      </div>
                    </td>
                    <td>{row.already_ordered || 0}</td>
                    <td>{row.average_daily}</td>
                    <td className={Number(row.trend_pct) > 20 ? 'coverage-warning' : ''}>
                      {row.trend_pct > 0 ? '+' : ''}{row.trend_pct}%
                    </td>
                    <td>{row.seasonal_factor ?? '—'}</td>
                    <td>
                      {Number(row.forecast_qty || 0).toLocaleString(numberLocale, { maximumFractionDigits: 1 })}
                      <div className="subtext">{tr('на', 'over')} {row.forecast_horizon_days || (leadDays + safetyDays)} {tr('дн.', 'd')}</div>
                    </td>
                    <td>
                      {row.coverage_days == null
                        ? '—'
                        : <span className={row.coverage_days <= leadDays ? 'coverage-warning' : ''}>{row.coverage_days} {tr('дн.', 'd')}</span>}
                    </td>
                    <td>{row.target_stock}</td>
                    <td>
                      <strong className="reorder-quantity">{row.suggested_quantity}</strong>
                      {(row.moq_used > 0 || row.pack_used > 1) && (
                        <div className="subtext">MOQ {row.moq_used || 0}, ×{row.pack_used || 1}</div>
                      )}
                    </td>
                    <td>
                      {Number(row.unit_price || 0).toLocaleString(numberLocale, { maximumFractionDigits: 2 })}
                      {row.supplier_name ? <div className="subtext">{row.supplier_name}</div> : null}
                    </td>
                    <td>{Math.round(Number(row.estimated_cost || 0)).toLocaleString(numberLocale)}</td>
                    <td>
                      <button type="button" className="btn btn-text" onClick={() => setExcluded({ ...excluded, [row.id]: true })}>
                        {tr('Убрать', 'Remove')}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="empty">
            <h3>{loading ? tr('Считаем план', 'Calculating') : (onlySuggested ? tr('Заказывать нечего', 'Nothing to order') : tr('Нет расхода', 'No usage'))}</h3>
            <p>{loading
              ? tr('Спрос, резерв и открытые заказы.', 'Demand, reserves, and open orders.')
              : (onlySuggested
                ? tr('Остаток и открытые PO покрывают цель. Снимите «Только к заказу».', 'Stock and open POs cover the target. Clear To order only.')
                : tr('За период нет расхода по каталогу.', 'No catalog issues in this period.'))}</p>
          </div>
        )}
      </section>
    </>
  );
}
