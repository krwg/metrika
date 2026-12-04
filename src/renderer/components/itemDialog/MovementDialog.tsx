import { useMemo, useState } from 'react';
import FloatingWidget from '../FloatingWidget';
import { offsetFor } from './itemDialogShared';
import { useI18n } from '../../i18n';
import { askConfirm, askPrompt } from '../../confirm';

export default function MovementDialog({ item, action, locations, onClose, onSaved }: any) {
  const { tr, locale } = useI18n();
  const OUT_REASONS = useMemo(() => [
    { id: 'USAGE', label: tr('Использование / расход', 'Usage / issue') },
    { id: 'PROJECT', label: tr('На проект / сборку', 'To project / assembly') },
    { id: 'DEFECT', label: tr('Брак', 'Defective') },
    { id: 'LOSS', label: tr('Потеря / недостача', 'Loss / shrinkage') },
    { id: 'MANUAL', label: tr('Прочее', 'Other') },
  ], [tr, locale]);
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
  const title = action === 'in' ? tr('Приход', 'Receipt') : action === 'out' ? tr('Расход', 'Issue') : tr('Перемещение', 'Transfer');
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
        throw new Error(tr('Укажите серийные номера (по одному на строку)', 'Enter serial numbers (one per line)'));
      }
      if ((action === 'out' || action === 'move') && effectiveQty > availableHere) {
        throw new Error(tr(`Доступно только ${availableHere} ${unit} (с учётом резерва)`, `Only ${availableHere} ${unit} available (reserves included)`));
      }
      if (action === 'move') {
        if (!destinationId) throw new Error(tr('Выберите ячейку назначения', 'Select destination bin'));
        if (!(await askConfirm(tr(`Переместить ${effectiveQty} ${unit} товара «${item.name}»?`, `Move ${effectiveQty} ${unit} of «${item.name}»?`)))) return;
        await (window as any).api.moveInventory({
          item_id: item.id,
          from_location_id: locationId,
          to_location_id: destinationId,
          quantity: effectiveQty,
          serials: trackSerials ? serialList : undefined,
        });
      } else {
        if (action === 'out' && !(await askConfirm(tr(`Списать ${effectiveQty} ${unit} товара «${item.name}»?`, `Issue ${effectiveQty} ${unit} of «${item.name}»?`)))) return;
        const reasonLabel = OUT_REASONS.find((r) => r.id === outReason)?.label || outReason;
        const outComment = [reasonLabel, outNote.trim()].filter(Boolean).join(' · ') || tr('Расход', 'Issue');
        await (window as any).api.adjustInventory({
          item_id: item.id,
          location_id: locationId,
          delta: action === 'in' ? effectiveQty : -effectiveQty,
          comment: action === 'in' ? tr('Приход из wizard', 'Receipt from wizard') : outComment,
          reason: action === 'out' ? outReason : (action === 'in' ? 'MANUAL' : undefined),
          serials: trackSerials ? serialList : undefined,
        });
      }
      await onSaved();
    } catch (movementError: any) {
      setError(movementError?.message || tr('Операция не выполнена', 'Operation failed'));
    }
  }

  return (
    <FloatingWidget title={`${title}: ${item.name}`} open onClose={onClose} width={480} zIndex={1780} initialX={pos.x} initialY={pos.y}>
      <form onSubmit={apply}>
        {(action === 'out' || action === 'move') && <p className="subtext" style={{ marginTop: 0 }}>{tr('Доступно в ячейке:', 'Available in bin:')} {availableHere} {unit}</p>}
        {trackSerials && <p className="subtext" style={{ marginTop: 0 }}>{tr('Товар с серийными номерами — кол-во = числу S/N.', 'Serialized item — qty equals number of S/N lines.')}</p>}
        <div className="form-grid">
          <label>{action === 'move' ? tr('Из ячейки', 'From bin') : tr('Ячейка', 'Bin')}
            <select value={locationId} onChange={(event) => setLocationId(event.target.value)}>
              <option value="">{tr('Выберите ячейку', 'Select bin')}</option>
              {locations.map((location: any) => <option key={location.id} value={location.id}>{location.name}</option>)}
            </select>
          </label>
          {action === 'move' && (
            <label>{tr('В ячейку', 'To bin')}
              <select value={destinationId} onChange={(event) => setDestinationId(event.target.value)}>
                <option value="">{tr('Выберите ячейку', 'Select bin')}</option>
                {locations.filter((location: any) => String(location.id) !== locationId).map((location: any) => (
                  <option key={location.id} value={location.id}>{location.name}</option>
                ))}
              </select>
            </label>
          )}
          <label>{tr('Количество', 'Quantity')} ({unit})
            <input
              type="number"
              min="1"
              max={action === 'in' ? undefined : availableHere || undefined}
              value={effectiveQty}
              disabled={trackSerials}
              title={trackSerials ? tr('Кол-во = числу серий', 'Qty = serial count') : undefined}
              onChange={(event) => setQuantity(Number(event.target.value))}
            />
          </label>
          {action === 'out' && (
            <>
              <label>{tr('Причина расхода', 'Issue reason')}
                <select value={outReason} onChange={(e) => setOutReason(e.target.value)}>
                  {OUT_REASONS.map((row) => <option key={row.id} value={row.id}>{row.label}</option>)}
                </select>
              </label>
              <label className="field-wide">{tr('Комментарий', 'Comment')}
                <input value={outNote} onChange={(e) => setOutNote(e.target.value)} placeholder={tr('проект, тест, подарок', 'project, test, gift')} />
              </label>
            </>
          )}
          {trackSerials && (
            <label style={{ gridColumn: '1 / -1' }}>
              {tr('Серийные номера', 'Serial numbers')}
              <textarea
                rows={4}
                value={serialsText}
                placeholder={tr('По одному S/N на строку', 'One S/N per line')}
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
              {tr('Добавить из остатка ячейки', 'Add from bin stock')}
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
                <option value="">{tr('+ из остатка', '+ from stock')}</option>
                {serialOptions.map((row: any) => (
                  <option key={row.id} value={row.serial_no}>{row.serial_no}</option>
                ))}
              </select>
            </label>
          )}
        </div>
        {error && <div className="form-error">{error}</div>}
        <div className="modal-actions">
          <button type="button" className="btn btn-text" onClick={onClose}>{tr('Отмена', 'Cancel')}</button>
          <button className="btn btn-primary">{tr('Применить', 'Apply')}</button>
        </div>
      </form>
    </FloatingWidget>
  );
}