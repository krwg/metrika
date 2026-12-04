import { useEffect, useState } from 'react';
import FloatingWidget from './FloatingWidget';
import { useI18n } from '../i18n';
import { askConfirm, askPrompt } from '../confirm';

export default function LocationContentsDialog({ location, onClose, onCleared, onStartRevision }: any) {
  const { tr } = useI18n();
  const [contents, setContents] = useState<any[]>([]);
  const [error, setError] = useState('');
  useEffect(() => { (window as any).api.getLocationContents(location.id).then(setContents).catch(() => setError(tr('Не удалось загрузить содержимое', 'Could not load contents'))); }, [location.id, tr]);
  async function clear() {
    if (!(await askConfirm(tr(`Очистить ячейку «${location.name}»? Все позиции будут списаны.`, `Clear bin «${location.name}»? All lines will be written off.`)))) return;
    try { await (window as any).api.clearLocation(location.id); onCleared(); } catch (clearError: any) { setError(clearError?.message || tr('Не удалось очистить ячейку', 'Could not clear bin')); }
  }
  return (
    <FloatingWidget title={`${tr('Содержимое', 'Contents')}: ${location.name}`} open onClose={onClose} width={560} zIndex={1720}>
      <p className="mono subtext" style={{ marginTop: 0 }}>{location.barcode}</p>
      {contents.length ? (
        <div className="contents-list">{contents.map((item) => (
          <div className="wizard-stock-row" key={item.id}>
            <span>{item.print_name || item.name}<small className="subtext">{item.barcode || tr('Еще не определен', 'Not assigned yet')}</small></span>
            <strong>{item.on_hand ?? item.quantity} {tr('физ.', 'on hand')} · {item.reserved || 0} {tr('рез.', 'res.')} · {item.available ?? item.quantity} {tr('дост.', 'avail.')} {item.unit_symbol || tr('шт.', 'pcs')}</strong>
          </div>
        ))}</div>
      ) : (
        <div className="empty"><h3>{tr('Ячейка пуста', 'Bin is empty')}</h3><p>{tr('Отсканируйте товар в режиме оприходования.', 'Scan an item in receipt mode.')}</p></div>
      )}
      {error && <div className="form-error">{error}</div>}
      <div className="modal-actions">
        <button className="btn btn-secondary" onClick={onStartRevision}>{tr('Начать ревизию этой ячейки', 'Start stocktake for this bin')}</button>
        <button className="btn btn-danger" onClick={clear} disabled={!contents.length}>{tr('Очистить ячейку', 'Clear bin')}</button>
        <button className="btn btn-primary" onClick={onClose}>{tr('Готово', 'Done')}</button>
      </div>
    </FloatingWidget>
  );
}