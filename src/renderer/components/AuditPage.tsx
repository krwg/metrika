import { useCallback, useEffect, useMemo, useState } from 'react';
import { useI18n } from '../i18n';
import FloatingWidget from './FloatingWidget';
import ThemedSelect from './ThemedSelect';
import DateField from './DateField';
import {
  actionLabelFromCatalog,
  entityLabel as catalogEntityLabel,
  hintForError,
  resolveErrorEntry,
  titleForError,
  ERROR_CATALOG_SIZE,
} from '../../shared/errorCatalog';

type TrFn = (ru: string, en: string) => string;

function buildActionLabels(tr: TrFn): Record<string, string> {
  return {
    'session.open': tr('Вход', 'Sign in'),
    'session.close': tr('Выход', 'Sign out'),
    'item.create': tr('Товар создан', 'Item created'),
    'item.update': tr('Товар изменён', 'Item updated'),
    'item.delete': tr('Товар удалён', 'Item deleted'),
    'unit.update': tr('Единица изменена', 'Unit updated'),
    'category.update': tr('Категория изменена', 'Category updated'),
    'location.update': tr('Адрес изменён', 'Location updated'),
    'supplier.update': tr('Поставщик изменён', 'Supplier updated'),
    'purchase.create': tr('Заказ создан', 'Order created'),
    'purchase.update': tr('Заказ изменён', 'Order updated'),
    'purchase.delete': tr('Заказ удалён', 'Order deleted'),
    'purchase.status': tr('Статус заказа', 'Order status'),
    'purchase.receive': tr('Приёмка PO', 'PO receipt'),
    'purchase.unreceive': tr('Отмена приёмки', 'Receipt cancelled'),
    'inventory.accept': tr('Ревизия принята', 'Stocktake accepted'),
    'settings.set': tr('Настройка изменена', 'Setting changed'),
    'ui.notify': tr('Уведомление', 'Notice'),
    'ui.warn': tr('Предупреждение UI', 'UI warning'),
    'ui.error': tr('Ошибка UI', 'UI error'),
    'ui.procedure': tr('Процедура', 'Procedure'),
    'ui.print': tr('Печать', 'Print'),
    'scanner.ports': tr('Порты сканера', 'Scanner ports'),
    'app.info': tr('Сообщение', 'Message'),
    'user.create': tr('Пользователь создан', 'User created'),
    'user.update': tr('Пользователь изменён', 'User updated'),
    'user.delete': tr('Пользователь удалён', 'User deleted'),
    'group.create': tr('Группа создана', 'Group created'),
    'group.update': tr('Группа изменена', 'Group updated'),
    'group.delete': tr('Группа удалена', 'Group deleted'),
    'backup.create': tr('Резервная копия', 'Backup'),
    'backup.restore': tr('Восстановление БД', 'Database restore'),
    'backup.auto': tr('Автокопия', 'Auto backup'),
    'backup.exportOrg': tr('Экспорт организации', 'Organization export'),
    'app.error': tr('Ошибка приложения', 'Application error'),
    'app.warn': tr('Предупреждение', 'Warning'),
    'counterparty.create': tr('Контрагент создан', 'Counterparty created'),
    'counterparty.update': tr('Контрагент изменён', 'Counterparty updated'),
    'counterparty.hide': tr('Контрагент скрыт', 'Counterparty hidden'),
    'counterparty.purge': tr('Контрагент удалён', 'Counterparty removed'),
    'counterparty.delete': tr('Контрагент удалён', 'Counterparty removed'),
    'db.healLedgerDrift': tr('Выравнивание учёта (качество)', 'Ledger alignment (quality)'),
    'db.rebuildInventory': tr('Пересчёт остатков из журнала', 'Rebuild stock from journal'),
    'db.diagnose': tr('Диагностика базы', 'Database diagnostics'),
  };
}

