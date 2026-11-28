import CategoryPicker from '../CategoryPicker';
import FloatingWidget from '../FloatingWidget';
import { applyCategoryTemplateToForm } from './categoryTemplate';
import { isBomType } from './itemDialogShared';
import { useI18n } from '../../i18n';

export type ItemEditFormProps = {
  open: boolean;
  item: any;
  receipt?: boolean;
  form: any;
  barcodes: string[];
  templates: any[];
  categories: any[];
  units: any[];
  locations: any[];
  customFields: any[];
  customValues: Record<string, string>;
  setCustomValues: React.Dispatch<React.SetStateAction<Record<string, string>>>;
  photos: any[];
  catalog: any[];
  skuWarning: string;
  error: string;
  canEdit: boolean;
  editPos: { x: number; y: number };
  formUnitSale: number | null;
  formUnitCost: number | null;
  formPackQty: number;
  formPackBasis: boolean;
  symbol: string;
  closeEditOrDialog: () => void;
  save: (event: React.FormEvent) => void;
  setForm: React.Dispatch<React.SetStateAction<any>>;
  update: (field: string, value: string | number | boolean) => void;
  updateBarcode: (index: number, value: string) => void;
  removeBarcode: (index: number) => void;
  addBarcode: () => void;
  generateSku: () => Promise<void>;
  setPhotoPreview: (v: string | null) => void;
  onChanged: () => void;
  setPhotos: (v: any[]) => void;
};

