import { useEffect, useMemo, useState } from 'react';
import { useI18n } from '../i18n';
import { askConfirm, askPrompt } from '../confirm';

export default function BatchCart({ items, onChange, onApplied }: { items: any[]; onChange: (items: any[]) => void; onApplied: () => void }) {
  const { tr, locale } = useI18n();
  const ISSUE_REASONS = useMemo(() => [
    { id: 'USAGE', label: tr('Использование / расход', 'Usage / issue') },
    { id: 'PROJECT', label: tr('На проект / сборку', 'To project / assembly') },
    { id: 'DEFECT', label: tr('Брак', 'Defective') },
    { id: 'LOSS', label: tr('Потеря / недостача', 'Loss / shrinkage') },
    { id: 'MANUAL', label: tr('Прочее', 'Other') },
  ], [tr, locale]);
  const [locations, setLocations] = useState<any[]>([]);
  const [locationId, setLocationId] = useState('');
  const [reason, setReason] = useState('USAGE');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  useEffect(() => { (window as any).api.getLocations().then(setLocations); }, []);
  async function apply() {
    if (!locationId) { setError(tr('Выберите ячейку для списания', 'Select a bin to issue from')); return; }
    const totalQuantity = items.reduce((sum, entry) => sum + Number(entry.quantity || 0), 0);
    const reasonLabel = ISSUE_REASONS.find((r) => r.id === reason)?.label || reason;
    if (!(await askConfirm(tr(`Списать ${totalQuantity} ед. (${reasonLabel}) без накладной?`, `Issue ${totalQuantity} units (${reasonLabel}) without a document?`)))) return;
    const comment = [reasonLabel, note.trim()].filter(Boolean).join(' · ') || tr('Пакетный расход', 'Batch issue');
    try {
      await (window as any).api.batchAdjustInventory({
        actions: items.map((entry) => ({ item_id: entry.item.id, location_id: locationId, delta: -entry.quantity })),
        comment,
        reason,
        source: 'SCANNER',
      });
      onApplied();
    } catch (applyError: any) {
      setError(applyError?.message || tr('Пакетная операция не выполнена', 'Batch operation failed'));
    }
  }
  return (
    <section className="batch-panel card">
      <div className="batch-heading">
        <div>
          <div className="section-label">{tr('Корзина операции', 'Operation cart')}</div>
          <h2>{tr('Пакетный расход', 'Batch issue')}</h2>
          <p className="subtext" style={{ margin: '4px 0 0' }}>{tr('Без документа-накладной: укажите причину и ячейку, затем примените.', 'Without a delivery note: set reason and bin, then apply.')}</p>
        </div>
        <button className="btn btn-text" onClick={() => onChange([])}>{tr('Очистить', 'Clear')}</button>
      </div>
      <div className="batch-list">
        {items.map((entry) => (
          <div className="batch-row" key={entry.item.id}>
            <span>{entry.item.name}</span>
            <strong>{entry.quantity} {entry.item.unit_symbol || 'шт.'}</strong>
            <button className="btn btn-danger" onClick={() => onChange(items.filter((item) => item.item.id !== entry.item.id))}>{tr('Убрать', 'Remove')}</button>
          </div>
        ))}
      </div>
      <div className="form-grid" style={{ padding: '0 12px 8px' }}>
        <label>{tr('Ячейка списания', 'Issue bin')}
          <select value={locationId} onChange={(event) => setLocationId(event.target.value)}>
            <option value="">{tr('Выберите ячейку', 'Select bin')}</option>
            {locations.map((location) => <option key={location.id} value={location.id}>{location.name}</option>)}
          </select>
        </label>
        <label>{tr('Причина расхода', 'Issue reason')}
          <select value={reason} onChange={(event) => setReason(event.target.value)}>
            {ISSUE_REASONS.map((row) => <option key={row.id} value={row.id}>{row.label}</option>)}
          </select>
        </label>
        <label className="field-wide">{tr('Комментарий (необязательно)', 'Comment (optional)')}
          <input value={note} onChange={(event) => setNote(event.target.value)} placeholder={tr('напр. сборка дрона, подарок, тест', 'e.g. drone build, gift, test')} />
        </label>
      </div>
      <div className="batch-footer">
        <button className="btn btn-primary" onClick={() => void apply()}>{tr('Списать без накладной', 'Issue without document')}</button>
      </div>
      {error && <div className="form-error">{error}</div>}
    </section>
  );
}