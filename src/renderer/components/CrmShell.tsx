import { useEffect, useMemo, useRef, useState } from 'react';
import { useI18n } from '../i18n';
import CompanyUnfPage from './CompanyUnfPage';

type CrmTab = 'desk' | 'chat' | 'clients' | 'pipeline' | 'modes' | 'contracts' | 'sales' | 'org' | 'remote';


const THEME_OK = new Set(['light', 'dark', 'oled', 'aurora', '1c-light', '1c-dark']);



export default function CrmShell() {
  const { tr } = useI18n();
  const PIPELINE_COLS = useMemo(() => [
    { id: 'draft', label: tr('Черновик', 'Draft') },
    { id: 'confirmed', label: tr('Подтверждён', 'Confirmed') },
    { id: 'shipped', label: tr('Отгружен', 'Shipped') },
    { id: 'closed', label: tr('Закрыт', 'Closed') },
    { id: 'cancelled', label: tr('Отменён', 'Cancelled') },
  ], [tr]);
  const KIND_RU = useMemo(() => ({
    customer: tr('Покупатель', 'Customer'),
    supplier: tr('Поставщик', 'Supplier'),
    partner: tr('Партнёр', 'Partner'),
    other: tr('Прочий', 'Other'),
  }), [tr]);
  const CASE_STATUS_RU = useMemo(() => ({
    new: tr('Новое', 'New'),
    open: tr('В работе', 'In progress'),
    queued: tr('В очереди', 'Queued'),
    waiting: tr('Ожидает', 'Waiting'),
    solved: tr('Решено', 'Resolved'),
    closed: tr('Закрыто', 'Closed'),
  }), [tr]);
  const CRM_TABS = useMemo((): [CrmTab, string][] => [
    ['desk', tr('Рабочий стол', 'Desk')],
    ['chat', tr('Чаты', 'Chats')],
    ['clients', tr('Контрагенты', 'Counterparties')],
    ['pipeline', tr('Воронка', 'Pipeline')],
    ['modes', tr('Режимы', 'Modes')],
    ['contracts', tr('Договоры', 'Contracts')],
    ['sales', tr('Заказы', 'Orders')],
    ['org', tr('Справочники', 'Directories')],
    ['remote', 'Remote'],
  ], [tr]);
  const DEFAULT_OP_MODES = useMemo(() => [
    { id: 'available', label: tr('На линии', 'Available') },
    { id: 'busy', label: tr('Занят', 'Busy') },
    { id: 'break', label: tr('Перерыв', 'Break') },
    { id: 'offline', label: tr('Не в сети', 'Offline') },
  ], [tr]);
  const [tab, setTab] = useState<CrmTab>('desk');
  const [session, setSession] = useState<any>(null);
  const [theme, setTheme] = useState('1c-light');
  const [notice, setNotice] = useState('');
  const [refreshToken, setRefreshToken] = useState(0);
  const [sales, setSales] = useState<any[]>([]);
  const [busy, setBusy] = useState(false);

  const [clients, setClients] = useState<any[]>([]);
  const [clientQ, setClientQ] = useState('');
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [card, setCard] = useState<any>(null);

  const [threads, setThreads] = useState<any[]>([]);
  const [cases, setCases] = useState<any[]>([]);
  const [activeThreadId, setActiveThreadId] = useState<number | null>(null);
  const [thread, setThread] = useState<any>(null);
  const [chatBody, setChatBody] = useState('');
  const [draftByThread, setDraftByThread] = useState<Record<number, string>>({});
  const [newSubject, setNewSubject] = useState('');
  const [threadFilter, setThreadFilter] = useState<'all' | 'open' | 'mine'>('open');
  const [contextCollapsed, setContextCollapsed] = useState(false);

  const [opMode, setOpMode] = useState<any>(null);
  const [modeMeta, setModeMeta] = useState<Array<{ id: string; label: string }>>([]);
  const [allModes, setAllModes] = useState<any[]>([]);
  const [queues, setQueues] = useState<any[]>([]);
  const [slaBreaches, setSlaBreaches] = useState<any[]>([]);
  const [remoteStatus, setRemoteStatus] = useState<any>(null);
  const [remotePort, setRemotePort] = useState('47831');
  const [portalTokens, setPortalTokens] = useState<any[]>([]);
  const [issuedToken, setIssuedToken] = useState<string | null>(null);
  const [tokenLabel, setTokenLabel] = useState('');
  const eventCursor = useRef(0);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    document.title = 'Metrika Home [0.5] — CRM';
    (window as any).api.setTitleBarTheme?.(theme).catch(() => {});
  }, [theme]);

  useEffect(() => {
    (async () => {
      try {
        const s = await (window as any).api.getAuthSession?.();
        setSession(s);
        const savedTheme = await (window as any).api.getSetting?.('theme', '1c-light');
        if (savedTheme && THEME_OK.has(savedTheme)) setTheme(savedTheme);
        else if (savedTheme) setTheme('1c-light');
        const modes = await (window as any).api.crmOperatorModesMeta?.();
        setModeMeta(modes || []);
        const mode = await (window as any).api.getCrmOperatorMode?.();
        setOpMode(mode);
      } catch {  }
    })();
  }, []);

  useEffect(() => {
    const offTheme = (window as any).api.onSettingsChanged?.((payload: { key: string; value: string }) => {
      if (payload?.key === 'theme' && THEME_OK.has(payload.value)) setTheme(payload.value);
    });
    const offCrm = (window as any).api.onCrmChanged?.(() => {
      setRefreshToken((n) => n + 1);
    });
    return () => {
      try { offTheme?.(); } catch {  }
      try { offCrm?.(); } catch {  }
    };
  }, []);


  useEffect(() => {
    const timer = setInterval(async () => {
      try {
        const events = await (window as any).api.pollCrmEvents?.(eventCursor.current, 50);
        if (Array.isArray(events) && events.length) {
          eventCursor.current = Number(events[events.length - 1].id) || eventCursor.current;
          setRefreshToken((n) => n + 1);
        }
      } catch {  }
    }, 2500);
    return () => clearInterval(timer);
  }, []);

  async function loadPipeline() {
    try {
      const rows = await (window as any).api.listSalesOrders?.();
      setSales(rows || []);
    } catch (e: any) {
      setNotice(e?.message || tr('Не удалось загрузить воронку', 'Could not load pipeline'));
    }
  }

  async function loadClients() {
    try {
      const rows = await (window as any).api.listCrmClients?.({ q: clientQ });
      setClients(rows || []);
    } catch (e: any) {
      setNotice(e?.message || tr('Не удалось загрузить клиентов', 'Could not load clients'));
    }
  }

  async function loadCard(id: number) {
    try {
      const data = await (window as any).api.getCrmCard?.(id);
      setCard(data);
      setSelectedId(id);
    } catch (e: any) {
      setNotice(e?.message || tr('Не удалось открыть карточку', 'Could not open card'));
    }
  }

  async function loadThreads(counterpartyId?: number | null) {
    try {
      const filters: any = {};
      if (counterpartyId) filters.counterparty_id = counterpartyId;
      if (threadFilter === 'open') filters.status = 'open';
      if (threadFilter === 'mine') filters.mine = true;
      const rows = await (window as any).api.listCrmThreads?.(filters);
      setThreads(rows || []);
    } catch (e: any) {
      setNotice(e?.message || tr('Не удалось загрузить диалоги', 'Could not load threads'));
    }
  }

  async function loadCases() {
    try {
      const rows = await (window as any).api.listCrmCases?.({ status: undefined });
      setCases(rows || []);
      const q = await (window as any).api.listCrmQueues?.();
      setQueues(q || []);
      const breaches = await (window as any).api.listCrmSlaBreaches?.();
      setSlaBreaches(breaches || []);
    } catch (e: any) {
      setNotice(e?.message || tr('Не удалось загрузить обращения', 'Could not load cases'));
    }
  }

  async function claimFromQueue(queueCode?: string | null) {
    setBusy(true);
    try {
      const claimed = await (window as any).api.claimCrmNext?.(queueCode || null);
      if (!claimed) {
        setNotice(queueCode ? tr('В очереди нет свободных обращений', 'No free cases in this queue') : tr('Нет обращений в очередях', 'No cases in queues'));
        return;
      }
      setNotice(tr(`Назначено обращение #${claimed.id}`, `Assigned case #${claimed.id}`));
      if (claimed.thread_id) {
        setTab('chat');
        await openThread(Number(claimed.thread_id));
      }
      setRefreshToken((n) => n + 1);
    } catch (e: any) {
      setNotice(e?.message || tr('Не удалось взять из очереди', 'Could not claim from queue'));
    } finally {
      setBusy(false);
    }
  }

  async function attachToThread() {
    if (!activeThreadId) return;
    setBusy(true);
    try {
      const updated = await (window as any).api.addCrmAttachment?.(activeThreadId, { asClient: false });
      if (updated) {
        setThread(updated);
        setNotice(tr('Вложение добавлено', 'Attachment added'));
      }
    } catch (e: any) {
      setNotice(e?.message || tr('Не удалось прикрепить файл', 'Could not attach file'));
    } finally {
      setBusy(false);
    }
  }

  async function openThread(id: number) {
    try {
      const data = await (window as any).api.getCrmThread?.(id);
      setThread(data);
      setActiveThreadId(id);
      if (data?.counterparty_id) {
        setSelectedId(Number(data.counterparty_id));
        void loadCard(Number(data.counterparty_id));
      }
      setChatBody(draftByThread[id] || '');
    } catch (e: any) {
      setNotice(e?.message || tr('Не удалось открыть диалог', 'Could not open thread'));
    }
  }

  async function loadModes() {
    try {
      const mine = await (window as any).api.getCrmOperatorMode?.();
      setOpMode(mine);
      const all = await (window as any).api.listCrmOperatorModes?.();
      setAllModes(all || []);
    } catch (e: any) {
      setNotice(e?.message || tr('Не удалось загрузить режимы', 'Could not load modes'));
    }
  }

  useEffect(() => {
    if (tab === 'pipeline') void loadPipeline();
    if (tab === 'clients' || tab === 'chat' || tab === 'desk' || tab === 'remote') void loadClients();
    if (tab === 'chat' || tab === 'desk') {
      void loadThreads(tab === 'chat' ? selectedId : null);
      void loadCases();
      if (activeThreadId) void openThread(activeThreadId);
    }
    if (tab === 'modes') void loadModes();
    if (tab === 'remote') void loadRemote();
  }, [tab, refreshToken, threadFilter]);


  useEffect(() => {
    if (tab === 'chat') void loadThreads(selectedId);
  }, [selectedId, tab]);

  useEffect(() => {
    if (tab === 'clients') {
      const t = setTimeout(() => void loadClients(), 200);
      return () => clearTimeout(t);
    }
  }, [clientQ]);

  useEffect(() => {
    if (selectedId && (tab === 'clients' || tab === 'chat' || tab === 'desk')) void loadCard(selectedId);
  }, [selectedId, refreshToken]);


  useEffect(() => {
    if (!activeThreadId) return;
    setDraftByThread((prev) => ({ ...prev, [activeThreadId]: chatBody }));
  }, [chatBody, activeThreadId]);

  const byStatus = useMemo(() => {
    const map: Record<string, any[]> = {};
    for (const col of PIPELINE_COLS) map[col.id] = [];
    for (const row of sales) {
      const key = PIPELINE_COLS.some((c) => c.id === row.status) ? row.status : 'draft';
      map[key].push(row);
    }
    return map;
  }, [sales]);

  const openCases = useMemo(
    () => (cases || []).filter((c) => !['closed', 'solved'].includes(c.status)),
    [cases],
  );

  async function moveStatus(row: any, status: string) {
    setBusy(true);
    try {
      const full = await (window as any).api.getSalesOrder?.(row.id);
      await (window as any).api.saveSalesOrder?.({
        ...(full || row),
        id: row.id,
        status,
        lines: full?.lines || [],
      });
      setRefreshToken((n) => n + 1);
      setNotice(tr(`Заказ ${row.order_no || row.id} → ${PIPELINE_COLS.find((c) => c.id === status)?.label || status}`, `Order ${row.order_no || row.id} → ${PIPELINE_COLS.find((c) => c.id === status)?.label || status}`));
    } catch (e: any) {
      setNotice(e?.message || tr('Не удалось сменить статус', 'Could not change status'));
    } finally {
      setBusy(false);
    }
  }

  async function changeMode(mode: string) {
    try {
      const next = await (window as any).api.setCrmOperatorMode?.(mode);
      setOpMode(next);
      setNotice(tr(`Режим: ${next?.label || mode}`, `Mode: ${next?.label || mode}`));
      if (tab === 'modes') void loadModes();
    } catch (e: any) {
      setNotice(e?.message || tr('Не удалось сменить режим', 'Could not change mode'));
    }
  }

  async function loadRemote() {
    try {
      const st = await (window as any).api.crmRemoteStatus?.();
      setRemoteStatus(st);
      if (st?.port) setRemotePort(String(st.port));
      const tokens = await (window as any).api.listCrmPortalTokens?.(selectedId || undefined);
      setPortalTokens(tokens || []);
    } catch (e: any) {
      setNotice(e?.message || tr('Не удалось загрузить RemoteHttp', 'Could not load RemoteHttp'));
    }
  }

  async function startRemote() {
    setBusy(true);
    try {
      const port = Number(remotePort) || undefined;
      const st = await (window as any).api.crmRemoteStart?.(port);
      setRemoteStatus(st);
      setNotice(st?.note || tr('HTTP-мост запущен', 'HTTP bridge started'));
    } catch (e: any) {
      setNotice(e?.message || tr('Не удалось запустить мост', 'Could not start bridge'));
    } finally {
      setBusy(false);
    }
  }

  async function stopRemote() {
    setBusy(true);
    try {
      const st = await (window as any).api.crmRemoteStop?.();
      setRemoteStatus(st);
      setNotice(tr('HTTP-мост остановлен', 'HTTP bridge stopped'));
    } catch (e: any) {
      setNotice(e?.message || tr('Не удалось остановить мост', 'Could not stop bridge'));
    } finally {
      setBusy(false);
    }
  }

  async function saveRemotePort() {
    setBusy(true);
    try {
      const st = await (window as any).api.crmRemoteSetPort?.(Number(remotePort));
      setRemoteStatus(st);
      setNotice(tr(`Порт: ${st?.port}`, `Port: ${st?.port}`));
    } catch (e: any) {
      setNotice(e?.message || tr('Не удалось сохранить порт', 'Could not save port'));
    } finally {
      setBusy(false);
    }
  }

  async function issueToken() {
    if (!selectedId) {
      setNotice(tr('Выберите контрагента на вкладке «Контрагенты» или в списке ниже', 'Select a counterparty on the Counterparties tab or in the list below'));
      return;
    }
    setBusy(true);
    try {
      const row = await (window as any).api.issueCrmPortalToken?.(selectedId, tokenLabel || undefined);
      setIssuedToken(row?.token || null);
      setNotice(row?.note || tr('Токен выдан', 'Token issued'));
      setTokenLabel('');
      await loadRemote();
    } catch (e: any) {
      setNotice(e?.message || tr('Не удалось выдать токен', 'Could not issue token'));
    } finally {
      setBusy(false);
    }
  }

  async function revokeToken(id: number) {
    setBusy(true);
    try {
      await (window as any).api.revokeCrmPortalToken?.(id);
      setNotice(tr('Токен отозван', 'Token revoked'));
      await loadRemote();
    } catch (e: any) {
      setNotice(e?.message || tr('Не удалось отозвать токен', 'Could not revoke token'));
    } finally {
      setBusy(false);
    }
  }

  async function startThread() {
    if (!selectedId) {
      setNotice(tr('Выберите контрагента', 'Select a counterparty'));
      return;
    }
    setBusy(true);
    try {
      const opened = await (window as any).api.openCrmThread?.({
        counterparty_id: selectedId,
        subject: newSubject || undefined,
        body: chatBody || undefined,
      });
      setNewSubject('');
      setChatBody('');
      setThread(opened);
      setActiveThreadId(opened?.id || null);
      setTab('chat');
      setRefreshToken((n) => n + 1);
      setNotice(tr('Диалог открыт', 'Thread opened'));
    } catch (e: any) {
      setNotice(e?.message || tr('Не удалось открыть диалог', 'Could not open thread'));
    } finally {
      setBusy(false);
    }
  }

  async function sendMessage() {
    if (!activeThreadId || !chatBody.trim()) return;
    setBusy(true);
    try {
      const updated = await (window as any).api.postCrmMessage?.(activeThreadId, {
        body: chatBody,
        author_kind: 'staff',
        client_msg_id: `staff-${activeThreadId}-${Date.now()}`,
      });
      setThread(updated);
      setChatBody('');
      setDraftByThread((prev) => {
        const next = { ...prev };
        delete next[activeThreadId];
        return next;
      });
      void loadThreads(selectedId);
    } catch (e: any) {
      setNotice(e?.message || tr('Не удалось отправить', 'Could not send'));
    } finally {
      setBusy(false);
    }
  }

  async function assignActiveCase() {
    const caseId = thread?.case?.id;
    if (!caseId) return;
    setBusy(true);
    try {
      await (window as any).api.assignCrmCase?.(caseId);
      setNotice(tr('Обращение назначено на вас', 'Case assigned to you'));
      if (activeThreadId) await openThread(activeThreadId);
      setRefreshToken((n) => n + 1);
    } catch (e: any) {
      setNotice(e?.message || tr('Не удалось назначить', 'Could not assign'));
    } finally {
      setBusy(false);
    }
  }

  const orgName = session?.organization?.name || tr('Организация', 'Organization');
  const userName = [session?.user?.last_name, session?.user?.first_name || session?.user?.display_name]
    .filter(Boolean).join(' ') || session?.user?.login || '—';

  if (session && session.user?.role !== 'admin' && !session.permissions?.company) {
    return (
      <div className="app-shell configurator-app">
        <div className="title-bar">
          <div className="title-bar-brand">Metrika Home [0.5] — CRM</div>
        </div>
        <main className="main configurator-main" style={{ padding: 24 }}>
          <h1>{tr('Нет доступа', 'Access denied')}</h1>
          <p>{tr('Для CRM нужна роль администратора или право «Компания (УНФ)».', 'CRM requires an administrator role or Company (UNF) permission.')}</p>
        </main>
      </div>
    );
  }

  function renderContextPane() {
    if (contextCollapsed) {
      return (
        <aside className="crm-context-pane is-collapsed">
          <button type="button" className="btn btn-secondary" onClick={() => setContextCollapsed(false)}>
            {tr('Контекст', 'Context')}
          </button>
        </aside>
      );
    }
    if (!card) {
      return (
        <aside className="crm-context-pane">
          <header className="crm-chat-head">
            <strong>{tr('Контекст', 'Context')}</strong>
            <button type="button" className="btn btn-secondary" onClick={() => setContextCollapsed(true)}>{tr('Скрыть', 'Hide')}</button>
          </header>
          <div className="muted" style={{ padding: 16 }}>{tr('Выберите диалог — справа появятся контрагент, заказы и поставки', 'Select a thread — counterparty, orders, and shipments appear on the right')}</div>
        </aside>
      );
    }
    return (
      <aside className="crm-context-pane">
        <header className="crm-chat-head">
          <div>
            <strong>{card.name}</strong>
            <div className="subtext">
              {KIND_RU[card.kind] || card.kind}
              {card.has_portal ? tr(' · портал', ' · portal') : ''}
            </div>
          </div>
          <button type="button" className="btn btn-secondary" onClick={() => setContextCollapsed(true)}>{tr('Скрыть', 'Hide')}</button>
        </header>
        <div className="crm-context-body">
          <div className="section-label">{tr('Контакты', 'Contacts')}</div>
          <p className="crm-context-line">{card.contact_person || '—'}</p>
          <p className="crm-context-line">{card.phone || '—'}</p>
          <p className="crm-context-line">{card.email || '—'}</p>

          <div className="section-label" style={{ marginTop: 12 }}>{tr('Связи ERP', 'ERP links')}</div>
          <p className="crm-context-line">{tr('Поставщик:', 'Supplier:')} {card.supplier_name || '—'}</p>
          <p className="crm-context-line">{tr('Сотрудник:', 'Employee:')} {card.employee_name || '—'}</p>
          <p className="crm-context-line">{tr('Клиент-user:', 'Client user:')} {card.portal_user_id ? `#${card.portal_user_id}` : '—'}</p>

          {(card.custom_values || []).some((f: any) => f.value_text != null && String(f.value_text) !== '') && (
            <>
              <div className="section-label" style={{ marginTop: 12 }}>{tr('Доп. реквизиты', 'Extra attributes')}</div>
              {(card.custom_values || [])
                .filter((f: any) => f.value_text != null && String(f.value_text) !== '')
                .map((f: any) => (
                  <p key={f.field_key || f.field_id} className="crm-context-line">
                    {f.label}: {f.field_type === 'bool' ? (f.value_text === '1' ? tr('Да', 'Yes') : tr('Нет', 'No')) : f.value_text}
                  </p>
                ))}
            </>
          )}

          <div className="section-label" style={{ marginTop: 12 }}>{tr('Заказы продажи', 'Sales orders')} ({card.sales?.length || 0})</div>
          <ul className="crm-mini-list">
            {(card.sales || []).slice(0, 6).map((s: any) => (
              <li key={s.id}>{s.order_no || s.id} · {s.status}</li>
            ))}
            {!card.sales?.length && <li className="muted">{tr('Нет', 'None')}</li>}
          </ul>

          <div className="section-label" style={{ marginTop: 12 }}>{tr('Закупки', 'Purchases')} ({card.purchase_orders?.length || 0})</div>
          <ul className="crm-mini-list">
            {(card.purchase_orders || []).slice(0, 6).map((p: any) => (
              <li key={p.id}>{p.order_no || p.id} · {p.status}</li>
            ))}
            {!card.purchase_orders?.length && <li className="muted">{tr('Нет', 'None')}</li>}
          </ul>

          <div className="section-label" style={{ marginTop: 12 }}>{tr('Поставки', 'Shipments')} ({card.shipments?.length || 0})</div>
          <ul className="crm-mini-list">
            {(card.shipments || []).slice(0, 6).map((s: any) => (
              <li key={s.id}>
                {s.order_no || s.purchase_order_id} · {s.status}
                {s.tracking_no ? ` · ${s.tracking_no}` : ''}
                {s.note ? ` · ${s.note}` : ''}
              </li>
            ))}
            {!card.shipments?.length && <li className="muted">{tr('Нет', 'None')}</li>}
          </ul>

          <div className="section-label" style={{ marginTop: 12 }}>{tr('Товары поставщика', 'Supplier items')} ({card.supplier_items?.length || 0})</div>
          <ul className="crm-mini-list">
            {(card.supplier_items || []).slice(0, 8).map((si: any) => (
              <li key={si.id}>{si.item_name || si.sku || si.item_id}</li>
            ))}
            {!card.supplier_items?.length && <li className="muted">{tr('Нет', 'None')}</li>}
          </ul>

          {thread?.case && (
            <>
              <div className="section-label" style={{ marginTop: 12 }}>{tr('Обращение', 'Case')} #{thread.case.id}</div>
              <p className="crm-context-line">
                {CASE_STATUS_RU[thread.case.status] || thread.case.status}
                {thread.case.queue_id ? ` · ${thread.case.queue_id}` : ''}
                {thread.case.assigned_name ? ` · ${thread.case.assigned_name}` : tr(' · не назначено', ' · unassigned')}
              </p>
              {(thread.case.sla_response_overdue || thread.case.sla_resolve_overdue) && (
                <p className="crm-sla-badge is-overdue">{tr('Просрочен SLA', 'SLA overdue')}</p>
              )}
              {thread.case.sla_response_due && (
                <p className="crm-context-line muted">{tr('Ответ до:', 'Respond by:')} {thread.case.sla_response_due}</p>
              )}
              <button type="button" className="btn btn-secondary" style={{ marginTop: 8 }} disabled={busy} onClick={() => void assignActiveCase()}>
                {tr('Назначить на меня', 'Assign to me')}
              </button>
            </>
          )}
        </div>
      </aside>
    );
  }

  return (
    <div className="app-shell configurator-app crm-app">
      <div className="title-bar">
        <div className="title-bar-brand">Metrika Home [0.5] — CRM</div>
        <div className="title-bar-drag" />
        <div className="title-bar-session" title={orgName}>
          {userName} · {orgName}
          {opMode?.label ? ` · ${opMode.label}` : ''}
        </div>
      </div>
      <div className="configurator-toolbar">
        {CRM_TABS.map(([id, label]) => (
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
        <select
          className="crm-mode-select"
          value={opMode?.mode || 'offline'}
          onChange={(e) => void changeMode(e.target.value)}
          title={tr('Режим оператора (не статус обращения)', 'Operator availability (not case status)')}
        >
          {(modeMeta.length ? modeMeta : DEFAULT_OP_MODES).map((m) => (
            <option key={m.id} value={m.id}>{m.label}</option>
          ))}
        </select>
        <button
          type="button"
          className="btn btn-secondary"
          onClick={() => {
            setRefreshToken((n) => n + 1);
            setNotice(tr('Обновлено', 'Refreshed'));
          }}
        >
          {tr('Обновить', 'Refresh')}
        </button>
        <button
          type="button"
          className="btn btn-secondary"
          onClick={() => void (window as any).api.focusMainWindow?.()}
        >
          {tr('Основное окно', 'Main window')}
        </button>
      </div>
      {notice && (
        <div className="notice-bar" role="status" onClick={() => setNotice('')}>
          {notice}
        </div>
      )}
      <main className="main configurator-main crm-main">
        {tab === 'desk' && (
          <div className="crm-desk">
            <div className="page-header" style={{ marginBottom: 12 }}>
              <div>
                <div className="section-label">CRM</div>
                <h1>{tr('Рабочий стол', 'Desk')}</h1>
                <p>{tr('Очереди, SLA и диалоги на объектах ERP — без копий справочников.', 'Queues, SLA, and threads on ERP objects — no duplicate directories.')}</p>
              </div>
              <div className="crm-card-actions">
                <button type="button" className="btn btn-primary" disabled={busy} onClick={() => void claimFromQueue(null)}>
                  {tr('Взять следующее', 'Take next')}
                </button>
              </div>
            </div>
            {(queues.length > 0 || slaBreaches.length > 0) && (
              <div className="crm-desk-meta" style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
                {queues.map((q) => (
                  <button
                    key={q.id}
                    type="button"
                    className="btn btn-secondary"
                    disabled={busy}
                    onClick={() => void claimFromQueue(q.code)}
                    title={q.title}
                  >
                    {q.title} · {q.open_count || 0}
                  </button>
                ))}
                {slaBreaches.length > 0 && (
                  <span className="crm-sla-badge is-overdue">{tr('SLA просрочено:', 'SLA overdue:')} {slaBreaches.length}</span>
                )}
              </div>
            )}
            <div className="crm-desk-grid">
              <section className="crm-desk-panel">
                <header><strong>{tr('Открытые обращения', 'Open cases')}</strong><span className="table-caption">{openCases.length}</span></header>
                <div className="crm-list">
                  {openCases.slice(0, 40).map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      className="crm-list-item"
                      onClick={() => {
                        if (c.thread_id) {
                          setTab('chat');
                          void openThread(Number(c.thread_id));
                        }
                      }}
                    >
                      <strong>{c.subject}</strong>
                      <span className="subtext">
                        {c.counterparty_name} · {CASE_STATUS_RU[c.status] || c.status}
                        {c.queue_id ? ` · ${c.queue_id}` : ''}
                        {c.assigned_name ? ` · ${c.assigned_name}` : ''}
                        {c.sla_response_overdue || c.sla_resolve_overdue ? ' · SLA!' : ''}
                      </span>
                    </button>
                  ))}
                  {openCases.length === 0 && <div className="muted" style={{ padding: 12 }}>{tr('Нет открытых обращений', 'No open cases')}</div>}
                </div>
              </section>
              <section className="crm-desk-panel">
                <header><strong>{tr('Последние диалоги', 'Recent threads')}</strong></header>
                <div className="crm-list">
                  {threads.slice(0, 40).map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      className="crm-list-item"
                      onClick={() => {
                        setTab('chat');
                        void openThread(t.id);
                      }}
                    >
                      <strong>{t.subject}</strong>
                      <span className="subtext">{t.counterparty_name} · {t.status}</span>
                      {t.last_body && <span className="crm-preview">{t.last_body}</span>}
                    </button>
                  ))}
                  {threads.length === 0 && <div className="muted" style={{ padding: 12 }}>{tr('Нет диалогов', 'No threads')}</div>}
                </div>
              </section>
            </div>
          </div>
        )}

        {tab === 'pipeline' && (
          <div className="crm-pipeline">
            <div className="page-header" style={{ marginBottom: 12 }}>
              <div>
                <div className="section-label">CRM</div>
                <h1>{tr('Воронка заказов', 'Order pipeline')}</h1>
                <p>{tr('Заказы покупателей из контура «Компания» — без отдельного справочника лиц.', 'Customer orders from Company scope — no separate party directory.')}</p>
              </div>
            </div>
            <div className="crm-pipeline-board">
              {PIPELINE_COLS.map((col) => (
                <section key={col.id} className="crm-pipeline-col">
                  <header>
                    <strong>{col.label}</strong>
                    <span className="table-caption">{byStatus[col.id]?.length || 0}</span>
                  </header>
                  <div className="crm-pipeline-cards">
                    {(byStatus[col.id] || []).map((row) => (
                      <article key={row.id} className="crm-pipeline-card">
                        <div className="crm-pipeline-card-title">{row.order_no || `#${row.id}`}</div>
                        <div className="subtext">
                          <button
                            type="button"
                            className="linkish"
                            onClick={() => {
                              if (row.counterparty_id) {
                                setSelectedId(Number(row.counterparty_id));
                                setTab('clients');
                              }
                            }}
                          >
                            {row.counterparty_name || tr('Без контрагента', 'No counterparty')}
                          </button>
                        </div>
                        <div className="crm-pipeline-card-meta">
                          <span>{Number(row.total_amount || 0).toLocaleString('ru-RU')}</span>
                          <span>{row.direction_name || '—'}</span>
                        </div>
                        <div className="crm-pipeline-card-actions">
                          {PIPELINE_COLS.filter((c) => c.id !== col.id).slice(0, 3).map((c) => (
                            <button
                              key={c.id}
                              type="button"
                              className="btn btn-secondary"
                              disabled={busy}
                              onClick={() => void moveStatus(row, c.id)}
                            >
                              → {c.label}
                            </button>
                          ))}
                        </div>
                      </article>
                    ))}
                    {(byStatus[col.id] || []).length === 0 && (
                      <div className="muted" style={{ padding: 8, fontSize: 13 }}>{tr('Пусто', 'Empty')}</div>
                    )}
                  </div>
                </section>
              ))}
            </div>
          </div>
        )}

        {tab === 'clients' && (
          <div className="crm-clients">
            <div className="page-header" style={{ marginBottom: 12 }}>
              <div>
                <div className="section-label">CRM</div>
                <h1>{tr('Карточки контрагентов', 'Counterparty cards')}</h1>
                <p>
                  {tr('Один объект ERP — роли через связи: поставщик товаров, сотрудник, учётная запись Метрика:Клиент.', 'One ERP object — roles via links: supplier, employee, Metrika:Client account.')}
                </p>
              </div>
            </div>
            <div className="crm-split">
              <aside className="crm-list-pane">
                <input
                  className="crm-search"
                  placeholder={tr('Поиск…', 'Search…')}
                  value={clientQ}
                  onChange={(e) => setClientQ(e.target.value)}
                />
                <div className="crm-list">
                  {clients.map((row) => (
                    <button
                      key={row.id}
                      type="button"
                      className={`crm-list-item ${selectedId === row.id ? 'is-active' : ''}`}
                      onClick={() => setSelectedId(row.id)}
                    >
                      <strong>{row.name}</strong>
                      <span className="subtext">
                        {KIND_RU[row.kind] || row.kind}
                        {row.has_portal ? tr(' · Клиент', ' · Client') : ''}
                        {row.supplier_id ? tr(' · Поставщик', ' · Supplier') : ''}
                        {row.employee_id ? tr(' · Сотрудник', ' · Employee') : ''}
                      </span>
                    </button>
                  ))}
                  {clients.length === 0 && <div className="muted" style={{ padding: 12 }}>{tr('Нет записей', 'No records')}</div>}
                </div>
              </aside>
              <section className="crm-card-pane">
                {!card ? (
                  <div className="muted" style={{ padding: 24 }}>{tr('Выберите контрагента слева', 'Select a counterparty on the left')}</div>
                ) : (
                  <div className="crm-card">
                    <header className="crm-card-head">
                      <div>
                        <h2>{card.name}</h2>
                        <p className="subtext">
                          {KIND_RU[card.kind] || card.kind}
                          {card.inn ? ` · ${tr('ИНН', 'TIN')} ${card.inn}` : ''}
                        </p>
                      </div>
                      <div className="crm-card-actions">
                        <button
                          type="button"
                          className="btn btn-primary"
                          onClick={() => {
                            setTab('chat');
                            void loadThreads(selectedId);
                          }}
                        >
                          {tr('К чату', 'Open chat')}
                        </button>
                        <button type="button" className="btn btn-secondary" disabled={busy} onClick={() => void startThread()}>
                          {tr('Новый диалог', 'New thread')}
                        </button>
                      </div>
                    </header>
                    <div className="crm-card-grid">
                      <div>
                        <div className="section-label">{tr('Контакты', 'Contacts')}</div>
                        <p>{card.contact_person || '—'}</p>
                        <p>{card.phone || '—'}</p>
                        <p>{card.email || '—'}</p>
                        <p>{card.address || '—'}</p>
                      </div>
                      <div>
                        <div className="section-label">{tr('Связи метаданных', 'Metadata links')}</div>
                        <p>{tr('Поставщик:', 'Supplier:')} {card.supplier_name || (card.supplier_id ? `#${card.supplier_id}` : '—')}</p>
                        <p>{tr('Сотрудник:', 'Employee:')} {card.employee_name || (card.employee_id ? `#${card.employee_id}` : '—')}</p>
                        <p>{tr('Метрика:Клиент:', 'Metrika:Client:')} {card.portal_user_id ? `user #${card.portal_user_id}` : tr('не привязан', 'not linked')}</p>
                        <button
                          type="button"
                          className="btn btn-secondary"
                          style={{ marginTop: 8 }}
                          disabled={busy}
                          onClick={() => { setTab('remote'); void loadRemote(); }}
                        >
                          {tr('Токен / RemoteHttp', 'Token / RemoteHttp')}
                        </button>
                      </div>
                    </div>
                    <div className="crm-card-sections">
                      <div>
                        <div className="section-label">{tr('Заказы', 'Orders')} ({card.sales?.length || 0})</div>
                        <ul className="crm-mini-list">
                          {(card.sales || []).slice(0, 8).map((s: any) => (
                            <li key={s.id}>{s.order_no || s.id} · {s.status}</li>
                          ))}
                          {!card.sales?.length && <li className="muted">{tr('Нет', 'None')}</li>}
                        </ul>
                      </div>
                      <div>
                        <div className="section-label">{tr('Закупки', 'Purchases')} ({card.purchase_orders?.length || 0})</div>
                        <ul className="crm-mini-list">
                          {(card.purchase_orders || []).slice(0, 8).map((p: any) => (
                            <li key={p.id}>{p.order_no || p.id} · {p.status}</li>
                          ))}
                          {!card.purchase_orders?.length && <li className="muted">{tr('Нет', 'None')}</li>}
                        </ul>
                      </div>
                      <div>
                        <div className="section-label">{tr('Поставки', 'Shipments')} ({card.shipments?.length || 0})</div>
                        <ul className="crm-mini-list">
                          {(card.shipments || []).slice(0, 8).map((s: any) => (
                            <li key={s.id}>{s.order_no} · {s.status}{s.note ? ` · ${s.note}` : ''}</li>
                          ))}
                          {!card.shipments?.length && <li className="muted">{tr('Нет', 'None')}</li>}
                        </ul>
                      </div>
                      <div>
                        <div className="section-label">{tr('Диалоги', 'Threads')} ({card.threads?.length || 0})</div>
                        <ul className="crm-mini-list">
                          {(card.threads || []).slice(0, 8).map((t: any) => (
                            <li key={t.id}>
                              <button type="button" className="linkish" onClick={() => { setActiveThreadId(t.id); setTab('chat'); void openThread(t.id); }}>
                                {t.subject}
                              </button>
                              <span className="muted"> · {t.status}</span>
                            </li>
                          ))}
                          {!card.threads?.length && <li className="muted">{tr('Нет', 'None')}</li>}
                        </ul>
                      </div>
                    </div>
                    <div style={{ marginTop: 16 }}>
                      <CompanyUnfPage
                        refreshToken={refreshToken}
                        onNotice={setNotice}
                        onChanged={() => { setRefreshToken((n) => n + 1); if (selectedId) void loadCard(selectedId); }}
                        initialTab="counterparties"
                        embedded
                      />
                    </div>
                  </div>
                )}
              </section>
            </div>
          </div>
        )}

        {tab === 'chat' && (
          <div className="crm-chat crm-chat-workspace">
            <div className={`crm-tri ${contextCollapsed ? 'is-context-collapsed' : ''}`}>
              <aside className="crm-list-pane">
                <div className="crm-chat-new">
                  <div className="crm-filter-row">
                    <button type="button" className={`btn ${threadFilter === 'open' ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setThreadFilter('open')}>{tr('Открытые', 'Open')}</button>
                    <button type="button" className={`btn ${threadFilter === 'all' ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setThreadFilter('all')}>{tr('Все', 'All')}</button>
                    <button type="button" className={`btn ${threadFilter === 'mine' ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setThreadFilter('mine')}>{tr('Мои', 'Mine')}</button>
                  </div>
                  <select
                    value={selectedId || ''}
                    onChange={(e) => setSelectedId(e.target.value ? Number(e.target.value) : null)}
                  >
                    <option value="">{tr('Все контрагенты…', 'All counterparties…')}</option>
                    {clients.map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                  <input
                    placeholder={tr('Тема диалога', 'Thread subject')}
                    value={newSubject}
                    onChange={(e) => setNewSubject(e.target.value)}
                  />
                  <button type="button" className="btn btn-primary" disabled={busy || !selectedId} onClick={() => void startThread()}>
                    {tr('Новый диалог', 'New thread')}
                  </button>
                </div>
                <div className="crm-list">
                  {threads.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      className={`crm-list-item ${activeThreadId === t.id ? 'is-active' : ''}`}
                      onClick={() => void openThread(t.id)}
                    >
                      <strong>{t.subject}</strong>
                      <span className="subtext">{t.counterparty_name} · {t.status}</span>
                      {t.last_body && <span className="crm-preview">{t.last_body}</span>}
                    </button>
                  ))}
                  {threads.length === 0 && <div className="muted" style={{ padding: 12 }}>{tr('Нет диалогов', 'No threads')}</div>}
                </div>
              </aside>

              <section className="crm-chat-pane">
                {!thread ? (
                  <div className="muted" style={{ padding: 24 }}>{tr('Выберите или создайте диалог', 'Select or create a thread')}</div>
                ) : (
                  <>
                    <header className="crm-chat-head">
                      <div>
                        <strong>{thread.subject}</strong>
                        <div className="subtext">
                          {thread.counterparty_name} · {thread.status}
                          {thread.case ? ` · ${tr('обращение', 'case')} #${thread.case.id} (${CASE_STATUS_RU[thread.case.status] || thread.case.status})` : ''}
                        </div>
                      </div>
                      <div className="crm-card-actions">
                        {thread.status !== 'closed' && (
                          <button type="button" className="btn btn-secondary" onClick={() => void (window as any).api.setCrmThreadStatus?.(thread.id, 'closed').then((t: any) => { setThread(t); void loadThreads(selectedId); })}>
                            {tr('Закрыть', 'Close')}
                          </button>
                        )}
                        {thread.status === 'closed' && (
                          <button type="button" className="btn btn-secondary" onClick={() => void (window as any).api.setCrmThreadStatus?.(thread.id, 'open').then((t: any) => { setThread(t); void loadThreads(selectedId); })}>
                            {tr('Открыть снова', 'Reopen')}
                          </button>
                        )}
                      </div>
                    </header>
                    <div className="crm-messages">
                      {(thread.messages || []).map((m: any) => (
                        <div key={m.id} className={`crm-msg crm-msg-${m.author_kind}${m.is_internal ? ' is-internal' : ''}`}>
                          <div className="crm-msg-meta">
                            <strong>{m.author_name || m.author_kind}{m.is_internal ? tr(' · внутр.', ' · internal') : ''}</strong>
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
                        value={chatBody}
                        onChange={(e) => setChatBody(e.target.value)}
                        placeholder={tr('Ответ оператора…', 'Operator reply…')}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
                            e.preventDefault();
                            void sendMessage();
                          }
                        }}
                      />
                      <div className="crm-compose-actions">
                        <button type="button" className="btn btn-primary" disabled={busy || !chatBody.trim()} onClick={() => void sendMessage()}>
                          {tr('Ответить', 'Reply')}
                        </button>
                        <button type="button" className="btn btn-secondary" disabled={busy} onClick={() => void attachToThread()}>
                          {tr('Вложение', 'Attachment')}
                        </button>
                        <span className="muted" style={{ fontSize: 12 }}>Ctrl+Enter</span>
                      </div>
                    </div>
                  </>
                )}
              </section>

              {renderContextPane()}
            </div>
          </div>
        )}

        {tab === 'modes' && (
          <div className="crm-modes">
            <div className="page-header" style={{ marginBottom: 12 }}>
              <div>
                <div className="section-label">CRM</div>
                <h1>{tr('Режимы операторов', 'Operator modes')}</h1>
                <p>{tr('Доступность сотрудника (на линии / перерыв) — отдельно от статуса обращения.', 'Staff availability (available / break) — separate from case status.')}</p>
              </div>
            </div>
            <div className="crm-mode-current">
              <span>{tr('Ваш режим:', 'Your mode:')}</span>
              <strong>{opMode?.label || '—'}</strong>
              <div className="crm-mode-buttons">
                {(modeMeta.length ? modeMeta : DEFAULT_OP_MODES).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    className={`btn ${opMode?.mode === m.id ? 'btn-primary' : 'btn-secondary'}`}
                    onClick={() => void changeMode(m.id)}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </div>
            <table className="data-table" style={{ marginTop: 16 }}>
              <thead>
                <tr>
                  <th>{tr('Пользователь', 'User')}</th>
                  <th>{tr('Режим', 'Mode')}</th>
                  <th>{tr('С', 'Since')}</th>
                  <th>{tr('Заметка', 'Note')}</th>
                </tr>
              </thead>
              <tbody>
                {allModes.map((row) => (
                  <tr key={row.user_id}>
                    <td>#{row.user_id}</td>
                    <td>{modeMeta.find((m) => m.id === row.mode)?.label || row.mode}</td>
                    <td>{row.since || '—'}</td>
                    <td>{row.note || '—'}</td>
                  </tr>
                ))}
                {allModes.length === 0 && (
                  <tr><td colSpan={4} className="muted">{tr('Пока никто не отмечался', 'No one checked in yet')}</td></tr>
                )}
              </tbody>
            </table>
          </div>
        )}

        {tab === 'contracts' && (
          <CompanyUnfPage
            refreshToken={refreshToken}
            onNotice={setNotice}
            onChanged={() => setRefreshToken((n) => n + 1)}
            initialTab="contracts"
            embedded
          />
        )}
        {tab === 'sales' && (
          <CompanyUnfPage
            refreshToken={refreshToken}
            onNotice={setNotice}
            onChanged={() => setRefreshToken((n) => n + 1)}
            initialTab="sales"
            embedded
          />
        )}
        {tab === 'org' && (
          <div style={{ padding: '8px 4px 24px' }}>
            <div className="page-header">
              <div>
                <div className="section-label">{tr('Организация', 'Organization')}</div>
                <h1>{tr('Справочники (орг. сторона)', 'Directories (org side)')}</h1>
                <p>{tr('Виды цен и направления — те же объекты, что в разделе «Компания» основного окна.', 'Price types and directions — same objects as Company in the main window.')}</p>
              </div>
            </div>
            <CompanyUnfPage
              refreshToken={refreshToken}
              onNotice={setNotice}
              onChanged={() => setRefreshToken((n) => n + 1)}
              initialTab="prices"
              embedded
            />
          </div>
        )}

        {tab === 'remote' && (
          <div style={{ padding: '8px 4px 24px', maxWidth: 820 }}>
            <div className="page-header" style={{ marginBottom: 16 }}>
              <div>
                <div className="section-label">{tr('Метрика:Клиент', 'Metrika:Client')}</div>
                <h1>RemoteHttp</h1>
                <p>
                  {tr('HTTP-мост для клиента на другом устройстве. SQLite не шарится — только Bearer portal-токен.', 'HTTP bridge for a client on another device. SQLite is not shared — Bearer portal token only.')}
                </p>
              </div>
            </div>
            <div className="crm-card-grid" style={{ marginBottom: 20 }}>
              <div>
                <div className="section-label">{tr('Статус моста', 'Bridge status')}</div>
                <p>{remoteStatus?.listening ? tr('Слушает', 'Listening') : tr('Выключен', 'Off')}</p>
                <p className="muted" style={{ fontSize: 13 }}>{remoteStatus?.note}</p>
                {(remoteStatus?.urls || []).map((u: string) => (
                  <p key={u} style={{ fontFamily: 'ui-monospace, monospace', fontSize: 13 }}>{u}</p>
                ))}
              </div>
              <div>
                <div className="section-label">{tr('Порт', 'Port')}</div>
                <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                  <input
                    style={{ width: 100 }}
                    value={remotePort}
                    onChange={(e) => setRemotePort(e.target.value)}
                    inputMode="numeric"
                  />
                  <button type="button" className="btn btn-secondary" disabled={busy} onClick={() => void saveRemotePort()}>
                    {tr('Сохранить', 'Save')}
                  </button>
                  {!remoteStatus?.listening ? (
                    <button type="button" className="btn btn-primary" disabled={busy} onClick={() => void startRemote()}>
                      {tr('Запустить', 'Start')}
                    </button>
                  ) : (
                    <button type="button" className="btn btn-secondary" disabled={busy} onClick={() => void stopRemote()}>
                      {tr('Остановить', 'Stop')}
                    </button>
                  )}
                  <button type="button" className="btn btn-secondary" onClick={() => void loadRemote()}>{tr('Обновить', 'Refresh')}</button>
                </div>
              </div>
            </div>

            <div className="page-header" style={{ marginBottom: 12 }}>
              <div>
                <div className="section-label">{tr('Portal-токены', 'Portal tokens')}</div>
                <h2 style={{ fontSize: 18, margin: 0 }}>{tr('Выдача доступа клиенту', 'Issue client access')}</h2>
              </div>
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 12, alignItems: 'center' }}>
              <select
                value={selectedId || ''}
                onChange={(e) => setSelectedId(e.target.value ? Number(e.target.value) : null)}
              >
                <option value="">{tr('Контрагент…', 'Counterparty…')}</option>
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
              <input
                placeholder={tr('Метка токена', 'Token label')}
                value={tokenLabel}
                onChange={(e) => setTokenLabel(e.target.value)}
                style={{ minWidth: 160 }}
              />
              <button type="button" className="btn btn-primary" disabled={busy || !selectedId} onClick={() => void issueToken()}>
                {tr('Выдать токен', 'Issue token')}
              </button>
            </div>
            {issuedToken && (
              <div className="notice-bar" role="status" style={{ marginBottom: 12 }}>
                {tr('Новый токен (сохраните сейчас):', 'New token (save now):')} <code style={{ userSelect: 'all' }}>{issuedToken}</code>
              </div>
            )}
            <table className="data-table">
              <thead>
                <tr>
                  <th>{tr('Префикс', 'Prefix')}</th>
                  <th>{tr('Контрагент', 'Counterparty')}</th>
                  <th>{tr('Метка', 'Label')}</th>
                  <th>{tr('Создан', 'Created')}</th>
                  <th>{tr('Статус', 'Status')}</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {portalTokens.map((t) => (
                  <tr key={t.id}>
                    <td><code>{t.token_prefix}</code></td>
                    <td>{t.counterparty_name}</td>
                    <td>{t.label || '—'}</td>
                    <td>{t.created_at}</td>
                    <td>{t.revoked_at ? tr('отозван', 'revoked') : tr('активен', 'active')}</td>
                    <td>
                      {!t.revoked_at && (
                        <button type="button" className="btn btn-secondary" disabled={busy} onClick={() => void revokeToken(t.id)}>
                          {tr('Отозвать', 'Revoke')}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
                {!portalTokens.length && (
                  <tr><td colSpan={6} className="muted">{tr('Нет токенов', 'No tokens')}</td></tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </main>
    </div>
  );
}