function buildEntityLabels(tr: TrFn): Record<string, string> {
  return {
    item: tr('Товар', 'Item'),
    unit: tr('Единица', 'Unit'),
    category: tr('Категория', 'Category'),
    location: tr('Адрес', 'Location'),
    supplier: tr('Поставщик', 'Supplier'),
    purchase_order: tr('Заказ', 'Order'),
    user: tr('Пользователь', 'User'),
    session: tr('Сессия', 'Session'),
    counterparty: tr('Контрагент', 'Counterparty'),
    settings: tr('Настройки', 'Settings'),
    stock: tr('Склад', 'Stock'),
    scanner: tr('Сканер', 'Scanner'),
    db: tr('База', 'Database'),
    acl: tr('Права', 'ACL'),
    print: tr('Печать', 'Print'),
    backup: tr('Резерв', 'Backup'),
    ui: tr('Интерфейс', 'UI'),
    app: tr('Приложение', 'Application'),
    document: tr('Документ', 'Document'),
    project: tr('Проект', 'Project'),
    tsd: tr('ТСД', 'Handheld'),
    update: tr('Обновление', 'Update'),
  };
}

function resolveActionTitle(
  action: string,
  detail: string,
  labels: Record<string, string>,
  locale: 'ru' | 'en',
) {
  const fromCatalog = actionLabelFromCatalog(action, locale);
  if (fromCatalog) return fromCatalog;
  const resolved = resolveErrorEntry(detail, action);
  if (resolved) return titleForError(resolved, locale);
  return labels[action] || action;
}

type FieldDiff = {
  id?: number;
  field?: string;
  field_label?: string;
  old_value?: string | null;
  new_value?: string | null;
  user_name?: string | null;
  created_at?: string;
};

type Props = {
  refreshToken: number;
  onNotice: (message: string) => void;
};

function isErrorAction(action: string) {
  return action === 'app.error'
    || action === 'app.warn'
    || action === 'ui.error'
    || action === 'ui.warn'
    || /\.(error|warn)$/i.test(action);
}

function isStockAction(action: string) {
  return /^stock\./i.test(String(action || ''));
}

function actionKind(action: string): 'session' | 'settings' | 'error' | 'notify' | 'catalog' | 'admin' | 'other' {
  const a = String(action || '');
  if (a.startsWith('session.')) return 'session';
  if (a.startsWith('settings.') || a === 'scanner.ports') return 'settings';
  if (isErrorAction(a)) return 'error';
  if (a.startsWith('ui.') || a === 'app.info') return 'notify';
  if (/^(item|unit|category|location|supplier|counterparty)\./.test(a)) return 'catalog';
  if (/^(user|group|backup|db|edo|automation)\./.test(a)) return 'admin';
  return 'other';
}

function pluralFields(tr: TrFn, n: number) {
  if (n === 1) return tr('поле', 'field');
  const mod10 = n % 10;
  const mod100 = n % 100;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 10 || mod100 >= 20)) return tr('поля', 'fields');
  return tr('полей', 'fields');
}

function humanizeDetail(tr: TrFn, action: string, detail: string, row: any): string {
  const d = String(detail || '').trim();
  if (!d) return '—';
  if (/^(\u0412\u043e\u0448\u0451\u043b|\u0412\u044b\u0448\u0435\u043b|\u0418\u0437\u043c\u0435\u043d\u0451\u043d|\u0418\u0437\u043c\u0435\u043d\u0435\u043d\u0430|\u0418\u0437\u043c\u0435\u043d\u0435\u043d\u044b|\u0421\u043e\u0437\u0434\u0430\u043d|\u0421\u043e\u0437\u0434\u0430\u043d\u0430|\u0423\u0434\u0430\u043b\u0451\u043d|\u0423\u0434\u0430\u043b\u0435\u043d\u0430)\b/i.test(d)) return d;
  if (d.includes('→') || d.includes('» → «')) return d;

  if (action === 'session.open') {
    const m = d.match(/^\u0412\u0445\u043e\u0434:\s*(.+?)\s*·\s*(.+)$/i);
    if (m) {
      const org = m[1].trim();
      const who = m[2].trim();
      return tr(`Вошёл ${who} в организацию «${org}»`, `Signed in as ${who} to organization «${org}»`);
    }
    if (/^\u0412\u0445\u043e\u0434:/i.test(d)) {
      const rest = d.replace(/^\u0412\u0445\u043e\u0434:\s*/i, '').trim();
      return tr(`Вошёл ${rest}`, `Signed in: ${rest}`);
    }
  }
  if (action === 'session.close') {
    const who = row.user_name || row.user_login || tr('пользователь', 'user');
    if (/^\u0412\u044b\u0445\u043e\u0434/i.test(d)) return tr(`Вышел ${who}`, `Signed out: ${who}`);
  }

  if (action === 'user.update') {
    if (d.includes('·') && !d.includes('→')) {
      const parts = d.split('·').map((s) => s.trim()).filter(Boolean);
      const name = parts[0] || '—';
      return tr(`Пользователь ${name}`, `User ${name}`);
    }
  }

  if (action === 'item.update' || action === 'category.update' || action === 'supplier.update'
    || action === 'location.update' || action === 'unit.update' || action === 'purchase.update') {
    const m = d.match(/^(.+?)\s*·\s*\u043f\u043e\u043b\u0435\u0439:\s*(\d+)\s*$/i);
    if (m) {
      const cnt = Number(m[2]) || 0;
      const pf = pluralFields(tr, cnt);
      return tr(`${m[1].trim()} · ${m[2]} ${pf}`, `${m[1].trim()} · ${m[2]} ${pf}`);
    }
    const bare = d.match(/^\u043f\u043e\u043b\u0435\u0439:\s*(\d+)\s*$/i);
    if (bare) {
      const cnt = Number(bare[1]) || 0;
      return tr(`${bare[1]} ${pluralFields(tr, cnt)}`, `${bare[1]} ${pluralFields(tr, cnt)}`);
    }
  }

  if (d.includes('→') && d.length > 80) {
    const n = (d.match(/→/g) || []).length;
    const head = d.split(':')[0]?.trim();
    const changes = tr('Изменения', 'Changes');
    const pf = pluralFields(tr, n);
    return n > 1 ? tr(`${head || changes} — ${n} ${pf}`, `${head || changes} — ${n} ${pf}`) : d.slice(0, 72);
  }

  return d.length > 100 ? d.slice(0, 96) : d;
}

