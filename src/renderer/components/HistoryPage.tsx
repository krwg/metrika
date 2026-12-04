import { useEffect, useMemo, useState } from 'react';
import AdvancedFilters from './AdvancedFilters';
import { useI18n } from '../i18n';
import { askConfirm, askPrompt } from '../confirm';

type Props = {
  refreshToken: number;
  onOpenItem: (barcode: string) => void;
  onChanged: () => void;
  initialType?: string | null;
  onInitialTypeConsumed?: () => void;
};

export default function HistoryPage({ refreshToken, onOpenItem, onChanged, initialType, onInitialTypeConsumed }: Props) {
  const { tr, t, locale } = useI18n();
  const dateLocale = locale === 'ru' ? 'ru-RU' : 'en-US';
  const defaultUnit = tr('шт.', 'pcs');

  const TYPE_LABELS = useMemo(() => ({
    in: tr('Приход', 'Receipt'),
    out: tr('Расход', 'Issue'),
    move: tr('Перемещение', 'Transfer'),
    adjustment: tr('Корректировка', 'Adjustment'),
    reserve: tr('Резерв', 'Reserve'),
    release: tr('Снятие резерва', 'Reserve release'),
  }), [tr]);

  const REASON_LABELS = useMemo(() => ({
    USAGE: tr('Использование', 'Usage'),
    PROJECT: tr('Сборка проекта', 'Project assembly'),
    DEFECT: tr('Брак', 'Defect'),
    LOSS: tr('Потеря', 'Loss'),
    TRANSFER: tr('Передача', 'Transfer'),
    INVENTORY: tr('Ревизия', 'Stocktake'),
    MANUAL: tr('Вручную', 'Manual'),
    INITIAL_INVENTORY: tr('Начальный учёт', 'Opening balance'),
  }), [tr]);

  const SOURCE_LABELS = useMemo(() => ({
    MANUAL: tr('Вручную', 'Manual'),
    CSV_IMPORT: 'CSV',
    SCANNER: tr('Сканер', 'Scanner'),
    REVISION: tr('Ревизия', 'Stocktake'),
    PROJECT: tr('Проект', 'Project'),
    SYSTEM: tr('Система', 'System'),
  }), [tr]);

  const [transactions, setTransactions] = useState<any[]>([]);
  const [notice, setNotice] = useState('');
  const [search, setSearch] = useState('');
  const [filters, setFilters] = useState({
    type: 'all',
    reason: 'all',
    source: 'all',
    fromDate: '',
    toDate: '',
    operator: '',
    document: '',
  });

  async function load() { setTransactions((await (window as any).api.getTransactions(1000)) || []); }
  useEffect(() => { load(); }, [refreshToken]);

  useEffect(() => {
    if (!initialType) return;
    const allowed = new Set(['in', 'out', 'move', 'adjustment', 'reserve', 'release']);
    if (allowed.has(initialType)) {
      setFilters((current) => ({ ...current, type: initialType }));
    }
    onInitialTypeConsumed?.();
  }, [initialType, onInitialTypeConsumed]);

  function setFilter(key: string, value: string) {
    setFilters((current) => ({ ...current, [key]: value }));
  }

  async function exportCsv() {
    const file = await (window as any).api.exportCsv(visible.map((row) => ({
      [tr('Дата', 'Date')]: row.timestamp,
      [tr('Тип', 'Type')]: TYPE_LABELS[row.type as keyof typeof TYPE_LABELS] || row.type,
      [tr('Причина', 'Reason')]: REASON_LABELS[row.reason as keyof typeof REASON_LABELS] || row.reason || '',
      [tr('Источник', 'Source')]: SOURCE_LABELS[row.source as keyof typeof SOURCE_LABELS] || row.source || '',
      [tr('Товар', 'Item')]: row.item_print_name || row.item_name || '',
      [tr('Штрихкод', 'Barcode')]: row.item_barcode || '',
      [tr('Количество', 'Quantity')]: row.quantity,
      [tr('Ед', 'UoM')]: row.unit_symbol || defaultUnit,
      [tr('Ячейка', 'Bin')]: row.location_name || '',
      [tr('Откуда', 'From')]: row.from_location_name || '',
      [tr('Куда', 'To')]: row.to_location_name || '',
      [tr('Документ', 'Document')]: row.document_ref || '',
      [tr('Проект', 'Project')]: row.project_order_no || row.project_name || '',
      [tr('Комментарий', 'Comment')]: row.comment || '',
      [tr('Оператор', 'Operator')]: row.user_name || '',
    })), 'metrika-ledger');
    if (file) setNotice(tr(`Экспортирован файл: ${file}`, `Exported file: ${file}`));
  }

  async function exportPdf() {
    const file = await (window as any).api.printTransactions(filters.fromDate, filters.toDate);
    if (file) setNotice(tr(`PDF сохранен: ${file}`, `PDF saved: ${file}`));
  }

  async function undo() {
    if (!(await askConfirm(tr('Отменить последнее движение склада? Остаток будет скорректирован обратной операцией.', 'Undo the last warehouse movement? Stock will be adjusted with a reversing entry.')))) return;
    try {
      await (window as any).api.undoLastTransaction();
      setNotice(tr('Последняя операция отменена', 'Last movement undone'));
      await load();
      onChanged();
    } catch (error: any) {
      setNotice(error?.message || tr('Откат не выполнен', 'Undo failed'));
    }
  }

  const visible = useMemo(() => {
    const query = search.trim().toLocaleLowerCase();
    const operator = filters.operator.trim().toLocaleLowerCase();
    const document = filters.document.trim().toLocaleLowerCase();
    return transactions.filter((transaction) => {
      const matchesType = filters.type === 'all' || transaction.type === filters.type;
      const matchesReason = filters.reason === 'all' || transaction.reason === filters.reason;
      const matchesSource = filters.source === 'all' || transaction.source === filters.source;
      const text = [
        transaction.item_name, transaction.item_barcode, transaction.location_name,
        transaction.from_location_name, transaction.to_location_name, transaction.comment,
        transaction.user_name, transaction.document_ref, transaction.project_order_no, transaction.reason, transaction.source,
      ].join(' ').toLocaleLowerCase();
      const date = new Date(transaction.timestamp);
      const day = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
      const matchesOperator = !operator || String(transaction.user_name || '').toLocaleLowerCase().includes(operator);
      const matchesDocument = !document || String(transaction.document_ref || '').toLocaleLowerCase().includes(document)
        || String(transaction.project_order_no || '').toLocaleLowerCase().includes(document);
      return matchesType && matchesReason && matchesSource && matchesOperator && matchesDocument
        && (!query || text.includes(query))
        && (!filters.fromDate || day >= filters.fromDate)
        && (!filters.toDate || day <= filters.toDate);
    });
  }, [transactions, search, filters]);

  return <>
    <div className="page-header">
      <div>
        <div className="section-label">{tr('Склад', 'Warehouse')}</div>
        <h1>{t('warehouseJournal')}</h1>
        <p>
          {tr(
            'Журнал склада: приход, расход, перемещение, корректировка, резерв и снятие. Каждая строка — изменение остатка. Строки с источником «Система» и комментарием про выравнивание — из Центра качества.',
            'Warehouse journal: receipt, issue, transfer, adjustment, reserve and release. Every row is a stock change. Rows with source “System” and an alignment comment come from Quality center.',
          )}
        </p>
        <p className="subtext">
          {tr(
            'Ищите по товару, ячейке или документу. «Отменить последнюю» откатывает только самое свежее движение. Входы, ошибки и уведомления — в «Отладка и контроль → Журнал действий».',
            'Search by item, bin or document. “Undo last” rolls back only the newest movement. Sign-ins, errors and notices are in Debug and control → Action log.',
          )}
        </p>
      </div>
      <div className="table-actions">
        <button className="btn btn-danger" onClick={undo}>{t('menuUndoLast')}</button>
        <button className="btn btn-secondary" onClick={exportPdf}>{t('exportPdf')}</button>
        <button className="btn btn-primary" onClick={exportCsv}>{t('exportCsv')}</button>
      </div>
    </div>
    {notice && <div className="history-notice" role="status">{notice}</div>}
    <section className="table-wrap">
      <div className="table-header">
        <div><h2>{tr('Операции', 'Movements')}</h2></div>
      </div>
      <AdvancedFilters
        search={search}
        onSearch={setSearch}
        searchPlaceholder={tr('Товар, ячейка, документ, проект, оператор', 'Item, bin, document, project, operator')}
        values={filters}
        onChange={setFilter}
        resultLabel={tr(`Показано: ${visible.length} из ${transactions.length}`, `Showing: ${visible.length} of ${transactions.length}`)}
        chips={[
          {
            key: 'type',
            value: filters.type,
            options: [
              { value: 'all', label: t('all') },
              { value: 'in', label: tr('Приход', 'Receipt') },
              { value: 'out', label: tr('Расход', 'Issue') },
              { value: 'move', label: tr('Перем.', 'Xfers') },
              { value: 'adjustment', label: tr('Корр.', 'Adj.') },
              { value: 'reserve', label: tr('Резерв', 'Reserve') },
              { value: 'release', label: tr('Снятие', 'Release') },
            ],
          },
        ]}
        fields={[
          { key: 'fromDate', label: tr('С даты', 'From date'), type: 'date' },
          { key: 'toDate', label: tr('По дату', 'To date'), type: 'date' },
          {
            key: 'reason',
            label: tr('Причина', 'Reason'),
            type: 'select',
            options: [
              { value: 'all', label: tr('Все причины', 'All reasons') },
              { value: 'USAGE', label: tr('Использование', 'Usage') },
              { value: 'PROJECT', label: tr('Проект', 'Project') },
              { value: 'INVENTORY', label: tr('Ревизия', 'Stocktake') },
              { value: 'TRANSFER', label: tr('Передача', 'Transfer') },
              { value: 'MANUAL', label: tr('Вручную', 'Manual') },
              { value: 'INITIAL_INVENTORY', label: tr('Начальный', 'Opening') },
              { value: 'DEFECT', label: tr('Брак', 'Defect') },
              { value: 'LOSS', label: tr('Потеря', 'Loss') },
            ],
          },
          {
            key: 'source',
            label: tr('Источник', 'Source'),
            type: 'select',
            options: [
              { value: 'all', label: tr('Все источники', 'All sources') },
              { value: 'MANUAL', label: tr('Вручную', 'Manual') },
              { value: 'SCANNER', label: tr('Сканер', 'Scanner') },
              { value: 'REVISION', label: tr('Ревизия', 'Stocktake') },
              { value: 'PROJECT', label: tr('Проект', 'Project') },
              { value: 'CSV_IMPORT', label: 'CSV' },
              { value: 'SYSTEM', label: tr('Система', 'System') },
            ],
          },
          { key: 'operator', label: tr('Оператор', 'Operator'), type: 'text', placeholder: tr('Оператор', 'Operator') },
          { key: 'document', label: tr('Документ / заказ', 'Document / order'), type: 'text', placeholder: 'REV- · WO-' },
        ]}
      />
      {visible.length === 0 ? (
        <div className="empty">
          <h3>{transactions.length ? tr('Операции не найдены', 'No movements found') : tr('Операций пока нет', 'No movements yet')}</h3>
          <p>{transactions.length ? tr('Измените фильтры.', 'Change filters.') : t('journalEmpty')}</p>
        </div>
      ) : (
        <div className="table-scroll">
          <table className="ledger-table">
            <thead>
              <tr>
                <th>{tr('Когда', 'When')}</th>
                <th>{tr('Тип', 'Type')}</th>
                <th>{tr('Товар', 'Item')}</th>
                <th>{tr('Кол-во', 'Qty')}</th>
                <th>{tr('Ячейка', 'Bin')}</th>
                <th>{tr('Заметка', 'Note')}</th>
              </tr>
            </thead>
            <tbody>
              {visible.map((transaction) => {
                const place = transaction.type === 'move'
                  ? [transaction.from_location_name, transaction.to_location_name].filter(Boolean).join(' → ')
                  : (transaction.location_name || transaction.to_location_name || transaction.from_location_name || '—');
                const noteParts = [
                  REASON_LABELS[transaction.reason as keyof typeof REASON_LABELS] || transaction.reason,
                  transaction.comment,
                  transaction.project_order_no || transaction.project_name,
                ].filter(Boolean);
                const note = noteParts.join(' · ') || '—';
                return (
                  <tr key={transaction.id} className={transaction.item_barcode ? 'clickable-row' : ''} onClick={() => transaction.item_barcode && onOpenItem(transaction.item_barcode)} title={[SOURCE_LABELS[transaction.source as keyof typeof SOURCE_LABELS], transaction.document_ref, transaction.user_name].filter(Boolean).join(' · ')}>
                    <td className="mono">{new Date(transaction.timestamp).toLocaleString(dateLocale, { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}</td>
                    <td><span className={`type-badge ${transaction.type}`}>{TYPE_LABELS[transaction.type as keyof typeof TYPE_LABELS] || transaction.type}</span></td>
                    <td className="strong">{transaction.item_name || '—'}</td>
                    <td>{transaction.quantity} {transaction.unit_symbol || defaultUnit}</td>
                    <td>{place || '—'}</td>
                    <td className="subtext" style={{ maxWidth: 280, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={note}>{note}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  </>;
}