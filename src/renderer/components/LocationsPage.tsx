import { useEffect, useMemo, useState } from 'react';
import FloatingWidget from './FloatingWidget';
import { useI18n } from '../i18n';
import { askAlert, askConfirm } from '../confirm';

type Props = { refreshToken: number; onOpen: (location: any) => void; onChanged: () => void };

export default function LocationsPage({ refreshToken, onOpen, onChanged }: Props) {
  const { tr, t } = useI18n();
  const typeLabels: Record<string, string> = useMemo(() => ({
    warehouse: tr('Склад', 'Warehouse'),
    subwarehouse: tr('Подсклад', 'Sub-warehouse'),
    cell: tr('Ячейка', 'Bin'),
  }), [tr]);
  const [locations, setLocations] = useState<any[]>([]);
  const [zones, setZones] = useState<any[]>([]);
  const [editing, setEditing] = useState<any | null>(null);
  const [zoneEdit, setZoneEdit] = useState<any | null>(null);
  const [zoneFilter, setZoneFilter] = useState<string>('all');
  const [form, setForm] = useState({ barcode: '', name: '', description: '', zone_id: '', location_type: 'cell', parent_location_id: '', capacity_qty: '', aisle: '', rack: '', shelf_level: '' });
  const [zoneForm, setZoneForm] = useState({ name: '', description: '' });
  const [search, setSearch] = useState('');
  const [error, setError] = useState('');

  async function load() {
    const [nextLocations, nextZones] = await Promise.all([
      (window as any).api.getLocations(),
      (window as any).api.getZones(),
    ]);
    setLocations(nextLocations || []);
    setZones(nextZones || []);
  }

  useEffect(() => { void load(); }, [refreshToken]);

  function open(location?: any, locationType = 'warehouse', parentLocationId = '') {
    setEditing(location || {});
    setForm({
      barcode: location?.barcode || '',
      name: location?.name || '',
      description: location?.description || '',
      zone_id: String(location?.zone_id || ''),
      location_type: location?.location_type || locationType,
      parent_location_id: String(location?.parent_location_id || parentLocationId),
      capacity_qty: location?.capacity_qty == null ? '' : String(location.capacity_qty),
      aisle: location?.aisle || '',
      rack: location?.rack || '',
      shelf_level: location?.shelf_level || '',
    });
    setError('');
  }

  async function save(event: React.FormEvent) {
    event.preventDefault();
    try {
      if (!form.barcode.trim() || !form.name.trim()) throw new Error(tr('Заполните код и название ячейки', 'Enter bin code and name'));
      if (editing.id) await (window as any).api.updateLocation(editing.id, form);
      else await (window as any).api.createLocation(form);
      setEditing(null);
      await load();
      onChanged();
    } catch (saveError: any) {
      setError(saveError?.message || tr('Не удалось сохранить ячейку', 'Could not save location'));
    }
  }

  async function remove(location: any) {
    if (!(await askConfirm(tr(`Удалить адрес «${location.name}»?`, `Delete location «${location.name}»?`)))) return;
    try {
      await (window as any).api.deleteLocation(location.id);
      await load();
      onChanged();
    } catch (removeError: any) {
      setError(removeError?.message || tr('Не удалось удалить адрес', 'Could not delete location'));
    }
  }

  function openZone(zone?: any) {
    setZoneEdit(zone || {});
    setZoneForm({ name: zone?.name || '', description: zone?.description || '' });
    setError('');
  }

  async function saveZone(event: React.FormEvent) {
    event.preventDefault();
    try {
      if (!zoneForm.name.trim()) throw new Error(tr('Укажите название зоны', 'Enter zone name'));
      if (zoneEdit?.id) await (window as any).api.updateZone(zoneEdit.id, zoneForm);
      else await (window as any).api.createZone(zoneForm);
      setZoneEdit(null);
      await load();
      onChanged();
    } catch (e: any) {
      setError(e?.message || tr('Не удалось сохранить зону', 'Could not save zone'));
    }
  }

  async function removeZone(zone: any) {
    if (!(await askConfirm(tr(`Удалить зону «${zone.name}»?`, `Delete zone «${zone.name}»?`)))) return;
    try {
      await (window as any).api.deleteZone(zone.id);
      if (zoneFilter === String(zone.id)) setZoneFilter('all');
      await load();
      onChanged();
    } catch (e: any) {
      setError(e?.message || tr('Не удалось удалить зону', 'Could not delete zone'));
    }
  }

  const matchingLocations = useMemo(() => {
    const query = search.trim().toLocaleLowerCase();
    return locations.filter((location) => {
      if (zoneFilter !== 'all' && String(location.zone_id || '') !== zoneFilter) return false;
      if (!query) return true;
      return `${location.name} ${location.barcode} ${location.parent_name || ''} ${location.zone_name || ''}`.toLocaleLowerCase().includes(query);
    });
  }, [locations, search, zoneFilter]);

  const visibleLocations = useMemo(() => {
    const visibleIds = new Set<number>();
    for (const match of matchingLocations) {
      let current = match;
      while (current && !visibleIds.has(current.id)) {
        visibleIds.add(current.id);
        current = locations.find((location) => location.id === current.parent_location_id);
      }
    }
    return locations.filter((location) => visibleIds.has(location.id));
  }, [locations, matchingLocations]);

  const parentOptions = locations.filter((location) => location.location_type !== 'cell' && location.id !== editing?.id);
  const addrWord = tr('адресов', 'locations');

  return (
    <>
      <div className="page-header">
        <div>
          <div className="section-label">{tr('Склад', 'Warehouse')}</div>
          <h1>{t('locations')}</h1>
          <p>{tr('Склады, ячейки, зоны и вместимость', 'Warehouses, bins, zones, and capacity')}</p>
        </div>
        <div className="settings-actions">
          <button type="button" className="btn btn-secondary" onClick={() => openZone()}>{tr('Новая зона', 'New zone')}</button>
          <button type="button" className="btn btn-primary" onClick={() => open()}>{tr('Новый адрес', 'New location')}</button>
        </div>
      </div>
      {error && <div className="form-error page-error">{error}</div>}

      <section className="card warehouse-panel">
        <div className="warehouse-toolbar-simple">
          <label className="warehouse-field warehouse-field-grow">
            <span>{tr('Поиск', 'Search')}</span>
            <input
              aria-label={tr('Поиск адреса', 'Search locations')}
              placeholder={tr('Склад, подсклад, ячейка, зона', 'Warehouse, sub-warehouse, bin, zone')}
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </label>
          <div className="warehouse-toolbar-actions">
            <span className="warehouse-count">{visibleLocations.length} {addrWord}</span>
          </div>
        </div>
        <div className="warehouse-toolbar-filters">
          <button
            type="button"
            className={`warehouse-toggle ${zoneFilter === 'all' ? 'is-on' : ''}`}
            onClick={() => setZoneFilter('all')}
          >
            {tr('Все зоны', 'All zones')} ({locations.length})
          </button>
          {zones.map((zone) => (
            <span key={zone.id} className="warehouse-zone-chip">
              <button
                type="button"
                className={`warehouse-toggle ${zoneFilter === String(zone.id) ? 'is-on' : ''}`}
                onClick={() => setZoneFilter(String(zone.id))}
              >
                {zone.name} ({zone.location_count})
              </button>
              <button type="button" className="btn btn-text warehouse-view-remove" title={tr('Изменить', 'Edit')} onClick={() => openZone(zone)}>✎</button>
              <button type="button" className="btn btn-text warehouse-view-remove" title={t('delete')} onClick={() => void removeZone(zone)}>×</button>
            </span>
          ))}
        </div>
      </section>

      <div className="location-grid">
        {visibleLocations.map((location) => (
          <LocationCard
            key={location.id}
            location={location}
            typeLabel={typeLabels[location.location_type] || typeLabels.cell}
            onOpen={onOpen}
            onEdit={open}
            onDelete={remove}
            onMoved={() => { void load(); onChanged(); }}
          />
        ))}
      </div>

      {locations.length === 0 && (
        <div className="empty"><h3>{tr('Адресов нет', 'No locations')}</h3><p>{tr('Создайте склад, затем ячейку — остаток хранится только на ячейке.', 'Create a warehouse, then a bin — stock lives on bins only.')}</p></div>
      )}
      {visibleLocations.length === 0 && locations.length > 0 && (
        <div className="empty"><h3>{tr('Ничего не найдено', 'Nothing found')}</h3><p>{tr('Смените зону или поисковый запрос.', 'Change the zone filter or search.')}</p></div>
      )}

      {editing && (
        <FloatingWidget
          title={editing.id ? tr('Изменение адреса', 'Edit location') : tr('Новый адрес хранения', 'New storage location')}
          open
          onClose={() => setEditing(null)}
          width={560}
          zIndex={1730}
        >
          <form onSubmit={save}>
            <p className="subtext" style={{ marginTop: 0 }}>{tr('Иерархия, зона, вместимость и адресная полка', 'Hierarchy, zone, capacity and aisle addressing')}</p>
            <div className="form-grid">
              <label>{tr('Тип адреса', 'Location type')}
                <select value={form.location_type} onChange={(event) => setForm({ ...form, location_type: event.target.value, parent_location_id: event.target.value === 'warehouse' ? '' : form.parent_location_id })}>
                  <option value="warehouse">{typeLabels.warehouse}</option>
                  <option value="subwarehouse">{typeLabels.subwarehouse}</option>
                  <option value="cell">{typeLabels.cell}</option>
                </select>
              </label>
              <label>{tr('Родительский адрес', 'Parent location')}
                <select value={form.parent_location_id} disabled={form.location_type === 'warehouse'} onChange={(event) => setForm({ ...form, parent_location_id: event.target.value })}>
                  <option value="">{tr('Без родителя', 'No parent')}</option>
                  {parentOptions.map((parent) => <option value={parent.id} key={parent.id}>{parent.name}</option>)}
                </select>
              </label>
              <label>{tr('Код адреса', 'Location code')}<input value={form.barcode} onChange={(event) => setForm({ ...form, barcode: event.target.value })} /></label>
              <label>{tr('Название', 'Name')}<input value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} /></label>
              <label>{tr('Зона', 'Zone')}
                <select value={form.zone_id} onChange={(event) => setForm({ ...form, zone_id: event.target.value })}>
                  <option value="">{tr('Без зоны', 'No zone')}</option>
                  {zones.map((zone) => <option value={zone.id} key={zone.id}>{zone.name}</option>)}
                </select>
              </label>
              <label>{tr('Вместимость, шт.', 'Capacity, pcs')}<input type="number" min="0" value={form.capacity_qty} onChange={(event) => setForm({ ...form, capacity_qty: event.target.value })} placeholder={tr('Не ограничено', 'Unlimited')} /></label>
              <label>{tr('Проход / ряд', 'Aisle / row')}<input value={form.aisle} onChange={(event) => setForm({ ...form, aisle: event.target.value })} placeholder="A" /></label>
              <label>{tr('Стеллаж', 'Rack')}<input value={form.rack} onChange={(event) => setForm({ ...form, rack: event.target.value })} placeholder="01" /></label>
              <label>{tr('Уровень / полка', 'Level / shelf')}<input value={form.shelf_level} onChange={(event) => setForm({ ...form, shelf_level: event.target.value })} placeholder="3" /></label>
              <label className="field-wide">{tr('Описание', 'Description')}<textarea value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} /></label>
            </div>
            {error && <div className="form-error">{error}</div>}
            <div className="modal-actions">
              <button type="button" className="btn btn-text" onClick={() => setEditing(null)}>{t('cancel')}</button>
              <button className="btn btn-primary">{t('save')}</button>
            </div>
          </form>
        </FloatingWidget>
      )}

      {zoneEdit && (
        <FloatingWidget
          title={zoneEdit.id ? tr('Изменение зоны', 'Edit zone') : tr('Новая зона', 'New zone')}
          open
          onClose={() => setZoneEdit(null)}
          width={440}
          zIndex={1740}
        >
          <form onSubmit={saveZone}>
            <div className="form-grid">
              <label className="field-wide">{tr('Название', 'Name')}
                <input value={zoneForm.name} onChange={(e) => setZoneForm({ ...zoneForm, name: e.target.value })} />
              </label>
              <label className="field-wide">{tr('Описание', 'Description')}
                <textarea value={zoneForm.description} onChange={(e) => setZoneForm({ ...zoneForm, description: e.target.value })} />
              </label>
            </div>
            {error && <div className="form-error">{error}</div>}
            <div className="modal-actions">
              <button type="button" className="btn btn-text" onClick={() => setZoneEdit(null)}>{t('cancel')}</button>
              <button className="btn btn-primary">{t('save')}</button>
            </div>
          </form>
        </FloatingWidget>
      )}
    </>
  );
}

