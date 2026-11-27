import { useEffect, useState } from 'react';

const ISSUE_REASONS: { id: string; label: string }[] = [
  { id: 'USAGE', label: 'Использование / расход' },
  { id: 'PROJECT', label: 'На проект / сборку' },
  { id: 'DEFECT', label: 'Брак' },
  { id: 'LOSS', label: 'Потеря / недостача' },
  { id: 'MANUAL', label: 'Прочее' },
];

export default function BatchCart({ items, onChange, onApplied }: { items: any[]; onChange: (items: any[]) => void; onApplied: () => void }) {
  const [locations, setLocations] = useState<any[]>([]);
  const [locationId, setLocationId] = useState('');
  const [reason, setReason] = useState('USAGE');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  useEffect(() => { (window as any).api.getLocations().then(setLocations); }, []);
  async function apply() {
    if (!locationId) { setError('Выберите ячейку для списания'); return; }
    const totalQuantity = items.reduce((sum, entry) => sum + Number(entry.quantity || 0), 0);
    const reasonLabel = ISSUE_REASONS.find((r) => r.id === reason)?.label || reason;
    if (!window.confirm(`Списать ${totalQuantity} ед. (${reasonLabel}) без накладной?`)) return;
    const comment = [reasonLabel, note.trim()].filter(Boolean).join(' · ') || 'Пакетный расход';
    try {
      await (window as any).api.batchAdjustInventory({
        actions: items.map((entry) => ({ item_id: entry.item.id, location_id: locationId, delta: -entry.quantity })),
        comment,
        reason,
        source: 'SCANNER',
      });
      onApplied();
    } catch (applyError: any) {
      setError(applyError?.message || 'Пакетная операция не выполнена');
    }
  }
  return (
    <section className="batch-panel card">
      <div className="batch-heading">
        <div>
          <div className="section-label">Корзина операции</div>
          <h2>Пакетный расход</h2>
          <p className="subtext" style={{ margin: '4px 0 0' }}>Без документа-накладной: укажите причину и ячейку, затем примените.</p>
        </div>
        <button className="btn btn-text" onClick={() => onChange([])}>Очистить</button>
      </div>
      <div className="batch-list">
        {items.map((entry) => (
          <div className="batch-row" key={entry.item.id}>
            <span>{entry.item.name}</span>
            <strong>{entry.quantity} {entry.item.unit_symbol || 'шт.'}</strong>
            <button className="btn btn-danger" onClick={() => onChange(items.filter((item) => item.item.id !== entry.item.id))}>Убрать</button>
          </div>
        ))}
      </div>
      <div className="form-grid" style={{ padding: '0 12px 8px' }}>
        <label>Ячейка списания
          <select value={locationId} onChange={(event) => setLocationId(event.target.value)}>
            <option value="">Выберите ячейку</option>
            {locations.map((location) => <option key={location.id} value={location.id}>{location.name}</option>)}
          </select>
        </label>
        <label>Причина расхода
          <select value={reason} onChange={(event) => setReason(event.target.value)}>
            {ISSUE_REASONS.map((row) => <option key={row.id} value={row.id}>{row.label}</option>)}
          </select>
        </label>
        <label className="field-wide">Комментарий (необязательно)
          <input value={note} onChange={(event) => setNote(event.target.value)} placeholder="напр. сборка дрона, подарок, тест…" />
        </label>
      </div>
      <div className="batch-footer">
        <button className="btn btn-primary" onClick={() => void apply()}>Списать без накладной</button>
      </div>
      {error && <div className="form-error">{error}</div>}
    </section>
  );
}