function parseDetailFieldLines(detail: string): FieldDiff[] {
  const text = String(detail || '');
  if (!text.includes('→')) return [];

  const body = text.includes(': ') ? text.slice(text.indexOf(': ') + 2) : text;
  const chunks = body.split(/\s*;\s*/).map((s) => s.trim()).filter(Boolean);
  const out: FieldDiff[] = [];
  for (const chunk of chunks) {
    const m = chunk.match(/^(.+?):\s*«(.*?)»\s*→\s*«(.*?)»\s*$/);
    if (m) {
      out.push({ field_label: m[1].trim(), old_value: m[2], new_value: m[3] });
    }
  }
  return out;
}

function pickFieldDiffsForEvent(all: FieldDiff[], eventAt: string | undefined, detail: string): FieldDiff[] {
  if (!all.length) return [];
  const eventTime = eventAt ? new Date(eventAt).getTime() : NaN;
  if (!Number.isFinite(eventTime)) return all.slice(0, 20);

  const near = all.filter((row) => {
    const t = row.created_at ? new Date(row.created_at).getTime() : NaN;
    return Number.isFinite(t) && Math.abs(t - eventTime) <= 8000;
  });
  if (near.length) return near;

  const countMatch = String(detail || '').match(/\u043f\u043e\u043b\u0435\u0439:\s*(\d+)/i);
  const want = countMatch ? Math.max(1, Number(countMatch[1]) || 0) : 0;
  if (want > 0) {
    return [...all]
      .sort((a, b) => {
        const ta = a.created_at ? new Date(a.created_at).getTime() : 0;
        const tb = b.created_at ? new Date(b.created_at).getTime() : 0;
        return Math.abs(ta - eventTime) - Math.abs(tb - eventTime);
      })
      .slice(0, want);
  }

  const minute = all.filter((row) => {
    const t = row.created_at ? new Date(row.created_at).getTime() : NaN;
    return Number.isFinite(t) && Math.abs(t - eventTime) <= 60_000;
  });
  return minute.slice(0, 24);
}

