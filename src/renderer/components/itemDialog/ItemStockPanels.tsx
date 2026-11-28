import FloatingWidget from '../FloatingWidget';
import MovementDialog from './MovementDialog';
import { offsetFor, type Panel } from './itemDialogShared';
import { useI18n } from '../../i18n';

export type ItemStockPanelsProps = {
  panels: Set<Panel>;
  item: any;
  unit: string;
  conditions: any;
  setConditions: React.Dispatch<React.SetStateAction<any>>;
  error: string;
  saveConditions: (event: React.FormEvent) => void;
  closePanel: (panel: Panel) => void;
  ledger: any | null;
  ledgerFilter: { type: string; reason: string; source: string };
  setLedgerFilter: React.Dispatch<React.SetStateAction<{ type: string; reason: string; source: string }>>;
  locations: any[];
  reloadItem: (id: number) => Promise<void>;
  onChanged: () => void;
  onNotice: (message: string) => void;
};

export default function ItemStockPanels(props: ItemStockPanelsProps) {
  const { tr, locale } = useI18n();
  const dateLocale = locale === 'en' ? 'en-US' : 'ru-RU';
  const {
    panels, item, unit, conditions, setConditions, error, saveConditions, closePanel, ledger, ledgerFilter, setLedgerFilter,
    locations, reloadItem, onChanged, onNotice,
  } = props;
  const conditionRows = [
    ['ok', tr('Исправен', 'OK')],
    ['check', tr('На проверке', 'Under inspection')],
    ['bad', tr('Неисправен', 'Faulty')],
    ['repair', tr('На ремонте', 'In repair')],
    ['scrap', tr('Списан', 'Written off')],
  ] as [string, string][];
  const ledgerTypeChips = [
    ['', tr('Все типы', 'All types')],
    ['in', tr('Приход', 'Receipt')],
    ['out', tr('Расход', 'Issue')],
    ['move', tr('Перемещение', 'Transfer')],
  ] as [string, string][];
  return (
    <>
      {panels.has('condition') && item && (
        <FloatingWidget
          title={`${tr('Состояние', 'Condition')}: ${item.name}`}
          open
          onClose={() => closePanel('condition')}
          width={520}
          zIndex={1760}
          initialX={offsetFor('condition', 2).x}
          initialY={offsetFor('condition', 2).y}
        >
          <form onSubmit={saveConditions}>
            <p className="subtext" style={{ marginTop: 0 }}>
              {tr('Физический остаток:', 'On-hand qty:')} <strong>{conditions.on_hand} {unit}</strong>. {tr('Сумма состояний должна совпадать. В проекты попадает только «Исправен».', 'Condition totals must match on hand. Only OK qty is available for projects.')}
            </p>
            <div className="condition-grid">
              {conditionRows.map(([key, label]) => (
                <label key={key}>{label}
                  <input type="number" min="0" value={conditions[key] || 0} onChange={(e) => setConditions((c: any) => ({ ...c, [key]: Number(e.target.value) || 0 }))} />
                </label>
              ))}
            </div>
            {error && <div className="form-error">{error}</div>}
            <div className="modal-actions">
              <button type="button" className="btn btn-secondary" onClick={() => closePanel('condition')}>{tr('Отмена', 'Cancel')}</button>
              <button className="btn btn-primary">{tr('Сохранить', 'Save')}</button>
            </div>
          </form>
        </FloatingWidget>
      )}

      {panels.has('ledger') && item && (
        <FloatingWidget
          title={`${tr('Журнал', 'Ledger')}: ${item.name}`}
          open
          onClose={() => closePanel('ledger')}
          width={860}
          zIndex={1760}
          initialX={offsetFor('ledger', 2).x}
          initialY={offsetFor('ledger', 2).y}
        >
          <p className="subtext" style={{ marginTop: 0 }}>
            {tr('Текущий остаток:', 'Current balance:')} <strong>{ledger?.current ?? item.on_hand ?? 0} {unit}</strong>
          </p>
          <div className="item-ledger-summary">
            <div><span>{tr('Приход', 'Receipt')}</span><strong>{ledger?.summary?.in || 0}</strong></div>
            <div><span>{tr('Расход', 'Issue')}</span><strong>{ledger?.summary?.out || 0}</strong></div>
            <div><span>{tr('Перемещение', 'Transfer')}</span><strong>{ledger?.summary?.move || 0}</strong></div>
            <div><span>{tr('Корректировки', 'Adjustments')}</span><strong>{ledger?.summary?.adjustment || 0}</strong></div>
            <div><span>{tr('Сейчас', 'Now')}</span><strong>{ledger?.current ?? 0}</strong></div>
          </div>
          <div className="filter-row" style={{ padding: '0 0 12px' }}>
            {ledgerTypeChips.map(([value, label]) => (
              <button key={value || 'all'} type="button" className={`filter-chip ${ledgerFilter.type === value ? 'active' : ''}`} onClick={() => setLedgerFilter((current) => ({ ...current, type: value }))}>{label}</button>
            ))}
          </div>
          <div className="table-scroll">
            <table>
              <thead><tr><th>{tr('Дата', 'Date')}</th><th>{tr('Тип', 'Type')}</th><th>Δ</th><th>{tr('Баланс', 'Balance')}</th><th>{tr('Причина', 'Reason')}</th><th>{tr('Источник', 'Source')}</th><th>{tr('Ячейка', 'Bin')}</th><th>{tr('Документ', 'Document')}</th></tr></thead>
              <tbody>
                {(ledger?.timeline || []).length === 0 && <tr><td colSpan={8} style={{ textAlign: 'center', color: 'var(--muted)' }}>{tr('Движений нет', 'No movements')}</td></tr>}
                {(ledger?.timeline || []).map((row: any) => (
                  <tr key={row.id}>
                    <td>{new Date(row.timestamp).toLocaleString(dateLocale)}</td>
                    <td><span className={`type-badge ${row.type}`}>{row.type}</span></td>
                    <td className={row.signed_delta < 0 ? 'negative-difference' : 'positive-difference'}>{row.signed_delta > 0 ? '+' : ''}{row.signed_delta || '·'}</td>
                    <td><strong>{row.balance_after}</strong></td>
                    <td>{row.reason || '—'}</td>
                    <td>{row.source || '—'}</td>
                    <td>{row.from_location_name && row.to_location_name ? `${row.from_location_name} → ${row.to_location_name}` : (row.location_name || '—')}</td>
                    <td className="mono">{row.document_ref || row.project_order_no || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </FloatingWidget>
      )}

      {(panels.has('in') || panels.has('out') || panels.has('move')) && item && (
        <>
          {panels.has('in') && (
            <MovementDialog
              item={item}
              action="in"
              locations={locations}
              onClose={() => closePanel('in')}
              onSaved={async () => { closePanel('in'); onChanged(); await reloadItem(item.id); onNotice(tr('Приход выполнен', 'Receipt posted')); }}
            />
          )}
          {panels.has('out') && (
            <MovementDialog
              item={item}
              action="out"
              locations={locations}
              onClose={() => closePanel('out')}
              onSaved={async () => { closePanel('out'); onChanged(); await reloadItem(item.id); onNotice(tr('Расход выполнен', 'Issue posted')); }}
            />
          )}
          {panels.has('move') && (
            <MovementDialog
              item={item}
              action="move"
              locations={locations}
              onClose={() => closePanel('move')}
              onSaved={async () => { closePanel('move'); onChanged(); await reloadItem(item.id); onNotice(tr('Перемещение выполнено', 'Transfer completed')); }}
            />
          )}
        </>
      )}
    </>
  );
}