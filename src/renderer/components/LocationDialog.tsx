import { useState } from 'react';
import FloatingWidget from './FloatingWidget';

export default function LocationDialog({ location, onClose, onSaved }: any) {
  const [form, setForm] = useState({ barcode: location.barcode, name: location.name, description: location.description || '' });
  const [error, setError] = useState('');
  async function save(event: React.FormEvent) {
    event.preventDefault();
    try { await (window as any).api.updateLocation(location.id, form); onSaved(); } catch (saveError: any) { setError(saveError?.message || 'Не удалось сохранить ячейку'); }
  }
  return (
    <FloatingWidget title={location.name || 'Ячейка хранения'} open onClose={onClose} width={520} zIndex={1720}>
      <form onSubmit={save}>
        <p className="subtext" style={{ marginTop: 0 }}>Изменение адреса, найденного сканером</p>
        <div className="form-grid">
          <label>Код ячейки<input value={form.barcode} onChange={(event) => setForm({ ...form, barcode: event.target.value })} /></label>
          <label>Название<input value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} /></label>
          <label className="field-wide">Описание<textarea value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} /></label>
        </div>
        {error && <div className="form-error">{error}</div>}
        <div className="modal-actions">
          <button type="button" className="btn btn-text" onClick={onClose}>Отмена</button>
          <button className="btn btn-primary">Сохранить</button>
        </div>
      </form>
    </FloatingWidget>
  );
}