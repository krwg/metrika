import { useEffect, useMemo, useState } from 'react';
import PrintJobDialog, { type PrintFormChoice, type PrintJobResult } from './PrintJobDialog';
import OnboardingChecklist from './OnboardingChecklist';
import { greetingName } from '../userProfile';
import { useI18n } from '../i18n';

type Props = {
  refreshToken: number;
  session?: any;
  onCreate: () => void;
  onOpenItem: (barcode: string) => void;
  onOpenPage?: (page: string, opts?: { historyType?: string }) => void;
  onNotice?: (message: string) => void;
};

export default function Dashboard({ refreshToken, session, onCreate, onOpenItem, onOpenPage, onNotice }: Props) {
  const { tr, t, locale } = useI18n();
  const [data, setData] = useState<any | null>(null);
  const [error, setError] = useState('');
  const [printOpen, setPrintOpen] = useState(false);
  const [printForms, setPrintForms] = useState<PrintFormChoice[]>([]);
  const [printBusy, setPrintBusy] = useState(false);
  const [expanded, setExpanded] = useState<Record<string, boolean>>({
    stats: true,
    chart: true,
    categories: true,
    low: true,
    lots: true,
  });

  useEffect(() => {
    let active = true;
    (window as any).api.getDashboardAnalytics().then((result: any) => { if (active) { setData(result); setError(''); } }).catch(() => { if (active) setError(tr('Не удалось загрузить обзор склада', 'Could not load warehouse overview')); });
    return () => { active = false; };
  }, [refreshToken, tr]);

  const operationLabel = (type: string) => ({
    in: tr('Приход', 'Receipt'),
    out: tr('Расход', 'Issue'),
    move: tr('Перемещение', 'Transfer'),
  }[type] || type);

  const roleLabels: Record<string, string> = {
    admin: tr('Администратор', 'Administrator'),
    user: tr('Пользователь', 'User'),
    operator: tr('Оператор', 'Operator'),
  };
  const name = greetingName(session?.user);
  const role = roleLabels[session?.user?.role] || tr('Пользователь', 'User');
  const hello = useMemo(() => {
    const hour = new Date().getHours();
    if (hour >= 5 && hour < 12) return tr('Доброе утро', 'Good morning');
    if (hour >= 12 && hour < 17) return tr('Добрый день', 'Good afternoon');
    if (hour >= 17 && hour < 23) return tr('Добрый вечер', 'Good evening');
    return tr('Доброй ночи', 'Good night');
  }, [refreshToken, tr]);
  const dateLocale = locale === 'ru' ? 'ru-RU' : 'en-US';

  const trend = data?.movementTrend || [];
  const maxMovement = Math.max(1, ...trend.map((row: any) => Math.max(Number(row.received) || 0, Number(row.issued) || 0)));
  const cellN = Number(data?.cell_count) || Number(data?.location_count) || 0;
  const occN = Number(data?.occupied_cells) || Number(data?.occupied_locations) || 0;
  const occupancy = data?.occupancy_pct != null
    ? Number(data.occupancy_pct)
    : (cellN ? Math.round((occN / cellN) * 100) : 0);
  const fillHint = Number(data?.capacity_total) > 0
    ? `${Number(data.filled_capacity || 0).toLocaleString(dateLocale)} / ${Number(data.capacity_total).toLocaleString(dateLocale)} ${tr('по вместимости', 'by capacity')}`
    : (cellN > 0 ? tr(`${occN} из ${cellN} ячеек занято`, `${occN} of ${cellN} bins occupied`) : (occN > 0 ? tr(`${occN} адресов с остатком`, `${occN} locations with stock`) : tr('ячейки не заданы', 'bins not configured')));

  function toggle(key: string) {
    setExpanded((current) => ({ ...current, [key]: !current[key] }));
  }

  async function openStockPrint() {
    setPrintBusy(true);
    try {
      const templates = (await (window as any).api.listPrintTemplates?.()) || [];
      const stock = (templates as any[])
        .filter((t) => !t.kinds?.length || t.kinds.includes('stock') || t.kinds.includes('*'))
        .map((t) => ({
          id: t.id,
          label: t.name,
          hint: t.hint || t.formCode || '',
          isDefault: t.id === 'sys-stock-compact' || t.id === 'sys-stock',
        }));
      const forms = stock.length
        ? stock.map((f, idx) => ({ ...f, isDefault: f.id === 'sys-stock-compact' || (idx === 0 && !stock.some((s) => s.id === 'sys-stock-compact')) }))
        : [{ id: 'sys-stock', label: tr('Ведомость остатков', 'Stock listing'), isDefault: true }];
      setPrintForms(forms);
      setPrintOpen(true);
    } catch (e: any) {
      onNotice?.(e?.message || tr('Не удалось загрузить формы печати', 'Could not load print forms'));
    } finally {
      setPrintBusy(false);
    }
  }

  async function confirmStockPrint(job: PrintJobResult) {
    setPrintBusy(true);
    try {
      const result = await (window as any).api.printStockReport('all', {
        templateId: job.formId,
        destination: job.destination,
        deviceName: job.deviceName,
        copies: job.copies,
      });
      if (result === null) onNotice?.(tr('Печать отменена', 'Print cancelled'));
      else if (result?.path) onNotice?.(tr(`PDF сохранён: ${result.path}`, `PDF saved: ${result.path}`));
      else if (result?.destination === 'printer') onNotice?.(tr(`Отправлено на принтер: ${result.deviceName || ''}`, `Sent to printer: ${result.deviceName || ''}`));
      else onNotice?.(tr('Ведомость остатков сформирована', 'Stock listing generated'));
      setPrintOpen(false);
    } catch (e: any) {
      onNotice?.(e?.message || tr('Не удалось сформировать ведомость остатков', 'Could not generate stock listing'));
    } finally {
      setPrintBusy(false);
    }
  }

  return <>
    <div className="page-header">
      <div>
        <div className="section-label">{role}</div>
        <h1>{hello}, {name}</h1>
        <p>{tr('Операционная панель · статистика, остатки, пополнение и движение за текущий месяц', 'Operations panel · stats, stock, replenishment and movement for the current month')}</p>
      </div>
      <div className="table-actions">
        <button className="btn btn-secondary" onClick={() => onOpenPage?.('documents')}>{t('documents')}</button>
        <button className="btn btn-secondary" onClick={() => onOpenPage?.('history')}>{t('history')}</button>
        <button className="btn btn-secondary" onClick={() => void openStockPrint()} disabled={printBusy}>{tr('Печать остатков', 'Print stock')}</button>
        <button className="btn btn-primary" onClick={onCreate}>{tr('Новый товар', 'New item')}</button>
      </div>
    </div>
    {error && <div className="form-error page-error">{error}</div>}

    <OnboardingChecklist
      refreshToken={refreshToken}
      onOpenPage={(p) => onOpenPage?.(p)}
      onNotice={onNotice}
      onCreateItem={onCreate}
    />

    <button type="button" className="dashboard-section-toggle" onClick={() => toggle('stats')}>
      <span>{tr('Сводка', 'Summary')}</span><strong>{expanded.stats ? '▾' : '▸'}</strong>
    </button>
    {expanded.stats && (
      <div className="dashboard-grid dashboard-summary-grid">
        <StatCard label={t('items')} value={data?.item_count || 0} hint={tr('активных позиций каталога', 'active catalog lines')} onClick={() => onOpenPage?.('items')} />
        <StatCard label={t('units')} value={data?.total_units || 0} hint={tr('физический запас по складу', 'physical stock in warehouse')} onClick={() => onOpenPage?.('locations')} />
        <StatCard label={tr('Заполненность', 'Utilization')} value={`${occupancy}%`} hint={fillHint} onClick={() => onOpenPage?.('locations')} />
        <StatCard label={tr('Ниже минимума', 'Below minimum')} value={data?.low_stock_count || 0} hint={tr('позиций для пополнения', 'lines to replenish')} warning={Number(data?.low_stock_count) > 0} onClick={() => onOpenPage?.('replenishment')} />
        <StatCard label={tr('Приход за месяц', 'Receipts this month')} value={data?.month_received || 0} hint={tr('единиц принято', 'units received')} onClick={() => onOpenPage?.('history', { historyType: 'in' })} />
        <StatCard label={tr('Расход за месяц', 'Issues this month')} value={data?.month_issued || 0} hint={tr('единиц списано', 'units issued')} onClick={() => onOpenPage?.('history', { historyType: 'out' })} />
        <StatCard label={tr('Активные проекты', 'Active projects')} value={data?.active_projects || 0} hint={tr('черновики и резервы', 'drafts and reserves')} onClick={() => onOpenPage?.('projects')} />
        <StatCard label={tr('Просроченные', 'Overdue')} value={data?.overdue_projects || 0} hint={tr('проектов с истекшим сроком', 'projects past due')} warning={Number(data?.overdue_projects) > 0} onClick={() => onOpenPage?.('projects')} />
        <StatCard
          label={tr('Срок годности', 'Shelf life')}
          value={Number(data?.expired_count || 0) + Number(data?.expiring_count || 0)}
          hint={`${data?.expired_count || 0} ${tr('просроч.', 'expired')} · ${data?.expiring_count || 0} ${tr('истекает', 'expiring')}`}
          warning={Number(data?.expired_count || 0) + Number(data?.expiring_count || 0) > 0}
          onClick={() => onOpenPage?.('quality')}
        />
        <StatCard label={tr('Перемещения за месяц', 'Transfers this month')} value={data?.month_moved || 0} hint={tr('единиц перемещено', 'units moved')} onClick={() => onOpenPage?.('history', { historyType: 'move' })} />
        <StatCard label={tr('Черновики документов', 'Draft documents')} value={data?.open_documents || 0} hint={tr('непроведённых документов', 'unposted documents')} onClick={() => onOpenPage?.('documents')} />
        <StatCard label={tr('Заказы поставщику', 'Purchase orders')} value={data?.open_purchase_orders || 0} hint={tr('черновики и в работе', 'drafts and in progress')} onClick={() => onOpenPage?.('purchases')} />
      </div>
    )}

    <div className="dashboard-insights dashboard-ops-grid">
      <section className="card dashboard-chart">
        <div className="table-header">
          <button type="button" className="dashboard-section-toggle inline" onClick={() => toggle('chart')}>
            <div><div className="section-label">{tr('Динамика склада', 'Warehouse trend')}</div><h2>{tr('Движение за 14 дней', 'Movement over 14 days')}</h2></div>
            <strong>{expanded.chart ? '▾' : '▸'}</strong>
          </button>
          <div className="chart-legend"><span className="legend-in">{tr('Приход', 'Receipt')}</span><span className="legend-out">{tr('Расход', 'Issue')}</span></div>
        </div>
        {expanded.chart && (
          <div className="movement-chart clickable-row" onClick={() => onOpenPage?.('abc')} title={tr('Открыть аналитику', 'Open analytics')}>
            {trend.map((day: any) => (
              <div className="movement-day" key={day.day} title={`${day.day}: +${day.received} / -${day.issued}`}>
                <div className="movement-bars">
                  <span className="movement-bar received" style={{ height: `${Math.max(3, Number(day.received) / maxMovement * 100)}%` }} />
                  <span className="movement-bar issued" style={{ height: `${Math.max(3, Number(day.issued) / maxMovement * 100)}%` }} />
                </div>
                <small>{new Date(`${day.day}T00:00:00`).toLocaleDateString(dateLocale, { day: 'numeric', month: 'short' })}</small>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="card dashboard-categories">
        <button type="button" className="dashboard-section-toggle inline" onClick={() => toggle('categories')}>
          <div><div className="section-label">{tr('Структура остатков', 'Stock structure')}</div><h2>{tr('По категориям', 'By category')}</h2></div>
          <strong>{expanded.categories ? '▾' : '▸'}</strong>
        </button>
        {expanded.categories && (
          (data?.categoryStock || []).length ? data.categoryStock.map((category: any, index: number) => {
            const max = Math.max(1, ...data.categoryStock.map((entry: any) => Number(entry.total_units) || 0));
            return (
              <div className="dashboard-category clickable-row" key={category.name} onClick={() => onOpenPage?.('categories')}>
                <div>
                  <span className={`category-rank rank-${index % 4}`}>{String(index + 1).padStart(2, '0')}</span>
                  <strong>{category.name}</strong>
                  <small>{category.item_count} {tr('поз.', 'items')}</small>
                </div>
                <div className="category-stock-bar"><span style={{ width: `${Math.max(3, Number(category.total_units) / max * 100)}%` }} /></div>
                <b>{category.total_units}</b>
              </div>
            );
          }) : <div className="empty"><p>{tr('Добавьте категории и товары.', 'Add categories and items.')}</p></div>
        )}
      </section>

      <section className="card dashboard-ops-card">
        <div className="table-header">
          <button type="button" className="dashboard-section-toggle inline" onClick={() => toggle('low')}>
            <div>
              <div className="section-label">{tr('Контроль запасов', 'Stock control')}</div>
              <h2>{tr('Ниже минимума', 'Below minimum')} · {data?.low_stock_count || 0}</h2>
            </div>
            <strong>{expanded.low ? '▾' : '▸'}</strong>
          </button>
          <button type="button" className="btn btn-text" onClick={() => onOpenPage?.('replenishment')}>{t('replenishment')} →</button>
        </div>
        {expanded.low && (
          <div className="dashboard-ops-body">
            {(data?.lowStock || []).length
              ? data.lowStock.slice(0, 8).map((item: any) => (
                <div className="replenishment-row clickable-row" key={item.id} onClick={() => onOpenItem(item.barcode || String(item.id))}>
                  <div><strong>{item.name}</strong><small>{item.category || tr('Без категории', 'Uncategorized')}</small></div>
                  <span>{item.available ?? item.total_qty} {tr('доступно', 'available')}</span>
                  <b>{tr('мин.', 'min.')} {item.min_stock}</b>
                  <span className="shortage-value">−{Math.max(0, Number(item.min_stock) - Number(item.available ?? item.total_qty))}</span>
                </div>
              ))
              : <div className="empty"><h3>{tr('Пополнение не требуется', 'No replenishment needed')}</h3><p>{tr('Все товары на уровне минимума или выше.', 'All items are at or above minimum.')}</p></div>}
          </div>
        )}
      </section>

      <section className="card dashboard-ops-card">
        <div className="table-header">
          <button type="button" className="dashboard-section-toggle inline" onClick={() => toggle('lots')}>
            <div>
              <div className="section-label">{tr('Партии и журнал', 'Lots and journal')}</div>
              <h2>
                {tr('Сроки', 'Expiry')} · {(Number(data?.expired_count) || 0) + (Number(data?.expiring_count) || 0)}
                {' · '}
                {tr('операции', 'movements')}
              </h2>
            </div>
            <strong>{expanded.lots ? '▾' : '▸'}</strong>
          </button>
          <div className="table-actions">
            <button type="button" className="btn btn-text" onClick={() => onOpenPage?.('quality')}>{t('quality')} →</button>
            <button type="button" className="btn btn-text" onClick={() => onOpenPage?.('history')}>{tr('Журнал', 'Journal')} →</button>
          </div>
        </div>
        {expanded.lots && (
          <div className="dashboard-ops-body dashboard-ops-split">
            <div>
              <div className="section-label" style={{ marginBottom: 6 }}>{tr('Партии', 'Lots')}</div>
              {(data?.expiryLots || []).length
                ? data.expiryLots.slice(0, 5).map((row: any) => (
                  <div
                    className="replenishment-row clickable-row"
                    key={`${row.lot_id}-${row.location_id}`}
                    onClick={() => onOpenItem(row.barcode || String(row.item_id))}
                  >
                    <div>
                      <strong>{row.item_name}</strong>
                      <small>{row.lot_no || tr('без №', 'no #')} · {row.location_name}</small>
                    </div>
                    <span>{row.on_hand}</span>
                    <b className={row.status === 'expired' ? 'shortage-value' : ''}>
                      {row.status === 'expired' ? tr('просроч.', 'expired') : tr(`${row.days_left} дн.`, `${row.days_left} d`)}
                    </b>
                  </div>
                ))
                : <div className="empty"><p>{tr('Сроки в норме.', 'Expiry dates OK.')}</p></div>}
            </div>
            <div>
              <div className="section-label" style={{ marginBottom: 6 }}>{tr('Последние операции', 'Recent movements')}</div>
              {(data?.recent || []).length
                ? data.recent.slice(0, 5).map((entry: any) => (
                  <div
                    className={`activity-row ${entry.item_name ? 'clickable-row' : ''}`}
                    key={entry.id}
                    onClick={() => entry.item_barcode && onOpenItem(entry.item_barcode)}
                  >
                    <span className={`activity-type activity-${entry.type}`}>{operationLabel(entry.type)}</span>
                    <div>
                      <strong>{entry.item_name || tr('Товар удалён', 'Item removed')}</strong>
                      <small>{new Date(entry.timestamp).toLocaleString(dateLocale)}</small>
                    </div>
                    <b>{entry.type === 'out' ? '−' : entry.type === 'in' ? '+' : ''}{entry.quantity}</b>
                  </div>
                ))
                : <div className="empty"><p>{tr('Операций пока нет.', 'No movements yet.')}</p></div>}
            </div>
          </div>
        )}
      </section>
    </div>
    <PrintJobDialog
      open={printOpen}
      title={tr('Печать остатков', 'Print stock')}
      forms={printForms}
      defaultFormId={printForms.find((f) => f.isDefault)?.id || printForms[0]?.id}
      busy={printBusy}
      onClose={() => setPrintOpen(false)}
      onSubmit={confirmStockPrint}
    />
  </>;
}

function StatCard({ label, value, hint, warning, onClick }: { label: string; value: string | number; hint: string; warning?: boolean; onClick?: () => void }) {
  return (
    <button type="button" className={`stat-card ${warning ? 'warning' : ''} ${onClick ? 'stat-card-clickable' : ''}`} onClick={onClick}>
      <div className="stat-label">{label}</div>
      <div className="stat-value">{value}</div>
      <div className="stat-hint">{hint}</div>
    </button>
  );
}
