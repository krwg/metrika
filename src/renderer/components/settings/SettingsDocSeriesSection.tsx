export default function SettingsDocSeriesSection(props: {
  livePreview: any;
  loadSeries: any;
  locale: any;
  onNotice: any;
  resetSeries: any;
  saveSeries: any;
  series: any;
  seriesBusy: any;
  setStatusBusy: any;
  setStatusCancelled: any;
  setStatusDraft: any;
  setStatusPosted: any;
  setWfDraft: any;
  setWorkflowExtras: any;
  statusBusy: any;
  statusCancelled: any;
  statusDraft: any;
  statusPosted: any;
  updateSeriesRow: any;
  wfDraft: any;
  workflowExtras: any;
}) {
  const { livePreview, loadSeries, locale, onNotice, resetSeries, saveSeries, series, seriesBusy, setStatusBusy, setStatusCancelled, setStatusDraft, setStatusPosted, setWfDraft, setWorkflowExtras, statusBusy, statusCancelled, statusDraft, statusPosted, updateSeriesRow, wfDraft, workflowExtras } = props;
  return (
    <section className="card settings-card">
            <p>
              {locale === 'ru'
                ? 'Префикс, разрядность и период сброса номера для PO, ревизий, заказ-нарядов и складских актов. Превью — следующий номер после сохранения.'
                : 'Prefix, padding and reset period for PO, revisions, work orders and stock acts. Preview shows the next number after save.'}
            </p>
            <div className="table-scroll" style={{ marginTop: 12 }}>
              <table className="series-table">
                <thead>
                  <tr>
                    <th>{locale === 'ru' ? 'Документ' : 'Document'}</th>
                    <th>{locale === 'ru' ? 'Префикс' : 'Prefix'}</th>
                    <th>{locale === 'ru' ? 'Разрядность' : 'Pad'}</th>
                    <th>{locale === 'ru' ? 'Период' : 'Period'}</th>
                    <th>{locale === 'ru' ? 'Период в номере' : 'Include period'}</th>
                    <th>{locale === 'ru' ? 'Превью' : 'Preview'}</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {series.map((row) => (
                    <tr key={row.doc_type}>
                      <td className="strong">{row.label}</td>
                      <td>
                        <input
                          value={row.prefix}
                          maxLength={12}
                          onChange={(e) => updateSeriesRow(row.doc_type, { prefix: e.target.value.toUpperCase() })}
                          style={{ width: 88 }}
                        />
                      </td>
                      <td>
                        <select
                          value={String(row.pad || 4)}
                          onChange={(e) => updateSeriesRow(row.doc_type, { pad: Number(e.target.value) || 4 })}
                        >
                          {[2, 3, 4, 5, 6].map((n) => (
                            <option key={n} value={n}>{n}</option>
                          ))}
                        </select>
                      </td>
                      <td>
                        <select
                          value={row.period || 'none'}
                          onChange={(e) => updateSeriesRow(row.doc_type, { period: e.target.value })}
                        >
                          <option value="none">{locale === 'ru' ? 'Без сброса' : 'No reset'}</option>
                          <option value="year">{locale === 'ru' ? 'Год' : 'Year'}</option>
                          <option value="month">{locale === 'ru' ? 'Месяц' : 'Month'}</option>
                        </select>
                      </td>
                      <td>
                        <input
                          type="checkbox"
                          checked={Boolean(row.include_period)}
                          disabled={row.period === 'none'}
                          onChange={(e) => updateSeriesRow(row.doc_type, { include_period: e.target.checked })}
                        />
                      </td>
                      <td><code>{row.preview ?? livePreview(row)}</code></td>
                      <td>
                        <button
                          type="button"
                          className="btn btn-text"
                          disabled={seriesBusy}
                          onClick={() => void resetSeries(row.doc_type)}
                        >
                          {locale === 'ru' ? 'Сброс' : 'Reset'}
                        </button>
                      </td>
                    </tr>
                  ))}
                  {series.length === 0 && (
                    <tr>
                      <td colSpan={7} className="subtext">
                        {locale === 'ru' ? 'Серии не загружены' : 'No series loaded'}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            <div className="settings-actions" style={{ marginTop: 14 }}>
              <button type="button" className="btn btn-primary" disabled={seriesBusy || !series.length} onClick={() => void saveSeries()}>
                {locale === 'ru' ? 'Сохранить серии' : 'Save series'}
              </button>
              <button type="button" className="btn btn-secondary" disabled={seriesBusy} onClick={() => void loadSeries()}>
                {locale === 'ru' ? 'Обновить' : 'Reload'}
              </button>
            </div>

            <h3 style={{ margin: '24px 0 8px', fontSize: 15 }}>
              {locale === 'ru' ? 'Подписи статусов реестра' : 'Registry status labels'}
            </h3>
            <p className="subtext" style={{ marginTop: 0 }}>
              {locale === 'ru'
                ? 'Коды draft / posted / cancelled не меняются — только отображаемые названия в журнале документов. Проведение и отмена работают по кодам.'
                : 'Codes draft / posted / cancelled stay the same — only display names in the document journal. Posting and cancel still use the codes.'}
            </p>
            <div className="form-grid" style={{ marginTop: 8 }}>
              <label>{locale === 'ru' ? 'Черновик (draft)' : 'Draft'}
                <input value={statusDraft} onChange={(e) => setStatusDraft(e.target.value)} maxLength={40} />
              </label>
              <label>{locale === 'ru' ? 'Проведён (posted)' : 'Posted'}
                <input value={statusPosted} onChange={(e) => setStatusPosted(e.target.value)} maxLength={40} />
              </label>
              <label>{locale === 'ru' ? 'Отменён (cancelled)' : 'Cancelled'}
                <input value={statusCancelled} onChange={(e) => setStatusCancelled(e.target.value)} maxLength={40} />
              </label>
            </div>
            <div className="settings-actions" style={{ marginTop: 12 }}>
              <button
                type="button"
                className="btn btn-primary"
                disabled={statusBusy || !statusDraft.trim() || !statusPosted.trim() || !statusCancelled.trim()}
                onClick={async () => {
                  setStatusBusy(true);
                  try {
                    const payload = JSON.stringify({
                      draft: statusDraft.trim(),
                      posted: statusPosted.trim(),
                      cancelled: statusCancelled.trim(),
                    });
                    await (window as any).api.setSetting('docs.status_labels', payload);
                    onNotice(locale === 'ru' ? 'Подписи статусов сохранены' : 'Status labels saved');
                  } catch (e: any) {
                    onNotice(e?.message || (locale === 'ru' ? 'Не удалось сохранить' : 'Could not save'));
                  } finally {
                    setStatusBusy(false);
                  }
                }}
              >
                {locale === 'ru' ? 'Сохранить подписи' : 'Save labels'}
              </button>
            </div>

            <h3 style={{ margin: '24px 0 8px', fontSize: 15 }}>
              {locale === 'ru' ? 'Свои workflow-статусы' : 'Custom workflow statuses'}
            </h3>
            <p className="subtext" style={{ marginTop: 0 }}>
              {locale === 'ru'
                ? 'Дополнительные статусы поверх draft/posted/cancelled. Проведение и отмена по-прежнему по системным кодам; workflow — для согласования и отображения в журнале.'
                : 'Extra statuses on top of draft/posted/cancelled. Posting/cancel still use system codes; workflow is for review labels in the journal.'}
            </p>
            <div className="table-scroll" style={{ marginTop: 8 }}>
              <table>
                <thead>
                  <tr>
                    <th>{locale === 'ru' ? 'Код' : 'Code'}</th>
                    <th>{locale === 'ru' ? 'Название' : 'Label'}</th>
                    <th>{locale === 'ru' ? 'База' : 'Maps to'}</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {workflowExtras.length === 0 && (
                    <tr>
                      <td colSpan={4} className="subtext" style={{ textAlign: 'center', padding: 16 }}>
                        {locale === 'ru' ? 'Пока нет своих статусов' : 'No custom statuses'}
                      </td>
                    </tr>
                  )}
                  {workflowExtras.map((row) => (
                    <tr key={row.code}>
                      <td className="mono">{row.code}</td>
                      <td>{row.label}</td>
                      <td>{row.maps_to}</td>
                      <td className="row-actions">
                        <button
                          type="button"
                          className="btn btn-text"
                          disabled={statusBusy}
                          onClick={async () => {
                            const next = workflowExtras.filter((x) => x.code !== row.code);
                            setStatusBusy(true);
                            try {
                              await (window as any).api.setSetting('docs.workflow_extras', JSON.stringify(next));
                              setWorkflowExtras(next);
                              onNotice(locale === 'ru' ? 'Статус удалён' : 'Status removed');
                            } catch (e: any) {
                              onNotice(e?.message || 'Error');
                            } finally {
                              setStatusBusy(false);
                            }
                          }}
                        >
                          {locale === 'ru' ? 'Удалить' : 'Delete'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="form-grid" style={{ marginTop: 12 }}>
              <label>{locale === 'ru' ? 'Код' : 'Code'}
                <input
                  value={wfDraft.code}
                  onChange={(e) => setWfDraft({ ...wfDraft, code: e.target.value })}
                  placeholder="on_review"
                  maxLength={32}
                />
              </label>
              <label>{locale === 'ru' ? 'Название' : 'Label'}
                <input
                  value={wfDraft.label}
                  onChange={(e) => setWfDraft({ ...wfDraft, label: e.target.value })}
                  placeholder={locale === 'ru' ? 'На согласовании' : 'On review'}
                  maxLength={48}
                />
              </label>
              <label>{locale === 'ru' ? 'Базовый статус' : 'Base status'}
                <select value={wfDraft.maps_to} onChange={(e) => setWfDraft({ ...wfDraft, maps_to: e.target.value })}>
                  <option value="draft">draft</option>
                  <option value="posted">posted</option>
                  <option value="cancelled">cancelled</option>
                </select>
              </label>
            </div>
            <div className="settings-actions" style={{ marginTop: 12 }}>
              <button
                type="button"
                className="btn btn-secondary"
                disabled={statusBusy || !wfDraft.code.trim() || !wfDraft.label.trim()}
                onClick={async () => {
                  const code = wfDraft.code.trim().toLowerCase().replace(/[^a-z0-9_а-яё]+/gi, '_').replace(/^_+|_+$/g, '');
                  if (!code || ['draft', 'posted', 'cancelled'].includes(code)) {
                    onNotice(locale === 'ru' ? 'Недопустимый код' : 'Invalid code');
                    return;
                  }
                  const next = [
                    ...workflowExtras.filter((x) => x.code !== code),
                    { code, label: wfDraft.label.trim(), maps_to: wfDraft.maps_to || 'draft' },
                  ];
                  setStatusBusy(true);
                  try {
                    await (window as any).api.setSetting('docs.workflow_extras', JSON.stringify(next));
                    setWorkflowExtras(next);
                    setWfDraft({ code: '', label: '', maps_to: 'draft' });
                    onNotice(locale === 'ru' ? 'Workflow-статус сохранён' : 'Workflow status saved');
                  } catch (e: any) {
                    onNotice(e?.message || 'Error');
                  } finally {
                    setStatusBusy(false);
                  }
                }}
              >
                {locale === 'ru' ? 'Добавить / обновить' : 'Add / update'}
              </button>
            </div>
          </section>
  
  );
}