export default function AuditPage({ refreshToken, onNotice }: Props) {
  const { tr, locale } = useI18n();
  const ACTION_LABELS = useMemo(() => buildActionLabels(tr), [tr]);
  const ENTITY_LABELS = useMemo(() => buildEntityLabels(tr), [tr]);
  const humanize = useCallback(
    (action: string, detail: string, row: any) => humanizeDetail(tr, action, detail, row),
    [tr],
  );
  const dateLocale = locale === 'en' ? 'en-US' : 'ru-RU';
  const [tab, setTab] = useState<'actions' | 'fields'>('actions');
  const [rows, setRows] = useState<any[]>([]);
  const [fieldRows, setFieldRows] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [actionFilter, setActionFilter] = useState('all');
  const [entityFilter, setEntityFilter] = useState('all');
  const [kindFilter, setKindFilter] = useState<'all' | 'session' | 'settings' | 'error' | 'notify' | 'catalog' | 'admin'>('all');
  const [userFilter, setUserFilter] = useState('all');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [selected, setSelected] = useState<any | null>(null);
  const [fieldDiff, setFieldDiff] = useState<FieldDiff[]>([]);
  const [diffLoading, setDiffLoading] = useState(false);

  async function load() {
    try {
      const api = (window as any).api;
      if (typeof api.listAudit !== 'function') {
        setRows([]);
      } else {
        const raw = (await api.listAudit(1200)) || [];
        // Stock movements belong in the warehouse journal, not here.
        setRows(raw.filter((row: any) => !isStockAction(String(row.action || ''))));
      }
      if (typeof api.listEntityHistory === 'function') {
        setFieldRows((await api.listEntityHistory({ limit: 300 })) || []);
      } else {
        setFieldRows([]);
      }
    } catch (e: any) {
      onNotice(e?.message || tr('Не удалось загрузить журнал', 'Could not load audit log'));
      setRows([]);
      setFieldRows([]);
    }
  }

  useEffect(() => { void load(); }, [refreshToken]);

  const actions = useMemo(() => {
    const set = new Set(rows.map((row) => row.action).filter(Boolean));
    return [...set].sort();
  }, [rows]);

  const users = useMemo(() => {
    const map = new Map<string, string>();
    for (const row of rows) {
      const login = String(row.user_login || '').trim();
      const name = String(row.user_name || '').trim();
      const key = login || name;
      if (!key) continue;
      if (!map.has(key)) map.set(key, name && login && name !== login ? `${name} (${login})` : (name || login));
    }
    return [...map.entries()].sort((a, b) => a[1].localeCompare(b[1], locale === 'en' ? 'en' : 'ru'));
  }, [rows, locale]);

  const entities = useMemo(() => {
    const set = new Set(fieldRows.map((row) => row.entity).filter(Boolean));
    return [...set].sort();
  }, [fieldRows]);

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((row) => {
      if (actionFilter !== 'all' && row.action !== actionFilter) return false;
      if (kindFilter !== 'all' && actionKind(String(row.action || '')) !== kindFilter) return false;
      if (userFilter !== 'all') {
        const login = String(row.user_login || '').trim();
        const name = String(row.user_name || '').trim();
        if (login !== userFilter && name !== userFilter) return false;
      }
      if (fromDate || toDate) {
        const created = row.created_at ? new Date(row.created_at) : null;
        if (!created || Number.isNaN(created.getTime())) return false;
        const day = `${created.getFullYear()}-${String(created.getMonth() + 1).padStart(2, '0')}-${String(created.getDate()).padStart(2, '0')}`;
        if (fromDate && day < fromDate) return false;
        if (toDate && day > toDate) return false;
      }
      if (!q) return true;
      const comment = humanize(String(row.action || ''), String(row.detail || ''), row);
      return `${row.action} ${row.user_name || ''} ${row.user_login || ''} ${row.entity || ''} ${row.entity_id || ''} ${row.detail || ''} ${comment}`.toLowerCase().includes(q);
    });
  }, [rows, search, actionFilter, kindFilter, userFilter, fromDate, toDate, humanize]);

  const visibleFields = useMemo(() => {
    const q = search.trim().toLowerCase();
    return fieldRows.filter((row) => {
      if (entityFilter !== 'all' && row.entity !== entityFilter) return false;
      if (!q) return true;
      return `${row.entity} ${row.entity_id} ${row.field} ${row.field_label || ''} ${row.old_value || ''} ${row.new_value || ''} ${row.user_name || ''}`.toLowerCase().includes(q);
    });
  }, [fieldRows, search, entityFilter]);

  async function openEvent(row: any) {
    setSelected(row);
    setFieldDiff([]);
    setDiffLoading(true);
    try {
      const fromDetail = parseDetailFieldLines(String(row.detail || ''));
      const api = (window as any).api;
      const entity = String(row.entity || '');
      const entityId = row.entity_id != null ? Number(row.entity_id) : NaN;
      const canLoadHistory = entity
        && Number.isFinite(entityId)
        && entity !== 'session'
        && typeof api.listEntityHistory === 'function';

      if (canLoadHistory) {
        const all = (await api.listEntityHistory({
          entity,
          entityId,
          limit: 80,
        })) || [];
        const matched = pickFieldDiffsForEvent(all, row.created_at, String(row.detail || ''));
        if (matched.length) {
          setFieldDiff(matched);
        } else if (fromDetail.length) {
          setFieldDiff(fromDetail);
        } else {
          setFieldDiff([]);
        }
      } else if (fromDetail.length) {
        setFieldDiff(fromDetail);
      }
    } catch {
      const fromDetail = parseDetailFieldLines(String(row.detail || ''));
      setFieldDiff(fromDetail);
    } finally {
      setDiffLoading(false);
    }
  }

  const selectedComment = selected
    ? humanize(String(selected.action || ''), String(selected.detail || ''), selected)
    : '';
  const selectedError = selected
    ? resolveErrorEntry(String(selected.detail || ''), String(selected.action || ''))
    : null;

  return (
    <>
      <div className="page-header">
        <div>
          <div className="section-label">{tr('Отладка и контроль', 'Debug and control')}</div>
          <h1>{tr('Журнал действий', 'Action log')}</h1>
          <p>
            {tr(
              `Системный журнал: входы и выходы с логином, уведомления интерфейса, настройки, правки справочников, ошибки (${ERROR_CATALOG_SIZE} типов в каталоге). Движения остатков сюда не пишутся.`,
              `System journal: sign-in/out with login, UI notices, settings, catalog edits, errors (${ERROR_CATALOG_SIZE} catalog types). Stock movements are not recorded here.`,
            )}
          </p>
          <p className="subtext">
            {tr(
              'Приход, расход, перемещение, резерв — в «Журнале склада». Клик по строке открывает карточку события и дифф полей.',
              'Receipt, issue, transfer, reserve — in the Warehouse journal. Click a row for the event card and field diff.',
            )}
          </p>
        </div>
        <div className="table-actions">
          <button type="button" className={`filter-chip ${tab === 'actions' ? 'active' : ''}`} onClick={() => setTab('actions')}>{tr('События', 'Events')}</button>
          <button type="button" className={`filter-chip ${tab === 'fields' ? 'active' : ''}`} onClick={() => setTab('fields')}>{tr('Поля', 'Fields')}</button>
          <button type="button" className="btn btn-secondary" onClick={() => void load()}>{tr('Обновить', 'Refresh')}</button>
        </div>
      </div>

      {tab === 'actions' && (
        <section className="table-wrap">
          <div className="table-header">
            <div><h2>{tr('События', 'Events')}</h2></div>
            <span className="table-caption">{visible.length} {tr('из', 'of')} {rows.length}</span>
          </div>
          <div className="analytics-list-tools compact-filters">
            <input placeholder={tr('Поиск: пользователь, объект, комментарий', 'Search: user, object, comment')} value={search} onChange={(e) => setSearch(e.target.value)} />
            <ThemedSelect
              aria-label={tr('Все действия', 'All actions')}
              value={actionFilter}
              onChange={setActionFilter}
              options={[
                { value: 'all', label: tr('Все действия', 'All actions') },
                ...actions.map((action) => ({ value: action, label: ACTION_LABELS[action] || action })),
              ]}
            />
            <ThemedSelect
              aria-label={tr('Тип события', 'Event type')}
              value={kindFilter}
              onChange={(next) => setKindFilter(next as any)}
              options={[
                { value: 'all', label: tr('Все типы', 'All types') },
                { value: 'session', label: tr('Вход / выход', 'Sign-in / out') },
                { value: 'notify', label: tr('Уведомления', 'Notices') },
                { value: 'error', label: tr('Ошибки и предупреждения', 'Errors and warnings') },
                { value: 'settings', label: tr('Настройки', 'Settings') },
                { value: 'catalog', label: tr('Справочники', 'Catalog') },
                { value: 'admin', label: tr('Админ / backup', 'Admin / backup') },
              ]}
            />
            <ThemedSelect
              aria-label={tr('Пользователь', 'User')}
              value={userFilter}
              onChange={setUserFilter}
              options={[
                { value: 'all', label: tr('Все пользователи', 'All users') },
                ...users.map(([key, label]) => ({ value: key, label })),
              ]}
            />
            <div className="compact-date">
              <DateField label={tr('С', 'From')} value={fromDate} onChange={setFromDate} />
            </div>
            <div className="compact-date">
              <DateField label={tr('По', 'To')} value={toDate} onChange={setToDate} />
            </div>
            {(fromDate || toDate || userFilter !== 'all' || kindFilter !== 'all' || actionFilter !== 'all' || search) && (
              <button
                type="button"
                className="btn btn-text"
                onClick={() => {
                  setSearch('');
                  setActionFilter('all');
                  setKindFilter('all');
                  setUserFilter('all');
                  setFromDate('');
                  setToDate('');
                }}
              >
                {tr('Сбросить фильтры', 'Reset filters')}
              </button>
            )}
          </div>
          <div className="table-scroll">
            <table className="ledger-table">
              <thead>
                <tr>
                  <th>{tr('Дата / время', 'Date / time')}</th>
                  <th>{tr('Действие', 'Action')}</th>
                  <th>{tr('Профиль', 'Profile')}</th>
                  <th>{tr('Комментарий', 'Comment')}</th>
                  <th>{tr('Объект', 'Object')}</th>
                </tr>
              </thead>
              <tbody>
                {visible.length === 0 && (
                  <tr>
                    <td colSpan={5} style={{ textAlign: 'center', color: 'var(--muted)', padding: 28 }}>
                      {tr('Пока нет записей', 'No entries yet')}
                    </td>
                  </tr>
                )}
                {visible.map((row) => {
                  const errorLike = isErrorAction(String(row.action || ''));
                  const detail = String(row.detail || '');
                  const title = resolveActionTitle(String(row.action || ''), detail, ACTION_LABELS, locale);
                  const when = row.created_at ? new Date(row.created_at).toLocaleString(dateLocale) : '—';
                  const profile = row.user_name || row.user_login || tr('Система', 'System');
                  const comment = humanize(String(row.action || ''), detail, row);
                  const resolved = resolveErrorEntry(detail, String(row.action || ''));
                  const entityKey = row.entity || resolved?.entity || '';
                  const entityLabel = entityKey
                    ? `${ENTITY_LABELS[entityKey] || catalogEntityLabel(entityKey, locale) || entityKey}${row.entity_id != null ? ` #${row.entity_id}` : ''}`
                    : '—';
                  return (
                    <tr
                      key={row.id}
                      className={`clickable-row ${errorLike ? 'audit-row-error' : ''} ${selected?.id === row.id ? 'selected' : ''}`}
                      onClick={() => void openEvent(row)}
                    >
                      <td className="mono">{when}</td>
                      <td>
                        <span className={`type-badge ${errorLike ? 'out' : 'in'}`}>{title}</span>
                      </td>
                      <td>
                        {profile}
                        {row.user_login ? <div className="subtext mono">{row.user_login}</div> : null}
                      </td>
                      <td className="audit-comment-cell" title={comment}>{comment}</td>
                      <td className="mono">{entityLabel}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {tab === 'fields' && (
        <section className="table-wrap">
          <div className="table-header">
            <div><h2>{tr('История полей', 'Field history')}</h2></div>
            <span className="table-caption">{visibleFields.length} {tr('из', 'of')} {fieldRows.length}</span>
          </div>
          <div className="analytics-list-tools compact-filters">
            <input placeholder={tr('Поиск по полю, значению, объекту', 'Search by field, value, object')} value={search} onChange={(e) => setSearch(e.target.value)} />
            <select value={entityFilter} onChange={(e) => setEntityFilter(e.target.value)}>
              <option value="all">{tr('Все объекты', 'All objects')}</option>
              {entities.map((entity) => (
                <option key={entity} value={entity}>{ENTITY_LABELS[entity] || entity}</option>
              ))}
            </select>
          </div>
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>{tr('Время', 'Time')}</th>
                  <th>{tr('Объект', 'Object')}</th>
                  <th>{tr('Поле', 'Field')}</th>
                  <th>{tr('Было', 'Was')}</th>
                  <th>{tr('Стало', 'Now')}</th>
                  <th>{tr('Кто', 'Who')}</th>
                </tr>
              </thead>
              <tbody>
                {visibleFields.length === 0 && (
                  <tr><td colSpan={6} style={{ textAlign: 'center', color: 'var(--muted)', padding: 28 }}>{tr('Пока нет изменений полей — отредактируйте товар или категорию', 'No field changes yet — edit an item or category')}</td></tr>
                )}
                {visibleFields.map((row) => (
                  <tr key={row.id}>
                    <td className="mono">{row.created_at ? new Date(row.created_at).toLocaleString(dateLocale) : '—'}</td>
                    <td className="strong">{ENTITY_LABELS[row.entity] || row.entity}<div className="subtext mono">#{row.entity_id}</div></td>
                    <td>{row.field_label || row.field}</td>
                    <td className="mono">{row.old_value ?? '—'}</td>
                    <td className="mono">{row.new_value ?? '—'}</td>
                    <td>{row.user_name || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {selected && (
        <FloatingWidget
          title={resolveActionTitle(String(selected.action || ''), String(selected.detail || ''), ACTION_LABELS, locale) || tr('Событие', 'Event')}
          open
          onClose={() => { setSelected(null); setFieldDiff([]); }}
          width={640}
          zIndex={1780}
        >
          <div className="section-label">{tr('Карточка события', 'Event card')}</div>
          <p className="subtext" style={{ marginTop: 4 }}>
            {selected.created_at ? new Date(selected.created_at).toLocaleString(dateLocale) : '—'}
            {' · '}
            {selected.user_name || selected.user_login || tr('Система', 'System')}
            {selected.user_login ? ` (${selected.user_login})` : ''}
          </p>

          <div className="form-grid" style={{ marginTop: 12 }}>
            <label className="field-wide">{tr('Что произошло', 'What happened')}
              <textarea readOnly rows={4} value={selectedComment} />
            </label>
            {selectedError ? (
              <label className="field-wide">{tr('Пояснение', 'Explanation')}
                <textarea readOnly rows={3} value={hintForError(selectedError, locale)} />
              </label>
            ) : null}
            <label>{tr('Объект', 'Object')}
              <input
                readOnly
                value={(selected.entity || selectedError?.entity)
                  ? `${ENTITY_LABELS[selected.entity || selectedError?.entity || '']
                    || catalogEntityLabel(String(selected.entity || selectedError?.entity || ''), locale)
                    || selected.entity
                    || selectedError?.entity}${selected.entity_id != null ? ` #${selected.entity_id}` : ''}`
                  : '—'}
              />
            </label>
            <label>{tr('Код действия', 'Action code')}
              <input readOnly className="mono" value={selected.action || '—'} />
            </label>
            <label>{tr('Код ошибки', 'Error code')}
              <input readOnly className="mono" value={selectedError?.code || '—'} />
            </label>
          </div>

          <div style={{ marginTop: 16 }}>
            <div className="section-label">{tr('Изменения полей', 'Field changes')}</div>
            {diffLoading ? (
              <p className="subtext" style={{ marginTop: 8 }}>{tr('Загрузка диффа', 'Loading diff')}</p>
            ) : fieldDiff.length === 0 ? (
              <p className="subtext" style={{ marginTop: 8 }}>
                {String(selected.action || '').endsWith('.update')
                  ? tr('Построчный дифф для этой записи не найден (старое событие без истории полей или изменение без смены значений).', 'No line-by-line diff for this entry (old event without field history or change with no value delta).')
                  : tr('Для этого типа события дифф полей не применяется.', 'Field diff does not apply to this event type.')}
              </p>
            ) : (
              <div className="table-scroll" style={{ marginTop: 8, maxHeight: 280 }}>
                <table>
                  <thead>
                    <tr>
                      <th>{tr('Поле', 'Field')}</th>
                      <th>{tr('Было', 'Was')}</th>
                      <th>{tr('Стало', 'Now')}</th>
                      {fieldDiff.some((r) => r.user_name) ? <th>{tr('Кто', 'Who')}</th> : null}
                    </tr>
                  </thead>
                  <tbody>
                    {fieldDiff.map((row, idx) => (
                      <tr key={row.id ?? `${row.field_label}-${idx}`}>
                        <td className="strong">{row.field_label || row.field || '—'}</td>
                        <td className="mono">{row.old_value ?? '—'}</td>
                        <td className="mono">{row.new_value ?? '—'}</td>
                        {fieldDiff.some((r) => r.user_name) ? <td>{row.user_name || '—'}</td> : null}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </FloatingWidget>
      )}
    </>
  );
}