function LocationCard({ location, typeLabel, onOpen, onEdit, onDelete, onMoved, onAddChild }: any) {
  const { tr, t } = useI18n();
  const defaultUnit = tr('шт.', 'pcs');
  const [contents, setContents] = useState<any[]>([]);
  const [dragOver, setDragOver] = useState(false);
  onAddChild = onAddChild || ((type: string) => onEdit({ location_type: type, parent_location_id: location.id }));
  useEffect(() => { (window as any).api.getLocationContents(location.id).then(setContents); }, [location.id, location.total_qty]);

  const fillPct = location.fill_pct;
  const fillClass = fillPct == null
    ? (location.total_qty > 20 ? 'full' : location.total_qty > 10 ? 'busy' : 'free')
    : fillPct >= 100 ? 'full' : fillPct >= 70 ? 'busy' : 'free';

  function dragStart(event: React.DragEvent, item: any) {
    event.dataTransfer.setData('application/metrika-item', JSON.stringify({ itemId: item.id, sourceId: location.id, quantity: item.quantity }));
  }

  async function drop(event: React.DragEvent) {
    event.preventDefault();
    setDragOver(false);
    const raw = event.dataTransfer.getData('application/metrika-item');
    if (!raw) return;
    const data = JSON.parse(raw);
    if (data.sourceId === location.id) return;
    if (!(await askConfirm(tr(`Переместить ${data.quantity} ${defaultUnit} товара в ячейку «${location.name}»?`, `Move ${data.quantity} ${defaultUnit} to bin «${location.name}»?`)))) return;
    try {
      await (window as any).api.moveInventory({
        item_id: data.itemId,
        from_location_id: data.sourceId,
        to_location_id: location.id,
        quantity: data.quantity,
      });
      onMoved();
    } catch (dropError: any) {
      await askAlert(dropError?.message || tr('Перемещение не выполнено', 'Transfer failed'), {
        title: tr('Ошибка', 'Error'),
      });
    }
  }

  return (
    <article
      className={`location-card location-level-${location.location_type} ${fillClass} ${dragOver ? 'drag-over' : ''}`}
      onClick={() => onOpen(location)}
      onDragOver={(event) => { event.preventDefault(); setDragOver(true); }}
      onDragLeave={() => setDragOver(false)}
      onDrop={drop}
    >
      <div className="location-card-header">
        <div>
          <div className="mono">{location.barcode}</div>
          <h2>{location.name}</h2>
          <div className="location-meta-row">
            <small className={`location-type-pill location-type-${location.location_type}`}>{typeLabel}</small>
            {location.zone_name && <small className="location-zone-pill">{location.zone_name}</small>}
          </div>
        </div>
        <div className="location-actions">
          {location.location_type !== 'cell' && (
            <>
              <button type="button" className="btn btn-text" onClick={(event) => { event.stopPropagation(); onAddChild('subwarehouse'); }}>+ {tr('Подсклад', 'Sub-warehouse')}</button>
              <button type="button" className="btn btn-text" onClick={(event) => { event.stopPropagation(); onAddChild('cell'); }}>+ {tr('Ячейка', 'Bin')}</button>
            </>
          )}
          <button type="button" className="btn btn-text" onClick={(event) => { event.stopPropagation(); onEdit(location); }}>{tr('Изменить', 'Edit')}</button>
          <button type="button" className="btn btn-danger" onClick={(event) => { event.stopPropagation(); onDelete(location); }}>{t('delete')}</button>
        </div>
      </div>
      {location.description ? <p>{location.description}</p> : null}
      {(location.aisle || location.rack || location.shelf_level || location.capacity_qty != null) && (
        <div className="subtext">
          {[
            location.aisle && `${tr('Ряд', 'Aisle')} ${location.aisle}`,
            location.rack && `${tr('Стеллаж', 'Rack')} ${location.rack}`,
            location.shelf_level && `${tr('Полка', 'Shelf')} ${location.shelf_level}`,
            location.capacity_qty != null && `${tr('Вместимость', 'Capacity')} ${location.capacity_qty}`,
          ].filter(Boolean).join(', ')}
        </div>
      )}
      {fillPct != null && (
        <div className="location-fill" aria-label={tr(`Заполненность ${fillPct}%`, `Fill ${fillPct}%`)}>
          <div className="location-fill-bar" style={{ width: `${Math.min(100, fillPct)}%` }} />
          <span>{location.total_qty}/{location.capacity_qty}, {fillPct}%</span>
        </div>
      )}
      <div className="location-contents">
        {contents.slice(0, 4).map((item) => (
          <div className="location-item" draggable key={item.id} onDragStart={(event) => dragStart(event, item)}>
            <span>{item.name}</span>
            <strong>{item.available ?? item.quantity}</strong>
          </div>
        ))}
        {contents.length > 4 && <small>{tr('Ещё позиций', 'More lines')}: {contents.length - 4}</small>}
        {!contents.length && <small>{location.location_type === 'cell' ? tr('Пустая ячейка', 'Empty bin') : tr('Нет товаров напрямую', 'No items at this level')}</small>}
      </div>
      <div className="location-stats">
        <span><strong>{location.item_count}</strong> {tr('позиций', 'lines')}</span>
        <span><strong>{location.total_qty}</strong> {tr('единиц', 'units')}</span>
      </div>
    </article>
  );
}
