import { ReactNode, useEffect, useMemo, useState } from 'react';
import FloatingWidget from './FloatingWidget';
import PhotoLightbox from './PhotoLightbox';
import { useCurrency } from '../currency';
import ItemBomSection from './itemDialog/ItemBomSection';
import ItemEditForm from './itemDialog/ItemEditForm';
import ItemStockPanels from './itemDialog/ItemStockPanels';
import { offsetFor, isBomType, type Panel } from './itemDialog/itemDialogShared';

type Props = {
  item?: any;
  barcode?: string;
  receipt?: boolean;
  onClose: () => void;
  onSaved: () => void;
  onNotice: (message: string) => void;
  onChanged: () => void;
  canEdit?: boolean;
};

export default function ItemDialog({
  item: initialItem,
  barcode,
  receipt,
  onClose,
  onSaved,
  onNotice,
  onChanged,
  canEdit = true,
}: Props) {
  const { symbol } = useCurrency();
  const [item, setItem] = useState(initialItem);
  const [locations, setLocations] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [units, setUnits] = useState<any[]>([]);
  const [photos, setPhotos] = useState<any[]>([]);
  const [purchasePrices, setPurchasePrices] = useState<any[]>([]);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [templates, setTemplates] = useState<any[]>([]);
  const [error, setError] = useState('');
  const [skuWarning, setSkuWarning] = useState('');
  const [panels, setPanels] = useState<Set<Panel>>(() => {
    if (receipt || !initialItem) return new Set<Panel>(['edit']);
    return new Set<Panel>();
  });
  const [ledger, setLedger] = useState<any | null>(null);
  const [ledgerFilter, setLedgerFilter] = useState({ type: '', reason: '', source: '' });
  const [conditions, setConditions] = useState<any>({ ok: 0, check: 0, bad: 0, repair: 0, scrap: 0, on_hand: 0 });
  const [analogs, setAnalogs] = useState<any[]>([]);
  const [analogPick, setAnalogPick] = useState('');
  const [catalog, setCatalog] = useState<any[]>([]);
  const [chars, setChars] = useState<any[]>([]);
  const [charName, setCharName] = useState('');
  const [charValue, setCharValue] = useState('');
  const [charHints, setCharHints] = useState<string[]>([]);
  const [kitParts, setKitParts] = useState<any[]>([]);
  const [kitPick, setKitPick] = useState('');
  const [kitQty, setKitQty] = useState(1);
  const [bomVersions, setBomVersions] = useState<any[]>([]);
  const [bomVersionId, setBomVersionId] = useState<number | ''>('');
  const [techOps, setTechOps] = useState<any[]>([]);
  const [techTitle, setTechTitle] = useState('');
  const [techMinutes, setTechMinutes] = useState(15);
  const [variantLabel, setVariantLabel] = useState('');
  const [variantBusy, setVariantBusy] = useState(false);
  const [packFormQty, setPackFormQty] = useState(40);
  const [packFormPrice, setPackFormPrice] = useState('');
  const [packKind, setPackKind] = useState<'pack' | 'set' | 'kit'>('pack');
  const [packBusy, setPackBusy] = useState(false);
  const [usedInPacks, setUsedInPacks] = useState<any[]>([]);
  const [unpackLocId, setUnpackLocId] = useState('');
  const [unpackQty, setUnpackQty] = useState(1);
  const [unpackContentQty, setUnpackContentQty] = useState('');
  const [unpackBusy, setUnpackBusy] = useState(false);
  const [customFields, setCustomFields] = useState<any[]>([]);
  const [customValues, setCustomValues] = useState<Record<string, string>>({});
  const [demand, setDemand] = useState<any | null>(null);

  const primaryBarcode = barcode || item?.barcodes?.[0] || item?.barcode || '';
  const extraBarcodes = (item?.barcodes?.slice?.(1) || []).filter((code: string) => code !== primaryBarcode);
  const [barcodes, setBarcodes] = useState<string[]>([primaryBarcode, ...extraBarcodes]);
  const [form, setForm] = useState({
    name: item?.name || '',
    print_name: item?.print_name || '',
    description: item?.description || '',
    sku: item?.sku || '',
    category: item?.category || '',
    unit_id: String(item?.unit_id || ''),
    sale_price: item?.sale_price == null ? '' : String(item.sale_price),
    cost_price: item?.cost_price == null ? '' : String(item.cost_price),
    price_basis: item?.price_basis === 'package' ? 'package' : 'unit',
    origin: item?.origin || '',
    manufacturer: item?.manufacturer || '',
    brand: item?.brand || '',
    package_qty: item?.package_qty == null ? '' : String(item.package_qty),
    weight_g: item?.weight_g == null ? '' : String(item.weight_g),
    storage_note: item?.storage_note || '',
    supplier_sku: item?.supplier_sku || '',
    purchase_url: item?.purchase_url || '',
    lead_time_days: item?.lead_time_days == null ? '' : String(item.lead_time_days),
    moq: item?.moq == null ? '' : String(item.moq),
    pack_multiple: item?.pack_multiple == null ? '' : String(item.pack_multiple),
    item_type: item?.item_type || 'product',
    track_lots: Boolean(item?.track_lots),
    track_serials: Boolean(item?.track_serials),
    lot_policy: item?.lot_policy || 'fifo',
    min_stock: item?.min_stock ?? 0,
    max_stock: item?.max_stock == null ? '' : String(item.max_stock),
    reorder_point: item?.reorder_point == null ? '' : String(item.reorder_point),
    location_id: '',
    quantity: receipt ? 1 : 0,
  });

  const showCard = Boolean(item && !receipt);

  function openPanel(panel: Panel) {
    setPanels((current) => new Set(current).add(panel));
  }

  function closePanel(panel: Panel) {
    setPanels((current) => {
      const next = new Set(current);
      next.delete(panel);
      return next;
    });
  }

  function closeEditOrDialog() {
    if (showCard) closePanel('edit');
    else onClose();
  }

  useEffect(() => {
    setItem(initialItem);
  }, [initialItem]);

  useEffect(() => {
    (window as any).api.getLocations().then(setLocations).catch(() => setError('Не удалось загрузить ячейки'));
    (window as any).api.getCategories().then((rows: any[]) => setCategories((rows || []).filter((category) => !(category.archived ?? 0))));
    (window as any).api.getUnits().then((nextUnits: any[]) => {
      setUnits(nextUnits || []);
      if (!item?.unit_id) {
        const defaultUnit = (nextUnits || []).find((unit) => unit.symbol === 'шт.');
        if (defaultUnit) setForm((current) => ({ ...current, unit_id: String(defaultUnit.id) }));
      }
    });
    (window as any).api.getTemplates().then(setTemplates);
    if (item?.id) {
      (window as any).api.getItemPhotos(item.id).then(setPhotos);
      (window as any).api.listItemPurchasePrices?.(item.id).then(setPurchasePrices).catch(() => setPurchasePrices([]));
    } else {
      setPurchasePrices([]);
    }
  }, [item?.id]);

  const ledgerOpen = panels.has('ledger');
  const conditionOpen = panels.has('condition');

  useEffect(() => {
    if (!item?.id || !ledgerOpen) return;
    (window as any).api.getItemLedger(item.id, ledgerFilter).then(setLedger).catch(() => setLedger({ summary: {}, current: 0, timeline: [] }));
  }, [item?.id, ledgerOpen, ledgerFilter]);

  useEffect(() => {
    if (!item?.id) return;
    if (!showCard && !conditionOpen) return;
    (window as any).api.getItemConditions(item.id).then(setConditions).catch(() => {});
  }, [item?.id, showCard, conditionOpen]);

  useEffect(() => {
    if (!item?.id || !showCard) { setAnalogs([]); setChars([]); setKitParts([]); setDemand(null); return; }
    (window as any).api.listItemAnalogs(item.id).then(setAnalogs).catch(() => setAnalogs([]));
    (window as any).api.listItemCharacteristics?.(item.id).then(setChars).catch(() => setChars([]));
    void (async () => {
      try {
        const versions = await (window as any).api.listBomVersions?.(item.id);
        setBomVersions(versions || []);
        const def = (versions || []).find((v: any) => v.is_default) || (versions || [])[0];
        const vid = def ? Number(def.id) : '';
        setBomVersionId(vid);
        if (vid) {
          setKitParts(await (window as any).api.listKitComponents(item.id, vid) || []);
          setTechOps(await (window as any).api.listTechOperations(item.id, vid) || []);
        } else {
          setKitParts(await (window as any).api.listKitComponents?.(item.id) || []);
          setTechOps([]);
        }
      } catch {
        setBomVersions([]);
        setBomVersionId('');
        (window as any).api.listKitComponents?.(item.id).then(setKitParts).catch(() => setKitParts([]));
        setTechOps([]);
      }
    })();
    (window as any).api.listItemParentKits?.(item.id).then(setUsedInPacks).catch(() => setUsedInPacks([]));
    (window as any).api.getItems().then((rows: any[]) => setCatalog(rows || [])).catch(() => setCatalog([]));
    (window as any).api.listCharacteristicHints?.().then((rows: string[]) => setCharHints(rows || [])).catch(() => setCharHints([]));
    (window as any).api.getItemDemand?.(item.id, { horizonDays: 30 })
      .then((row: any) => setDemand(row || null))
      .catch(() => setDemand(null));
  }, [item?.id, showCard]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      let defs: any[] = [];
      try {
        defs = (await (window as any).api.listCustomFields?.()) || [];
      } catch {
        defs = Array.isArray(item?.custom_fields) ? item.custom_fields : [];
      }
      if (cancelled) return;
      setCustomFields(defs);
      const fromItem = Array.isArray(item?.custom_values) ? item.custom_values : [];
      const next: Record<string, string> = {};
      for (const def of defs) {
        const key = String(def.field_key);
        const hit = fromItem.find((row: any) => String(row.field_key) === key || Number(row.field_id) === Number(def.id));
        if (def.field_type === 'bool') next[key] = hit?.value_text === '1' ? '1' : '0';
        else next[key] = hit?.value_text != null ? String(hit.value_text) : '';
      }
      setCustomValues(next);
    })();
    return () => { cancelled = true; };
  }, [item?.id, item?.custom_values]);

  useEffect(() => {
    const sku = String(form.sku || '').trim();
    if (!sku) { setSkuWarning(''); return; }
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      try {
        const result = await (window as any).api.checkSku(sku, item?.id);
        if (cancelled) return;
        setSkuWarning(result.available ? '' : `Артикул уже используется товаром «${result.conflict?.name || result.conflict?.id}»`);
      } catch {
        if (!cancelled) setSkuWarning('');
      }
    }, 250);
    return () => { cancelled = true; window.clearTimeout(timer); };
  }, [form.sku, item?.id]);

  const customInputsKey = useMemo(() => {
    const o: Record<string, string> = {};
    for (const field of customFields) {
      if (field.field_type === 'formula') continue;
      o[String(field.field_key)] = customValues[String(field.field_key)] ?? '';
    }
    return JSON.stringify(o);
  }, [customFields, customValues]);

  useEffect(() => {
    const formulaFields = customFields.filter((f) => f.field_type === 'formula' && String(f.formula || '').trim());
    if (!formulaFields.length || !(window as any).api.evalCustomFieldFormula) return;
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      let inputs: Record<string, string> = {};
      try { inputs = JSON.parse(customInputsKey); } catch { inputs = {}; }
      const itemCtx = {
        cost_price: form.cost_price,
        sale_price: form.sale_price,
        min_stock: form.min_stock,
        max_stock: form.max_stock,
        reorder_point: form.reorder_point,
        package_qty: form.package_qty,
        lead_time_days: form.lead_time_days,
        weight_g: form.weight_g,
        moq: form.moq,
        pack_multiple: form.pack_multiple,
        on_hand: item?.on_hand ?? item?.total_qty ?? 0,
        available: item?.available ?? item?.total_qty ?? 0,
        reserved: item?.reserved ?? 0,
      };
      const next: Record<string, string> = {};
      for (const field of formulaFields) {
        try {
          const result = await (window as any).api.evalCustomFieldFormula({
            formula: field.formula,
            item: itemCtx,
            custom_values: inputs,
          });
          next[String(field.field_key)] = result?.error ? '' : String(result?.value ?? '');
        } catch {
          next[String(field.field_key)] = '';
        }
      }
      if (cancelled) return;
      setCustomValues((current) => {
        let changed = false;
        const merged = { ...current };
        for (const [key, value] of Object.entries(next)) {
          if (merged[key] !== value) { merged[key] = value; changed = true; }
        }
        return changed ? merged : current;
      });
    }, 200);
    return () => { cancelled = true; window.clearTimeout(timer); };
  }, [
    customFields, customInputsKey, form.cost_price, form.sale_price, form.min_stock, form.max_stock,
    form.reorder_point, form.package_qty, form.lead_time_days, form.weight_g, form.moq, form.pack_multiple,
    item?.on_hand, item?.available, item?.reserved, item?.total_qty,
  ]);

  const categoryOptions = (() => {
    const map = new Map(categories.map((category) => [category.id, category]));
    const pathOf = (category: any): string => {
      const chain: string[] = [];
      let current = category;
      const seen = new Set<number>();
      while (current && !seen.has(current.id)) {
        seen.add(current.id);
        chain.unshift(current.name);
        current = current.parent_id ? map.get(current.parent_id) : null;
      }
      return chain.join(' / ');
    };
    return [...categories]
      .map((category) => ({ ...category, path: pathOf(category) }))
      .sort((left, right) => left.path.localeCompare(right.path, 'ru'));
  })();

  const update = (field: string, value: string | number | boolean) => setForm((current) => ({ ...current, [field]: value }));
  const updateBarcode = (index: number, value: string) => setBarcodes((current) => current.map((code, i) => i === index ? value : code));
  const removeBarcode = (index: number) => setBarcodes((current) => current.filter((_, i) => i !== index));
  const addBarcode = () => setBarcodes((current) => [...current, '']);
  const payload = () => ({
    ...form,
    barcode: barcodes[0] || '',
    barcodes: barcodes.filter((code) => code.trim()),
    custom_values: customValues,
  });

  async function reloadItem(id: number) {
    try {
      const fresh = await (window as any).api.getItemById(id);
      if (fresh) setItem(fresh);
    } catch {  }
  }

  async function printLabels() {
    try {
      const result = await (window as any).api.printItemLabels(item.id);
      if (result === 'printed') onNotice('Этикетки отправлены на печать');
      else if (result) onNotice(`Этикетки сохранены и открыты: ${result}`);
      else onNotice('Печать этикеток отменена');
    } catch (printError: any) {
      onNotice(printError?.message || 'Не удалось создать этикетки');
    }
  }

  async function printSerialLabels(serials?: string[]) {
    try {
      const result = await (window as any).api.printSerialLabels(item.id, serials);
      if (result) onNotice(`Этикетки S/N сохранены: ${result}`);
      else onNotice('Печать этикеток серий отменена');
    } catch (e: any) {
      onNotice(e?.message || 'Не удалось создать этикетки серий');
    }
  }

  async function createVariant() {
    if (!item?.id || !variantLabel.trim()) return;
    setVariantBusy(true);
    setError('');
    try {
      const created = await (window as any).api.createItemVariant(item.id, { variant_label: variantLabel.trim() });
      setVariantLabel('');
      onNotice(`Вариант создан: ${created.sku || created.name}`);
      onChanged();
      await reloadItem(item.id);
    } catch (e: any) {
      setError(e?.message || 'Не удалось создать вариант');
    } finally {
      setVariantBusy(false);
    }
  }

  async function createPackCard() {
    if (!item?.id || !(packFormQty > 0)) return;
    setPackBusy(true);
    setError('');
    try {
      const created = await (window as any).api.createPackFromItem(item.id, {
        quantity: packFormQty,
        sale_price: packFormPrice === '' ? null : Number(packFormPrice),
        item_type: packKind,
      });
      onNotice(`Создано: ${created.name} · ${created.sku || 'без артикула'}`);
      onChanged();
      const next = await (window as any).api.getItemById(created.id);
      if (next) setItem(next);
    } catch (e: any) {
      setError(e?.message || 'Не удалось создать упаковку');
    } finally {
      setPackBusy(false);
    }
  }

  async function generateSku() {
    try {
      const selected = categories.find((category) => category.name === form.category);
      const result = await (window as any).api.generateSku({
        categoryId: selected?.id || null,
        itemName: form.name,
        categoryName: form.category,
        name: form.name,
        category: form.category,
      });
      setForm((current: any) => ({ ...current, sku: result.sku }));
      onNotice(`Сгенерирован SKU: ${result.sku} (префикс: ${result.prefix})`);
    } catch (skuError: any) {
      setError(skuError?.message || 'Не удалось сгенерировать артикул');
    }
  }

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setError('');
    if (!canEdit) { setError('Недостаточно прав для изменения товара'); return; }
    if (!form.name.trim()) { setError('Заполните рабочее название товара'); return; }
    if (skuWarning && !window.confirm(`${skuWarning}. Сохранить всё равно?`)) return;
    try {
      const data = payload();
      const result = item ? await (window as any).api.updateItem(item.id, data) : await (window as any).api.createItem(data);
      if (!form.location_id && receipt) throw new Error('Для оприходования выберите ячейку');
      if (form.location_id) {
        const inventoryData = { item_id: item?.id || result.id, location_id: form.location_id, quantity: form.quantity, comment: receipt ? 'Оприходование сканером' : 'Карточка товара' };
        if (receipt) await (window as any).api.adjustInventory({ ...inventoryData, delta: form.quantity });
        else await (window as any).api.setInventory(inventoryData);
      }
      onChanged();
      if (item?.id) {
        await reloadItem(item.id);
        closePanel('edit');
        onNotice('Изменения сохранены');
      } else {
        onSaved();
      }
    } catch (saveError: any) {
      setError(saveError?.message || 'Не удалось сохранить товар');
    }
  }

  async function saveConditions(event: React.FormEvent) {
    event.preventDefault();
    setError('');
    try {
      await (window as any).api.setItemConditions(item.id, conditions);
      onNotice('Состояние товара сохранено');
      closePanel('condition');
      onChanged();
      await reloadItem(item.id);
    } catch (e: any) {
      setError(e?.message || 'Не удалось сохранить состояние');
    }
  }

  const withPhotoPreview = (node: ReactNode) => (
    <>
      {node}
      {photoPreview ? (
        <PhotoLightbox
          src={photoPreview}
          alt={item?.name || form.name || 'Фото'}
          onClose={() => setPhotoPreview(null)}
        />
      ) : null}
    </>
  );

  const onHand = Number(item?.on_hand ?? (item?.stock || []).reduce((sum: number, stock: any) => sum + Number(stock.on_hand ?? stock.quantity ?? 0), 0));
  const reserved = Number(item?.reserved ?? (item?.stock || []).reduce((sum: number, stock: any) => sum + Number(stock.reserved || 0), 0));
  const available = Number(item?.available ?? Math.max(0, onHand - reserved));
  const category = categories.find((entry) => entry.name === item?.category);
  const categoryLabel = categoryOptions.find((entry) => entry.name === item?.category)?.path || item?.category;
  const unit = item?.unit_symbol || 'шт.';
  const packQty = Math.max(1, Number(item?.package_qty) || 1);
  const priceIsPack = item?.price_basis === 'package' && packQty > 1;
  const unitSale = item?.unit_sale_price != null ? Number(item.unit_sale_price)
    : (item?.sale_price != null ? (priceIsPack ? Number(item.sale_price) / packQty : Number(item.sale_price)) : null);
  const unitCost = item?.unit_cost_price != null ? Number(item.unit_cost_price)
    : (item?.cost_price != null ? (priceIsPack ? Number(item.cost_price) / packQty : Number(item.cost_price)) : null);
  const stockValue = item?.stock_value != null ? Number(item.stock_value)
    : (unitCost != null ? unitCost * onHand : null);
  const formPackQty = Math.max(1, Number(form.package_qty) || 1);
  const formPackBasis = form.price_basis === 'package' && formPackQty > 1;
  const formUnitSale = form.sale_price !== '' && Number.isFinite(Number(form.sale_price))
    ? (formPackBasis ? Number(form.sale_price) / formPackQty : Number(form.sale_price))
    : null;
  const formUnitCost = form.cost_price !== '' && Number.isFinite(Number(form.cost_price))
    ? (formPackBasis ? Number(form.cost_price) / formPackQty : Number(form.cost_price))
    : null;
  const previewSrc = item?.photo_url || photos[0]?.data_url || (item?.id ? `metrika-photo://${item.id}` : '');
  const cardPos = offsetFor('card', 0);
  const editPos = offsetFor('edit', showCard ? 1 : 0);

  return withPhotoPreview(
    <>
      {showCard && (
        <FloatingWidget
          title={item.name || 'Карточка товара'}
          open
          onClose={onClose}
          width={640}
          zIndex={1700}
          initialX={cardPos.x}
          initialY={cardPos.y}
        >
          <div className="item-card-float">
            <div className="modal-header" style={{ padding: 0, marginBottom: 12 }}>
              <div className="item-card-identity">
                {previewSrc ? (
                  <button type="button" className="item-card-photo-btn" title="Открыть фото" onClick={() => setPhotoPreview(photos[0]?.data_url || previewSrc)}>
                    <img className="item-card-photo" src={previewSrc} alt={item.name} />
                  </button>
                ) : null}
                <div>
                  <div className="section-label">Карточка товара</div>
                  <h2>{item.name}</h2>
                  {item.print_name && <div className="subtext">Для печати: {item.print_name}</div>}
                  {item.parent && (
                    <div className="subtext">
                      Вариант «{item.variant_label || '—'}» · номенклатура:{' '}
                      <button
                        type="button"
                        className="btn btn-text"
                        style={{ padding: 0 }}
                        onClick={async () => {
                          try {
                            const parent = await (window as any).api.getItemById(item.parent.id);
                            if (parent) setItem(parent);
                          } catch {  }
                        }}
                      >
                        {item.parent.name}
                      </button>
                    </div>
                  )}
                  <div className="item-detail-tags">
                    <span className="mono">{(item.barcodes || [item.barcode]).filter(Boolean).join(' · ') || 'Еще не определен'}</span>
                    {item.category && <span className="category-tag category-tag-full" style={{ backgroundColor: category?.color || '#64748b' }} title={categoryLabel}>{categoryLabel}</span>}
                  </div>
                  <div className="subtext">
                    Тип: {ITEM_TYPE_RU[item.item_type || 'product'] || item.item_type || 'Товар'}
                    {priceIsPack ? ' · Упаковочная закупка' : ''}
                    {' · '}Артикул: {item.sku || 'не указан'} · Минимум: {item.min_stock ?? 0}{item.reorder_point != null ? ` · Точка заказа: ${item.reorder_point}` : ''}{item.max_stock != null ? ` · Максимум: ${item.max_stock}` : ''} {unit}
                    {item.sale_price != null
                      ? (priceIsPack
                        ? ` · Цена: ${Number(item.sale_price).toLocaleString('ru-RU')} ${symbol}/уп.${packQty} (${Number(unitSale).toLocaleString('ru-RU', { maximumFractionDigits: 4 })} ${symbol}/${unit})`
                        : ` · Цена: ${Number(item.sale_price).toLocaleString('ru-RU')} ${symbol}`)
                      : ''}
                    {item.cost_price != null
                      ? (priceIsPack
                        ? ` · Учётная: ${Number(item.cost_price).toLocaleString('ru-RU')} ${symbol}/уп.`
                        : ` · Учётная: ${Number(item.cost_price).toLocaleString('ru-RU')} ${symbol}`)
                      : ''}
                    {stockValue != null ? ` · Остаток ≈ ${stockValue.toLocaleString('ru-RU', { maximumFractionDigits: 2 })} ${symbol}` : ''}
                  </div>
                  {(item.brand || item.manufacturer || item.origin) && (
                    <div className="subtext">
                      {[
                        item.brand && `Бренд: ${item.brand}`,
                        item.manufacturer && `Производитель: ${item.manufacturer}`,
                        item.origin && `Происхождение: ${item.origin}`,
                      ].filter(Boolean).join(' · ')}
                    </div>
                  )}
                  {Array.isArray(item.custom_values) && item.custom_values.some((row: any) => row.value_text != null && String(row.value_text) !== '') && (
                    <div className="subtext" style={{ marginTop: 6 }}>
                      {item.custom_values
                        .filter((row: any) => row.value_text != null && String(row.value_text) !== '')
                        .map((row: any) => {
                          const shown = row.field_type === 'bool'
                            ? (String(row.value_text) === '1' ? 'да' : 'нет')
                            : String(row.value_text);
                          return `${row.label}: ${shown}`;
                        })
                        .join(' · ')}
                    </div>
                  )}
                  {item.description && <p className="item-description">{item.description}</p>}
                </div>
              </div>
            </div>
            <div className="item-stock-summary stock-triple">
              <div><span>Физический</span><strong>{onHand} {unit}</strong></div>
              <div><span>Зарезервировано</span><strong>{reserved} {unit}</strong></div>
              <div><span>Доступно</span><strong>{available} {unit}</strong></div>
              <span className={`type-badge ${available <= Number(item.min_stock || 0) ? 'out' : (item.max_stock != null && available > Number(item.max_stock) ? 'out' : 'in')}`}>
                {available <= Number(item.min_stock || 0)
                  ? 'Ниже минимума'
                  : (item.max_stock != null && available > Number(item.max_stock) ? 'Выше максимума' : 'Запас в норме')}
              </span>
            </div>
            <div className="item-stock-summary stock-triple" style={{ marginTop: 8 }}>
              <div><span>Исправен</span><strong>{conditions.ok || 0}</strong></div>
              <div><span>На проверке</span><strong>{conditions.check || 0}</strong></div>
              <div><span>Неисправен / ремонт / списан</span><strong>{(conditions.bad || 0) + (conditions.repair || 0) + (conditions.scrap || 0)}</strong></div>
              <span className="type-badge in">Для проектов: {conditions.ok || 0} {unit}</span>
            </div>
            {demand && (
              <div className="item-stock-summary stock-triple" style={{ marginTop: 8 }}>
                <div>
                  <span>Прогноз расхода</span>
                  <strong>
                    {Number(demand.forecast_qty || 0).toLocaleString('ru-RU', { maximumFractionDigits: 1 })} {unit}
                  </strong>
                  <div className="subtext">на {demand.forecast_horizon_days || 30} дн. · ср/день {demand.average_daily ?? 0}</div>
                </div>
                <div>
                  <span>Покрытие</span>
                  <strong>
                    {demand.coverage_days == null ? '—' : `${demand.coverage_days} дн.`}
                  </strong>
                  <div className="subtext">
                    {demand.runout_date ? `до нуля ≈ ${demand.runout_date}` : 'нет расхода или запас большой'}
                  </div>
                </div>
                <div>
                  <span>Тренд / сезон</span>
                  <strong>
                    {Number(demand.trend_pct) > 0 ? '+' : ''}{demand.trend_pct ?? 0}%
                  </strong>
                  <div className="subtext">сезон ×{demand.seasonal_factor ?? 1} · цель {demand.target_stock ?? 0}</div>
                </div>
                {Array.isArray(demand.daily) && demand.daily.length > 0 && (
                  <div className="field-wide" style={{ gridColumn: '1 / -1', marginTop: 4 }} title="Расход по дням (последние периоды)">
                    <div style={{ display: 'flex', alignItems: 'flex-end', gap: 1, height: 36 }}>
                      {demand.daily.slice(-42).map((point: any) => {
                        const max = Math.max(1, ...demand.daily.slice(-42).map((p: any) => Number(p.qty) || 0));
                        const h = Math.max(2, Math.round(((Number(point.qty) || 0) / max) * 34));
                        return (
                          <span
                            key={point.day}
                            title={`${point.day}: ${point.qty}`}
                            style={{
                              flex: 1,
                              minWidth: 2,
                              height: h,
                              background: Number(point.qty) > 0 ? 'var(--primary)' : 'var(--border)',
                              opacity: Number(point.qty) > 0 ? 0.85 : 0.35,
                              borderRadius: 1,
                            }}
                          />
                        );
                      })}
                    </div>
                    <div className="subtext" style={{ marginTop: 4 }}>Расход за последние {Math.min(42, demand.daily.length)} дн.</div>
                  </div>
                )}
              </div>
            )}
            <div className="wizard-stock">
              <div className="section-label">Распределение по ячейкам</div>
              {item.stock?.length
                ? item.stock.map((stock: any) => (
                  <div className="wizard-stock-row" key={stock.id}>
                    <span>{stock.name}<small className="subtext">{stock.loc_barcode}</small></span>
                    <strong>{stock.on_hand ?? stock.quantity} физ. · {stock.reserved || 0} рез. · {stock.available ?? Math.max(0, Number(stock.on_hand ?? stock.quantity ?? 0) - Number(stock.reserved || 0))} дост.</strong>
                  </div>
                ))
                : <p>Товар пока не размещен в ячейках.</p>}
            </div>
            {purchasePrices.length > 0 && (
              <div className="wizard-stock" style={{ marginTop: 12 }}>
                <div className="section-label">История закупочных цен (за 1 ед.)</div>
                {purchasePrices.slice(0, 8).map((row: any) => (
                  <div className="wizard-stock-row" key={row.id}>
                    <span>
                      {Number(row.unit_price).toLocaleString('ru-RU', { maximumFractionDigits: 4 })} {symbol}
                      <small className="subtext">
                        {[row.supplier_name, row.order_no || row.document_ref, String(row.received_at || '').slice(0, 16)].filter(Boolean).join(' · ')}
                      </small>
                    </span>
                    <strong>×{row.quantity}</strong>
                  </div>
                ))}
              </div>
            )}
            {Array.isArray(item.lot_stock) && item.lot_stock.some((row: any) => row.lot_id > 0) && (
              <div className="wizard-stock" style={{ marginTop: 12 }}>
                <div className="section-label">Партии</div>
                {item.lot_stock.filter((row: any) => row.lot_id > 0).map((row: any) => (
                  <div className="wizard-stock-row" key={`${row.location_id}-${row.lot_id}`}>
                    <span>
                      {row.lot_no || `#${row.lot_id}`}
                      <small className="subtext">
                        {row.location_name}
                        {row.expiry_date ? ` · годен до ${row.expiry_date}` : ''}
                      </small>
                    </span>
                    <strong>{row.on_hand}</strong>
                  </div>
                ))}
              </div>
            )}
            {Number(item.track_serials) > 0 && (
              <div className="wizard-stock" style={{ marginTop: 12 }}>
                <div className="section-label">Серийные номера на остатке</div>
                {(item.serials_in_stock || []).length
                  ? (item.serials_in_stock || []).slice(0, 40).map((row: any) => (
                    <div className="wizard-stock-row" key={row.id}>
                      <span className="mono">
                        {row.serial_no}
                        <small className="subtext">{row.location_name || '—'}{row.lot_no ? ` · ${row.lot_no}` : ''}</small>
                      </span>
                      <button
                        type="button"
                        className="btn btn-text"
                        title="Этикетка этой серии"
                        onClick={() => void printSerialLabels([row.serial_no])}
                      >
                        Этикетка
                      </button>
                    </div>
                  ))
                  : <p className="subtext">Нет серий на остатке. Они появятся при приёмке PO или оприходовании.</p>}
                {(item.serials_in_stock || []).length > 40 && (
                  <p className="subtext">Показаны первые 40 из {(item.serials_in_stock || []).length}</p>
                )}
                {(item.serials_in_stock || []).length > 0 && (
                  <div style={{ marginTop: 8 }}>
                    <button type="button" className="btn btn-secondary" onClick={() => void printSerialLabels()}>
                      Печать всех S/N на остатке
                    </button>
                  </div>
                )}
              </div>
            )}
            {!item.parent_item_id && (
              <div className="wizard-stock" style={{ marginTop: 12 }}>
                <div className="section-label">Варианты (отдельные SKU)</div>
                {(item.variants || []).length
                  ? (item.variants || []).map((row: any) => (
                    <div className="wizard-stock-row" key={row.id}>
                      <span>
                        <button
                          type="button"
                          className="btn btn-text"
                          style={{ padding: 0 }}
                          onClick={async () => {
                            try {
                              const next = await (window as any).api.getItemById(row.id);
                              if (next) setItem(next);
                            } catch {  }
                          }}
                        >
                          {row.variant_label || row.name}
                        </button>
                        <small className="subtext mono">{row.sku || '—'}</small>
                      </span>
                      <strong>{row.on_hand} на ост.</strong>
                    </div>
                  ))
                  : <p className="subtext">Вариантов нет — добавьте цвет/размер как отдельную карточку с своим артикулом.</p>}
                {canEdit && (
                  <div style={{ display: 'flex', gap: 8, marginTop: 8, flexWrap: 'wrap' }}>
                    <input
                      style={{ flex: 1, minWidth: 140 }}
                      placeholder="Напр. Красный / XL / 220В"
                      value={variantLabel}
                      onChange={(e) => setVariantLabel(e.target.value)}
                      onKeyDown={(e) => { if (e.key === 'Enter') void createVariant(); }}
                    />
                    <button
                      type="button"
                      className="btn btn-secondary"
                      disabled={variantBusy || !variantLabel.trim()}
                      onClick={() => void createVariant()}
                    >
                      Добавить вариант
                    </button>
                  </div>
                )}
              </div>
            )}
            {!item.parent_item_id && !isBomType(item.item_type || 'product') && (
              <div className="wizard-stock" style={{ marginTop: 12 }}>
                <div className="section-label">Набор / комплект из нескольких товаров</div>
                <p className="subtext">
                  Для проводов с ценой за пачку используйте режим «Упаковочная закупка» в карточке (одна позиция).
                  Отдельную карточку pack/set/kit создавайте, если внутри разные товары или продаёте пачку целиком.
                </p>
                {usedInPacks.length > 0 && (
                  <div style={{ marginBottom: 8 }}>
                    {usedInPacks.map((row: any) => (
                      <div className="wizard-stock-row" key={row.id}>
                        <span>
                          <button
                            type="button"
                            className="btn btn-text"
                            style={{ padding: 0 }}
                            onClick={async () => {
                              try {
                                const next = await (window as any).api.getItemById(row.id);
                                if (next) setItem(next);
                              } catch {  }
                            }}
                          >
                            {row.name}
                          </button>
                          <small className="subtext">{ITEM_TYPE_RU[row.item_type] || row.item_type} · ×{row.quantity} · {row.sale_price != null ? `${Number(row.sale_price).toLocaleString('ru-RU')} ${symbol}` : 'без цены'}</small>
                        </span>
                        <strong>{row.on_hand} на ост.</strong>
                      </div>
                    ))}
                  </div>
                )}
                {canEdit && (
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                    <select value={packKind} onChange={(e) => setPackKind(e.target.value as any)} style={{ minWidth: 120 }}>
                      <option value="pack">Упаковка</option>
                      <option value="set">Набор</option>
                      <option value="kit">Комплект</option>
                    </select>
                    <input
                      type="number"
                      min={1}
                      step={1}
                      style={{ width: 88 }}
                      value={packFormQty}
                      onChange={(e) => setPackFormQty(Math.max(1, Number(e.target.value) || 1))}
                      title="Сколько штук в одной упаковке"
                      placeholder="Кол-во"
                    />
                    <input
                      type="number"
                      min={0}
                      step={0.01}
                      style={{ width: 110 }}
                      value={packFormPrice}
                      onChange={(e) => setPackFormPrice(e.target.value)}
                      placeholder="Цена уп."
                      title="Фиксированная цена продажи упаковки"
                    />
                    <button
                      type="button"
                      className="btn btn-secondary"
                      disabled={packBusy || !(packFormQty > 0)}
                      onClick={() => void createPackCard()}
                    >
                      Создать карточку
                    </button>
                  </div>
                )}
              </div>
            )}
            <ItemBomSection
              item={item}
              form={form}
              canEdit={canEdit}
              kitParts={kitParts}
              bomVersions={bomVersions}
              bomVersionId={bomVersionId}
              setBomVersionId={setBomVersionId}
              setKitParts={setKitParts}
              setTechOps={setTechOps}
              setBomVersions={setBomVersions}
              techOps={techOps}
              techTitle={techTitle}
              setTechTitle={setTechTitle}
              techMinutes={techMinutes}
              setTechMinutes={setTechMinutes}
              catalog={catalog}
              kitPick={kitPick}
              setKitPick={setKitPick}
              kitQty={kitQty}
              setKitQty={setKitQty}
              unpackLocId={unpackLocId}
              setUnpackLocId={setUnpackLocId}
              unpackQty={unpackQty}
              setUnpackQty={setUnpackQty}
              unpackContentQty={unpackContentQty}
              setUnpackContentQty={setUnpackContentQty}
              unpackBusy={unpackBusy}
              setUnpackBusy={setUnpackBusy}
              onHand={onHand}
              symbol={symbol}
              setError={setError}
              onNotice={onNotice}
              reloadItem={reloadItem}
              onChanged={onChanged}
            />
            <div className="wizard-stock" style={{ marginTop: 12 }}>
              <div className="section-label">Характеристики</div>
              {chars.length === 0 && <p className="subtext">Свойства не заданы (цвет, размер, материал…).</p>}
              {chars.map((row) => (
                <div className="wizard-stock-row" key={row.id}>
                  <span>
                    <strong>{row.name}</strong>
                    <small className="subtext">{row.value || '—'}</small>
                  </span>
                  {canEdit && (
                    <button
                      type="button"
                      className="btn btn-text"
                      onClick={async () => {
                        try {
                          setChars(await (window as any).api.removeItemCharacteristic(item.id, row.id));
                          onNotice('Характеристика удалена');
                        } catch (e: any) {
                          setError(e?.message || 'Не удалось удалить');
                        }
                      }}
                    >
                      Убрать
                    </button>
                  )}
                </div>
              ))}
              {canEdit && (
                <div style={{ display: 'flex', gap: 8, marginTop: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                  <input
                    list="metrika-char-hints"
                    placeholder="Название"
                    value={charName}
                    onChange={(e) => setCharName(e.target.value)}
                    style={{ flex: '1 1 120px', minWidth: 100 }}
                  />
                  <datalist id="metrika-char-hints">
                    {charHints.map((hint) => <option key={hint} value={hint} />)}
                  </datalist>
                  <input
                    placeholder="Значение"
                    value={charValue}
                    onChange={(e) => setCharValue(e.target.value)}
                    style={{ flex: '1 1 140px', minWidth: 100 }}
                  />
                  <button
                    type="button"
                    className="btn btn-secondary"
                    disabled={!charName.trim()}
                    onClick={async () => {
                      try {
                        setChars(await (window as any).api.upsertItemCharacteristic(item.id, charName, charValue));
                        setCharName('');
                        setCharValue('');
                        onNotice('Характеристика сохранена');
                        (window as any).api.listCharacteristicHints?.().then((rows: string[]) => setCharHints(rows || [])).catch(() => {});
                      } catch (e: any) {
                        setError(e?.message || 'Не удалось сохранить');
                      }
                    }}
                  >
                    Сохранить
                  </button>
                </div>
              )}
            </div>
            <div className="wizard-stock" style={{ marginTop: 12 }}>
              <div className="section-label">Аналоги</div>
              {analogs.length === 0 && <p className="subtext">Заменители не указаны.</p>}
              {analogs.map((row) => (
                <div className="wizard-stock-row" key={row.id}>
                  <span>
                    <button type="button" className="btn btn-text" style={{ padding: 0 }} onClick={() => void reloadItem(row.id)}>
                      {row.name}
                    </button>
                    <small className="subtext">{row.sku || row.barcode || '—'} · на складе {row.on_hand}</small>
                  </span>
                  {canEdit && (
                    <button
                      type="button"
                      className="btn btn-text"
                      onClick={async () => {
                        try {
                          setAnalogs(await (window as any).api.removeItemAnalog(item.id, row.id));
                          onNotice('Аналог снят');
                        } catch (e: any) {
                          setError(e?.message || 'Не удалось снять аналог');
                        }
                      }}
                    >
                      Убрать
                    </button>
                  )}
                </div>
              ))}
              {canEdit && (
                <div style={{ display: 'flex', gap: 8, marginTop: 8, alignItems: 'center' }}>
                  <select value={analogPick} onChange={(e) => setAnalogPick(e.target.value)} style={{ flex: 1 }}>
                    <option value="">Добавить аналог…</option>
                    {catalog
                      .filter((row) => row.id !== item.id && !analogs.some((a) => a.id === row.id))
                      .slice(0, 400)
                      .map((row) => (
                        <option key={row.id} value={row.id}>{row.name}{row.sku ? ` · ${row.sku}` : ''}</option>
                      ))}
                  </select>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    disabled={!analogPick}
                    onClick={async () => {
                      try {
                        setAnalogs(await (window as any).api.addItemAnalog(item.id, Number(analogPick)));
                        setAnalogPick('');
                        onNotice('Аналог добавлен');
                      } catch (e: any) {
                        setError(e?.message || 'Не удалось добавить аналог');
                      }
                    }}
                  >
                    Добавить
                  </button>
                </div>
              )}
            </div>
            <div className="wizard-actions">
              <button className="btn btn-primary" onClick={() => openPanel('in')}>Приход</button>
              <button className="btn btn-secondary" onClick={() => openPanel('out')}>Расход</button>
              <button className="btn btn-secondary" onClick={() => openPanel('move')}>Переместить</button>
              <button className="btn btn-secondary" onClick={() => openPanel('condition')}>Состояние</button>
              <button className="btn btn-secondary" onClick={() => openPanel('ledger')}>Почему остаток такой?</button>
              <button className="btn btn-secondary" onClick={printLabels}>Печать этикеток</button>
              {canEdit && <button className="btn btn-text" onClick={() => openPanel('edit')}>Редактировать карточку</button>}
              {canEdit && (
                <button
                  className="btn btn-danger"
                  onClick={async () => {
                    if (!window.confirm(`Удалить товар «${item.name}»?`)) return;
                    try {
                      await (window as any).api.deleteItem(item.id);
                      onNotice(`Удалён: ${item.name}`);
                      onChanged();
                      onClose();
                    } catch (e: any) {
                      setError(e?.message || 'Не удалось удалить');
                    }
                  }}
                >
                  Удалить
                </button>
              )}
            </div>
            {error && <div className="form-error">{error}</div>}
          </div>
        </FloatingWidget>
      )}

      <ItemEditForm
        open={panels.has('edit')}
        item={item}
        receipt={receipt}
        form={form}
        barcodes={barcodes}
        templates={templates}
        categories={categories}
        units={units}
        locations={locations}
        customFields={customFields}
        customValues={customValues}
        setCustomValues={setCustomValues}
        photos={photos}
        catalog={catalog}
        skuWarning={skuWarning}
        error={error}
        canEdit={canEdit}
        editPos={editPos}
        formUnitSale={formUnitSale}
        formUnitCost={formUnitCost}
        formPackQty={formPackQty}
        formPackBasis={formPackBasis}
        symbol={symbol}
        closeEditOrDialog={closeEditOrDialog}
        save={save}
        setForm={setForm}
        update={update}
        updateBarcode={updateBarcode}
        removeBarcode={removeBarcode}
        addBarcode={addBarcode}
        generateSku={generateSku}
        setPhotoPreview={setPhotoPreview}
        onChanged={onChanged}
        setPhotos={setPhotos}
      />
      <ItemStockPanels
        panels={panels}
        item={item}
        unit={unit}
        conditions={conditions}
        setConditions={setConditions}
        error={error}
        saveConditions={saveConditions}
        closePanel={closePanel}
        ledger={ledger}
        ledgerFilter={ledgerFilter}
        setLedgerFilter={setLedgerFilter}
        locations={locations}
        reloadItem={reloadItem}
        onChanged={onChanged}
        onNotice={onNotice}
      />
    </>,
  );
}
