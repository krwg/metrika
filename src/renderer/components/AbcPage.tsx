import { useI18n } from '../i18n';
import { useEffect, useMemo, useState } from 'react';
import DateField from './DateField';
import CategoryPicker from './CategoryPicker';
import ThemedSelect from './ThemedSelect';
import { useCurrency } from '../currency';

type TabId = 'abc' | 'abcxyz' | 'value' | 'movements';

export default function AbcPage({ refreshToken, onOpenItem }: { refreshToken: number; onOpenItem: (barcode: string) => void }) {
  const { tr, locale } = useI18n();
  const { money: moneyFmt } = useCurrency();
  const money = (n: number) => moneyFmt(n, { maximumFractionDigits: 0 });
  const [tab, setTab] = useState<TabId>('abc');
  const [rows, setRows] = useState<any[]>([]);
  const [movements, setMovements] = useState<any[]>([]);
  const [stockValue, setStockValue] = useState<{ rows: any[]; items: any[]; total: any; missing_cost?: number } | null>(null);
  const [days, setDays] = useState(90);
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [moveType, setMoveType] = useState('');
  const [groupBy, setGroupBy] = useState('item');
  const [xyzFilter, setXyzFilter] = useState('all');
  const [saved, setSaved] = useState<any[]>([]);
  const [saveName, setSaveName] = useState('');
  const [notice, setNotice] = useState('');

  const periodOptions = useMemo(() => [
    { value: '30', label: tr('30 дней', '30 days') },
    { value: '90', label: tr('90 дней', '90 days') },
    { value: '180', label: tr('180 дней', '180 days') },
    { value: '365', label: tr('365 дней', '365 days') },
  ], [tr]);

  const periodHint = from && to ? `${from} — ${to}` : tr(`за ${days} дн.`, `last ${days} days`);

  async function reloadSaved() {
    try {
      setSaved((await (window as any).api.listSavedReports?.()) || []);
    } catch {
      setSaved([]);
    }
  }

  useEffect(() => { void reloadSaved(); }, [refreshToken]);

  useEffect(() => {
    if (tab !== 'abc' && tab !== 'abcxyz') return;
    const filter = from && to ? { from, to } : { days };
    (window as any).api.getAbcAnalysis(filter).then(setRows).catch(() => setRows([]));
  }, [refreshToken, tab, days, from, to]);

  useEffect(() => {
    if (tab !== 'movements') return;
    (window as any).api.getMovementAnalytics({
      days,
      from: from || undefined,
      to: to || undefined,
      type: moveType || undefined,
      groupBy,
    }).then(setMovements).catch(() => setMovements([]));
  }, [refreshToken, tab, days, from, to, moveType, groupBy]);

  useEffect(() => {
    if (tab !== 'value') return;
    (window as any).api.getStockValue?.().then(setStockValue).catch(() => setStockValue(null));
  }, [refreshToken, tab]);

  const summary = useMemo(() => rows.reduce((result, row) => {
    result[row.abc_class] += 1;
    result.units += Number(row.used_qty) || 0;
    result.stock += Number(row.total_stock) || 0;
    result.cost += Number(row.stock_cost) || 0;
    if (row.xyz_class === 'X') result.X += 1;
    if (row.xyz_class === 'Y') result.Y += 1;
    if (row.xyz_class === 'Z') result.Z += 1;
    return result;
  }, { A: 0, B: 0, C: 0, X: 0, Y: 0, Z: 0, units: 0, stock: 0, cost: 0 }), [rows]);

  const visibleRows = useMemo(() => {
    const query = search.trim().toLocaleLowerCase();
    return rows.filter((row) => {
      if (categoryFilter !== 'all' && (row.category || tr('Без категории', 'Uncategorized')) !== categoryFilter) return false;
      if (tab === 'abcxyz' && xyzFilter !== 'all' && row.xyz_class !== xyzFilter) return false;
      if (query && !`${row.name} ${row.barcode} ${row.sku || ''} ${row.abcxyz || ''}`.toLocaleLowerCase().includes(query)) return false;
      return true;
    });
  }, [rows, search, categoryFilter, tab, xyzFilter, tr]);

  const slowStock = rows.filter((row) => Number(row.total_stock) > 0 && Number(row.used_qty) === 0);

  const matrix = useMemo(() => {
    const cells: Record<string, number> = {};
    for (const a of ['A', 'B', 'C']) {
      for (const x of ['X', 'Y', 'Z']) cells[`${a}${x}`] = 0;
    }
    for (const row of rows) {
      const key = String(row.abcxyz || `${row.abc_class}${row.xyz_class || 'Z'}`);
      if (cells[key] != null) cells[key] += 1;
    }
    return cells;
  }, [rows]);

  async function saveCurrent() {
    const dateLabel = new Date().toLocaleDateString(locale === 'en' ? 'en-US' : 'ru-RU');
    const name = saveName.trim() || tr(`Отчёт ${tab.toUpperCase()} · ${dateLabel}`, `Report ${tab.toUpperCase()} · ${dateLabel}`);
    try {
      await (window as any).api.saveReport({
        name,
        report_type: tab === 'value' ? 'stock_value' : tab,
        params: { days, from, to, categoryFilter, moveType, groupBy, xyzFilter, search },
      });
      setSaveName('');
      setNotice(tr(`Сохранено: ${name}`, `Saved: ${name}`));
      await reloadSaved();
    } catch (e: any) {
      setNotice(e?.message || tr('Не удалось сохранить', 'Could not save'));
    }
  }

  function applySaved(report: any) {
    let params: any = {};
    try { params = JSON.parse(report.params_json || '{}'); } catch { params = {}; }
    const type = String(report.report_type || 'abc');
    setTab(type === 'stock_value' ? 'value' : type as TabId);
    if (params.days) setDays(Number(params.days) || 90);
    setFrom(params.from || '');
    setTo(params.to || '');
    setCategoryFilter(params.categoryFilter || 'all');
    setMoveType(params.moveType || '');
    setGroupBy(params.groupBy || 'item');
    setXyzFilter(params.xyzFilter || 'all');
    setSearch(params.search || '');
    setNotice(tr(`Открыт: ${report.name}`, `Opened: ${report.name}`));
  }

  async function removeSaved(id: number) {
    try {
      await (window as any).api.deleteSavedReport(id);
      await reloadSaved();
    } catch (e: any) {
      setNotice(e?.message || tr('Не удалось удалить', 'Could not delete'));
    }
  }

  const showPeriod = tab === 'abc' || tab === 'abcxyz' || tab === 'movements';

  return <>
    <div className="page-header">
      <div>
        <div className="section-label">{tr('Планирование и аналитика', 'Planning and analytics')}</div>
        <h1>{tr('Аналитика', 'Analytics')}</h1>
        <p>{tr('ABC/XYZ, стоимость запасов и разрезы движений. Сохраняйте типовые срезы.', 'ABC/XYZ, stock value, and movement breakdowns. Save typical slices.')}</p>
      </div>
    </div>

    <section className="table-wrap warehouse-panel abc-panel">
      <div className="warehouse-toolbar-filters abc-tab-row">
        <button type="button" className={`filter-chip ${tab === 'abc' ? 'active' : ''}`} onClick={() => setTab('abc')}>ABC</button>
        <button type="button" className={`filter-chip ${tab === 'abcxyz' ? 'active' : ''}`} onClick={() => setTab('abcxyz')}>ABC-XYZ</button>
        <button type="button" className={`filter-chip ${tab === 'value' ? 'active' : ''}`} onClick={() => setTab('value')}>{tr('Стоимость', 'Value')}</button>
        <button type="button" className={`filter-chip ${tab === 'movements' ? 'active' : ''}`} onClick={() => setTab('movements')}>{tr('Движения', 'Movements')}</button>
      </div>
      {showPeriod && (
        <div className="warehouse-toolbar-dense">
          <div className="warehouse-toolbar-row">
            <label className="warehouse-field">
              <span>{tr('Период', 'Period')}</span>
              <ThemedSelect
                aria-label={tr('Период', 'Period')}
                value={String(days)}
                onChange={(next) => { setDays(Number(next) || 90); setFrom(''); setTo(''); }}
                options={periodOptions}
              />
            </label>
            <div className="warehouse-field">
              <DateField label={tr('С', 'From')} value={from} onChange={setFrom} />
            </div>
            <div className="warehouse-field">
              <DateField label={tr('По', 'To')} value={to} onChange={setTo} />
            </div>
          </div>
        </div>
      )}
      <div className="abc-saved-bar">
        <div className="abc-saved-meta">
          <span className="section-label">{tr('Сохранённые отчёты', 'Saved reports')}</span>
          <span className="subtext">{tr('Вкладка и фильтры', 'Tab and filters')}</span>
        </div>
        <div className="abc-saved-actions">
          <input
            value={saveName}
            onChange={(e) => setSaveName(e.target.value)}
            placeholder={tr('Название среза', 'Slice name')}
            aria-label={tr('Название среза', 'Slice name')}
          />
          <button type="button" className="btn btn-secondary warehouse-toolbar-inline-btn" onClick={() => void saveCurrent()}>{tr('Сохранить', 'Save')}</button>
        </div>
        {saved.length > 0 && (
          <div className="warehouse-toolbar-filters abc-saved-chips">
            {saved.map((r) => (
              <span key={r.id} className="filter-chip">
                <button type="button" className="btn btn-text warehouse-view-name" onClick={() => applySaved(r)}>{r.name}</button>
                <button type="button" className="btn btn-text warehouse-view-remove" title={tr('Удалить', 'Delete')} onClick={() => void removeSaved(r.id)}>×</button>
              </span>
            ))}
          </div>
        )}
        {notice && <p className="subtext abc-saved-notice">{notice}</p>}
      </div>
    </section>

    {(tab === 'abc' || tab === 'abcxyz') && <>
      <div className="abc-metrics-compact">
        <span><strong>{summary.units}</strong> {tr('расход', 'usage')} <small>{periodHint}</small></span>
        <span><strong>{summary.stock}</strong> {tr('остаток', 'on hand')}</span>
        <span><strong>{money(summary.cost)}</strong> {tr('себестоимость', 'stock cost')}</span>
        <span><strong>{slowStock.length}</strong> {tr('без расхода', 'no usage')}</span>
      </div>
      <div className={`abc-summary abc-summary-compact${tab === 'abcxyz' ? ' abc-summary-xyz' : ''}`}>
        <div className="abc-card a"><strong>A</strong><span>{summary.A} — {tr('до 80% спроса', 'up to 80% demand')}</span></div>
        <div className="abc-card b"><strong>B</strong><span>{summary.B} — {tr('след. 15%', 'next 15%')}</span></div>
        <div className="abc-card c"><strong>C</strong><span>{summary.C} — {tr('хвост', 'remainder')}</span></div>
        {tab === 'abcxyz' && (
          <>
            <div className="abc-card a"><strong>X</strong><span>{summary.X} · CV&lt;0.5</span></div>
            <div className="abc-card b"><strong>Y</strong><span>{summary.Y} · CV&lt;1</span></div>
            <div className="abc-card c"><strong>Z</strong><span>{summary.Z} · {tr('нестаб.', 'volatile')}</span></div>
          </>
        )}
      </div>
      {tab === 'abcxyz' && (
        <section className="table-wrap" style={{ marginBottom: 12 }}>
          <div className="table-header">
            <div><div className="section-label">{tr('Матрица', 'Matrix')}</div><h2>ABC × XYZ</h2></div>
          </div>
          <div className="table-scroll">
            <table>
              <thead>
                <tr><th></th><th>X</th><th>Y</th><th>Z</th></tr>
              </thead>
              <tbody>
                {(['A', 'B', 'C'] as const).map((a) => (
                  <tr key={a}>
                    <td className="strong">{a}</td>
                    <td>{matrix[`${a}X`]}</td>
                    <td>{matrix[`${a}Y`]}</td>
                    <td>{matrix[`${a}Z`]}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
      <section className="table-wrap">
        <div className="table-header">
          <div><div className="section-label">{tab === 'abcxyz' ? 'ABC-XYZ' : tr('Приоритет хранения', 'Storage priority')}</div><h2>{tab === 'abcxyz' ? tr('Спрос, вариативность, запас', 'Demand, variability, stock') : tr('Спрос и покрытие', 'Demand and coverage')}</h2></div>
          <span className="table-caption">{tr('Показано', 'Showing')} {visibleRows.length} {tr('из', 'of')} {rows.length}</span>
        </div>
        <div className="analytics-list-tools compact-filters">
          <input aria-label={tr('Поиск', 'Search')} placeholder={tr('Название, штрихкод или артикул', 'Name, barcode, or SKU')} value={search} onChange={(event) => setSearch(event.target.value)} />
          <CategoryPicker
            label={tr('Категория', 'Category')}
            value={categoryFilter === 'all' ? '' : categoryFilter}
            onChange={(name) => setCategoryFilter(name || 'all')}
            emptyLabel={tr('Все категории', 'All categories')}
          />
          {tab === 'abcxyz' && (
            <ThemedSelect
              aria-label="XYZ"
              value={xyzFilter}
              onChange={setXyzFilter}
              options={[
                { value: 'all', label: tr('Все XYZ', 'All XYZ') },
                { value: 'X', label: 'X' },
                { value: 'Y', label: 'Y' },
                { value: 'Z', label: 'Z' },
              ]}
            />
          )}
        </div>
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>{tr('Класс', 'Class')}</th>
                {tab === 'abcxyz' && <th>XYZ</th>}
                <th>{tr('Товар', 'Item')}</th>
                <th>{tr('Категория', 'Category')}</th>
                <th>{tr('Расход', 'Usage')}</th>
                <th>{tr('Доля накопительно', 'Cumulative share')}</th>
                <th>{tr('Остаток', 'On hand')}</th>
                {tab === 'abcxyz' && <th>CV</th>}
                <th>{tr('Себест.', 'Cost')}</th>
                <th>{tr('Покрытие', 'Coverage')}</th>
                <th>{tr('Рекомендация', 'Recommendation')}</th>
              </tr>
            </thead>
            <tbody>
              {visibleRows.map((row) => (
                <tr key={row.id} className="clickable-row" onClick={() => onOpenItem(row.barcode)}>
                  <td><span className={`abc-badge ${String(row.abc_class).toLowerCase()}`}>{row.abc_class}</span></td>
                  {tab === 'abcxyz' && <td><span className={`abc-badge ${String(row.xyz_class || 'z').toLowerCase()}`}>{row.xyz_class}</span></td>}
                  <td className="strong">{row.name}<div className="subtext mono">{row.sku || row.barcode}</div></td>
                  <td>{row.category || tr('Без категории', 'Uncategorized')}</td>
                  <td>{row.used_qty}</td>
                  <td><div className="share-cell"><span>{row.cumulative_share}%</span><div><i style={{ width: `${Math.min(100, Number(row.cumulative_share) || 0)}%` }} /></div></div></td>
                  <td>{row.total_stock}</td>
                  {tab === 'abcxyz' && <td>{row.cv >= 100 ? '—' : row.cv}</td>}
                  <td>{money(row.stock_cost || 0)}</td>
                  <td>{row.coverage_days == null ? tr('Нет расхода', 'No usage') : <span className={row.coverage_days <= 14 ? 'coverage-warning' : ''}>{row.coverage_days} {tr('дн.', 'd')}</span>}</td>
                  <td>
                    {tab === 'abcxyz'
                      ? (row.abcxyz === 'AX' ? tr('Страховой запас, точный прогноз', 'Safety stock, tight forecast')
                        : row.abcxyz === 'AZ' ? tr('Ручной контроль, буфер', 'Manual control, buffer')
                        : row.abc_class === 'C' ? tr('Минимальный запас', 'Minimum stock')
                        : tr('Регулярный контроль', 'Regular review'))
                      : (row.abc_class === 'A' ? tr('Ближе к зоне сборки; контроль дефицита', 'Near pick zone; watch shortages')
                        : row.abc_class === 'B' ? tr('Средняя доступность, регулярный контроль', 'Medium availability, regular review')
                        : tr('Резервная зона; проверить излишки', 'Reserve zone; check excess'))}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>}

    {tab === 'value' && (
      <>
        <div className="abc-metrics-compact">
          <span><strong>{money(stockValue?.total?.cost_value || 0)}</strong> {tr('себестоимость', 'stock cost')}</span>
          <span><strong>{money(stockValue?.total?.sale_value || 0)}</strong> {tr('по цене продажи', 'at sale price')}</span>
          <span><strong>{Number(stockValue?.total?.qty || 0).toLocaleString(locale === 'en' ? 'en-US' : 'ru-RU')}</strong> {tr('единиц', 'units')}</span>
          <span><strong>{stockValue?.missing_cost || 0}</strong> {tr('без учётной цены', 'missing cost')}</span>
        </div>
        <section className="table-wrap">
          <div className="table-header">
            <div><div className="section-label">{tr('По категориям', 'By category')}</div><h2>{tr('Стоимость запасов', 'Stock value')}</h2></div>
          </div>
          <div className="table-scroll">
            <table>
              <thead><tr><th>{tr('Категория', 'Category')}</th><th>{tr('Позиций', 'Items')}</th><th>{tr('Кол-во', 'Qty')}</th><th>{tr('Себестоимость', 'Stock cost')}</th><th>{tr('По продаже', 'At sale')}</th><th>{tr('Доля себест.', 'Cost share')}</th></tr></thead>
              <tbody>
                {(stockValue?.rows || []).map((row) => {
                  const share = stockValue?.total?.cost_value
                    ? Math.round(Number(row.cost_value || 0) * 1000 / Number(stockValue.total.cost_value)) / 10
                    : 0;
                  return (
                    <tr key={row.category}>
                      <td className="strong">{row.category}</td>
                      <td>{row.item_count}</td>
                      <td>{Number(row.qty || 0).toLocaleString(locale === 'en' ? 'en-US' : 'ru-RU')}</td>
                      <td>{money(row.cost_value)}</td>
                      <td>{money(row.sale_value)}</td>
                      <td><div className="share-cell"><span>{share}%</span><div><i style={{ width: `${Math.min(100, share)}%` }} /></div></div></td>
                    </tr>
                  );
                })}
                {!stockValue?.rows?.length && <tr><td colSpan={6} style={{ textAlign: 'center', color: 'var(--muted)', padding: 24 }}>{tr('Нет данных', 'No data')}</td></tr>}
              </tbody>
            </table>
          </div>
        </section>
        <section className="table-wrap">
          <div className="table-header">
            <div><div className="section-label">{tr('Топ позиций', 'Top items')}</div><h2>{tr('По себестоимости остатка', 'By stock cost')}</h2></div>
            <span className="table-caption">{tr('до 500 строк с остатком > 0', 'up to 500 rows with on hand > 0')}</span>
          </div>
          <div className="table-scroll">
            <table>
              <thead><tr><th>{tr('Товар', 'Item')}</th><th>{tr('Категория', 'Category')}</th><th>{tr('Остаток', 'On hand')}</th><th>{tr('Учётная', 'Unit cost')}</th><th>{tr('Себестоимость', 'Stock cost')}</th><th>{tr('Продажа', 'Sale')}</th></tr></thead>
              <tbody>
                {(stockValue?.items || []).map((row) => (
                  <tr key={row.id} className="clickable-row" onClick={() => row.barcode && onOpenItem(row.barcode)}>
                    <td className="strong">{row.name}<div className="subtext mono">{row.sku || row.barcode || '—'}</div></td>
                    <td>{row.category || tr('Без категории', 'Uncategorized')}</td>
                    <td>{Number(row.qty || 0).toLocaleString(locale === 'en' ? 'en-US' : 'ru-RU')}</td>
                    <td>{row.cost_price == null ? '—' : money(row.cost_price)}</td>
                    <td>{money(row.cost_value)}</td>
                    <td>{money(row.sale_value)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </>
    )}

    {tab === 'movements' && (
      <section className="table-wrap">
        <div className="table-header">
          <div><div className="section-label">{tr('Анализ движений', 'Movement analysis')}</div><h2>{tr('Приход · Расход · Перемещение · Корректировка', 'In · Out · Transfer · Adjustment')}</h2></div>
          <span className="table-caption">{movements.length} {tr('групп', 'groups')}</span>
        </div>
        <div className="analytics-list-tools compact-filters">
          <ThemedSelect
            aria-label={tr('Тип движения', 'Movement type')}
            value={moveType}
            onChange={setMoveType}
            options={[
              { value: '', label: tr('Все типы', 'All types') },
              { value: 'in', label: tr('Приход', 'Receipt') },
              { value: 'out', label: tr('Расход', 'Issue') },
              { value: 'move', label: tr('Перемещение', 'Transfer') },
              { value: 'adjustment', label: tr('Корректировка', 'Adjustment') },
            ]}
          />
          <ThemedSelect
            aria-label={tr('Группировка', 'Group by')}
            value={groupBy}
            onChange={setGroupBy}
            options={[
              { value: 'item', label: tr('По товару', 'By item') },
              { value: 'category', label: tr('По категории', 'By category') },
              { value: 'reason', label: tr('По причине', 'By reason') },
              { value: 'project', label: tr('По проекту', 'By project') },
              { value: 'location', label: tr('По ячейке', 'By bin') },
              { value: 'operator', label: tr('По оператору', 'By operator') },
            ]}
          />
        </div>
        <div className="table-scroll">
          <table>
            <thead><tr><th>{tr('Группа', 'Group')}</th><th>{tr('Приход', 'Receipt')}</th><th>{tr('Расход', 'Issue')}</th><th>{tr('Перемещение', 'Transfer')}</th><th>{tr('Корр.', 'Adj.')}</th><th>{tr('Операций', 'Operations')}</th></tr></thead>
            <tbody>
              {movements.length === 0 && <tr><td colSpan={6} style={{ textAlign: 'center', color: 'var(--muted)', padding: 24 }}>{tr('Нет движений за период', 'No movements in period')}</td></tr>}
              {movements.map((row) => (
                <tr key={String(row.key)}>
                  <td className="strong">{row.label}<div className="subtext">{row.extra}</div></td>
                  <td>{row.qty_in || 0}</td>
                  <td>{row.qty_out || 0}</td>
                  <td>{row.qty_move || 0}</td>
                  <td>{row.qty_adjustment || 0}</td>
                  <td>{row.ops}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    )}
  </>;
}