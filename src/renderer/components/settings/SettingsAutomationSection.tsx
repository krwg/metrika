import { useI18n } from '../../i18n';
import { askConfirm, askPrompt } from '../../confirm';
import ThemedSelect from '../ThemedSelect';
export default function SettingsAutomationSection(props: {
  autoForm: any;
  autoIntervalDraft: any;
  autoLog: any;
  autoMeta: any;
  autoRules: any;
  autoScheduler: any;
  emptyAutoForm: any;
  loadAutomation: any;
  locale: any;
  onNotice: any;
  onReload: any;
  setAutoForm: any;
  setAutoIntervalDraft: any;
  setAutoScheduler: any;
}) {
  const { tr } = useI18n();
  const { autoForm, autoIntervalDraft, autoLog, autoMeta, autoRules, autoScheduler, emptyAutoForm, loadAutomation, locale, onNotice, onReload, setAutoForm, setAutoIntervalDraft, setAutoScheduler } = props;
  return (
    <section className="card settings-card">
            <p>{tr('Правила «если → то»: низкий/нулевой остаток, сроки партий, просрочки WO/PO, зависшие резервы, входящий webhook MIAPI. Срабатывают после складских операций, по интервалу планировщика, при входе и по POST /v1/webhooks/incoming. Действие Webhook — исходящий HTTP POST.', 'If→then rules: low/zero stock, lot expiry, overdue WO/PO, stale reserves, MIAPI inbound webhook. Fired after stock ops, on scheduler, on login, and via POST /v1/webhooks/incoming. Webhook action is outbound HTTP POST.')}</p>
            <div className="form-grid" style={{ marginBottom: 16, alignItems: 'end' }}>
              <label>{tr('Интервал планировщика (мин)', 'Scheduler interval (min)')}
                <input
                  type="number"
                  min={1}
                  max={1440}
                  value={autoIntervalDraft}
                  onChange={(e) => setAutoIntervalDraft(Number(e.target.value) || 15)}
                />
              </label>
              <div className="settings-actions">
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={async () => {
                    try {
                      const st = await (window as any).api.setAutomationInterval(autoIntervalDraft);
                      setAutoScheduler(st || {});
                      setAutoIntervalDraft(Number(st?.interval_minutes) || autoIntervalDraft);
                      onNotice(tr(`Планировщик: каждые ${st?.interval_minutes || autoIntervalDraft} мин`, `Scheduler: every ${st?.interval_minutes || autoIntervalDraft} min`));
                    } catch (e: any) {
                      onNotice(e?.message || 'Ошибка');
                    }
                  }}
                >
                  {tr('Сохранить интервал', 'Save interval')}
                </button>
              </div>
              <p className="muted span-2" style={{ margin: 0 }}>
                {tr(`Статус: ${autoScheduler.running ? 'работает' : 'остановлен'} · последний прогон: ${autoScheduler.last_run_at || '—'} · сработало: ${autoScheduler.last_fired ?? '—'}`, `Status: ${autoScheduler.running ? 'running' : 'stopped'} · last run: ${autoScheduler.last_run_at || '—'} · fired: ${autoScheduler.last_fired ?? '—'}`)}
              </p>
            </div>
            <div className="settings-actions" style={{ marginBottom: 12 }}>
              <button type="button" className="btn btn-secondary" onClick={() => void loadAutomation()}>
                {tr('Обновить', 'Refresh')}
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={async () => {
                  try {
                    const fired = await (window as any).api.runScheduledAutomations();
                    onNotice(tr(`Проверка выполнена · сработало: ${Array.isArray(fired) ? fired.length : 0}`, `Check done · fired: ${Array.isArray(fired) ? fired.length : 0}`));
                    await loadAutomation();
                    onReload();
                  } catch (e: any) {
                    onNotice(e?.message || 'Ошибка');
                  }
                }}
              >
                {tr('Проверить сейчас', 'Run check now')}
              </button>
            </div>

            <div className="section-label">{tr('Правила', 'Rules')}</div>
            <div className="table-scroll" style={{ marginBottom: 16 }}>
              <table>
                <thead>
                  <tr>
                    <th>{tr('Название', 'Name')}</th>
                    <th>{tr('Если', 'If')}</th>
                    <th>{tr('То', 'Then')}</th>
                    <th>{tr('Пауза, мин', 'Cooldown, m')}</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {autoRules.length === 0 ? (
                    <tr><td colSpan={5} className="muted">{tr('Нет правил', 'No rules')}</td></tr>
                  ) : autoRules.map((rule) => (
                    <tr key={rule.id} className={rule.enabled ? '' : 'is-muted'}>
                      <td>{rule.name}{!rule.enabled ? ' · off' : ''}</td>
                      <td>{autoMeta.triggers.find((t) => t.id === rule.trigger_type)?.label || rule.trigger_type}</td>
                      <td>{autoMeta.actions.find((a) => a.id === rule.action_type)?.label || rule.action_type}</td>
                      <td>{rule.cooldown_minutes}</td>
                      <td>
                        <button type="button" className="btn btn-secondary" onClick={() => setAutoForm({
                          id: rule.id,
                          name: rule.name,
                          trigger_type: rule.trigger_type,
                          action_type: rule.action_type,
                          enabled: Boolean(rule.enabled),
                          cooldown_minutes: Number(rule.cooldown_minutes) || 60,
                          message: rule.action?.message || '',
                          webhook_url: rule.action?.url || rule.action?.webhook_url || '',
                          webhook_secret: rule.action?.secret || '',
                        })}>{tr('Изменить', 'Edit')}</button>{' '}
                        <button type="button" className="btn btn-secondary" onClick={async () => {
                          if (!(await askConfirm(tr('Удалить правило?', 'Delete rule?')))) return;
                          await (window as any).api.deleteAutomationRule(rule.id);
                          await loadAutomation();
                        }}>{tr('Удалить', 'Delete')}</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="section-label">{autoForm.id ? (tr('Редактирование', 'Edit')) : (tr('Новое правило', 'New rule'))}</div>
            <form
              className="form-grid"
              onSubmit={async (event) => {
                event.preventDefault();
                try {
                  const action: any = { message: autoForm.message || undefined, level: 'warn' };
                  if (autoForm.action_type === 'webhook') {
                    action.url = autoForm.webhook_url.trim();
                    if (autoForm.webhook_secret.trim()) action.secret = autoForm.webhook_secret.trim();
                  }
                  await (window as any).api.saveAutomationRule({
                    id: autoForm.id || undefined,
                    name: autoForm.name,
                    trigger_type: autoForm.trigger_type,
                    action_type: autoForm.action_type,
                    enabled: autoForm.enabled,
                    cooldown_minutes: autoForm.cooldown_minutes,
                    action,
                  });
                  setAutoForm({ ...emptyAutoForm });
                  await loadAutomation();
                  onNotice(tr('Правило сохранено', 'Rule saved'));
                } catch (e: any) {
                  onNotice(e?.message || 'Ошибка');
                }
              }}
            >
              <label className="span-2">{tr('Название', 'Name')}
                <input value={autoForm.name} onChange={(e) => setAutoForm({ ...autoForm, name: e.target.value })} required />
              </label>
              <label>{tr('Если', 'If')}
                <ThemedSelect
                  aria-label={tr('Если', 'If')}
                  value={autoForm.trigger_type}
                  onChange={(v) => setAutoForm({ ...autoForm, trigger_type: v })}
                  options={(autoMeta.triggers.length ? autoMeta.triggers : [
                    { id: 'stock_below_min', label: 'Остаток ≤ минимума' },
                    { id: 'stock_zero', label: 'Остаток = 0' },
                    { id: 'lot_expiring', label: 'Партия истекает' },
                    { id: 'wo_overdue', label: 'Просрочен WO' },
                    { id: 'po_overdue', label: 'Просрочен PO' },
                    { id: 'reserve_stale', label: 'Зависший резерв' },
                  ]).map((t: { id: string; label: string }) => ({ value: t.id, label: t.label }))}
                />
              </label>
              <label>{tr('То', 'Then')}
                <ThemedSelect
                  aria-label={tr('То', 'Then')}
                  value={autoForm.action_type}
                  onChange={(v) => setAutoForm({ ...autoForm, action_type: v })}
                  options={(autoMeta.actions.length ? autoMeta.actions : [
                    { id: 'notify', label: 'Уведомление' },
                    { id: 'desktop_notify', label: 'Системное уведомление' },
                    { id: 'audit', label: 'Журнал действий' },
                    { id: 'webhook', label: 'Webhook (HTTP POST)' },
                  ]).map((a: { id: string; label: string }) => ({ value: a.id, label: a.label }))}
                />
              </label>
              <label>{tr('Пауза (мин)', 'Cooldown (min)')}
                <input type="number" min={0} max={1440} value={autoForm.cooldown_minutes}
                  onChange={(e) => setAutoForm({ ...autoForm, cooldown_minutes: Number(e.target.value) || 0 })} />
              </label>
              <label style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                <input type="checkbox" checked={autoForm.enabled} onChange={(e) => setAutoForm({ ...autoForm, enabled: e.target.checked })} />
                {tr('Включено', 'Enabled')}
              </label>
              <label className="span-2">{tr('Текст уведомления (необязательно)', 'Message (optional)')}
                <input value={autoForm.message} onChange={(e) => setAutoForm({ ...autoForm, message: e.target.value })}
                  placeholder={tr('По умолчанию — автотекст события', 'Default: event text')} />
              </label>
              {autoForm.action_type === 'webhook' ? (
                <>
                  <label className="span-2">{tr('URL webhook (http/https)', 'Webhook URL (http/https)')}
                    <input
                      value={autoForm.webhook_url}
                      onChange={(e) => setAutoForm({ ...autoForm, webhook_url: e.target.value })}
                      placeholder="https://example.com/hooks/metrika"
                      required
                    />
                  </label>
                  <label className="span-2">{tr('Секрет (заголовок X-Metrika-Secret, необяз.)', 'Secret (X-Metrika-Secret header, optional)')}
                    <input
                      type="password"
                      value={autoForm.webhook_secret}
                      onChange={(e) => setAutoForm({ ...autoForm, webhook_secret: e.target.value })}
                      autoComplete="off"
                    />
                  </label>
                </>
              ) : null}
              <div className="modal-actions span-2">
                {autoForm.id ? (
                  <button type="button" className="btn btn-secondary" onClick={() => setAutoForm({ ...emptyAutoForm })}>
                    {tr('Сброс', 'Reset')}
                  </button>
                ) : null}
                <button type="submit" className="btn btn-primary">{tr('Сохранить правило', 'Save rule')}</button>
              </div>
            </form>

            <div className="section-label" style={{ marginTop: 20 }}>{tr('Журнал срабатываний', 'Fire log')}</div>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>{tr('Когда', 'When')}</th>
                    <th>{tr('Правило', 'Rule')}</th>
                    <th>{tr('Деталь', 'Detail')}</th>
                  </tr>
                </thead>
                <tbody>
                  {autoLog.length === 0 ? (
                    <tr><td colSpan={3} className="muted">{tr('Пока пусто', 'Empty')}</td></tr>
                  ) : autoLog.map((row) => (
                    <tr key={row.id}>
                      <td>{row.created_at}</td>
                      <td>{row.rule_name || row.rule_id}</td>
                      <td>{row.detail}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
  
  );
}
