import { useEffect, useMemo, useState } from 'react';
import ItemPickerDialog from './ItemPickerDialog';
import DateField from './DateField';
import LocationPicker from './LocationPicker';
import SuppliersPanel from './SuppliersPanel';
import ThemedSelect from './ThemedSelect';
import PrintJobDialog, { type PrintJobResult } from './PrintJobDialog';
import { useCurrency } from '../currency';
import { useI18n } from '../i18n';
import { askConfirm, askPrompt } from '../confirm';

export default function PurchasesPage({
  refreshToken,
  onChanged,
  onNotice,
  focusOrderId,
  onFocusConsumed,
}: {
  refreshToken: number;
  onChanged: () => void;
  onNotice: (m: string) => void;
  focusOrderId?: number | null;
  onFocusConsumed?: () => void;
}) {
  const { tr, t, locale } = useI18n();
  const numberLocale = locale === 'en' ? 'en-US' : 'ru-RU';
  const PO_STATUS = useMemo(() => ({
    draft: tr('Черновик', 'Draft'),
    ordered: tr('Заказан', 'Ordered'),
    partial: tr('Частично', 'Partial'),
    received: tr('Получен', 'Received'),
    cancelled: tr('Отменён', 'Cancelled'),
  }), [tr, locale]);
  const SHIP_STATUS = useMemo(() => ({
    planned: tr('Запланировано', 'Planned'),
    in_transit: tr('В пути', 'In transit'),
    delivered: tr('Доставлено', 'Delivered'),
    cancelled: tr('Отменено', 'Cancelled'),
  }), [tr, locale]);
  const unitPcs = tr('шт.', 'pcs');
  const unitPack = tr('уп.', 'pack');
  const { symbol, money: moneyFmt } = useCurrency();
  const money = (value: number | null | undefined) => moneyFmt(value, { round: true, maximumFractionDigits: 0 });
  const [tab, setTab] = useState<'orders' | 'suppliers'>('orders');
  const [orders, setOrders] = useState<any[]>([]);
  const [suppliers, setSuppliers] = useState<any[]>([]);
  const [items, setItems] = useState<any[]>([]);
  const [selected, setSelected] = useState<any | null>(null);
  const [lines, setLines] = useState<any[]>([]);
  const [shipments, setShipments] = useState<any[]>([]);
  const [shipForm, setShipForm] = useState({
    carrier: '',
    tracking_no: '',
    shipped_at: '',
    expected_at: '',
    status: 'in_transit',
    note: '',
  });
  const [poForm, setPoForm] = useState({ supplier_id: '', note: '', expected_at: '' });
  const [pickerOpen, setPickerOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [error, setError] = useState('');
  const [planHint, setPlanHint] = useState(0);
  const [receiveLocationId, setReceiveLocationId] = useState('');
  const [receiveQty, setReceiveQty] = useState<Record<number, string>>({});
  const [receivePrice, setReceivePrice] = useState<Record<number, string>>({});
  const [receiveLot, setReceiveLot] = useState<Record<number, string>>({});
  const [receiveExpiry, setReceiveExpiry] = useState<Record<number, string>>({});
  const [receiveSerials, setReceiveSerials] = useState<Record<number, string>>({});
  const [receiveUnpack, setReceiveUnpack] = useState<Record<number, boolean>>({});
  const [receiveContentQty, setReceiveContentQty] = useState<Record<number, string>>({});
  const [actualReceivedAt, setActualReceivedAt] = useState('');
  const [headerDraft, setHeaderDraft] = useState({ supplier_id: '', note: '', expected_at: '' });
  const [printBusy, setPrintBusy] = useState(false);
  const [printForms, setPrintForms] = useState<Array<{ id: string; label: string; hint: string; isDefault?: boolean }>>([]);
  const [printFormId, setPrintFormId] = useState('gost-order');
  const [printOpen, setPrintOpen] = useState(false);
  const [savedViews, setSavedViews] = useState<any[]>([]);
  const [viewName, setViewName] = useState('');
  const [activeViewId, setActiveViewId] = useState<number | null>(null);

  async function reloadViews() {
    try {
      const rows = await (window as any).api.listSavedListViews('purchases');
      setSavedViews(Array.isArray(rows) ? rows : []);
    } catch {
      setSavedViews([]);
    }
  }

  function applyView(row: any) {
    try {
      const params = typeof row.params_json === 'string' ? JSON.parse(row.params_json || '{}') : (row.params || {});
      setSearch(String(params.search || ''));
      setStatusFilter(String(params.statusFilter || 'all'));
      setTab(params.tab === 'suppliers' ? 'suppliers' : 'orders');
      setActiveViewId(Number(row.id) || null);
    } catch {
      setError(tr('Не удалось применить представление', 'Failed to apply view'));
    }
  }

  async function saveCurrentView() {
    const name = viewName.trim()
      || (search.trim() ? `${tr('Поиск', 'Search')}: ${search.trim()}` : statusFilter !== 'all' ? `${tr('Статус', 'Status')}: ${PO_STATUS[statusFilter] || statusFilter}` : tr('Закупки', 'Purchases'));
    try {
      await (window as any).api.saveListView({
        name,
        list_key: 'purchases',
        params: { search, statusFilter, tab },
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

  async function load() {
    setOrders((await (window as any).api.getPurchaseOrders()) || []);
    setSuppliers((await (window as any).api.getSuppliers()) || []);
    setItems((await (window as any).api.getItems()) || []);
    try {
      const plan = await (window as any).api.getReplenishmentPlan(14, 7);
      setPlanHint((plan || []).length);
    } catch { setPlanHint(0); }
  }

  async function openOrder(order: any) {
    const details = await (window as any).api.getPurchaseDetails(order.id);
    setSelected(details.order);
    setLines(details.lines || []);
    setShipments(details.shipments || []);
    setShipForm({
      carrier: '',
      tracking_no: '',
      shipped_at: '',
      expected_at: details.order?.expected_at || '',
      status: 'in_transit',
      note: '',
    });
    setHeaderDraft({
      supplier_id: details.order?.supplier_id ? String(details.order.supplier_id) : '',
      note: details.order?.note || '',
      expected_at: details.order?.expected_at || '',
    });
    const nextQty: Record<number, string> = {};
    const nextPrice: Record<number, string> = {};
    for (const line of details.lines || []) {
      const rem = Math.max(0, Number(line.remaining_qty ?? (line.quantity - (line.received_qty || 0))));
      nextQty[line.item_id] = rem > 0 ? String(rem) : '0';
      nextPrice[line.item_id] = line.actual_unit_price != null
        ? String(line.actual_unit_price)
        : (line.unit_price != null ? String(line.unit_price) : '');
    }
    setReceiveQty(nextQty);
    setReceivePrice(nextPrice);
    setReceiveLot({});
    setReceiveExpiry({});
    setReceiveSerials({});
    const nextUnpack: Record<number, boolean> = {};
    const nextContent: Record<number, string> = {};
    for (const line of details.lines || []) {
      nextUnpack[line.item_id] = Boolean(line.unpack_default);
      if (line.default_content_qty != null) nextContent[line.item_id] = String(line.default_content_qty);
    }
    setReceiveUnpack(nextUnpack);
    setReceiveContentQty(nextContent);
    setActualReceivedAt(details.order?.actual_received_at || new Date().toISOString().slice(0, 10));
    if (details.order?.receive_location_id) {
      setReceiveLocationId(String(details.order.receive_location_id));
    }
  }

  async function addShipment() {
    if (!selected?.id) return;
    try {
      await (window as any).api.addPurchaseShipment(selected.id, shipForm);
      onNotice(tr('Отправление добавлено', 'Shipment added'));
      await openOrder(selected);
      await load();
      onChanged();
    } catch (e: any) {
      setError(e?.message || tr('Не удалось добавить отправление', 'Failed to add shipment'));
    }
  }

  async function setShipmentStatus(id: number, status: string) {
    try {
      await (window as any).api.updatePurchaseShipment(id, { status });
      if (selected) await openOrder(selected);
      onChanged();
    } catch (e: any) {
      setError(e?.message || tr('Не удалось обновить статус', 'Failed to update status'));
    }
  }

  async function removeShipment(id: number) {
    if (!(await askConfirm(tr('Удалить отправление?', 'Delete shipment?')))) return;
    try {
      await (window as any).api.deletePurchaseShipment(id);
      if (selected) await openOrder(selected);
      onChanged();
    } catch (e: any) {
      setError(e?.message || tr('Не удалось удалить отправление', 'Failed to delete shipment'));
    }
  }

  useEffect(() => { load(); }, [refreshToken]);
  useEffect(() => { void reloadViews(); }, [refreshToken]);

  useEffect(() => {
    if (focusOrderId == null) return;
    setTab('orders');
    void (async () => {
      try {
        const list = await (window as any).api.getPurchaseOrders();
        setOrders(list || []);
        const order = (list || []).find((o: any) => Number(o.id) === Number(focusOrderId));
        if (order) await openOrder(order);
        else onNotice(tr(`Заказ #${focusOrderId} не найден`, `Order #${focusOrderId} not found`));
      } catch (e: any) {
        onNotice(e?.message || tr('Не удалось открыть заказ', 'Failed to open order'));
      } finally {
        onFocusConsumed?.();
      }
    })();
  }, [focusOrderId]);

  async function openPrintPicker() {
    if (!selected) return;
    setPrintBusy(true);
    try {
      const forms = (await (window as any).api.listPrintForms?.('po')) || [];
      setPrintForms(forms);
      setPrintFormId(forms.find((f: any) => f.isDefault)?.id || forms[0]?.id || 'gost-order');
      setPrintOpen(true);
    } catch (e: any) {
      onNotice(e?.message || tr('Не удалось загрузить формы', 'Failed to load print forms'));
    } finally {
      setPrintBusy(false);
    }
  }

  async function confirmPrint(job: PrintJobResult) {
    if (!selected) return;
    setPrintBusy(true);
    try {
      const result = await (window as any).api.printDocument('po', String(selected.id), job.formId, {
        destination: job.destination,
        deviceName: job.deviceName,
        copies: job.copies,
      });
      if (result?.path) onNotice(tr(`PDF сохранён: ${result.path}`, `PDF saved: ${result.path}`));
      else if (result === null) onNotice(tr('Печать отменена', 'Print cancelled'));
      else if (result?.destination === 'printer') onNotice(tr(`Отправлено на принтер: ${result.deviceName || ''}`, `Sent to printer: ${result.deviceName || ''}`));
      setPrintOpen(false);
    } catch (e: any) {
      onNotice(e?.message || tr('Не удалось напечатать', 'Failed to print'));
    } finally {
      setPrintBusy(false);
    }
  }

  const filteredOrders = useMemo(() => {
    const q = search.trim().toLocaleLowerCase();
    return orders.filter((o) => {
      if (statusFilter !== 'all' && o.status !== statusFilter) return false;
      return !q || `${o.order_no} ${o.supplier_name || ''} ${o.note || ''}`.toLocaleLowerCase().includes(q);
    });
  }, [orders, search, statusFilter]);

  const planTotal = lines.reduce((sum, line) => sum + Number(line.quantity || 0) * Number(line.unit_price || 0), 0);
  const factTotal = lines.reduce((sum, line) => {
    const qty = Number(line.received_qty || 0);
    const price = line.actual_unit_price ?? line.unit_price;
    return sum + qty * Number(price || 0);
  }, 0);
  const canEditLines = selected && (selected.status === 'draft' || selected.status === 'ordered');
  const canReceive = selected && (selected.status === 'ordered' || selected.status === 'partial');
  const canUnreceive = selected && (selected.status === 'partial' || selected.status === 'received');

  async function createPo(event: React.FormEvent) {
    event.preventDefault();
    try {
      const result = await (window as any).api.createPurchaseOrder({
        supplier_id: poForm.supplier_id ? Number(poForm.supplier_id) : null,
        note: poForm.note,
        expected_at: poForm.expected_at || null,
      });
      setPoForm({ supplier_id: '', note: '', expected_at: '' });
      await load();
      const list = await (window as any).api.getPurchaseOrders();
      const created = (list || []).find((o: any) => o.id === result.id);
      if (created) await openOrder(created);
      onChanged();
    } catch (e: any) { setError(e?.message || tr('Не удалось создать PO', 'Failed to create PO')); }
  }

  async function saveHeader() {
    if (!selected || !canEditLines) return;
    try {
      await (window as any).api.updatePurchaseOrder(selected.id, {
        supplier_id: headerDraft.supplier_id ? Number(headerDraft.supplier_id) : null,
        note: headerDraft.note,
        expected_at: headerDraft.expected_at || null,
      });
      await openOrder(selected);
      await load();
      onChanged();
      onNotice(tr('Шапка заказа сохранена', 'Order header saved'));
      setError('');
    } catch (e: any) {
      setError(e?.message || tr('Не удалось сохранить шапку', 'Failed to save header'));
    }
  }

  async function addLine(item: any, quantity: number) {
    if (!selected) return;
    try {
      await (window as any).api.addPurchaseItem(selected.id, item.id, quantity, item.cost_price ?? null);
      setPickerOpen(false);
      await openOrder(selected);
      onChanged();
    } catch (e: any) { setError(e?.message || tr('Не удалось добавить позицию', 'Failed to add line')); }
  }

  async function saveLine(line: any, patch: { quantity?: number; unit_price?: number | null }) {
    if (!selected) return;
    try {
      await (window as any).api.updatePurchaseItem(selected.id, line.item_id, patch);
      await openOrder(selected);
      onChanged();
    } catch (e: any) {
      setError(e?.message || tr('Не удалось обновить позицию', 'Failed to update line'));
    }
  }

  async function fillFromPlan() {
    try {
      const plan = (await (window as any).api.getReplenishmentPlan(14, 7)) || [];
      if (!plan.length) { onNotice(tr('План пополнения пуст', 'Replenishment plan is empty')); return; }
      const result = await (window as any).api.createPurchaseOrder({
        supplier_id: poForm.supplier_id ? Number(poForm.supplier_id) : null,
        note: tr('Заполнен из умного пополнения', 'Filled from smart replenishment'),
      });
      for (const row of plan.slice(0, 40)) {
        await (window as any).api.addPurchaseItem(result.id, row.id, row.suggested_quantity, row.cost_price ?? null);
      }
      await load();
      const list = await (window as any).api.getPurchaseOrders();
      const created = (list || []).find((o: any) => o.id === result.id);
      if (created) await openOrder(created);
      onNotice(tr(`PO заполнен: ${Math.min(40, plan.length)} позиций из плана`, `PO filled: ${Math.min(40, plan.length)} lines from plan`));
      onChanged();
    } catch (e: any) {
      setError(e?.message || tr('Не удалось заполнить из плана', 'Failed to fill from plan'));
    }
  }

  async function receivePo() {
    if (!selected) return;
    if (!receiveLocationId) { setError(tr('Выберите ячейку приёмки', 'Select receiving bin')); return; }
    const payload = {
      location_id: Number(receiveLocationId),
      actual_received_at: actualReceivedAt || null,
      lines: lines.map((line) => ({
        item_id: line.item_id,
        quantity: Number(receiveQty[line.item_id] || 0),
        unit_price: receivePrice[line.item_id] === '' || receivePrice[line.item_id] == null
          ? undefined
          : Number(receivePrice[line.item_id]),
        lot_no: String(receiveLot[line.item_id] || '').trim() || undefined,
        expiry_date: String(receiveExpiry[line.item_id] || '').trim() || undefined,
        serials: String(receiveSerials[line.item_id] || '')
          .split(/[\n,;\t]+/)
          .map((s) => s.trim())
          .filter(Boolean),
        unpack: receiveUnpack[line.item_id] === true,
        expand_packs: Boolean(line.expand_packs) && receiveUnpack[line.item_id] === true,
        content_qty: receiveContentQty[line.item_id] === '' || receiveContentQty[line.item_id] == null
          ? undefined
          : Number(receiveContentQty[line.item_id]),
      })).filter((row) => row.quantity > 0),
    };
    for (const row of payload.lines) {
      const line = lines.find((l) => l.item_id === row.item_id);
      if (line?.track_serials && !(row.serials && row.serials.length)) {
        setError(tr(`Укажите серийные номера для «${line.item_name}»`, `Enter serial numbers for «${line.item_name}»`));
        return;
      }
      if (line?.track_serials && row.serials && row.serials.length !== row.quantity) {
        setError(tr(`Для «${line.item_name}» кол-во (${row.quantity}) ≠ числу серий (${row.serials.length})`, `For «${line.item_name}» qty (${row.quantity}) ≠ serial count (${row.serials.length})`));
        return;
      }
    }
    if (!payload.lines.length) { setError(tr('Укажите количество хотя бы по одной позиции', 'Enter qty for at least one line')); return; }
    try {
      const result = await (window as any).api.receivePurchaseOrder(selected.id, payload);
      await openOrder(selected);
      await load();
      onChanged();
      onNotice(
        result.unpackedPieces > 0
          ? tr(`Принято ${result.receivedUnits} уп. → ${result.unpackedPieces} шт — ${PO_STATUS[result.status] || result.status}`, `Received ${result.receivedUnits} pack(s) → ${result.unpackedPieces} pc — ${PO_STATUS[result.status] || result.status}`)
          : tr(`Принято ${result.receivedUnits} ед. — статус: ${PO_STATUS[result.status] || result.status}`, `Received ${result.receivedUnits} units — status: ${PO_STATUS[result.status] || result.status}`),
      );
      setError('');
    } catch (e: any) {
      setError(e?.message || tr('Не удалось провести приёмку', 'Failed to post receipt'));
    }
  }

  async function unreceivePo() {
    if (!selected) return;
    if (!(await askConfirm(tr(`Отменить проведение приёмки ${selected.order_no}? Остатки будут сторнированы.`, `Reverse receipt ${selected.order_no}? Stock will be reversed.`)))) return;
    try {
      const result = await (window as any).api.unreceivePurchaseOrder(selected.id);
      await openOrder(selected);
      await load();
      onChanged();
      onNotice(tr(`Отменено движений: ${result.reversed}`, `Movements reversed: ${result.reversed}`));
      setError('');
    } catch (e: any) {
      setError(e?.message || tr('Не удалось отменить проведение', 'Failed to reverse receipt'));
    }
  }

  return (
    <>
      <div className="page-header">
        <div>
          <div className="section-label">{tr('Операции', 'Operations')}</div>
          <h1>{t('purchases')}</h1>
          <p>{tr('Заказы поставщикам, приёмка и печать', 'Supplier orders, receipt, and print')}</p>
        </div>
        <div className="filter-row">
          <button type="button" className={`filter-chip ${tab === 'orders' ? 'active' : ''}`} onClick={() => setTab('orders')}>{tr('Заказы', 'Orders')}</button>
          <button type="button" className={`filter-chip ${tab === 'suppliers' ? 'active' : ''}`} onClick={() => setTab('suppliers')}>{tr('Поставщики', 'Suppliers')}</button>
          {tab === 'orders' && (
            <button
              type="button"
              className="filter-chip"
              onClick={() => void fillFromPlan()}
              disabled={!planHint || !selected}
              title={!selected ? tr('Откройте заказ', 'Open an order') : undefined}
            >
              {tr('Из плана', 'From plan')} ({planHint})
            </button>
          )}
        </div>
      </div>
      {error && <div className="form-error page-error">{error}</div>}

      {tab === 'suppliers' && (
        <SuppliersPanel
          refreshToken={refreshToken}
          onChanged={() => { void load(); onChanged(); }}
          onNotice={onNotice}
        />
      )}

      {tab === 'orders' && (
        <div className="project-layout">
          <section className="card project-list warehouse-panel">
            <div className="table-header"><h2>{tr('Заказы', 'Orders')}</h2><span className="warehouse-count">{filteredOrders.length}</span></div>
            <form className="warehouse-toolbar-simple warehouse-toolbar-row-create" onSubmit={createPo}>
              <label className="warehouse-field warehouse-field-grow">
                <span>{tr('Поставщик', 'Supplier')}</span>
                <ThemedSelect
                  aria-label={tr('Поставщик', 'Supplier')}
                  value={String(poForm.supplier_id || '')}
                  onChange={(supplier_id) => setPoForm({ ...poForm, supplier_id })}
                  options={[
                    { value: '', label: tr('Не выбран', 'Not selected') },
                    ...suppliers.map((s) => ({ value: String(s.id), label: s.name })),
                  ]}
                />
              </label>
              <div className="warehouse-field warehouse-field-date">
                <DateField label={tr('Ожидается', 'Expected')} value={poForm.expected_at} onChange={(expected_at) => setPoForm({ ...poForm, expected_at })} />
              </div>
              <label className="warehouse-field warehouse-field-grow">
                <span>{tr('Комментарий', 'Comment')}</span>
                <input value={poForm.note} onChange={(e) => setPoForm({ ...poForm, note: e.target.value })} />
              </label>
              <div className="warehouse-toolbar-actions">
                <button type="submit" className="btn btn-primary">{tr('Создать', 'Create')}</button>
              </div>
            </form>
            <div className="warehouse-toolbar-simple">
              <label className="warehouse-field warehouse-field-grow">
                <span>{tr('Поиск', 'Search')}</span>
                <input placeholder={tr('Номер, поставщик', 'Number, supplier')} value={search} onChange={(e) => { setSearch(e.target.value); setActiveViewId(null); }} />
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
              <button type="button" className={`filter-chip ${statusFilter === 'all' ? 'active' : ''}`} onClick={() => { setStatusFilter('all'); setActiveViewId(null); }}>{tr('Все', 'All')}</button>
              {Object.entries(PO_STATUS).map(([value, label]) => (
                <button key={value} type="button" className={`filter-chip ${statusFilter === value ? 'active' : ''}`} onClick={() => { setStatusFilter(value); setActiveViewId(null); }}>{label}</button>
              ))}
              {savedViews.map((row) => (
                <span key={row.id} className={`filter-chip ${activeViewId === row.id ? 'active' : ''}`}>
                  <button type="button" className="btn btn-text warehouse-view-name" onClick={() => applyView(row)}>{row.name}</button>
                  <button type="button" className="btn btn-text warehouse-view-remove" title={tr('Удалить', 'Delete')} onClick={() => void removeView(row.id)}>×</button>
                </span>
              ))}
            </div>
            {filteredOrders.map((order) => (
              <div className="project-entry" key={order.id}>
                <button className={`project-row ${selected?.id === order.id ? 'active' : ''}`} onClick={() => openOrder(order)}>
                  <span>
                    <strong>{order.order_no}</strong>
                    <small>
                      {PO_STATUS[order.status] || order.status} — {order.supplier_name || tr('Без поставщика', 'No supplier')} — {order.line_count} {tr('поз.', 'lines')}
                      — {order.received_qty || 0}/{order.total_qty || 0}
                      {order.expected_at ? ` — ${tr('ожид.', 'exp.')} ${order.expected_at}` : ''}
                      {order.actual_received_at ? ` — ${tr('факт', 'actual')} ${order.actual_received_at}` : ''}
                      {Number(order.remaining_qty) > 0 ? ` — ${tr('остаток', 'remaining')} ${order.remaining_qty}` : ''}
                      {Number(order.shipment_count) > 0 ? ` — ${tr('отпр.', 'ship.')} ${order.shipment_count}` : ''}
                      {order.active_tracking ? ` — ${tr('трек', 'track')} ${order.active_tracking}` : ''}
                    </small>
                  </span>
                </button>
                <div className="project-entry-actions">
                  <button
                    type="button"
                    className="btn btn-danger"
                    onClick={async () => {
                      if (!(await askConfirm(tr(`Удалить заказ ${order.order_no}?`, `Delete order ${order.order_no}?`)))) return;
                      try {
                        await (window as any).api.deletePurchaseOrder(order.id);
                        if (selected?.id === order.id) { setSelected(null); setLines([]); setShipments([]); }
                        await load();
                        onChanged();
                        onNotice(tr(`Удалён ${order.order_no}`, `Deleted ${order.order_no}`));
                      } catch (e: any) {
                        setError(e?.message || tr('Не удалось удалить заказ', 'Failed to delete order'));
                      }
                    }}
                  >
                    {tr('Удалить', 'Delete')}
                  </button>
                </div>
              </div>
            ))}
          </section>
          <section className="card project-detail">
            {selected ? (
              <>
                <div className="table-header">
                  <div>
                    <div className="section-label">{tr('Заказ на закупку', 'Purchase order')}</div>
                    <h2>{selected.order_no}</h2>
                    <div className="subtext">
                      {PO_STATUS[selected.status]} — {selected.supplier_name || tr('Без поставщика', 'No supplier')}
                      {selected.expected_at ? ` — ${tr('план поставки', 'planned delivery')} ${selected.expected_at}` : ''}
                      {selected.actual_received_at ? ` — ${tr('факт поставки', 'actual delivery')} ${selected.actual_received_at}` : ''}
                      {selected.receive_location_name ? ` — ${tr('приёмка', 'receipt')}: ${selected.receive_location_name}` : ''}
                      {selected.posted_by ? ` — ${tr('провёл', 'posted by')} ${selected.posted_by}` : ''}
                    </div>
                  </div>
                  <div className="order-actions">
                    <button type="button" className="btn btn-secondary" disabled={printBusy} onClick={() => void openPrintPicker()}>{tr('Печать', 'Print')}</button>
                    {selected.status === 'draft' && (
                      <button className="btn btn-primary" onClick={async () => {
                        try {
                          await (window as any).api.setPurchaseStatus(selected.id, 'ordered');
                          await openOrder(selected); await load(); onChanged();
                        } catch (e: any) { setError(e?.message || tr('Не удалось сменить статус', 'Failed to change status')); }
                      }}>{tr('Отправить', 'Submit')}</button>
                    )}
                    {canEditLines && <button className="btn btn-secondary" onClick={() => setPickerOpen(true)}>{tr('Добавить товар', 'Add item')}</button>}
                    {canUnreceive && <button className="btn btn-secondary" onClick={unreceivePo}>{tr('Отменить проведение', 'Reverse receipt')}</button>}
                    {selected.status === 'draft' && (
                      <button className="btn btn-danger" onClick={async () => {
                        if (!(await askConfirm(tr('Отменить заказ?', 'Cancel order?')))) return;
                        try {
                          await (window as any).api.setPurchaseStatus(selected.id, 'cancelled');
                          await openOrder(selected); await load(); onChanged();
                        } catch (e: any) { setError(e?.message || tr('Не удалось отменить', 'Failed to cancel')); }
                      }}>{tr('Отменить', 'Cancel')}</button>
                    )}
                    <button className="btn btn-danger" onClick={async () => {
                      if (!(await askConfirm(tr(`Удалить заказ ${selected.order_no}?`, `Delete order ${selected.order_no}?`)))) return;
                      try {
                        await (window as any).api.deletePurchaseOrder(selected.id);
                        setSelected(null); setLines([]);
                        await load(); onChanged(); onNotice(tr('Заказ удалён', 'Order deleted'));
                      } catch (e: any) { setError(e?.message || tr('Не удалось удалить', 'Failed to delete')); }
                    }}>{tr('Удалить заказ', 'Delete order')}</button>
                  </div>
                </div>

                {canEditLines && (
                  <form className="warehouse-toolbar-simple warehouse-toolbar-row-create" style={{ marginBottom: 12 }} onSubmit={(e) => { e.preventDefault(); void saveHeader(); }}>
                    <label className="warehouse-field warehouse-field-grow">
                      <span>{tr('Поставщик', 'Supplier')}</span>
                      <ThemedSelect
                        aria-label={tr('Поставщик', 'Supplier')}
                        value={String(headerDraft.supplier_id || '')}
                        onChange={(supplier_id) => setHeaderDraft({ ...headerDraft, supplier_id })}
                        options={[
                          { value: '', label: tr('Не выбран', 'Not selected') },
                          ...suppliers.map((s) => ({ value: String(s.id), label: s.name })),
                        ]}
                      />
                    </label>
                    <div className="warehouse-field warehouse-field-date">
                      <DateField
                        label={tr('Плановая дата поставки', 'Planned delivery date')}
                        value={headerDraft.expected_at}
                        onChange={(expected_at) => setHeaderDraft({ ...headerDraft, expected_at })}
                      />
                    </div>
                    <label className="warehouse-field warehouse-field-grow">
                      <span>{tr('Комментарий', 'Comment')}</span>
                      <input
                        value={headerDraft.note}
                        onChange={(e) => setHeaderDraft({ ...headerDraft, note: e.target.value })}
                      />
                    </label>
                    <div className="warehouse-toolbar-actions">
                      <button type="submit" className="btn btn-secondary">{tr('Сохранить шапку', 'Save header')}</button>
                    </div>
                  </form>
                )}

                {selected.status !== 'cancelled' && (
                  <div className="wizard-stock" style={{ marginBottom: 16 }}>
                    <div className="section-label">{tr('Доставка / трекинг', 'Delivery / tracking')}</div>
                    <p className="subtext">{tr('Несколько отправлений по одному заказу: перевозчик, трек-номер, даты.', 'Multiple shipments per order: carrier, tracking number, dates.')}</p>
                    {shipments.length === 0 && <p className="subtext">{tr('Отправлений пока нет.', 'No shipments yet.')}</p>}
                    {shipments.map((ship) => (
                      <div className="wizard-stock-row" key={ship.id}>
                        <span>
                          <strong>{ship.carrier || tr('Перевозчик не указан', 'Carrier not specified')}</strong>
                          <small className="subtext mono">
                            {ship.tracking_no || tr('без трека', 'no tracking')}
                            {ship.shipped_at ? ` — ${tr('отпр.', 'ship.')} ${ship.shipped_at}` : ''}
                            {ship.expected_at ? ` — ${tr('ожид.', 'exp.')} ${ship.expected_at}` : ''}
                            {ship.delivered_at ? ` — ${tr('достав.', 'deliv.')} ${ship.delivered_at}` : ''}
                            {ship.note ? ` — ${ship.note}` : ''}
                          </small>
                        </span>
                        <strong>{SHIP_STATUS[ship.status] || ship.status}</strong>
                        <div className="row-actions">
                          {ship.status !== 'in_transit' && ship.status !== 'delivered' && (
                            <button type="button" className="btn btn-text" onClick={() => void setShipmentStatus(ship.id, 'in_transit')}>{SHIP_STATUS.in_transit}</button>
                          )}
                          {ship.status !== 'delivered' && (
                            <button type="button" className="btn btn-text" onClick={() => void setShipmentStatus(ship.id, 'delivered')}>{SHIP_STATUS.delivered}</button>
                          )}
                          <button type="button" className="btn btn-text" onClick={() => void removeShipment(ship.id)}>{tr('Удалить', 'Delete')}</button>
                        </div>
                      </div>
                    ))}
                    {selected.status !== 'received' && (
                      <div className="project-create" style={{ marginTop: 8, flexWrap: 'wrap' }}>
                        <input
                          placeholder={tr('Перевозчик (СДЭК, DPD)', 'Carrier (SDEK, DPD)')}
                          value={shipForm.carrier}
                          onChange={(e) => setShipForm({ ...shipForm, carrier: e.target.value })}
                        />
                        <input
                          placeholder={tr('Трек-номер', 'Tracking number')}
                          value={shipForm.tracking_no}
                          onChange={(e) => setShipForm({ ...shipForm, tracking_no: e.target.value })}
                        />
                        <DateField
                          label={tr('Отправлено', 'Shipped')}
                          value={shipForm.shipped_at}
                          onChange={(shipped_at) => setShipForm({ ...shipForm, shipped_at })}
                        />
                        <DateField
                          label={tr('Ожидается', 'Expected')}
                          value={shipForm.expected_at}
                          onChange={(expected_at) => setShipForm({ ...shipForm, expected_at })}
                        />
                        <ThemedSelect
                          aria-label={tr('Статус отправления', 'Shipment status')}
                          value={shipForm.status}
                          onChange={(status) => setShipForm({ ...shipForm, status })}
                          options={Object.entries(SHIP_STATUS).filter(([k]) => k !== 'cancelled').map(([value, label]) => ({ value, label }))}
                        />
                        <input
                          placeholder={tr('Комментарий', 'Comment')}
                          value={shipForm.note}
                          onChange={(e) => setShipForm({ ...shipForm, note: e.target.value })}
                        />
                        <button type="button" className="btn btn-secondary" onClick={() => void addShipment()}>{tr('Добавить отправление', 'Add shipment')}</button>
                      </div>
                    )}
                  </div>
                )}

                {canReceive && (
                  <div className="receive-panel" style={{ marginBottom: 16, padding: '12px 0', borderBottom: '1px solid var(--border)' }}>
                    <div className="section-label">{tr('Проведение приёмки', 'Post receipt')}</div>
                    <div className="project-create" style={{ marginTop: 8 }}>
                      <LocationPicker
                        label={tr('Ячейка приёмки', 'Receiving bin')}
                        value={receiveLocationId}
                        onChange={setReceiveLocationId}
                        allowEmpty={false}
                        emptyLabel={tr('Выберите ячейку', 'Select bin')}
                      />
                      <DateField
                        label={tr('Фактическая дата поставки', 'Actual delivery date')}
                        value={actualReceivedAt}
                        onChange={setActualReceivedAt}
                      />
                      <button type="button" className="btn btn-primary" onClick={receivePo}>{tr('Провести приход', 'Post receipt')}</button>
                    </div>
                    <p className="subtext" style={{ marginTop: 8 }}>
                      {tr('Укажите количество и фактическую цену. Для «Упаковочной закупки» количество в заказе — в упаковках; при приёмке галка «Уп.→шт» кладёт на склад штуки (цена остаётся за упаковку).', 'Enter qty and actual price. For pack-based POs, order qty is in packs; when receiving, «Pack→pc» posts pieces to stock (price stays per pack).')}
                    </p>
                  </div>
                )}

                <div className="table-scroll">
                  <table>
                    <thead>
                      <tr>
                        <th>{tr('Товар', 'Item')}</th>
                        <th>{tr('Заказано', 'Ordered')}</th>
                        <th>{tr('Принято', 'Received')}</th>
                        <th>{tr('Остаток', 'Remaining')}</th>
                        {canReceive && <th>{tr('Принять', 'Receive')}</th>}
                        {canReceive && <th>{tr('Уп.→шт', 'Pack→pc')}</th>}
                        {canReceive && <th>{tr('Шт в уп.', 'Pc/pack')}</th>}
                        {canReceive && <th>{tr('Партия', 'Lot')}</th>}
                        {canReceive && <th>{tr('Годен до', 'Expiry')}</th>}
                        {canReceive && <th>{tr('Серии', 'Serials')}</th>}
                        <th>{tr('План цена', 'Plan price')}</th>
                        <th>{tr('Факт цена', 'Actual price')}</th>
                        {canReceive && <th>{tr('Цена приёмки', 'Receipt price')}</th>}
                        <th>{tr('План сумма', 'Plan total')}</th>
                        <th>{tr('Факт сумма', 'Actual total')}</th>
                        <th></th>
                      </tr>
                    </thead>
                    <tbody>
                      {lines.length === 0 && (
                        <tr>
                          <td colSpan={canReceive ? 15 : 9} style={{ textAlign: 'center', color: 'var(--muted)', padding: 24 }}>{tr('Нет позиций', 'No lines')}</td>
                        </tr>
                      )}
                      {lines.map((line) => {
                        const remaining = Math.max(0, Number(line.remaining_qty ?? (line.quantity - (line.received_qty || 0))));
                        const planSum = Number(line.quantity || 0) * Number(line.unit_price || 0);
                        const factPrice = line.actual_unit_price ?? line.unit_price;
                        const factSum = Number(line.received_qty || 0) * Number(factPrice || 0);
                        const canExpand = Boolean(line.expand_packs)
                          || (Array.isArray(line.kit_components) && line.kit_components.length > 0);
                        const unpackOn = receiveUnpack[line.item_id] === true;
                        const contentHint = Number(receiveContentQty[line.item_id] || line.default_content_qty || 0);
                        const recvN = Number(receiveQty[line.item_id] || 0);
                        const qtyUnit = line.receive_qty_unit || (canExpand ? unitPack : unitPcs);
                        return (
                          <tr key={line.item_id}>
                            <td className="strong">
                              {line.item_name}
                              <div className="subtext">
                                {line.sku}
                                {line.expand_packs ? ` — ${tr('упаковочная закупка', 'pack-based PO')}` : ''}
                              </div>
                              {canExpand && unpackOn && contentHint > 0 && recvN > 0 && (
                                <div className="subtext">{tr('→ на склад', '→ to stock')} {recvN * contentHint} {unitPcs}</div>
                              )}
                            </td>
                            <td>
                              {canEditLines ? (
                                <input
                                  type="number"
                                  min={1}
                                  style={{ width: 72 }}
                                  defaultValue={line.quantity}
                                  key={`q-${line.item_id}-${line.quantity}`}
                                  onBlur={(e) => {
                                    const next = Math.max(1, Math.floor(Number(e.target.value) || 1));
                                    if (next !== Number(line.quantity)) void saveLine(line, { quantity: next });
                                  }}
                                />
                              ) : line.quantity}
                              {canExpand && <div className="subtext">{qtyUnit}</div>}
                            </td>
                            <td>{line.received_qty || 0}{canExpand ? <div className="subtext">{qtyUnit}</div> : null}</td>
                            <td>{remaining}</td>
                            {canReceive && (
                              <td>
                                <input
                                  type="number"
                                  min={0}
                                  max={remaining}
                                  style={{ width: 72 }}
                                  value={receiveQty[line.item_id] ?? '0'}
                                  disabled={remaining <= 0}
                                  onChange={(e) => setReceiveQty((prev) => ({ ...prev, [line.item_id]: e.target.value }))}
                                  title={canExpand ? tr(`Принять упаковок (${qtyUnit})`, `Receive packs (${qtyUnit})`) : tr('Принять', 'Receive')}
                                />
                              </td>
                            )}
                            {canReceive && (
                              <td>
                                {canExpand ? (
                                  <input
                                    type="checkbox"
                                    checked={unpackOn}
                                    disabled={remaining <= 0}
                                    title={line.expand_packs
                                      ? tr('Развернуть упаковки в штуки на этой же карточке', 'Unpack packs to pieces on this line')
                                      : tr('Оприходовать штуки компонента, цена остаётся за упаковку', 'Post component pieces; price stays per pack')}
                                    onChange={(e) => setReceiveUnpack((prev) => ({ ...prev, [line.item_id]: e.target.checked }))}
                                  />
                                ) : <span className="subtext">—</span>}
                              </td>
                            )}
                            {canReceive && (
                              <td>
                                {canExpand && unpackOn ? (
                                  <input
                                    type="number"
                                    min={1}
                                    style={{ width: 72 }}
                                    value={receiveContentQty[line.item_id] ?? ''}
                                    disabled={remaining <= 0}
                                    placeholder={String(line.default_content_qty || '')}
                                    title={tr('Сколько штук фактически в одной упаковке', 'How many pieces are actually in one pack')}
                                    onChange={(e) => setReceiveContentQty((prev) => ({ ...prev, [line.item_id]: e.target.value }))}
                                  />
                                ) : <span className="subtext">—</span>}
                              </td>
                            )}
                            {canReceive && (
                              <td>
                                <input
                                  style={{ width: 96 }}
                                  placeholder={tr('№ партии', 'Lot #')}
                                  value={receiveLot[line.item_id] ?? ''}
                                  disabled={remaining <= 0}
                                  onChange={(e) => setReceiveLot((prev) => ({ ...prev, [line.item_id]: e.target.value }))}
                                  title={line.track_lots ? tr('Обязательно для партионного товара', 'Required for lot-tracked items') : tr('Необязательно', 'Optional')}
                                />
                              </td>
                            )}
                            {canReceive && (
                              <td style={{ minWidth: 160 }}>
                                <DateField
                                  value={receiveExpiry[line.item_id] ?? ''}
                                  onChange={(next) => setReceiveExpiry((prev) => ({ ...prev, [line.item_id]: next }))}
                                />
                              </td>
                            )}
                            {canReceive && (
                              <td>
                                <textarea
                                  rows={2}
                                  style={{ width: 140, fontSize: 12 }}
                                  placeholder={line.track_serials ? 'S/N *' : 'S/N'}
                                  value={receiveSerials[line.item_id] ?? ''}
                                  disabled={remaining <= 0 || unpackOn}
                                  title={unpackOn ? tr('При разборке серии не используются', 'Serials not used when unpacking') : (line.track_serials ? tr('Обязательно: по одной серии на единицу', 'Required: one serial per unit') : tr('Необязательно', 'Optional'))}
                                  onChange={(e) => {
                                    const text = e.target.value;
                                    setReceiveSerials((prev) => ({ ...prev, [line.item_id]: text }));
                                    if (line.track_serials) {
                                      const count = text.split(/[\n,;\t]+/).map((s) => s.trim()).filter(Boolean).length;
                                      if (count > 0) setReceiveQty((prev) => ({ ...prev, [line.item_id]: String(count) }));
                                    }
                                  }}
                                />
                              </td>
                            )}
                            <td>
                              {canEditLines ? (
                                <input
                                  type="number"
                                  min={0}
                                  step="0.01"
                                  style={{ width: 88 }}
                                  defaultValue={line.unit_price ?? ''}
                                  key={`p-${line.item_id}-${line.unit_price}`}
                                  onBlur={(e) => {
                                    const raw = e.target.value.trim();
                                    const next = raw === '' ? null : Number(raw);
                                    const prev = line.unit_price == null ? null : Number(line.unit_price);
                                    if (next !== prev) void saveLine(line, { unit_price: next });
                                  }}
                                />
                              ) : money(line.unit_price)}
                            </td>
                            <td>{line.actual_unit_price != null ? money(line.actual_unit_price) : '—'}</td>
                            {canReceive && (
                              <td>
                                <input
                                  type="number"
                                  min={0}
                                  step="0.01"
                                  style={{ width: 88 }}
                                  value={receivePrice[line.item_id] ?? ''}
                                  disabled={remaining <= 0}
                                  onChange={(e) => setReceivePrice((prev) => ({ ...prev, [line.item_id]: e.target.value }))}
                                  title={unpackOn ? tr('Цена за упаковку (не за штуку)', 'Price per pack (not per piece)') : tr('Фактическая цена при приёмке', 'Actual price on receipt')}
                                />
                              </td>
                            )}
                            <td>{line.unit_price != null ? money(planSum) : '—'}</td>
                            <td>{Number(line.received_qty || 0) > 0 && factPrice != null ? money(factSum) : '—'}</td>
                            <td>
                              {canEditLines && (
                                <button className="btn btn-danger" onClick={async () => {
                                  try {
                                    await (window as any).api.removePurchaseItem(selected.id, line.item_id);
                                    await openOrder(selected);
                                    onChanged();
                                  } catch (e: any) { setError(e?.message || tr('Не удалось убрать позицию', 'Failed to remove line')); }
                                }}>{tr('Убрать', 'Remove')}</button>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                {(planTotal > 0 || factTotal > 0) && (
                  <div className="subtext" style={{ marginTop: 10 }}>
                    {tr('Итого план', 'Plan total')}: <strong>{money(planTotal)}</strong>
                    {factTotal > 0 ? <> — {tr('факт', 'actual')}: <strong>{money(factTotal)}</strong></> : null}
                  </div>
                )}
              </>
            ) : (
              <div className="empty">
                <h3>{tr('Выберите заказ', 'Select an order')}</h3>
                <p>{tr('Создайте PO или возьмите строки из плана пополнения.', 'Create a PO or pull lines from replenishment.')}</p>
              </div>
            )}
          </section>
        </div>
      )}
      {pickerOpen && selected && (
        <ItemPickerDialog items={items} onClose={() => setPickerOpen(false)} onPick={addLine} />
      )}
      {printOpen && selected && (
        <PrintJobDialog
          open
          title={`${tr('Печать', 'Print')} — ${selected.order_no}`}
          forms={printForms}
          defaultFormId={printFormId}
          busy={printBusy}
          onClose={() => setPrintOpen(false)}
          onSubmit={confirmPrint}
        />
      )}
    </>
  );
}
