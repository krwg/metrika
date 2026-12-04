import { useI18n } from '../../i18n';
import { askConfirm, askPrompt } from '../../confirm';
import ThemedSelect from '../ThemedSelect';
export default function SettingsCustomFieldsSection(props: {
  cfBusy: any;
  cfEntity: any;
  cfForm: any;
  customFields: any;
  emptyCfForm: any;
  loadCustomFields: any;
  locale: any;
  onNotice: any;
  setCfBusy: any;
  setCfEntity: any;
  setCfForm: any;
}) {
  const { tr } = useI18n();
  const { cfBusy, cfEntity, cfForm, customFields, emptyCfForm, loadCustomFields, locale, onNotice, setCfBusy, setCfEntity, setCfForm } = props;
  return (
    <section className="card settings-card">
            <p>
              {tr('Динамические реквизиты объектов ERP (не отдельный справочник). Товары — с формулами; контрагенты / сотрудники / документы — text/number/date/bool/select.', 'Dynamic ERP attributes (not a parallel catalog). Items support formulas; counterparties / employees / documents: text/number/date/bool/select.')}
            </p>
            <div style={{ display: 'flex', gap: 8, marginTop: 12, flexWrap: 'wrap' }}>
              {([
                ['item', 'Товары', 'Items'],
                ['counterparty', 'Контрагенты', 'Counterparties'],
                ['employee', 'Сотрудники', 'Employees'],
                ['document', 'Документы', 'Documents'],
              ] as const).map(([id, ru, en]) => (
                <button
                  key={id}
                  type="button"
                  className={`btn ${cfEntity === id ? 'btn-primary' : 'btn-secondary'}`}
                  onClick={async () => {
                    setCfEntity(id);
                    setCfForm({ ...emptyCfForm, field_type: 'text' });
                  }}
                >
                  {tr(ru, en)}
                </button>
              ))}
            </div>
            <div className="form-grid" style={{ marginTop: 12 }}>
              <label>{tr('Название', 'Label')}
                <input value={cfForm.label} onChange={(e) => setCfForm({ ...cfForm, label: e.target.value })} placeholder={tr('Цвет жилы', 'Wire color')} />
              </label>
              <label>{tr('Ключ (латиница)', 'Key')}
                <input
                  value={cfForm.field_key}
                  onChange={(e) => setCfForm({ ...cfForm, field_key: e.target.value })}
                  placeholder="wire_color"
                  disabled={Boolean(cfForm.id)}
                />
              </label>
              <label>{tr('Тип', 'Type')}
                <ThemedSelect
                  aria-label={tr('Тип', 'Type')}
                  value={cfForm.field_type}
                  onChange={(v) => setCfForm({ ...cfForm, field_type: v, required: v === 'formula' ? false : cfForm.required })}
                  options={[
                    { value: 'text', label: tr('Текст', 'Text') },
                    { value: 'number', label: tr('Число', 'Number') },
                    { value: 'date', label: tr('Дата', 'Date') },
                    { value: 'bool', label: tr('Да / нет', 'Yes/No') },
                    { value: 'select', label: tr('Список', 'Select') },
                    ...(cfEntity === 'item' ? [{ value: 'formula', label: tr('Формула', 'Formula') }] : []),
                  ]}
                />
              </label>
              <label>{tr('Порядок', 'Order')}
                <input type="number" min="0" value={cfForm.sort_order} onChange={(e) => setCfForm({ ...cfForm, sort_order: e.target.value })} />
              </label>
              {cfForm.field_type !== 'formula' && (
                <label className="field-wide" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <input type="checkbox" checked={cfForm.required} onChange={(e) => setCfForm({ ...cfForm, required: e.target.checked })} />
                  {tr('Обязательное', 'Required')}
                </label>
              )}
              {cfForm.field_type === 'select' && (
                <label className="field-wide">{tr('Варианты (через запятую или с новой строки)', 'Options (comma or newline)')}
                  <textarea value={cfForm.options_text} onChange={(e) => setCfForm({ ...cfForm, options_text: e.target.value })} rows={3} />
                </label>
              )}
              {cfForm.field_type === 'formula' && (
                <label className="field-wide">
                  {tr('Формула', 'Formula')}
                  <input
                    value={cfForm.formula}
                    onChange={(e) => setCfForm({ ...cfForm, formula: e.target.value })}
                    placeholder="round(cost_price * 1.2, 2)"
                  />
                  <span className="subtext">
                    {tr('Поля карточки: cost_price, sale_price, min_stock, max_stock, reorder_point, package_qty, on_hand, available. Другие доп. поля — по ключу или {ключ}.', 'Card fields: cost_price, sale_price, min_stock and others. Other custom fields by key or {key}.')}
                  </span>
                </label>
              )}
            </div>
            <div className="settings-actions" style={{ marginTop: 12 }}>
              <button
                type="button"
                className="btn btn-primary"
                disabled={cfBusy || !cfForm.label.trim() || (cfForm.field_type === 'formula' && !cfForm.formula.trim())}
                onClick={async () => {
                  setCfBusy(true);
                  try {
                    await (window as any).api.saveCustomField({
                      id: cfForm.id || undefined,
                      entity: cfEntity,
                      label: cfForm.label.trim(),
                      field_key: cfForm.field_key.trim() || undefined,
                      field_type: cfForm.field_type,
                      required: cfForm.required,
                      options_text: cfForm.options_text,
                      formula: cfForm.formula,
                      sort_order: Number(cfForm.sort_order) || 0,
                    });
                    setCfForm({ ...emptyCfForm });
                    await loadCustomFields(cfEntity);
                    onNotice(tr('Поле сохранено', 'Field saved'));
                  } catch (e: any) {
                    onNotice(e?.message || (tr('Не удалось сохранить поле', 'Could not save field')));
                  } finally {
                    setCfBusy(false);
                  }
                }}
              >
                {cfForm.id ? (tr('Обновить поле', 'Update field')) : (tr('Добавить поле', 'Add field'))}
              </button>
              {cfForm.id ? (
                <button
                  type="button"
                  className="btn btn-text"
                  onClick={() => setCfForm({ ...emptyCfForm })}
                >
                  {tr('Сброс формы', 'Reset')}
                </button>
              ) : null}
            </div>

            <div className="table-scroll" style={{ marginTop: 16 }}>
              <table>
                <thead>
                  <tr>
                    <th>{tr('Название', 'Label')}</th>
                    <th>{tr('Ключ', 'Key')}</th>
                    <th>{tr('Тип', 'Type')}</th>
                    <th>{tr('Обяз.', 'Req.')}</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {customFields.map((field) => (
                    <tr key={field.id}>
                      <td className="strong">{field.label}</td>
                      <td className="mono">{field.field_key}</td>
                      <td>{field.field_type}</td>
                      <td>{field.required ? '✓' : '—'}</td>
                      <td>
                        <div className="row-actions">
                          <button
                            type="button"
                            className="btn btn-text"
                            onClick={() => {
                              let optionsText = '';
                              try {
                                const opts = JSON.parse(field.options_json || '[]');
                                if (Array.isArray(opts)) optionsText = opts.join(', ');
                              } catch {  }
                              setCfForm({
                                id: Number(field.id),
                                label: field.label || '',
                                field_key: field.field_key || '',
                                field_type: field.field_type || 'text',
                                required: Boolean(field.required),
                                options_text: optionsText,
                                formula: field.formula || '',
                                sort_order: String(field.sort_order ?? 0),
                              });
                            }}
                          >
                            {tr('Изменить', 'Edit')}
                          </button>
                          <button
                            type="button"
                            className="btn btn-danger"
                            disabled={cfBusy}
                            onClick={async () => {
                              if (!(await askConfirm(tr(`Архивировать поле «${field.label}»? Значения сохранятся, поле исчезнет из карточки.`, `Archive “${field.label}”? Values stay, field leaves the card.`)))) return;
                              setCfBusy(true);
                              try {
                                await (window as any).api.archiveCustomField(field.id);
                                await loadCustomFields(cfEntity);
                                onNotice(tr('Поле в архиве', 'Field archived'));
                              } catch (e: any) {
                                onNotice(e?.message || (tr('Не удалось архивировать', 'Could not archive')));
                              } finally {
                                setCfBusy(false);
                              }
                            }}
                          >
                            {tr('В архив', 'Archive')}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                  {customFields.length === 0 && (
                    <tr>
                      <td colSpan={5} className="subtext">{tr('Полей пока нет', 'No fields yet')}</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
  
  );
}
