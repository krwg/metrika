import { useI18n } from '../../i18n';
import ThemedSelect from '../ThemedSelect';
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
  const { tr } = useI18n();
  const { livePreview, loadSeries, locale, onNotice, resetSeries, saveSeries, series, seriesBusy, setStatusBusy, setStatusCancelled, setStatusDraft, setStatusPosted, setWfDraft, setWorkflowExtras, statusBusy, statusCancelled, statusDraft, statusPosted, updateSeriesRow, wfDraft, workflowExtras } = props;
  return (
    <section className="card settings-card">
            <p>
              {tr('Префикс, разрядность и период сброса номера для PO, ревизий, заказ-нарядов и складских актов. Превью — следующий номер после сохранения.', 'Prefix, padding and reset period for PO, revisions, work orders and stock acts. Preview shows the next number after save.')}
            </p>
            <div className="table-scroll" style={{ marginTop: 12 }}>
              <table className="series-table">
                <thead>
                  <tr>
                    <th>{tr('Документ', 'Document')}</th>
                    <th>{tr('Префикс', 'Prefix')}</th>
                    <th>{tr('Разрядность', 'Pad')}</th>
                    <th>{tr('Период', 'Period')}</th>
                    <th>{tr('Период в номере', 'Include period')}</th>
                    <th>{tr('Превью', 'Preview')}</th>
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
                        <ThemedSelect
                          aria-label={tr('Разрядность', 'Pad')}
                          value={String(row.pad || 4)}
                          onChange={(v) => updateSeriesRow(row.doc_type, { pad: Number(v) || 4 })}
                          options={[2, 3, 4, 5, 6].map((n) => ({ value: String(n), label: String(n) }))}
                        />
                      </td>
                      <td>
                        <ThemedSelect
                          aria-label={tr('Период', 'Period')}
                          value={row.period || 'none'}
                          onChange={(v) => updateSeriesRow(row.doc_type, { period: v })}
                          options={[
                            { value: 'none', label: tr('Без сброса', 'No reset') },
                            { value: 'year', label: tr('Год', 'Year') },
                            { value: 'month', label: tr('Месяц', 'Month') },
                          ]}
                        />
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
                          {tr('Сброс', 'Reset')}
                        </button>
                      </td>
                    </tr>
                  ))}
                  {series.length === 0 && (
                    <tr>
                      <td colSpan={7} className="subtext">
                        {tr('Серии не загружены', 'No series loaded')}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            <div className="settings-actions" style={{ marginTop: 14 }}>
              <button type="button" className="btn btn-primary" disabled={seriesBusy || !series.length} onClick={() => void saveSeries()}>
                {tr('Сохранить серии', 'Save series')}
              </button>
              <button type="button" className="btn btn-secondary" disabled={seriesBusy} onClick={() => void loadSeries()}>
                {tr('Обновить', 'Reload')}
              </button>
            </div>

            <h3 style={{ margin: '24px 0 8px', fontSize: 15 }}>
              {tr('Подписи статусов реестра', 'Registry status labels')}
            </h3>
            <p className="subtext" style={{ marginTop: 0 }}>
              {tr('Коды draft / posted / cancelled не меняются — только отображаемые названия в журнале документов. Проведение и отмена работают по кодам.', 'Codes draft / posted / cancelled stay the same — only display names in the document journal. Posting and cancel still use the codes.')}
            </p>
            <div className="form-grid" style={{ marginTop: 8 }}>
              <label>{tr('Черновик (draft)', 'Draft')}
                <input value={statusDraft} onChange={(e) => setStatusDraft(e.target.value)} maxLength={40} />
              </label>
              <label>{tr('Проведён (posted)', 'Posted')}
                <input value={statusPosted} onChange={(e) => setStatusPosted(e.target.value)} maxLength={40} />
              </label>
              <label>{tr('Отменён (cancelled)', 'Cancelled')}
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
                    onNotice(tr('Подписи статусов сохранены', 'Status labels saved'));
                  } catch (e: any) {
                    onNotice(e?.message || (tr('Не удалось сохранить', 'Could not save')));
                  } finally {
                    setStatusBusy(false);
                  }
                }}
              >
                {tr('Сохранить подписи', 'Save labels')}
              </button>
            </div>

            <h3 style={{ margin: '24px 0 8px', fontSize: 15 }}>
              {tr('Свои workflow-статусы', 'Custom workflow statuses')}
            </h3>
            <p className="subtext" style={{ marginTop: 0 }}>
              {tr('Дополнительные статусы поверх draft/posted/cancelled. Проведение и отмена по-прежнему по системным кодам; workflow — для согласования и отображения в журнале.', 'Extra statuses on top of draft/posted/cancelled. Posting/cancel still use system codes; workflow is for review labels in the journal.')}
            </p>
            <div className="table-scroll" style={{ marginTop: 8 }}>
              <table>
                <thead>
                  <tr>
                    <th>{tr('Код', 'Code')}</th>
                    <th>{tr('Название', 'Label')}</th>
                    <th>{tr('База', 'Maps to')}</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {workflowExtras.length === 0 && (
                    <tr>
                      <td colSpan={4} className="subtext" style={{ textAlign: 'center', padding: 16 }}>
                        {tr('Пока нет своих статусов', 'No custom statuses')}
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
                              onNotice(tr('Статус удалён', 'Status removed'));
                            } catch (e: any) {
                              onNotice(e?.message || 'Error');
                            } finally {
                              setStatusBusy(false);
                            }
                          }}
                        >
                          {tr('Удалить', 'Delete')}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="form-grid" style={{ marginTop: 12 }}>
              <label>{tr('Код', 'Code')}
                <input
                  value={wfDraft.code}
                  onChange={(e) => setWfDraft({ ...wfDraft, code: e.target.value })}
                  placeholder="on_review"
                  maxLength={32}
                />
              </label>
              <label>{tr('Название', 'Label')}
                <input
                  value={wfDraft.label}
                  onChange={(e) => setWfDraft({ ...wfDraft, label: e.target.value })}
                  placeholder={tr('На согласовании', 'On review')}
                  maxLength={48}
                />
              </label>
              <label>{tr('Базовый статус', 'Base status')}
                <ThemedSelect
                  aria-label={tr('Базовый статус', 'Base status')}
                  value={wfDraft.maps_to}
                  onChange={(v) => setWfDraft({ ...wfDraft, maps_to: v })}
                  options={[
                    { value: 'draft', label: 'draft' },
                    { value: 'posted', label: 'posted' },
                    { value: 'cancelled', label: 'cancelled' },
                  ]}
                />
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
                    onNotice(tr('Недопустимый код', 'Invalid code'));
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
                    onNotice(tr('Workflow-статус сохранён', 'Workflow status saved'));
                  } catch (e: any) {
                    onNotice(e?.message || 'Error');
                  } finally {
                    setStatusBusy(false);
                  }
                }}
              >
                {tr('Добавить / обновить', 'Add / update')}
              </button>
            </div>
          </section>
  
  );
}
