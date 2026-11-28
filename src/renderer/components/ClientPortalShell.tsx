import { useEffect, useRef, useState } from 'react';
import { useI18n } from '../i18n';
import {
  clearRemoteConfig,
  hasRemoteConfig,
  loadRemoteConfig,
  remoteApi,
  remoteAuth,
  saveRemoteConfig,
  type RemoteConfig,
} from '../clientRemoteApi';

type ClientTab = 'home' | 'messages' | 'orders' | 'shipments' | 'documents' | 'profile';



export default function ClientPortalShell() {
  const { tr, t } = useI18n();
  const [session, setSession] = useState<any>(null);
  const [ctx, setCtx] = useState<any>(null);
  const [theme, setTheme] = useState('1c-light');
  const [notice, setNotice] = useState('');
  const [tab, setTab] = useState<ClientTab>('messages');
  const [threads, setThreads] = useState<any[]>([]);
  const [thread, setThread] = useState<any>(null);
  const [body, setBody] = useState('');
  const [subject, setSubject] = useState('');
  const [busy, setBusy] = useState(false);
  const [sendingId, setSendingId] = useState<string | null>(null);
  const [remoteMode, setRemoteMode] = useState(() => hasRemoteConfig());
  const [remoteForm, setRemoteForm] = useState<RemoteConfig>(() => loadRemoteConfig());
  const eventCursor = useRef(0);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    document.title = tr('Metrika Home [0.5] — Клиент', 'Metrika Home [0.5] — Client');
    (window as any).api.setTitleBarTheme?.(theme).catch(() => {});
  }, [theme, tr]);

  useEffect(() => {
    const offTheme = (window as any).api.onSettingsChanged?.((payload: { key: string; value: string }) => {
      if (payload?.key === 'theme' && payload.value) setTheme(payload.value);
    });
    const offCrm = (window as any).api.onCrmChanged?.((ev: any) => {
      if (remoteMode) return;
      if (!ctx?.counterparty?.id) return;
      if (ev?.counterparty_id && Number(ev.counterparty_id) !== Number(ctx.counterparty.id)) return;
      void refreshLists();
      if (thread?.id) void openThread(thread.id);
    });
    return () => {
      try { offTheme?.(); } catch {  }
      try { offCrm?.(); } catch {  }
    };
  }, [ctx?.counterparty?.id, thread?.id, remoteMode]);

  useEffect(() => {
    const timer = setInterval(async () => {
      if (!ctx?.has_portal) return;
      try {
        const events = remoteMode
          ? await remoteApi.events(eventCursor.current, 50)
          : await (window as any).api.pollCrmEvents?.(eventCursor.current, 50);
        if (Array.isArray(events) && events.length) {
          eventCursor.current = Number(events[events.length - 1].id) || eventCursor.current;
          const mine = events.some((e: any) => !e.counterparty_id || Number(e.counterparty_id) === Number(ctx.counterparty?.id));
          if (mine) {
            void refreshLists();
            if (thread?.id) void openThread(thread.id);
          }
        }
      } catch {  }
    }, 2500);
    return () => clearInterval(timer);
  }, [ctx?.has_portal, ctx?.counterparty?.id, thread?.id, remoteMode]);

  async function refreshLists() {
    try {
      if (remoteMode && hasRemoteConfig()) {
        const [list, portal] = await Promise.all([remoteApi.threads(), remoteApi.context()]);
        setThreads(list || []);
        setCtx(portal);
        return;
      }
      const list = await (window as any).api.listCrmPortalThreads?.();
      setThreads(list || []);
      const portal = await (window as any).api.getCrmPortalContext?.();
      setCtx(portal);
    } catch {  }
  }

  async function boot() {
    try {
      const useRemote = hasRemoteConfig();
      setRemoteMode(useRemote);
      setRemoteForm(loadRemoteConfig());
      if (useRemote) {
        const portal = await remoteAuth(loadRemoteConfig());
        setSession(null);
        setCtx(portal);
        if (portal?.has_portal) {
          setThreads(await remoteApi.threads());
        }
        setNotice(tr('Подключено по RemoteHttp', 'Connected via RemoteHttp'));
        return;
      }
      const s = await (window as any).api.getAuthSession?.();
      setSession(s);
      const saved = await (window as any).api.getSetting?.('theme', '1c-light');
      if (saved) setTheme(saved);
      const portal = await (window as any).api.getCrmPortalContext?.();
      setCtx(portal);
      if (portal?.has_portal) {
        const list = await (window as any).api.listCrmPortalThreads?.();
        setThreads(list || []);
      }
    } catch (e: any) {
      setNotice(e?.message || tr('Не удалось открыть портал', 'Could not open portal'));
    }
  }

  useEffect(() => { void boot(); }, []);

  async function openThread(id: number) {
    try {
      const t = remoteMode
        ? await remoteApi.thread(id)
        : await (window as any).api.getCrmPortalThread?.(id);
      setThread(t);
      setTab('messages');
    } catch (e: any) {
      setNotice(e?.message || tr('Не удалось открыть диалог', 'Could not open thread'));
    }
  }

  async function startThread() {
    setBusy(true);
    const clientMsgId = `portal-new-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    setSendingId(clientMsgId);
    try {
      const payload = {
        subject: subject || undefined,
        body: body || undefined,
        client_msg_id: body ? clientMsgId : undefined,
      };
      const t = remoteMode
        ? await remoteApi.startThread(payload)
        : await (window as any).api.startCrmPortalThread?.(payload);
      setSubject('');
      setBody('');
      setThread(t);
      await refreshLists();
      setNotice(tr('Обращение отправлено', 'Case submitted'));
      setTab('messages');
    } catch (e: any) {
      setNotice(e?.message || tr('Не удалось создать диалог', 'Could not create thread'));
    } finally {
      setBusy(false);
      setSendingId(null);
    }
  }

  async function send() {
    if (!thread?.id || !body.trim() || sendingId) return;
    setBusy(true);
    const clientMsgId = `portal-${thread.id}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    setSendingId(clientMsgId);
    try {
      const t = remoteMode
        ? await remoteApi.postMessage(thread.id, body, clientMsgId)
        : await (window as any).api.postCrmPortalMessage?.(thread.id, body, clientMsgId);
      setThread(t);
      setBody('');
      await refreshLists();
    } catch (e: any) {
      setNotice(e?.message || tr('Не удалось отправить', 'Could not send'));
    } finally {
      setBusy(false);
      setSendingId(null);
    }
  }

  async function connectRemote() {
    setBusy(true);
    try {
      const cfg = {
        url: remoteForm.url.trim().replace(/\/+$/, ''),
        token: remoteForm.token.trim(),
      };
      const portal = await remoteAuth(cfg);
      saveRemoteConfig(cfg);
      setRemoteMode(true);
      setCtx(portal);
      setSession(null);
      setThreads(portal?.has_portal ? await remoteApi.threads() : []);
      setNotice(tr('Подключено по RemoteHttp', 'Connected via RemoteHttp'));
      setTab('messages');
    } catch (e: any) {
      setNotice(e?.message || tr('Не удалось подключиться', 'Could not connect'));
    } finally {
      setBusy(false);
    }
  }

  function disconnectRemote() {
    clearRemoteConfig();
    setRemoteMode(false);
    setRemoteForm({ url: '', token: '' });
    setCtx(null);
    setThreads([]);
    setThread(null);
    setNotice(tr('Удалённый канал отключён', 'Remote channel disconnected'));
    void boot();
  }

  const orgName = ctx?.organization?.name || session?.organization?.name || tr('Организация', 'Organization');
  const userName = ctx?.user?.name || '—';
  const cpName = ctx?.counterparty?.name || '—';
  const transportNote = ctx?.transport?.note;

  if (ctx && !ctx.has_portal && !remoteMode) {
    return (
      <div className="app-shell configurator-app">
        <div className="title-bar">
          <div className="title-bar-brand">{tr('Metrika Home [0.5] — Клиент', 'Metrika Home [0.5] — Client')}</div>
        </div>
        <main className="main configurator-main" style={{ padding: 24, maxWidth: 560 }}>
          <h1>{tr('Нет локального доступа', 'No local access')}</h1>
          <p>
            {tr('Учётная запись не привязана к контрагенту, либо вы подключаетесь с другого устройства. Укажите URL HTTP-моста организации и portal-токен, выданный в CRM.', 'Account is not linked to a counterparty, or you are on another device. Enter the organization HTTP bridge URL and portal token issued in CRM.')}
          </p>
          <label className="field">
            <span>{tr('URL сервера', 'Server URL')}</span>
            <input
              value={remoteForm.url}
              onChange={(e) => setRemoteForm((f) => ({ ...f, url: e.target.value }))}
              placeholder="http://192.168.0.10:17890"
            />
          </label>
          <label className="field">
            <span>{tr('Токен портала', 'Portal token')}</span>
            <input
              value={remoteForm.token}
              onChange={(e) => setRemoteForm((f) => ({ ...f, token: e.target.value }))}
              placeholder="mk_…"
              autoComplete="off"
            />
          </label>
          <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
            <button type="button" className="btn btn-primary" disabled={busy} onClick={() => void connectRemote()}>
              {tr('Подключить RemoteHttp', 'Connect RemoteHttp')}
            </button>
            <button type="button" className="btn btn-secondary" onClick={() => void (window as any).api.focusMainWindow?.()}>
              {tr('Основное окно', 'Main window')}
            </button>
          </div>
          {notice && <p className="muted" style={{ marginTop: 12 }}>{notice}</p>}
        </main>
      </div>
    );
  }

  return (
    <div className="app-shell configurator-app crm-app client-portal-app">
      <div className="title-bar">
        <div className="title-bar-brand">{tr('Metrika Home [0.5] — Клиент', 'Metrika Home [0.5] — Client')}</div>
        <div className="title-bar-drag" />
        <div className="title-bar-session">{userName} · {cpName} · {orgName}</div>
      </div>
      <div className="configurator-toolbar">
        {(
          [
            ['home', tr('Главная', 'Home')],
            ['messages', tr('Сообщения', 'Messages')],
            ['orders', tr('Заказы', 'Orders')],
            ['shipments', tr('Доставки', 'Shipments')],
            ['documents', tr('Документы', 'Documents')],
            ['profile', tr('Профиль', 'Profile')],
          ] as [ClientTab, string][]
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            className={`btn ${tab === id ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => setTab(id)}
          >
            {label}
          </button>
        ))}
        <span style={{ flex: 1 }} />
        <button type="button" className="btn btn-secondary" onClick={() => void boot()}>{tr('Обновить', 'Refresh')}</button>
      </div>
      {notice && (
        <div className="notice-bar" role="status" onClick={() => setNotice('')}>{notice}</div>
      )}
      {transportNote && (
        <div className="client-transport-banner" role="note">{transportNote}</div>
      )}
      <main className="main configurator-main crm-main">
        {tab === 'home' && (
          <div>
            <div className="page-header" style={{ marginBottom: 12 }}>
              <div>
                <div className="section-label">{tr('Метрика:Клиент', 'Metrika:Client')}</div>
                <h1>{cpName}</h1>
                <p>{tr('Актуальные обращения и связанные с вами объекты организации.', 'Current cases and organization objects linked to you.')}</p>
              </div>
            </div>
            <div className="crm-desk-grid">
              <section className="crm-desk-panel">
                <header><strong>{tr('Обращения', 'Cases')}</strong><span className="table-caption">{threads.length}</span></header>
                <div className="crm-list">
                  {threads.slice(0, 10).map((t) => (
                    <button key={t.id} type="button" className="crm-list-item" onClick={() => void openThread(t.id)}>
                      <strong>{t.subject}</strong>
                      <span className="subtext">{t.status}</span>
                      {t.last_body && <span className="crm-preview">{t.last_body}</span>}
                    </button>
                  ))}
                  {threads.length === 0 && <div className="muted" style={{ padding: 12 }}>{tr('Пока нет обращений', 'No cases yet')}</div>}
                </div>
              </section>
              <section className="crm-desk-panel">
                <header><strong>{tr('Заказы / поставки', 'Orders / shipments')}</strong></header>
                <ul className="crm-mini-list" style={{ padding: 12 }}>
                  {(ctx?.sales || []).slice(0, 5).map((s: any) => (
                    <li key={`s-${s.id}`}>{tr('Продажа', 'Sale')} {s.order_no || s.id} · {s.status}</li>
                  ))}
                  {(ctx?.purchase_orders || []).slice(0, 5).map((p: any) => (
                    <li key={`p-${p.id}`}>{tr('Закупка', 'Purchase')} {p.order_no || p.id} · {p.status}</li>
                  ))}
                  {(ctx?.shipments || []).slice(0, 5).map((s: any) => (
                    <li key={`sh-${s.id}`}>{tr('Поставка', 'Shipment')} {s.order_no || s.id} · {s.status}</li>
                  ))}
                  {!ctx?.sales?.length && !ctx?.purchase_orders?.length && !ctx?.shipments?.length && (
                    <li className="muted">{tr('Нет связанных документов', 'No linked documents')}</li>
                  )}
                </ul>
              </section>
            </div>
          </div>
        )}

        {tab === 'messages' && (
          <div className="crm-split crm-chat-split">
            <aside className="crm-list-pane">
              <div className="crm-chat-new">
                <input
                  placeholder={tr('Тема обращения', 'Case subject')}
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                />
                <button type="button" className="btn btn-primary" disabled={busy} onClick={() => void startThread()}>
                  {tr('Новое обращение', 'New case')}
                </button>
              </div>
              <div className="crm-list">
                {threads.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    className={`crm-list-item ${thread?.id === t.id ? 'is-active' : ''}`}
                    onClick={() => void openThread(t.id)}
                  >
                    <strong>{t.subject}</strong>
                    <span className="subtext">{t.status}</span>
                    {t.last_body && <span className="crm-preview">{t.last_body}</span>}
                  </button>
                ))}
                {threads.length === 0 && <div className="muted" style={{ padding: 12 }}>{tr('Пока нет диалогов', 'No threads yet')}</div>}
              </div>
            </aside>
            <section className="crm-chat-pane">
              {!thread ? (
                <div className="muted" style={{ padding: 24 }}>{tr('Выберите диалог или создайте обращение', 'Select a thread or create a case')}</div>
              ) : (
                <>
                  <header className="crm-chat-head">
                    <div>
                      <strong>{thread.subject}</strong>
                      <div className="subtext">{thread.status}</div>
                    </div>
                  </header>
                <div className="crm-messages">
                  {(thread.messages || []).map((m: any) => (
                    <div key={m.id} className={`crm-msg crm-msg-${m.author_kind}`}>
                      <div className="crm-msg-meta">
                        <strong>{m.author_name || m.author_kind}</strong>
                        <span>{m.created_at}</span>
                      </div>
                      <div className="crm-msg-body">{m.body}</div>
                      {(m.attachments || []).length > 0 && (
                        <div className="crm-msg-files">
                          {m.attachments.map((a: any) => (
                            <button
                              key={a.id}
                              type="button"
                              className="linkish"
                              onClick={() => void (window as any).api.openCrmAttachment?.(a.id)}
                            >
                              {a.file_name}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
                <div className="crm-compose">
                  <textarea
                    rows={3}
                    value={body}
                    onChange={(e) => setBody(e.target.value)}
                    placeholder={tr('Ваше сообщение…', 'Your message…')}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
                        e.preventDefault();
                        void send();
                      }
                    }}
                  />
                  <div className="crm-compose-actions">
                    <button type="button" className="btn btn-primary" disabled={busy || !body.trim()} onClick={() => void send()}>
                      {tr('Отправить', 'Send')}
                    </button>
                    <button
                      type="button"
                      className="btn btn-secondary"
                      disabled={busy || !thread?.id}
                      onClick={() => void (async () => {
                        setBusy(true);
                        try {
                          const t = await (window as any).api.addCrmAttachment?.(thread.id, { asClient: true });
                          if (t) setThread(t);
                        } catch (e: any) {
                          setNotice(e?.message || tr('Не удалось прикрепить', 'Could not attach'));
                        } finally {
                          setBusy(false);
                        }
                      })()}
                    >
                      {tr('Вложение', 'Attachment')}
                    </button>
                  </div>
                </div>
                </>
              )}
            </section>
          </div>
        )}

        {tab === 'orders' && (
          <div>
            <div className="page-header" style={{ marginBottom: 12 }}>
              <div>
                <div className="section-label">{tr('Заказы', 'Orders')}</div>
                <h1>{tr('Доступные вам заказы', 'Orders available to you')}</h1>
                <p>{tr('Только объекты, связанные с вашим контрагентом в ERP.', 'Only objects linked to your counterparty in ERP.')}</p>
              </div>
            </div>
            <table className="data-table">
              <thead>
                <tr><th>{tr('Тип', 'Type')}</th><th>{tr('Номер', 'Number')}</th><th>{tr('Статус', 'Status')}</th><th>{tr('Дата', 'Date')}</th></tr>
              </thead>
              <tbody>
                {(ctx?.sales || []).map((s: any) => (
                  <tr key={`sale-${s.id}`}><td>{tr('Продажа', 'Sale')}</td><td>{s.order_no || s.id}</td><td>{s.status}</td><td>{s.updated_at || s.expected_at || '—'}</td></tr>
                ))}
                {(ctx?.purchase_orders || []).map((p: any) => (
                  <tr key={`po-${p.id}`}><td>{tr('Закупка', 'Purchase')}</td><td>{p.order_no || p.id}</td><td>{p.status}</td><td>{p.ordered_at || p.expected_at || '—'}</td></tr>
                ))}
                {!ctx?.sales?.length && !ctx?.purchase_orders?.length && (
                  <tr><td colSpan={4} className="muted">{tr('Нет доступных заказов', 'No orders available')}</td></tr>
                )}
              </tbody>
            </table>
          </div>
        )}

        {tab === 'shipments' && (
          <div>
            <div className="page-header" style={{ marginBottom: 12 }}>
              <div>
                <div className="section-label">{tr('Доставки', 'Shipments')}</div>
                <h1>{tr('Статусы поставок', 'Shipment statuses')}</h1>
              </div>
            </div>
            <table className="data-table">
              <thead>
                <tr><th>{tr('Заказ', 'Order')}</th><th>{tr('Статус', 'Status')}</th><th>{tr('Трек', 'Track')}</th><th>{tr('Ожидается', 'Expected')}</th><th>{tr('Примечание', 'Note')}</th></tr>
              </thead>
              <tbody>
                {(ctx?.shipments || []).map((s: any) => (
                  <tr key={s.id}>
                    <td>{s.order_no || s.purchase_order_id}</td>
                    <td>{s.status}</td>
                    <td>{s.tracking_no || '—'}</td>
                    <td>{s.expected_at || '—'}</td>
                    <td>{s.note || '—'}</td>
                  </tr>
                ))}
                {!ctx?.shipments?.length && (
                  <tr><td colSpan={5} className="muted">{tr('Нет доставок', 'No deliveries')}</td></tr>
                )}
              </tbody>
            </table>
          </div>
        )}

        {tab === 'documents' && (
          <div>
            <div className="page-header" style={{ marginBottom: 12 }}>
              <div>
                <div className="section-label">{tr('Документы', 'Documents')}</div>
                <h1>{tr('Договоры и связанные документы', 'Contracts and related documents')}</h1>
                <p>{tr('Внутренний контур организации. Внешний оператор ЭДО не подключён.', 'Internal organization scope. External EDI operator is not connected.')}</p>
              </div>
            </div>
            <table className="data-table">
              <thead>
                <tr><th>{tr('Номер', 'Number')}</th><th>{tr('Название', 'Title')}</th><th>{tr('Статус', 'Status')}</th></tr>
              </thead>
              <tbody>
                {(ctx?.contracts || []).map((c: any) => (
                  <tr key={c.id}><td>{c.number}</td><td>{c.title || '—'}</td><td>{c.status}</td></tr>
                ))}
                {!ctx?.contracts?.length && (
                  <tr><td colSpan={3} className="muted">{tr('Нет доступных документов', 'No documents available')}</td></tr>
                )}
              </tbody>
            </table>
          </div>
        )}

        {tab === 'profile' && (
          <div>
            <div className="page-header" style={{ marginBottom: 12 }}>
              <div>
                <div className="section-label">{tr('Профиль', 'Profile')}</div>
                <h1>{cpName}</h1>
              </div>
            </div>
            <div className="crm-card-grid" style={{ maxWidth: 640 }}>
              <div>
                <div className="section-label">{tr('Контакты', 'Contacts')}</div>
                <p>{ctx?.counterparty?.contact_person || '—'}</p>
                <p>{ctx?.counterparty?.phone || '—'}</p>
                <p>{ctx?.counterparty?.email || '—'}</p>
                <p>{ctx?.counterparty?.address || '—'}</p>
              </div>
              <div>
                <div className="section-label">{tr('Учётная запись', 'Account')}</div>
                <p>{userName}</p>
                <p>{ctx?.user?.login || session?.user?.login || (remoteMode ? 'portal-token' : '—')}</p>
                <p>{tr('Организация:', 'Organization:')} {orgName}</p>
                <p className="muted" style={{ fontSize: 12, marginTop: 8 }}>
                  {tr('Транспорт:', 'Transport:')} {remoteMode ? 'remote_http' : (ctx?.transport?.kind || 'local_sqlite')}
                  {remoteMode ? ` · ${loadRemoteConfig().url}` : (ctx?.transport?.remote_ready ? '' : tr(' · удалённый канал не настроен', ' · remote channel not configured'))}
                </p>
              </div>
              <div style={{ gridColumn: '1 / -1' }}>
                <div className="section-label">RemoteHttp</div>
                <p className="muted" style={{ fontSize: 13, marginBottom: 8 }}>
                  {tr('Подключение к HTTP-мосту организации без доступа к SQLite. Токен выдаётся в CRM → Remote.', 'Connect to the organization HTTP bridge without SQLite access. Token is issued in CRM → Remote.')}
                </p>
                <label className="field">
                  <span>{tr('URL сервера', 'Server URL')}</span>
                  <input
                    value={remoteForm.url}
                    onChange={(e) => setRemoteForm((f) => ({ ...f, url: e.target.value }))}
                    placeholder="http://host:17890"
                  />
                </label>
                <label className="field">
                  <span>{tr('Токен портала', 'Portal token')}</span>
                  <input
                    value={remoteForm.token}
                    onChange={(e) => setRemoteForm((f) => ({ ...f, token: e.target.value }))}
                    placeholder="mk_…"
                    autoComplete="off"
                  />
                </label>
                <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
                  <button type="button" className="btn btn-primary" disabled={busy} onClick={() => void connectRemote()}>
                    {remoteMode ? tr('Переподключить', 'Reconnect') : tr('Подключить', 'Connect')}
                  </button>
                  {remoteMode && (
                    <button type="button" className="btn btn-secondary" onClick={disconnectRemote}>
                      {tr('Отключить remote', 'Disconnect remote')}
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