export default function ItemEditForm(props: ItemEditFormProps) {
  const {
    open, item, receipt, form, barcodes, templates, categories, units, locations, customFields, customValues, setCustomValues,
    photos, catalog, skuWarning, error, editPos, formUnitSale, formUnitCost, formPackQty, formPackBasis, symbol,
    closeEditOrDialog, save, setForm, update, updateBarcode, removeBarcode, addBarcode, generateSku, setPhotoPreview, onChanged, setPhotos,
  } = props;
  const { tr, locale } = useI18n();
  const numberLocale = locale === 'en' ? 'en-US' : 'ru-RU';
  if (!open) return null;
  return (
        <FloatingWidget
          title={receipt ? tr('Оприходование товара', 'Receive item') : item ? `${tr('Редактирование', 'Editing')}: ${item.name || form.name || tr('товар', 'item')}` : tr('Новый товар', 'New item')}
          open
          onClose={closeEditOrDialog}
          width={640}
          zIndex={1750}
          initialX={editPos.x}
          initialY={editPos.y}
        >
          <form onSubmit={save}>
            <p className="subtext" style={{ marginTop: 0 }}>
              {receipt ? tr('Добавьте количество в выбранную ячейку.', 'Add quantity to the selected bin.') : tr('Основные данные, штрихкоды и адрес хранения', 'Core data, barcodes, and storage location')}
            </p>
            <div className="form-grid">
              {!item && (
                <label>{tr('Шаблон', 'Template')}
                  <select defaultValue="" onChange={(event) => {
                    const template = templates.find((entry) => String(entry.id) === event.target.value);
                    if (template) setForm((current) => ({ ...current, category: template.category || '', min_stock: template.min_stock || 0, sku: template.sku_prefix || '' }));
                  }}>
                    <option value="">{tr('Без шаблона', 'No template')}</option>
                    {templates.map((template) => <option key={template.id} value={template.id}>{template.name}</option>)}
                  </select>
                </label>
              )}
              <div className="barcode-list">
                <div className="section-label">{tr('Штрихкоды товара (необязательно, может быть несколько)', 'Item barcodes (optional, multiple allowed)')}</div>
                {!barcodes.some((code) => code.trim()) && <span className="item-unknown-status">{tr('Еще не определен · штрихкод не назначен', 'Not assigned yet · no barcode')}</span>}
                {barcodes.map((code, index) => (
                  <div className="barcode-row" key={index}>
                    <input value={code} onChange={(event) => updateBarcode(index, event.target.value)} placeholder={tr(`Штрихкод ${index + 1}${index === 0 ? ' (основной)' : ''}`, `Barcode ${index + 1}${index === 0 ? ' (primary)' : ''}`)} autoFocus={index === 0 && !code} />
                    {index === 0 && code.trim() && <span className="barcode-primary">{tr('основной', 'primary')}</span>}
                    {barcodes.length > 1 && <button type="button" className="btn btn-danger" onClick={() => removeBarcode(index)}>{tr('Убрать', 'Remove')}</button>}
                  </div>
                ))}
                <button type="button" className="btn-barcode-add" onClick={addBarcode}>{tr('Добавить еще штрихкод', 'Add another barcode')}</button>
              </div>
              <label>{tr('Рабочее название', 'Working name')}<input value={form.name} onChange={(event) => update('name', event.target.value)} /></label>
              <label>{tr('Наименование для печати', 'Print name')}<input value={form.print_name} onChange={(event) => update('print_name', event.target.value)} placeholder={tr('Если пусто, используется рабочее название', 'Uses working name when empty')} /></label>
              <label className="field-wide">{tr('Описание', 'Description')}<textarea value={form.description} onChange={(event) => update('description', event.target.value)} /></label>
              <label>{tr('Артикул', 'SKU')}
                <div style={{ display: 'flex', gap: 6 }}>
                  <input value={form.sku} onChange={(event) => update('sku', event.target.value)} style={{ flex: 1 }} />
                  <button type="button" className="btn btn-secondary" onClick={generateSku} title={tr('Сгенерировать по категории', 'Generate from category')}>{tr('Создать', 'Generate')}</button>
                </div>
                {skuWarning && <span className="form-error" style={{ display: 'block', marginTop: 6 }}>{skuWarning}</span>}
              </label>
              <CategoryPicker
                value={form.category}
                onChange={(name) => {
                  const selected = categories.find((entry) => entry.name === name);
                  setForm((current) => {
                    const next = { ...current, category: name };
                    if (!item && selected) return applyCategoryTemplateToForm(next, selected, categories, true);
                    return next;
                  });
                }}
              />
              {form.category && (
                <div className="field-wide" style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => {
                      const selected = categories.find((entry) => entry.name === form.category);
                      if (!selected) return;
                      setForm((current) => applyCategoryTemplateToForm(current, selected, categories, false));
                    }}
                  >
                    {tr('Заполнить из шаблона категории', 'Fill from category template')}
                  </button>
                  <span className="subtext">{tr('Пустые поля — из категории и родителей', 'Empty fields from category and parents')}</span>
                </div>
              )}
              <label>{tr('Единица измерения', 'Unit of measure')}<select value={form.unit_id} onChange={(event) => update('unit_id', event.target.value)}><option value="">{tr('Выберите единицу', 'Select unit')}</option>{units.map((u) => <option value={u.id} key={u.id}>{u.name} ({u.symbol})</option>)}</select></label>
              <label>{tr('Тип номенклатуры', 'Item type')}
                <select value={form.item_type} onChange={(event) => {
                  const next = event.target.value;
                  update('item_type', next);
                  if (isBomType(next)) update('price_basis', 'unit');
                }}>
                  <option value="product">{tr('Товар', 'Product')}</option>
                  <option value="service">{tr('Услуга', 'Service')}</option>
                  <option value="pack">{tr('Упаковка (пачка / пакет)', 'Pack (bundle / bag)')}</option>
                  <option value="set">{tr('Набор', 'Set')}</option>
                  <option value="kit">{tr('Комплект', 'Kit')}</option>
                </select>
              </label>
              {isBomType(form.item_type) && (
                <div className="field-wide subtext">
                  {tr('Упаковка, набор и комплект продаются целиком по фикс. цене. Состав задаётся на карточке — комплектация списывает компоненты.', 'Pack, set, and kit sell as a fixed price. BOM on card — picking issues components.')}
                </div>
              )}
              {form.item_type !== 'service' && (
                <>
                  <label className="field-wide" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <input
                      type="checkbox"
                      checked={Boolean(form.track_lots)}
                      onChange={(e) => update('track_lots', e.target.checked)}
                    />
                    {tr('Партионный учёт (номер партии / срок годности)', 'Lot tracking (lot no. / expiry)')}
                  </label>
                  {form.track_lots && (
                    <label>{tr('Политика списания', 'Issue policy')}
                      <select value={form.lot_policy} onChange={(e) => update('lot_policy', e.target.value)}>
                        <option value="fifo">{tr('FIFO — сначала старые поступления', 'FIFO — oldest receipts first')}</option>
                        <option value="fefo">{tr('FEFO — сначала с ближайшим сроком', 'FEFO — nearest expiry first')}</option>
                        <option value="none">{tr('Вручную (без автоподбора)', 'Manual (no auto-pick)')}</option>
                      </select>
                    </label>
                  )}
                  <label className="field-wide" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <input
                      type="checkbox"
                      checked={Boolean(form.track_serials)}
                      onChange={(e) => update('track_serials', e.target.checked)}
                    />
                    {tr('Серийные номера (1 серия = 1 ед. учёта)', 'Serial numbers (1 serial = 1 stock unit)')}
                  </label>
                </>
              )}
              {!isBomType(form.item_type) ? (
                <>
                  <label>{tr('Режим цены', 'Price mode')}
                    <select value={form.price_basis} onChange={(event) => update('price_basis', event.target.value)}>
                      <option value="unit">{tr('За 1 шт (обычный)', 'Per piece (standard)')}</option>
                      <option value="package">{tr('Упаковочная закупка', 'Package purchase')}</option>
                    </select>
                  </label>
                  {form.price_basis === 'package' && (
                    <div className="field-wide subtext">
                      {tr('Одна карточка: в полях ниже — цена за упаковку (как у поставщика), остаток и расход — в штуках. При приёмке PO «1 уп.» разворачивается в N шт. Кол-во в пачке можно уточнить на каждой поставке.', 'Single card: prices below are per pack (supplier style); stock and issues in pieces. On PO receipt 1 pack unpacks to N pcs. Pack size can vary per delivery.')}
                    </div>
                  )}
                  <label>{form.price_basis === 'package' ? tr('Шт в упаковке', 'Pcs per pack') : tr('Кратность упаковки', 'Pack multiple')}
                    <input
                      type="number"
                      min="1"
                      value={form.package_qty}
                      onChange={(event) => update('package_qty', event.target.value)}
                      placeholder={form.price_basis === 'package' ? tr('Напр. 150', 'e.g. 150') : tr('Необязательно', 'Optional')}
                    />
                  </label>
                </>
              ) : (
                <label>{tr('Ед. в составе (справочно)', 'Units inside (info)')}<input type="number" min="1" value={form.package_qty} onChange={(event) => update('package_qty', event.target.value)} placeholder={tr('Сколько шт внутри', 'Pieces inside')} /></label>
              )}
              <label>{tr('Цена продажи', 'Sale price')}{!isBomType(form.item_type) && form.price_basis === 'package' ? ` (${tr('за уп.', 'per pack')})` : isBomType(form.item_type) ? ` (${tr('фикс. за карточку', 'fixed per card')})` : ''}
                <input type="number" min="0" step="0.01" value={form.sale_price} onChange={(event) => update('sale_price', event.target.value)} placeholder="0,00" />
              </label>
              <label>{tr('Учетная цена', 'Cost price')}{!isBomType(form.item_type) && form.price_basis === 'package' ? ` (${tr('за уп. закупки', 'per purchase pack')})` : ''}
                <input type="number" min="0" step="0.01" value={form.cost_price} onChange={(event) => update('cost_price', event.target.value)} placeholder="0,00" />
              </label>
              {(formUnitSale != null || formUnitCost != null) && !isBomType(form.item_type) && (
                <div className="field-wide subtext" style={{ marginTop: -4 }}>
                  {form.price_basis === 'package' && formPackQty <= 1
                    ? tr('Для цены за упаковку укажите кратность больше 1 (сколько шт в пакете).', 'For pack pricing set multiple above 1 (pieces per pack).')
                    : (
                      <>
                        {tr('В учёте и документах:', 'In stock and documents:')}
                        {formUnitSale != null ? ` ${formUnitSale.toLocaleString(numberLocale, { maximumFractionDigits: 4 })} ${symbol}/${units.find((u) => String(u.id) === form.unit_id)?.symbol || tr('шт', 'pc')}` : ''}
                        {formUnitSale != null && formUnitCost != null ? ' · ' : ''}
                        {formUnitCost != null ? `${tr('учётная', 'cost')} ${formUnitCost.toLocaleString(numberLocale, { maximumFractionDigits: 4 })} ${symbol}` : ''}
                        {formPackBasis ? ` (${tr('упаковка', 'pack')} ${formPackQty} ${tr('шт', 'pc')})` : ''}
                      </>
                    )}
                </div>
              )}
              {isBomType(form.item_type) && (
                <div className="field-wide subtext">{tr('Цена выше — за одну упаковку/набор/комплект целиком, без деления на штуки внутри.', 'Price above is for one pack/set/kit whole, not split to inner pieces.')}</div>
              )}
              <label>{tr('Происхождение / поставщик', 'Origin / supplier')}<input value={form.origin} onChange={(event) => update('origin', event.target.value)} placeholder={tr('Поставщик, страна или заказ', 'Supplier, country, or order')} /></label>
              <label>{tr('Артикул поставщика', 'Supplier SKU')}<input value={form.supplier_sku} onChange={(event) => update('supplier_sku', event.target.value)} placeholder={tr('Код у поставщика', 'Supplier code')} /></label>
              <label>{tr('Ссылка на закупку', 'Purchase link')}<input value={form.purchase_url} onChange={(event) => update('purchase_url', event.target.value)} placeholder="https://…" /></label>
              <label>{tr('Срок поставки, дни', 'Lead time, days')}<input type="number" min="0" value={form.lead_time_days} onChange={(event) => update('lead_time_days', event.target.value)} placeholder="14" /></label>
              <label>{tr('Минимальная партия', 'MOQ')}<input type="number" min="0" value={form.moq} onChange={(event) => update('moq', event.target.value)} placeholder="20" /></label>
              <label>{tr('Кратность заказа', 'Order multiple')}<input type="number" min="1" value={form.pack_multiple} onChange={(event) => update('pack_multiple', event.target.value)} placeholder={tr('Как в упаковке', 'As in pack')} /></label>
              <label>{tr('Производитель', 'Manufacturer')}<input value={form.manufacturer} onChange={(event) => update('manufacturer', event.target.value)} placeholder={tr('Завод / юрлицо', 'Plant / legal entity')} /></label>
              <label>{tr('Бренд', 'Brand')}<input value={form.brand} onChange={(event) => update('brand', event.target.value)} placeholder={tr('Торговая марка', 'Trade mark')} list="item-brand-hints" /></label>
              <datalist id="item-brand-hints">
                {Array.from(new Set(catalog.map((row: any) => String(row.brand || '').trim()).filter(Boolean))).slice(0, 40).map((name) => (
                  <option key={name} value={name} />
                ))}
              </datalist>
              <label>{tr('Вес, г', 'Weight, g')}<input type="number" min="0" step="0.01" value={form.weight_g} onChange={(event) => update('weight_g', event.target.value)} placeholder="0" /></label>
              <label className="field-wide">{tr('Условия хранения', 'Storage conditions')}<textarea value={form.storage_note} onChange={(event) => update('storage_note', event.target.value)} placeholder={tr('Температура, влажность, особые требования', 'Temperature, humidity, special requirements')} /></label>
              <label>{tr('Минимальный остаток', 'Minimum stock')}<input type="number" min="0" value={form.min_stock} onChange={(event) => update('min_stock', event.target.value)} /></label>
              <label>{tr('Точка заказа', 'Reorder point')}<input type="number" min="0" value={form.reorder_point} onChange={(event) => update('reorder_point', event.target.value)} placeholder={tr('Когда заказывать', 'When to order')} title={tr('При остатке ≤ точки заказа позиция попадает в пополнение', 'At or below reorder point, item appears in replenishment')} /></label>
              <label>{tr('Максимальный остаток', 'Maximum stock')}<input type="number" min="0" value={form.max_stock} onChange={(event) => update('max_stock', event.target.value)} placeholder={tr('Необязательно', 'Optional')} /></label>
              <label>{tr('Ячейка хранения', 'Storage bin')}<select value={form.location_id} onChange={(event) => update('location_id', event.target.value)}><option value="">{receipt ? tr('Выберите ячейку', 'Select bin') : tr('Без изменения', 'No change')}</option>{locations.map((location) => <option key={location.id} value={location.id}>{location.name} ({location.barcode})</option>)}</select></label>
              <label>{receipt ? tr('Количество к приемке', 'Qty to receive') : tr('Количество в ячейке', 'Qty in bin')} ({units.find((u) => String(u.id) === form.unit_id)?.symbol || 'шт.'})<input type="number" min="0" value={form.quantity} onChange={(event) => update('quantity', event.target.value)} /></label>
              {customFields.length > 0 && (
                <>
                  <div className="field-wide section-label" style={{ marginTop: 8 }}>{tr('Доп. поля', 'Extra fields')}</div>
                  {customFields.map((field) => {
                    const key = String(field.field_key);
                    const value = customValues[key] ?? '';
                    const setValue = (next: string) => setCustomValues((current) => ({ ...current, [key]: next }));
                    let options: string[] = [];
                    try { options = JSON.parse(field.options_json || '[]'); } catch { options = []; }
                    if (field.field_type === 'formula') {
                      return (
                        <label key={field.id} title={field.formula || ''}>
                          {field.label}
                          <input type="text" value={value} readOnly disabled placeholder="—" />
                          <span className="subtext">= {field.formula || '—'}</span>
                        </label>
                      );
                    }
                    if (field.field_type === 'bool') {
                      return (
                        <label key={field.id} className="field-wide" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          <input type="checkbox" checked={value === '1'} onChange={(e) => setValue(e.target.checked ? '1' : '0')} />
                          {field.label}{field.required ? ' *' : ''}
                        </label>
                      );
                    }
                    if (field.field_type === 'select') {
                      return (
                        <label key={field.id}>{field.label}{field.required ? ' *' : ''}
                          <select value={value} onChange={(e) => setValue(e.target.value)} required={Boolean(field.required)}>
                            <option value="">—</option>
                            {options.map((opt) => <option key={opt} value={opt}>{opt}</option>)}
                          </select>
                        </label>
                      );
                    }
                    return (
                      <label key={field.id}>{field.label}{field.required ? ' *' : ''}
                        <input
                          type={field.field_type === 'number' ? 'number' : field.field_type === 'date' ? 'date' : 'text'}
                          value={value}
                          onChange={(e) => setValue(e.target.value)}
                          required={Boolean(field.required)}
                        />
                      </label>
                    );
                  })}
                </>
              )}
            </div>
            {item?.id && (
              <div className="photo-panel">
                <div className="section-label">{tr('Фотографии товара', 'Item photos')}</div>
                <div className="photo-grid">
                  {photos.map((photo) => (
                    <div className="photo-tile" key={photo.id}>
                      <button type="button" className="photo-tile-btn" title={tr('Открыть крупно', 'Open large')} onClick={() => setPhotoPreview(photo.data_url)}>
                        <img src={photo.data_url} alt={form.name} />
                      </button>
                      <button
                        type="button"
                        className="photo-remove"
                        title={tr('Удалить', 'Delete')}
                        onClick={async () => {
                          if (!window.confirm(tr('Удалить фотографию?', 'Delete photo?'))) return;
                          await (window as any).api.deleteItemPhoto(photo.id);
                          setPhotos(await (window as any).api.getItemPhotos(item.id));
                          onChanged();
                        }}
                      >
                        ×
                      </button>
                    </div>
                  ))}
                  <button
                    type="button"
                    className="photo-add"
                    onClick={async () => {
                      const photo = await (window as any).api.addItemPhoto(item.id);
                      if (photo) {
                        setPhotos(await (window as any).api.getItemPhotos(item.id));
                        onChanged();
                      }
                    }}
                  >
                    {tr('Добавить фото', 'Add photo')}
                  </button>
                </div>
              </div>
            )}
            {error && <div className="form-error">{error}</div>}
            <div className="modal-actions">
              <button type="button" className="btn btn-text" onClick={closeEditOrDialog}>{tr('Отмена', 'Cancel')}</button>
              <button className="btn btn-primary" type="submit">{tr('Сохранить', 'Save')}</button>
            </div>
          </form>
        </FloatingWidget>
  );
}
