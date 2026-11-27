import { useState } from 'react';
import FloatingWidget from '../FloatingWidget';
import { offsetFor } from './itemDialogShared';
const OUT_REASONS = [
  { id: 'USAGE', label: 'Использование / расход' },
  { id: 'PROJECT', label: 'На проект / сборку' },
  { id: 'DEFECT', label: 'Брак' },
  { id: 'LOSS', label: 'Потеря / недостача' },
  { id: 'MANUAL', label: 'Прочее' },
];

export default function MovementDialog({ item, action, locations, onClose, onSaved }: any) {
  const [locationId, setLocationId] = useState(String(item.stock?.[0]?.id || ''));
  const [destinationId, setDestinationId] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [serialsText, setSerialsText] = useState('');
  const [outReason, setOutReason] = useState('USAGE');
  const [outNote, setOutNote] = useState('');
  const [error, setError] = useState('');
  const unit = item.unit_symbol || 'шт.';
  const trackSerials = Boolean(Number(item.track_serials));
  const selectedStock = (item.stock || []).find((row: any) => String(row.id) === String(locationId));
  const availableHere = selectedStock
    ? Number(selectedStock.available ?? Math.max(0, Number(selectedStock.on_hand ?? selectedStock.quantity ?? 0) - Number(selectedStock.reserved || 0)))
    : Number(item.available ?? 0);
  const title = action === 'in' ? 'Приход' : action === 'out' ? 'Расход' : 'Перемещение';
  const pos = offsetFor(action, 2);
  const serialList = serialsText.split(/[\n,;\t]+/).map((s) => s.trim()).filter(Boolean);
  const effectiveQty = trackSerials && serialList.length ? serialList.length : quantity;

  const serialOptions = (item.serials_in_stock || []).filter((row: any) =>
    !locationId || Number(row.location_id) === Number(locationId),
  );

  async function apply(event: React.FormEvent) {
    event.preventDefault();
    try {
      if (trackSerials && !serialList.length) {
        throw new Error('Укажите серийные номера (по одному на строку)');
      }
      if ((action === 'out' || action === 'move') && effectiveQty > availableHere) {
        throw new Error(`Доступно только ${availableHere} ${unit} (с учётом резерва)`);
      }
      if (action === 'move') {
        if (!destinationId) throw new Error('Выберите ячейку назначения');
        if (!window.confirm(`Переместить ${effectiveQty} ${unit} товара «${item.name}»?`)) return;
        await (window as any).api.moveInventory({
          item_id: item.id,
          from_location_id: locationId,
          to_location_id: destinationId,
          quantity: effectiveQty,
          serials: trackSerials ? serialList : undefined,
        });
      } else {
        if (action === 'out' && !window.confirm(`Списать ${effectiveQty} ${unit} товара «${item.name}»?`)) return;
        const reasonLabel = OUT_REASONS.find((r) => r.id === outReason)?.label || outReason;
        const outComment = [reasonLabel, outNote.trim()].filter(Boolean).join(' · ') || 'Расход';
        await (window as any).api.adjustInventory({
          item_id: item.id,
          location_id: locationId,
          delta: action === 'in' ? effectiveQty : -effectiveQty,
          comment: action === 'in' ? 'Приход из wizard' : outComment,
          reason: action === 'out' ? outReason : (action === 'in' ? 'MANUAL' : undefined),
          serials: trackSerials ? serialList : undefined,
        });
      }
      await onSaved();
    } catch (movementError: any) {
      setError(movementError?.message || 'Операция не выполнена');
    }
  }

  return (
    <FloatingWidget title={`${title}: ${item.name}`} open onClose={onClose} width={480} zIndex={1780} initialX={pos.x} initialY={pos.y}>
      <form onSubmit={apply}>
        {(action === 'out' || action === 'move') && <p className="subtext" style={{ marginTop: 0 }}>Доступно в ячейке: {availableHere} {unit}</p>}
        {trackSerials && <p className="subtext" style={{ marginTop: 0 }}>Товар с серийными номерами — кол-во = числу S/N.</p>}
        <div className="form-grid">
          <label>{action === 'move' ? 'Из ячейки' : 'Ячейка'}
            <select value={locationId} onChange={(event) => setLocationId(event.target.value)}>
              <option value="">Выберите ячейку</option>
              {locations.map((location: any) => <option key={location.id} value={location.id}>{location.name}</option>)}
            </select>
          </label>
          {action === 'move' && (
            <label>В ячейку
              <select value={destinationId} onChange={(event) => setDestinationId(event.target.value)}>
                <option value="">Выберите ячейку</option>
                {locations.filter((location: any) => String(location.id) !== locationId).map((location: any) => (
                  <option key={location.id} value={location.id}>{location.name}</option>
                ))}
              </select>
            </label>
          )}
          <label>Количество ({unit})
            <input
              type="number"
              min="1"
              max={action === 'in' ? undefined : availableHere || undefined}
              value={effectiveQty}
              disabled={trackSerials}
              title={trackSerials ? 'Кол-во = числу серий' : undefined}
              onChange={(event) => setQuantity(Number(event.target.value))}
            />
          </label>
          {action === 'out' && (
            <>
              <label>Причина расхода
                <select value={outReason} onChange={(e) => setOutReason(e.target.value)}>
                  {OUT_REASONS.map((row) => <option key={row.id} value={row.id}>{row.label}</option>)}
                </select>
              </label>
              <label className="field-wide">Комментарий
                <input value={outNote} onChange={(e) => setOutNote(e.target.value)} placeholder="проект, тест, подарок…" />
              </label>
            </>
          )}
          {trackSerials && (
            <label style={{ gridColumn: '1 / -1' }}>
              Серийные номера
              <textarea
                rows={4}
                value={serialsText}
                placeholder="По одному S/N на строку"
                onChange={(e) => {
                  const text = e.target.value;
                  setSerialsText(text);
                  const count = text.split(/[\n,;\t]+/).map((s) => s.trim()).filter(Boolean).length;
                  if (count > 0) setQuantity(count);
                }}
              />
            </label>
          )}
          {trackSerials && (action === 'out' || action === 'move') && serialOptions.length > 0 && (
            <label style={{ gridColumn: '1 / -1' }}>
              Добавить из остатка ячейки
              <select
                value=""
                onChange={(e) => {
                  const sn = e.target.value;
                  if (!sn) return;
                  const parts = serialsText.split(/[\n,;\t]+/).map((s) => s.trim()).filter(Boolean);
                  if (parts.includes(sn)) return;
                  const next = [...parts, sn].join('\n');
                  setSerialsText(next);
                  setQuantity(parts.length + 1);
                }}
              >
                <option value="">+ из остатка…</option>
                {serialOptions.map((row: any) => (
                  <option key={row.id} value={row.serial_no}>{row.serial_no}</option>
                ))}
              </select>
            </label>
          )}
        </div>
        {error && <div className="form-error">{error}</div>}
        <div className="modal-actions">
          <button type="button" className="btn btn-text" onClick={onClose}>Отмена</button>
          <button className="btn btn-primary">Применить</button>
        </div>
      </form>
    </FloatingWidget>
  );
}
