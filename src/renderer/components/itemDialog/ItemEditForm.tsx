import CategoryPicker from '../CategoryPicker';
import FloatingWidget from '../FloatingWidget';
import { applyCategoryTemplateToForm } from './categoryTemplate';
import { isBomType } from './itemDialogShared';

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
  if (!open) return null;
  return (
        <FloatingWidget
          title={receipt ? 'Оприходование товара' : item ? `Редактирование: ${item.name || form.name || 'товар'}` : 'Новый товар'}
          open
          onClose={closeEditOrDialog}
          width={640}
          zIndex={1750}
          initialX={editPos.x}
          initialY={editPos.y}
        >
          <form onSubmit={save}>
            <p className="subtext" style={{ marginTop: 0 }}>
              {receipt ? 'Добавьте количество в выбранную ячейку.' : 'Основные данные, штрихкоды и адрес хранения'}
            </p>
            <div className="form-grid">
              {!item && (
                <label>Шаблон
                  <select defaultValue="" onChange={(event) => {
                    const template = templates.find((entry) => String(entry.id) === event.target.value);
                    if (template) setForm((current) => ({ ...current, category: template.category || '', min_stock: template.min_stock || 0, sku: template.sku_prefix || '' }));
                  }}>
                    <option value="">Без шаблона</option>
                    {templates.map((template) => <option key={template.id} value={template.id}>{template.name}</option>)}
                  </select>
                </label>
              )}
              <div className="barcode-list">
                <div className="section-label">Штрихкоды товара (необязательно, может быть несколько)</div>
                {!barcodes.some((code) => code.trim()) && <span className="item-unknown-status">Еще не определен · штрихкод не назначен</span>}
                {barcodes.map((code, index) => (
                  <div className="barcode-row" key={index}>
                    <input value={code} onChange={(event) => updateBarcode(index, event.target.value)} placeholder={`Штрихкод ${index + 1}${index === 0 ? ' (основной)' : ''}`} autoFocus={index === 0 && !code} />
                    {index === 0 && code.trim() && <span className="barcode-primary">основной</span>}
                    {barcodes.length > 1 && <button type="button" className="btn btn-danger" onClick={() => removeBarcode(index)}>Убрать</button>}
                  </div>
                ))}
                <button type="button" className="btn-barcode-add" onClick={addBarcode}>Добавить еще штрихкод</button>
              </div>
              <label>Рабочее название<input value={form.name} onChange={(event) => update('name', event.target.value)} /></label>
              <label>Наименование для печати<input value={form.print_name} onChange={(event) => update('print_name', event.target.value)} placeholder="Если пусто, используется рабочее название" /></label>
              <label className="field-wide">Описание<textarea value={form.description} onChange={(event) => update('description', event.target.value)} /></label>
              <label>Артикул
                <div style={{ display: 'flex', gap: 6 }}>
                  <input value={form.sku} onChange={(event) => update('sku', event.target.value)} style={{ flex: 1 }} />
                  <button type="button" className="btn btn-secondary" onClick={generateSku} title="Сгенерировать по категории">Создать</button>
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
                    Заполнить из шаблона категории
                  </button>
                  <span className="subtext">Пустые поля — из категории и родителей</span>
                </div>
              )}
              <label>Единица измерения<select value={form.unit_id} onChange={(event) => update('unit_id', event.target.value)}><option value="">Выберите единицу</option>{units.map((u) => <option value={u.id} key={u.id}>{u.name} ({u.symbol})</option>)}</select></label>
              <label>Тип номенклатуры
                <select value={form.item_type} onChange={(event) => {
                  const next = event.target.value;
                  update('item_type', next);
                  if (isBomType(next)) update('price_basis', 'unit');
                }}>
                  <option value="product">Товар</option>
                  <option value="service">Услуга</option>
                  <option value="pack">Упаковка (пачка / пакет)</option>
                  <option value="set">Набор</option>
                  <option value="kit">Комплект</option>
                </select>
              </label>
              {isBomType(form.item_type) && (
                <div className="field-wide subtext">
                  Упаковка, набор и комплект продаются целиком по фикс. цене. Состав задаётся на карточке — комплектация списывает компоненты.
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
                    Партионный учёт (номер партии / срок годности)
                  </label>
                  {form.track_lots && (
                    <label>Политика списания
                      <select value={form.lot_policy} onChange={(e) => update('lot_policy', e.target.value)}>
                        <option value="fifo">FIFO — сначала старые поступления</option>
                        <option value="fefo">FEFO — сначала с ближайшим сроком</option>
                        <option value="none">Вручную (без автоподбора)</option>
                      </select>
                    </label>
                  )}
                  <label className="field-wide" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <input
                      type="checkbox"
                      checked={Boolean(form.track_serials)}
                      onChange={(e) => update('track_serials', e.target.checked)}
                    />
                    Серийные номера (1 серия = 1 ед. учёта)
                  </label>
                </>
              )}
              {!isBomType(form.item_type) ? (
                <>
                  <label>Режим цены
                    <select value={form.price_basis} onChange={(event) => update('price_basis', event.target.value)}>
                      <option value="unit">За 1 шт (обычный)</option>
                      <option value="package">Упаковочная закупка</option>
                    </select>
                  </label>
                  {form.price_basis === 'package' && (
                    <div className="field-wide subtext">
                      Одна карточка: в полях ниже — цена за упаковку (как у поставщика), остаток и расход — в штуках.
                      При приёмке PO «1 уп.» разворачивается в N шт. Кол-во в пачке можно уточнить на каждой поставке.
                    </div>
                  )}
                  <label>{form.price_basis === 'package' ? 'Шт в упаковке' : 'Кратность упаковки'}
                    <input
                      type="number"
                      min="1"
                      value={form.package_qty}
                      onChange={(event) => update('package_qty', event.target.value)}
                      placeholder={form.price_basis === 'package' ? 'Напр. 150' : 'Необязательно'}
                    />
                  </label>
                </>
              ) : (
                <label>Ед. в составе (справочно)<input type="number" min="1" value={form.package_qty} onChange={(event) => update('package_qty', event.target.value)} placeholder="Сколько шт внутри" /></label>
              )}
              <label>Цена продажи{!isBomType(form.item_type) && form.price_basis === 'package' ? ' (за уп.)' : isBomType(form.item_type) ? ' (фикс. за карточку)' : ''}
                <input type="number" min="0" step="0.01" value={form.sale_price} onChange={(event) => update('sale_price', event.target.value)} placeholder="0,00" />
              </label>
              <label>Учетная цена{!isBomType(form.item_type) && form.price_basis === 'package' ? ' (за уп. закупки)' : ''}
                <input type="number" min="0" step="0.01" value={form.cost_price} onChange={(event) => update('cost_price', event.target.value)} placeholder="0,00" />
              </label>
              {(formUnitSale != null || formUnitCost != null) && !isBomType(form.item_type) && (
                <div className="field-wide subtext" style={{ marginTop: -4 }}>
                  {form.price_basis === 'package' && formPackQty <= 1
                    ? 'Для цены за упаковку укажите кратность больше 1 (сколько шт в пакете).'
                    : (
                      <>
                        В учёте и документах:
                        {formUnitSale != null ? ` ${formUnitSale.toLocaleString('ru-RU', { maximumFractionDigits: 4 })} ${symbol}/${units.find((u) => String(u.id) === form.unit_id)?.symbol || 'шт'}` : ''}
                        {formUnitSale != null && formUnitCost != null ? ' · ' : ''}
                        {formUnitCost != null ? `учётная ${formUnitCost.toLocaleString('ru-RU', { maximumFractionDigits: 4 })} ${symbol}` : ''}
                        {formPackBasis ? ` (упаковка ${formPackQty} шт)` : ''}
                      </>
                    )}
                </div>
              )}
              {isBomType(form.item_type) && (
                <div className="field-wide subtext">Цена выше — за одну упаковку/набор/комплект целиком, без деления на штуки внутри.</div>
              )}
              <label>Происхождение / поставщик<input value={form.origin} onChange={(event) => update('origin', event.target.value)} placeholder="Поставщик, страна или заказ" /></label>
              <label>Артикул поставщика<input value={form.supplier_sku} onChange={(event) => update('supplier_sku', event.target.value)} placeholder="Код у поставщика" /></label>
              <label>Ссылка на закупку<input value={form.purchase_url} onChange={(event) => update('purchase_url', event.target.value)} placeholder="https://…" /></label>
              <label>Срок поставки, дни<input type="number" min="0" value={form.lead_time_days} onChange={(event) => update('lead_time_days', event.target.value)} placeholder="14" /></label>
              <label>Минимальная партия<input type="number" min="0" value={form.moq} onChange={(event) => update('moq', event.target.value)} placeholder="20" /></label>
              <label>Кратность заказа<input type="number" min="1" value={form.pack_multiple} onChange={(event) => update('pack_multiple', event.target.value)} placeholder="Как в упаковке" /></label>
              <label>Производитель<input value={form.manufacturer} onChange={(event) => update('manufacturer', event.target.value)} placeholder="Завод / юрлицо" /></label>
              <label>Бренд<input value={form.brand} onChange={(event) => update('brand', event.target.value)} placeholder="Торговая марка" list="item-brand-hints" /></label>
              <datalist id="item-brand-hints">
                {Array.from(new Set(catalog.map((row: any) => String(row.brand || '').trim()).filter(Boolean))).slice(0, 40).map((name) => (
                  <option key={name} value={name} />
                ))}
              </datalist>
              <label>Вес, г<input type="number" min="0" step="0.01" value={form.weight_g} onChange={(event) => update('weight_g', event.target.value)} placeholder="0" /></label>
              <label className="field-wide">Условия хранения<textarea value={form.storage_note} onChange={(event) => update('storage_note', event.target.value)} placeholder="Температура, влажность, особые требования" /></label>
              <label>Минимальный остаток<input type="number" min="0" value={form.min_stock} onChange={(event) => update('min_stock', event.target.value)} /></label>
              <label>Точка заказа<input type="number" min="0" value={form.reorder_point} onChange={(event) => update('reorder_point', event.target.value)} placeholder="Когда заказывать" title="При остатке ≤ точки заказа позиция попадает в пополнение" /></label>
              <label>Максимальный остаток<input type="number" min="0" value={form.max_stock} onChange={(event) => update('max_stock', event.target.value)} placeholder="Необязательно" /></label>
              <label>Ячейка хранения<select value={form.location_id} onChange={(event) => update('location_id', event.target.value)}><option value="">{receipt ? 'Выберите ячейку' : 'Без изменения'}</option>{locations.map((location) => <option key={location.id} value={location.id}>{location.name} ({location.barcode})</option>)}</select></label>
              <label>{receipt ? 'Количество к приемке' : 'Количество в ячейке'} ({units.find((u) => String(u.id) === form.unit_id)?.symbol || 'шт.'})<input type="number" min="0" value={form.quantity} onChange={(event) => update('quantity', event.target.value)} /></label>
              {customFields.length > 0 && (
                <>
                  <div className="field-wide section-label" style={{ marginTop: 8 }}>Доп. поля</div>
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
                <div className="section-label">Фотографии товара</div>
                <div className="photo-grid">
                  {photos.map((photo) => (
                    <div className="photo-tile" key={photo.id}>
                      <button type="button" className="photo-tile-btn" title="Открыть крупно" onClick={() => setPhotoPreview(photo.data_url)}>
                        <img src={photo.data_url} alt={form.name} />
                      </button>
                      <button
                        type="button"
                        className="photo-remove"
                        title="Удалить"
                        onClick={async () => {
                          if (!window.confirm('Удалить фотографию?')) return;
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
                    Добавить фото
                  </button>
                </div>
              </div>
            )}
            {error && <div className="form-error">{error}</div>}
            <div className="modal-actions">
              <button type="button" className="btn btn-text" onClick={closeEditOrDialog}>Отмена</button>
              <button className="btn btn-primary" type="submit">Сохранить</button>
            </div>
          </form>
        </FloatingWidget>
  );
}
