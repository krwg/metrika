import { useEffect, useState } from 'react';
import FloatingWidget from './FloatingWidget';
import { useI18n } from '../i18n';
import { askConfirm, askPrompt } from '../confirm';

type UnitForm = {
  name: string;
  symbol: string;
  description: string;
  decimal_places: number;
  code: string;
  is_base: boolean;
};

export default function UnitsPage({ refreshToken, onChanged }: { refreshToken: number; onChanged: () => void }) {
  const { tr, t } = useI18n();
  const [units, setUnits] = useState<any[]>([]);
  const [editing, setEditing] = useState<any | null>(null);
  const [form, setForm] = useState<UnitForm>({
    name: '', symbol: '', description: '', decimal_places: 0, code: '', is_base: false,
  });
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');

  async function load() { setUnits((await (window as any).api.getUnits()) || []); }
  useEffect(() => { load(); }, [refreshToken]);

  function open(unit?: any) {
    setEditing(unit || {});
    setForm({
      name: unit?.name || '',
      symbol: unit?.symbol || '',
      description: unit?.description || '',
      decimal_places: Number(unit?.decimal_places || 0),
      code: unit?.code || '',
      is_base: Boolean(Number(unit?.is_base)),
    });
    setError('');
  }

  async function save(event: React.FormEvent) {
    event.preventDefault();
    try {
      const payload = {
        name: form.name,
        symbol: form.symbol,
        description: form.description,
        decimal_places: form.decimal_places,
        code: form.code,
        is_base: form.is_base,
      };
      if (editing.id) await (window as any).api.updateUnit(editing.id, payload);
      else await (window as any).api.createUnit(payload);
      setEditing(null);
      await load();
      onChanged();
    } catch (saveError: any) { setError(saveError?.message || tr('Не удалось сохранить единицу', 'Could not save unit')); }
  }

  async function remove(unit: any) {
    if (!(await askConfirm(tr(`Удалить единицу «${unit.name} (${unit.symbol})»?`, `Delete unit «${unit.name} (${unit.symbol})»?`)))) return;
    try { await (window as any).api.deleteUnit(unit.id); await load(); onChanged(); }
    catch (removeError: any) { setError(removeError?.message || tr('Не удалось удалить единицу', 'Could not delete unit')); }
  }

  const visibleUnits = units.filter((unit) =>
    !search.trim() ||
    unit.name.toLowerCase().includes(search.trim().toLowerCase()) ||
    unit.symbol.toLowerCase().includes(search.trim().toLowerCase()) ||
    String(unit.description || '').toLowerCase().includes(search.trim().toLowerCase()) ||
    String(unit.code || '').toLowerCase().includes(search.trim().toLowerCase())
  );

  return <>
    <div className="page-header">
      <div>
        <div className="section-label">{tr('Каталог', 'Catalog')}</div>
        <h1>{t('units')}</h1>
        <p>{tr('Название, символ, код ОКЕИ и точность округления', 'Name, symbol, UNECE code, and rounding precision')}</p>
      </div>
      <button className="btn btn-primary" onClick={() => open()}>{tr('Новая единица', 'New unit')}</button>
    </div>

    {error && <div className="form-error page-error">{error}</div>}

    <section className="table-wrap unit-manager">
      <div className="table-header">
        <div>
          <h2>{tr('Список', 'List')}</h2>
          <span className="table-caption">{visibleUnits.length} {tr('из', 'of')} {units.length}</span>
        </div>
        <div className="table-actions">
          <input
            className="search-input"
            aria-label={tr('Поиск единиц', 'Search units')}
            placeholder={tr('Название, символ или код', 'Name, symbol, or code')}
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </div>
      </div>

      {visibleUnits.length ? (
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th style={{ width: 72 }}>{tr('Код', 'Code')}</th>
                <th style={{ width: 80 }}>{tr('Символ', 'Symbol')}</th>
                <th>{tr('Название', 'Name')}</th>
                <th>{tr('Описание', 'Description')}</th>
                <th style={{ width: 90 }}>{tr('Точность', 'Precision')}</th>
                <th style={{ width: 80 }}>{tr('Базовая', 'Base')}</th>
                <th style={{ width: 100 }}>{tr('Товаров', 'Items')}</th>
                <th style={{ width: 180 }}>{tr('Действия', 'Actions')}</th>
              </tr>
            </thead>
            <tbody>
              {visibleUnits.map((unit: any) => (
                <tr key={unit.id}>
                  <td className="mono">{unit.code || '—'}</td>
                  <td className="mono"><strong>{unit.symbol}</strong></td>
                  <td className="strong">{unit.name}</td>
                  <td>{unit.description || '—'}</td>
                  <td className="mono">{Number(unit.decimal_places || 0)}</td>
                  <td>{Number(unit.is_base) ? tr('да', 'yes') : '—'}</td>
                  <td>
                    <span className={`qty-badge ${Number(unit.item_count) === 0 ? 'low' : 'ok'}`}>
                      {unit.item_count}
                    </span>
                  </td>
                  <td>
                    <div className="row-actions">
                      <button className="btn btn-text" onClick={() => open(unit)}>{tr('Изменить', 'Edit')}</button>
                      <button
                        className="btn btn-danger"
                        onClick={() => remove(unit)}
                        disabled={Boolean(Number(unit.is_base)) || unit.symbol === 'шт.' || Number(unit.item_count) > 0}
                        title={Number(unit.is_base) || unit.symbol === 'шт.' ? tr('Базовая единица', 'Base unit') : tr(`Используется в ${unit.item_count} товарах`, `Used in ${unit.item_count} items`)}
                      >
                        {t('delete')}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="empty">
          <h3>{tr('Единиц нет', 'No units')}</h3>
          <p>{tr('Добавьте единицу измерения для карточек товаров.', 'Add a unit of measure for item cards.')}</p>
        </div>
      )}
    </section>

    {editing && (
      <FloatingWidget
        title={editing.id ? tr('Изменить единицу', 'Edit unit') : tr('Новая единица', 'New unit')}
        open
        onClose={() => setEditing(null)}
        width={520}
        zIndex={1740}
      >
        <form className="unit-modal" onSubmit={save}>
          <p className="subtext" style={{ marginTop: 0 }}>
            {tr('Код ОКЕИ идёт в печатные формы. Базовая единица одна на организацию, обычно «шт.».', 'UNECE code goes on print forms. One base unit per organization, usually pcs.')}
          </p>
          <div className="form-grid">
            <label>{tr('Название', 'Name')}
              <input autoFocus value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} placeholder={tr('Штука', 'Piece')} />
            </label>
            <label>{tr('Символ', 'Symbol')}
              <input value={form.symbol} onChange={(event) => setForm({ ...form, symbol: event.target.value })} placeholder={tr('шт.', 'pcs')} />
            </label>
            <label>{tr('Код ОКЕИ', 'UNECE code')}
              <input value={form.code} onChange={(event) => setForm({ ...form, code: event.target.value })} placeholder="796" />
            </label>
            <label>{tr('Знаков после запятой', 'Decimal places')}
              <input type="number" min="0" max="6" value={form.decimal_places} onChange={(event) => setForm({ ...form, decimal_places: Number(event.target.value) || 0 })} />
            </label>
            <label className="field-wide">{tr('Описание', 'Description')}
              <textarea value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} placeholder={tr('Когда применять', 'When to use')} />
            </label>
            <label className="field-wide" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <input type="checkbox" checked={form.is_base} onChange={(e) => setForm({ ...form, is_base: e.target.checked })} />
              {tr('Базовая единица учёта', 'Base unit of measure')}
            </label>
          </div>
          {error && <div className="form-error">{error}</div>}
          <div className="modal-actions">
            <button type="button" className="btn btn-text" onClick={() => setEditing(null)}>{t('cancel')}</button>
            <button className="btn btn-primary">{t('save')}</button>
          </div>
        </form>
      </FloatingWidget>
    )}
  </>;
}