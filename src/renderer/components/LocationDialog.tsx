import { useState } from 'react';
import FloatingWidget from './FloatingWidget';
import { useI18n } from '../i18n';

export default function LocationDialog({ location, onClose, onSaved }: any) {
  const { tr, t } = useI18n();
  const [form, setForm] = useState({ barcode: location.barcode, name: location.name, description: location.description || '' });
  const [error, setError] = useState('');
  async function save(event: React.FormEvent) {
    event.preventDefault();
    try { await (window as any).api.updateLocation(location.id, form); onSaved(); } catch (saveError: any) { setError(saveError?.message || tr('Не удалось сохранить ячейку', 'Could not save bin')); }
  }
  return (
    <FloatingWidget title={location.name || tr('Ячейка хранения', 'Storage bin')} open onClose={onClose} width={520} zIndex={1720}>
      <form onSubmit={save}>
        <p className="subtext" style={{ marginTop: 0 }}>{tr('Изменение адреса, найденного сканером', 'Edit address found by scanner')}</p>
        <div className="form-grid">
          <label>{tr('Код ячейки', 'Bin code')}<input value={form.barcode} onChange={(event) => setForm({ ...form, barcode: event.target.value })} /></label>
          <label>{tr('Название', 'Name')}<input value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} /></label>
          <label className="field-wide">{tr('Описание', 'Description')}<textarea value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} /></label>
        </div>
        {error && <div className="form-error">{error}</div>}
        <div className="modal-actions">
          <button type="button" className="btn btn-text" onClick={onClose}>{t('cancel')}</button>
          <button className="btn btn-primary">{t('save')}</button>
        </div>
      </form>
    </FloatingWidget>
  );
}