import { useEffect, useState } from 'react';
import FloatingWidget from './FloatingWidget';

export default function LocationContentsDialog({ location, onClose, onCleared, onStartRevision }: any) {
  const [contents, setContents] = useState<any[]>([]);
  const [error, setError] = useState('');
  useEffect(() => { (window as any).api.getLocationContents(location.id).then(setContents).catch(() => setError('Не удалось загрузить содержимое')); }, [location.id]);
  async function clear() {
    if (!window.confirm(`Очистить ячейку «${location.name}»? Все позиции будут списаны.`)) return;
    try { await (window as any).api.clearLocation(location.id); onCleared(); } catch (clearError: any) { setError(clearError?.message || 'Не удалось очистить ячейку'); }
  }
  return (
    <FloatingWidget title={`Содержимое: ${location.name}`} open onClose={onClose} width={560} zIndex={1720}>
      <p className="mono subtext" style={{ marginTop: 0 }}>{location.barcode}</p>
      {contents.length ? (
        <div className="contents-list">{contents.map((item) => (
          <div className="wizard-stock-row" key={item.id}>
            <span>{item.print_name || item.name}<small className="subtext">{item.barcode || 'Еще не определен'}</small></span>
            <strong>{item.on_hand ?? item.quantity} физ. · {item.reserved || 0} рез. · {item.available ?? item.quantity} дост. {item.unit_symbol || 'шт.'}</strong>
          </div>
        ))}</div>
      ) : (
        <div className="empty"><h3>Ячейка пуста</h3><p>Отсканируйте товар в режиме оприходования.</p></div>
      )}
      {error && <div className="form-error">{error}</div>}
      <div className="modal-actions">
        <button className="btn btn-secondary" onClick={onStartRevision}>Начать ревизию этой ячейки</button>
        <button className="btn btn-danger" onClick={clear} disabled={!contents.length}>Очистить ячейку</button>
        <button className="btn btn-primary" onClick={onClose}>Готово</button>
      </div>
    </FloatingWidget>
  );
}