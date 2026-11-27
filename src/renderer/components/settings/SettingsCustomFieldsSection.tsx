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
  const { cfBusy, cfEntity, cfForm, customFields, emptyCfForm, loadCustomFields, locale, onNotice, setCfBusy, setCfEntity, setCfForm } = props;
  return (
    <section className="card settings-card">
            <p>
              {locale === 'ru'
                ? 'Динамические реквизиты объектов ERP (не отдельный справочник). Товары — с формулами; контрагенты / сотрудники / документы — text/number/date/bool/select.'
                : 'Dynamic ERP attributes (not a parallel catalog). Items support formulas; counterparties / employees / documents: text/number/date/bool/select.'}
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
                  onClick={() => {
                    setCfEntity(id);
                    setCfForm({ ...emptyCfForm, field_type: 'text' });
                  }}
                >
                  {locale === 'ru' ? ru : en}
                </button>
              ))}
            </div>
            <div className="form-grid" style={{ marginTop: 12 }}>
              <label>{locale === 'ru' ? 'Название' : 'Label'}
                <input value={cfForm.label} onChange={(e) => setCfForm({ ...cfForm, label: e.target.value })} placeholder={locale === 'ru' ? 'Цвет жилы' : 'Wire color'} />
              </label>
              <label>{locale === 'ru' ? 'Ключ (латиница)' : 'Key'}
                <input
                  value={cfForm.field_key}
                  onChange={(e) => setCfForm({ ...cfForm, field_key: e.target.value })}
                  placeholder="wire_color"
                  disabled={Boolean(cfForm.id)}
                />
              </label>
              <label>{locale === 'ru' ? 'Тип' : 'Type'}
                <select value={cfForm.field_type} onChange={(e) => setCfForm({ ...cfForm, field_type: e.target.value, required: e.target.value === 'formula' ? false : cfForm.required })}>
                  <option value="text">{locale === 'ru' ? 'Текст' : 'Text'}</option>
                  <option value="number">{locale === 'ru' ? 'Число' : 'Number'}</option>
                  <option value="date">{locale === 'ru' ? 'Дата' : 'Date'}</option>
                  <option value="bool">{locale === 'ru' ? 'Да / нет' : 'Yes/No'}</option>
                  <option value="select">{locale === 'ru' ? 'Список' : 'Select'}</option>
                  {cfEntity === 'item' && <option value="formula">{locale === 'ru' ? 'Формула' : 'Formula'}</option>}
                </select>
              </label>
              <label>{locale === 'ru' ? 'Порядок' : 'Order'}
                <input type="number" min="0" value={cfForm.sort_order} onChange={(e) => setCfForm({ ...cfForm, sort_order: e.target.value })} />
              </label>
              {cfForm.field_type !== 'formula' && (
                <label className="field-wide" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <input type="checkbox" checked={cfForm.required} onChange={(e) => setCfForm({ ...cfForm, required: e.target.checked })} />
                  {locale === 'ru' ? 'Обязательное' : 'Required'}
                </label>
              )}
              {cfForm.field_type === 'select' && (
                <label className="field-wide">{locale === 'ru' ? 'Варианты (через запятую или с новой строки)' : 'Options (comma or newline)'}
                  <textarea value={cfForm.options_text} onChange={(e) => setCfForm({ ...cfForm, options_text: e.target.value })} rows={3} />
                </label>
              )}
              {cfForm.field_type === 'formula' && (
                <label className="field-wide">
                  {locale === 'ru' ? 'Формула' : 'Formula'}
                  <input
                    value={cfForm.formula}
                    onChange={(e) => setCfForm({ ...cfForm, formula: e.target.value })}
                    placeholder="round(cost_price * 1.2, 2)"
                  />
                  <span className="subtext">
                    {locale === 'ru'
                      ? 'Поля карточки: cost_price, sale_price, min_stock, max_stock, reorder_point, package_qty, on_hand, available… Другие доп. поля — по ключу или {ключ}.'
                      : 'Card fields: cost_price, sale_price, min_stock… Other custom fields by key or {key}.'}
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
                    onNotice(locale === 'ru' ? 'Поле сохранено' : 'Field saved');
                  } catch (e: any) {
                    onNotice(e?.message || (locale === 'ru' ? 'Не удалось сохранить поле' : 'Could not save field'));
                  } finally {
                    setCfBusy(false);
                  }
                }}
              >
                {cfForm.id ? (locale === 'ru' ? 'Обновить поле' : 'Update field') : (locale === 'ru' ? 'Добавить поле' : 'Add field')}
              </button>
              {cfForm.id ? (
                <button
                  type="button"
                  className="btn btn-text"
                  onClick={() => setCfForm({ ...emptyCfForm })}
                >
                  {locale === 'ru' ? 'Сброс формы' : 'Reset'}
                </button>
              ) : null}
            </div>

            <div className="table-scroll" style={{ marginTop: 16 }}>
              <table>
                <thead>
                  <tr>
                    <th>{locale === 'ru' ? 'Название' : 'Label'}</th>
                    <th>{locale === 'ru' ? 'Ключ' : 'Key'}</th>
                    <th>{locale === 'ru' ? 'Тип' : 'Type'}</th>
                    <th>{locale === 'ru' ? 'Обяз.' : 'Req.'}</th>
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
                            {locale === 'ru' ? 'Изменить' : 'Edit'}
                          </button>
                          <button
                            type="button"
                            className="btn btn-danger"
                            disabled={cfBusy}
                            onClick={async () => {
                              if (!window.confirm(locale === 'ru'
                                ? `Архивировать поле «${field.label}»? Значения сохранятся, поле исчезнет из карточки.`
                                : `Archive “${field.label}”? Values stay, field leaves the card.`)) return;
                              setCfBusy(true);
                              try {
                                await (window as any).api.archiveCustomField(field.id);
                                await loadCustomFields(cfEntity);
                                onNotice(locale === 'ru' ? 'Поле в архиве' : 'Field archived');
                              } catch (e: any) {
                                onNotice(e?.message || (locale === 'ru' ? 'Не удалось архивировать' : 'Could not archive'));
                              } finally {
                                setCfBusy(false);
                              }
                            }}
                          >
                            {locale === 'ru' ? 'В архив' : 'Archive'}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                  {customFields.length === 0 && (
                    <tr>
                      <td colSpan={5} className="subtext">{locale === 'ru' ? 'Полей пока нет' : 'No fields yet'}</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
  
  );
}
