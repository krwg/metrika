import { useI18n } from '../i18n';
import { useEffect, useState } from 'react';
import FloatingWidget from './FloatingWidget';
import EntityCustomFields, { customValuesFromFields } from './EntityCustomFields';

type TabId = 'counterparties' | 'contracts' | 'sales' | 'prices' | 'directions';

type Props = {
  refreshToken: number;
  onNotice: (msg: string) => void;
  onChanged: () => void;
  initialTab?: TabId;
  
  embedded?: boolean;
  hideTabs?: TabId[];
};

const TABS: { id: TabId; label: string; hint: string }[] = [
  { id: 'counterparties', label: 'Контрагенты', hint: 'Покупатели, поставщики, партнёры' },
  { id: 'contracts', label: 'Договоры', hint: 'Договоры с контрагентами' },
  { id: 'sales', label: 'Заказы покупателей', hint: 'Продажи и отгрузка' },
  { id: 'prices', label: 'Виды цен', hint: 'Прайс-листы номенклатуры' },
  { id: 'directions', label: 'Направления', hint: 'Разделы учёта / аналитика' },
];

const KIND_RU: Record<string, string> = {
  customer: 'Покупатель',
  supplier: 'Поставщик',
  partner: 'Партнёр',
  other: 'Прочий',
};

export default function CompanyUnfPage({ refreshToken, onNotice, onChanged, initialTab, embedded, hideTabs }: Props) {
  const { tr, t, locale } = useI18n();
  const [tab, setTab] = useState<TabId>(initialTab || 'counterparties');
  const [counterparties, setCounterparties] = useState<any[]>([]);
  const [contracts, setContracts] = useState<any[]>([]);
  const [sales, setSales] = useState<any[]>([]);
  const [priceTypes, setPriceTypes] = useState<any[]>([]);
  const [itemPrices, setItemPrices] = useState<any[]>([]);
  const [directions, setDirections] = useState<any[]>([]);
  const [items, setItems] = useState<any[]>([]);
  const [suppliers, setSuppliers] = useState<any[]>([]);
  const [employees, setEmployees] = useState<any[]>([]);
  const [editing, setEditing] = useState<{ kind: TabId; row?: any } | null>(null);
  const [form, setForm] = useState<any>({});
  const [priceTypeFilter, setPriceTypeFilter] = useState<number | ''>('');
  const [error, setError] = useState('');

  async function load() {
    try {
      const [cp, ct, so, pt, dir, sup, emp] = await Promise.all([
        (window as any).api.listCounterparties(),
        (window as any).api.listContracts(),
        (window as any).api.listSalesOrders(),
        (window as any).api.listPriceTypes(),
        (window as any).api.listDirections(true),
        (window as any).api.getSuppliers?.().catch(() => []),
        (window as any).api.listEmployees?.({ activeOnly: true }).catch(() => []),
      ]);
      setCounterparties(cp || []);
      setContracts(ct || []);
      setSales(so || []);
      setPriceTypes(pt || []);
      setDirections(dir || []);
      setSuppliers(sup || []);
      setEmployees(emp || []);
      if (pt?.length && priceTypeFilter === '') setPriceTypeFilter(Number(pt[0].id));
    } catch (e: any) {
      onNotice(e?.message || tr('Не удалось загрузить данные компании', 'Could not загрузить данные компании'));
    }
  }

  useEffect(() => { void load(); }, [refreshToken]);
  useEffect(() => {
    if (initialTab) setTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    if (tab !== 'prices') return;
    const id = priceTypeFilter || undefined;
    (window as any).api.listItemPrices(id || undefined).then((rows: any[]) => setItemPrices(rows || [])).catch(() => setItemPrices([]));
    (window as any).api.getItems?.().then((rows: any[]) => setItems((rows || []).slice(0, 400))).catch(() => {
      (window as any).api.listItems?.().then((rows: any[]) => setItems((rows || []).slice(0, 400))).catch(() => setItems([]));
    });
  }, [tab, priceTypeFilter, refreshToken]);

  function openEdit(kind: TabId, row?: any) {
    setEditing({ kind, row });
    setError('');
    if (kind === 'counterparties') {
      const base = row || {
        name: '', kind: 'customer', inn: '', phone: '', email: '', contact_person: '', address: '', notes: '',
        supplier_id: '', employee_id: '', registry_user_id: '',
      };
      setForm({ ...base, custom_values: customValuesFromFields(row?.custom_values || []) });
      if (row?.id) {
        (window as any).api.getCounterparty?.(row.id).then((full: any) => {
          if (!full) return;
          setForm((prev: any) => ({
            ...prev,
            ...full,
            custom_values: customValuesFromFields(full.custom_values || []),
          }));
        }).catch(() => {  });
      }
    } else if (kind === 'contracts') {
      setForm(row || { number: '', title: '', counterparty_id: counterparties[0]?.id || '', direction_id: '', date_from: '', date_to: '', amount: '', status: 'active', notes: '' });
    } else if (kind === 'sales') {
      setForm(row ? { ...row, lines: row.lines || [{ item_name: '', quantity: 1, price: 0 }] } : {
        order_no: '', counterparty_id: '', direction_id: '', status: 'draft', expected_at: '', comment: '',
        lines: [{ item_name: '', quantity: 1, price: 0 }],
      });
      if (row?.id) {
        (window as any).api.getSalesOrder(row.id).then((full: any) => {
          if (full) setForm({ ...full, lines: full.lines?.length ? full.lines : [{ item_name: '', quantity: 1, price: 0 }] });
        });
      }
    } else if (kind === 'prices') {
      setForm(row || { name: '', is_default: false, is_active: true });
    } else {
      setForm(row || { code: '', name: '', description: '', sort_order: 0, is_active: true });
    }
  }

  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (!editing) return;
    try {
      const { kind } = editing;
      if (kind === 'counterparties') {
        await (window as any).api.saveCounterparty({
          id: editing.row?.id,
          ...form,
          custom_values: form.custom_values || {},
        });
      }
      else if (kind === 'contracts') await (window as any).api.saveContract({ id: editing.row?.id, ...form });
      else if (kind === 'sales') await (window as any).api.saveSalesOrder({ id: editing.row?.id, ...form });
      else if (kind === 'prices') await (window as any).api.savePriceType({ id: editing.row?.id, ...form, is_default: Boolean(form.is_default) });
      else await (window as any).api.saveDirection({ id: editing.row?.id, ...form });
      setEditing(null);
      await load();
      onChanged();
      onNotice(tr('Сохранено', 'Fromохранено'));
    } catch (e: any) {
      setError(e?.message || tr('Ошибка сохранения', 'Save failed'));
    }
  }

  const activeHint = TABS.find((t) => t.id === tab)?.hint || '';
  const visibleTabs = TABS.filter((t) => !(hideTabs || []).includes(t.id));

  return (
    <>
      {!embedded && (
        <div className="page-header">
          <div>
            <div className="section-label">{tr('УНФ · Компания', 'УНФ · Компания')}</div>
            <h1>{tr('Контур компании', 'Контур компании')}</h1>
            <p>
              Орг. сторона CRM в основном клиенте: контрагенты, договоры, заказы, виды цен и направления.
              {tr('Клиентская воронка — в отдельном окне CRM.', 'Клиентская воронка — в отдельном окне CRM.')}
                          </p>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => void (window as any).api.openCrm?.().catch((e: any) => onNotice(e?.message || 'CRM'))}
            >
              {tr('Открыть CRM', 'Open CRM')}
                          </button>
            <button type="button" className="btn btn-primary" onClick={() => openEdit(tab)}>
              {tab === 'sales' ? tr('Новый заказ', 'Новый заказ') : tab === 'prices' ? tr('Новый вид цен', 'Новый вид цен') : tab === 'directions' ? tr('Новое направление', 'Новое направление') : tab === 'contracts' ? tr('Новый договор', 'Новый договор') : tr('Новый контрагент', 'Новый контрагент')}
            </button>
          </div>
        </div>
      )}

      {!embedded && (
        <>
          <div className="ops-tabs" style={{ marginBottom: 16 }}>
            {visibleTabs.map((t) => (
              <button
                key={t.id}
                type="button"
                className={`ops-tab${tab === t.id ? ' active' : ''}`}
                onClick={() => setTab(t.id)}
              >
                {t.label}
              </button>
            ))}
          </div>
          <p className="muted" style={{ marginTop: -8 }}>{activeHint}</p>
        </>
      )}
      {embedded && (
        <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 12 }}>
          <button type="button" className="btn btn-primary" onClick={() => openEdit(tab)}>
            {tab === 'sales' ? tr('Новый заказ', 'Новый заказ') : tab === 'prices' ? tr('Новый вид цен', 'Новый вид цен') : tab === 'directions' ? tr('Новое направление', 'Новое направление') : tab === 'contracts' ? tr('Новый договор', 'Новый договор') : tr('Новый контрагент', 'Новый контрагент')}
          </button>
        </div>
      )}

      {tab === 'counterparties' && (
        <section className="table-wrap">
          <div className="table-scroll">
            <table>
              <thead><tr><th>{tr('Наименование', 'Наименование')}</th><th>{tr('Вид', 'Kind')}</th><th>{tr('ИНН', 'ИНН')}</th><th>{tr('Контакт', 'Контакт')}</th><th>{tr('Телефон', 'Phone')}</th><th></th></tr></thead>
              <tbody>
                {counterparties.map((row) => (
                  <tr key={row.id}>
                    <td><button type="button" className="linkish" onClick={() => openEdit('counterparties', row)}>{row.name}</button></td>
                    <td>{KIND_RU[row.kind] || row.kind}</td>
                    <td>{row.inn || '—'}</td>
                    <td>{row.contact_person || '—'}</td>
                    <td>{row.phone || '—'}</td>
                    <td>
                      <button type="button" className="btn btn-secondary" onClick={() => openEdit('counterparties', row)}>{tr('Изменить', 'Edit')}</button>{' '}
                      <button
                        type="button"
                        className="btn btn-secondary"
                        onClick={() => {
                          if (!window.confirm(tr(`Скрыть «${row.name}» из списка? Карточку можно будет восстановить через БД.`, `Hide «${row.name}» из списка? Карточку можно будет восстановить через БД.`))) return;
                          void (window as any).api.deleteCounterparty(row.id)
                            .then(load)
                            .then(onChanged)
                            .then(() => onNotice(tr('Контрагент скрыт', 'Counterparty скрыт')))
                            .catch((e: any) => onNotice(e?.message || tr('Не удалось скрыть', 'Could not скрыть')));
                        }}
                      >
                        {tr('Скрыть', 'Hide')}
                                              </button>{' '}
                      <button
                        type="button"
                        className="btn btn-secondary"
                        onClick={() => {
                          if (!window.confirm(
                            tr(`Удалить «${row.name}» навсегда?nn`, `Delete «${row.name}» навсегда?nn`)
                            + tr('• Диалоги и обращения CRM по этому контрагенту тоже удалятся.n', '• Диалоги и обращения CRM по этому контрагенту тоже удалятся.n')
                            + tr('• Если есть договоры или заказы покупателя — сначала закройте их.n', '• Если есть договоры или заказы покупателя — сначала закройте их.n')
                            + tr('• «Скрыть» — безопаснее: карточка просто пропадёт из списка.', '• «Hide» — безопаснее: карточка прqtyо пропадёт из списка.'),
                          )) return;
                          void (window as any).api.deleteCounterparty(row.id, { hard: true })
                            .then((result: any) => {
                              const crmBits: string[] = [];
                              if (result?.removed_crm_threads) crmBits.push(tr(`диалогов: ${result.removed_crm_threads}`, `диалогов: ${result.removed_crm_threads}`));
                              if (result?.removed_crm_cases) crmBits.push(tr(`обращений: ${result.removed_crm_cases}`, `обращений: ${result.removed_crm_cases}`));
                              onNotice(
                                crmBits.length
                                  ? tr(`«${row.name}» удалён вместе с CRM (${crmBits.join(', ')})`, `«${row.name}» удалён вместе с CRM (${crmBits.join(', ')})`)
                                  : tr(`«${row.name}» удалён`, `«${row.name}» удалён`),
                              );
                              return load();
                            })
                            .then(onChanged)
                            .catch((e: any) => onNotice(e?.message || tr('Не удалось удалить', 'Could not удалить')));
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
        </section>
      )}

      {tab === 'contracts' && (
        <section className="table-wrap">
          <div className="table-scroll">
            <table>
              <thead><tr><th>{tr('Номер', 'Номер')}</th><th>{tr('Название', 'Name')}</th><th>{tr('Контрагент', 'Counterparty')}</th><th>{tr('Направление', 'Направление')}</th><th>{tr('Сумма', 'Fromумма')}</th><th>{tr('Статус', 'Status')}</th><th></th></tr></thead>
              <tbody>
                {contracts.map((row) => (
                  <tr key={row.id}>
                    <td>{row.number}</td>
                    <td>{row.title || '—'}</td>
                    <td>{row.counterparty_name}</td>
                    <td>{row.direction_name || '—'}</td>
                    <td>{row.amount != null ? row.amount : '—'}</td>
                    <td>{row.status}</td>
                    <td>
                      <button type="button" className="btn btn-secondary" onClick={() => openEdit('contracts', row)}>{tr('Изменить', 'Edit')}</button>{' '}
                      <button
                        type="button"
                        className="btn btn-secondary"
                        onClick={() => {
                          if (!window.confirm(tr(`Удалить договор «${row.number}»?`, `Delete договор «${row.number}»?`))) return;
                          void (window as any).api.deleteContract(row.id).then(load).then(onChanged);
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
        </section>
      )}

      {tab === 'sales' && (
        <section className="table-wrap">
          <div className="table-scroll">
            <table>
              <thead><tr><th>{tr('Номер', 'Номер')}</th><th>{tr('Контрагент', 'Counterparty')}</th><th>{tr('Направление', 'Направление')}</th><th>{tr('Сумма', 'Fromумма')}</th><th>{tr('Статус', 'Status')}</th><th></th></tr></thead>
              <tbody>
                {sales.map((row) => (
                  <tr key={row.id}>
                    <td>{row.order_no}</td>
                    <td>{row.counterparty_name || '—'}</td>
                    <td>{row.direction_name || '—'}</td>
                    <td>{row.total_amount}</td>
                    <td>{row.status}</td>
                    <td>
                      <button type="button" className="btn btn-secondary" onClick={() => openEdit('sales', row)}>{tr('Изменить', 'Edit')}</button>{' '}
                      <button
                        type="button"
                        className="btn btn-secondary"
                        onClick={() => {
                          if (!window.confirm(tr(`Удалить заказ «${row.order_no}»?`, `Delete заказ «${row.order_no}»?`))) return;
                          void (window as any).api.deleteSalesOrder(row.id).then(load).then(onChanged);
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
        </section>
      )}

      {tab === 'prices' && (
        <div className="org-layout">
          <section className="card">
            <h2>{tr('Виды цен', 'Kindы цен')}</h2>
            <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'grid', gap: 8 }}>
              {priceTypes.map((pt) => (
                <li key={pt.id} style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                  <button type="button" className="linkish" onClick={() => setPriceTypeFilter(Number(pt.id))}>
                    {pt.name}{pt.is_default ? tr(' · по умолчанию', ' · по умолчанию') : ''}
                  </button>
                  <span style={{ display: 'flex', gap: 6 }}>
                    <button type="button" className="btn btn-secondary" onClick={() => openEdit('prices', pt)}>{tr('Изменить', 'Edit')}</button>
                    <button
                      type="button"
                      className="btn btn-secondary"
                      onClick={() => {
                        if (!window.confirm(tr(`Удалить вид цен «${pt.name}»?`, `Delete вид цен «${pt.name}»?`))) return;
                        void (window as any).api.deletePriceType(pt.id).then(load).then(onChanged);
                      }}
                    >
                      {tr('Удалить', 'Delete')}
                                          </button>
                  </span>
                </li>
              ))}
            </ul>
          </section>
          <section className="card">
            <h2>{tr('Цены номенклатуры', 'Цены номенклатуры')}</h2>
            <label style={{ display: 'block', marginBottom: 12 }}>
              {tr('Вид цен', 'Kind цен')}
                            <select value={priceTypeFilter} onChange={(e) => setPriceTypeFilter(e.target.value ? Number(e.target.value) : '')}>
                {priceTypes.map((pt) => <option key={pt.id} value={pt.id}>{pt.name}</option>)}
              </select>
            </label>
            <div className="table-scroll">
              <table>
                <thead><tr><th>{tr('Товар', 'Item')}</th><th>{tr('Цена', 'Цена')}</th><th></th></tr></thead>
                <tbody>
                  {(itemPrices.length ? itemPrices : items.slice(0, 30).map((it) => ({ item_id: it.id, item_name: it.name, price: it.price || 0 }))).map((row: any) => (
                    <tr key={`${row.item_id}-${row.price_type_id || priceTypeFilter}`}>
                      <td>{row.item_name}</td>
                      <td>{row.price}</td>
                      <td>
                        <button
                          type="button"
                          className="btn btn-secondary"
                          onClick={() => {
                            const val = window.prompt(tr('Цена:', 'Цена:'), String(row.price ?? 0));
                            if (val == null || !priceTypeFilter) return;
                            void (window as any).api.setItemPrice(row.item_id, priceTypeFilter, Number(val))
                              .then(() => (window as any).api.listItemPrices(priceTypeFilter))
                              .then((r: any[]) => setItemPrices(r || []))
                              .catch((e: any) => onNotice(e?.message || tr('Ошибка', 'Error')));
                          }}
                        >
                          {tr('Задать', 'Задать')}
                                                  </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {tab === 'directions' && (
        <section className="table-wrap">
          <div className="table-scroll">
            <table>
              <thead><tr><th>{tr('Код', 'Код')}</th><th>{tr('Название', 'Name')}</th><th>{tr('Описание', 'Description')}</th><th>{tr('Активно', 'Активно')}</th><th></th></tr></thead>
              <tbody>
                {directions.map((row) => (
                  <tr key={row.id}>
                    <td>{row.code || '—'}</td>
                    <td>{row.name}</td>
                    <td>{row.description || '—'}</td>
                    <td>{row.is_active ? tr('да', 'да') : tr('нет', 'нет')}</td>
                    <td>
                      <button type="button" className="btn btn-secondary" onClick={() => openEdit('directions', row)}>{tr('Изменить', 'Edit')}</button>{' '}
                      <button
                        type="button"
                        className="btn btn-secondary"
                        onClick={() => {
                          if (!window.confirm(tr(`Удалить направление «${row.name}»?`, `Delete направление «${row.name}»?`))) return;
                          void (window as any).api.deleteDirection(row.id).then(load).then(onChanged);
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
        </section>
      )}

      {editing && (
        <FloatingWidget
          title={
            editing.kind === 'counterparties' ? tr('Контрагент', 'Counterparty')
              : editing.kind === 'contracts' ? tr('Договор', 'Договор')
                : editing.kind === 'sales' ? tr('Заказ покупателя', 'Заказ покупателя')
                  : editing.kind === 'prices' ? tr('Вид цен', 'Kind цен')
                    : tr('Направление деятельности', 'Направление деятельнqtyи')
          }
          open
          onClose={() => setEditing(null)}
          width={editing.kind === 'sales' ? 720 : 560}
        >
          <form className="form-grid" onSubmit={save} style={{ padding: '4px 4px 12px' }}>
            {error && <div className="form-error span-2">{error}</div>}

            {editing.kind === 'counterparties' && (
              <>
                <label className="span-2">{tr('Наименование', 'Наименование')}<input value={form.name || ''} onChange={(e) => setForm({ ...form, name: e.target.value })} required /></label>
                <label>{tr('Вид', 'Kind')}<select value={form.kind || 'customer'} onChange={(e) => setForm({ ...form, kind: e.target.value })}>
                    <option value="customer">{tr('Покупатель', 'Toкупатель')}</option>
                    <option value="supplier">{tr('Поставщик', 'Пqtyавщик')}</option>
                    <option value="partner">{tr('Партнёр', 'Партнёр')}</option>
                    <option value="other">{tr('Прочий', 'Прочий')}</option>
                  </select>
                </label>
                <label>{tr('ИНН', 'ИНН')}<input value={form.inn || ''} onChange={(e) => setForm({ ...form, inn: e.target.value })} /></label>
                <label>{tr('Контакт', 'Контакт')}<input value={form.contact_person || ''} onChange={(e) => setForm({ ...form, contact_person: e.target.value })} /></label>
                <label>{tr('Телефон', 'Phone')}<input value={form.phone || ''} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></label>
                <label className="span-2">{tr('Адрес', 'Address')}<input value={form.address || ''} onChange={(e) => setForm({ ...form, address: e.target.value })} /></label>
                <label className="span-2">{tr('Поставщик (справочник)', 'Пqtyавщик (справочник)')}<select value={form.supplier_id || ''} onChange={(e) => setForm({ ...form, supplier_id: e.target.value })}>
                    <option value="">—</option>
                    {suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                  </select>
                </label>
                <label className="span-2">{tr('Сотрудник организации', 'Employee организации')}<select value={form.employee_id || ''} onChange={(e) => setForm({ ...form, employee_id: e.target.value })}>
                    <option value="">—</option>
                    {employees.map((emp) => (
                      <option key={emp.id} value={emp.id}>
                        {[emp.last_name, emp.first_name, emp.middle_name].filter(Boolean).join(' ')}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="span-2">{tr('Метрика:Клиент (id пользователя)', 'Метрика:Клиент (id пользователя)')}<input
                    type="number"
                    value={form.registry_user_id ?? ''}
                    onChange={(e) => setForm({ ...form, registry_user_id: e.target.value })}
                    placeholder="registry user id"
                  />
                </label>
                <label className="span-2">{tr('Заметки', 'Notes')}<textarea value={form.notes || ''} onChange={(e) => setForm({ ...form, notes: e.target.value })} rows={3} /></label>
                <div className="span-2">
                  <EntityCustomFields
                    entity="counterparty"
                    values={form.custom_values || {}}
                    onChange={(custom_values) => setForm({ ...form, custom_values })}
                  />
                </div>
              </>
            )}

            {editing.kind === 'contracts' && (
              <>
                <label>{tr('Номер', 'Номер')}<input value={form.number || ''} onChange={(e) => setForm({ ...form, number: e.target.value })} required /></label>
                <label>{tr('Статус', 'Status')}<select value={form.status || 'active'} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                    <option value="draft">{tr('Черновик', 'Draft')}</option>
                    <option value="active">{tr('Действует', 'Действует')}</option>
                    <option value="closed">{tr('Закрыт', 'Закрыт')}</option>
                  </select>
                </label>
                <label className="span-2">{tr('Название', 'Name')}<input value={form.title || ''} onChange={(e) => setForm({ ...form, title: e.target.value })} /></label>
                <label className="span-2">{tr('Контрагент', 'Counterparty')}<select value={form.counterparty_id || ''} onChange={(e) => setForm({ ...form, counterparty_id: e.target.value })} required>
                    <option value="">—</option>
                    {counterparties.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                </label>
                <label>{tr('Направление', 'Направление')}<select value={form.direction_id || ''} onChange={(e) => setForm({ ...form, direction_id: e.target.value })}>
                    <option value="">—</option>
                    {directions.filter((d) => d.is_active).map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
                  </select>
                </label>
                <label>{tr('Сумма', 'Fromумма')}<input type="number" step="0.01" value={form.amount ?? ''} onChange={(e) => setForm({ ...form, amount: e.target.value })} /></label>
                <label>С<input type="date" value={form.date_from || ''} onChange={(e) => setForm({ ...form, date_from: e.target.value })} /></label>
                <label>{tr('По', 'To')}<input type="date" value={form.date_to || ''} onChange={(e) => setForm({ ...form, date_to: e.target.value })} /></label>
              </>
            )}

            {editing.kind === 'sales' && (
              <>
                <label>{tr('Номер', 'Номер')}<input value={form.order_no || ''} onChange={(e) => setForm({ ...form, order_no: e.target.value })} placeholder={tr('авто', 'авто')} /></label>
                <label>{tr('Статус', 'Status')}<select value={form.status || 'draft'} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                    <option value="draft">{tr('Черновик', 'Draft')}</option>
                    <option value="confirmed">{tr('Подтверждён', 'Toдтверждён')}</option>
                    <option value="shipped">{tr('Отгружен', 'Отгружен')}</option>
                    <option value="closed">{tr('Закрыт', 'Закрыт')}</option>
                    <option value="cancelled">{tr('Отменён', 'Cancelled')}</option>
                  </select>
                </label>
                <label className="span-2">{tr('Контрагент', 'Counterparty')}<select value={form.counterparty_id || ''} onChange={(e) => setForm({ ...form, counterparty_id: e.target.value })}>
                    <option value="">—</option>
                    {counterparties.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                </label>
                <label>{tr('Направление', 'Направление')}<select value={form.direction_id || ''} onChange={(e) => setForm({ ...form, direction_id: e.target.value })}>
                    <option value="">—</option>
                    {directions.filter((d) => d.is_active).map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
                  </select>
                </label>
                <label>{tr('Ожид. дата', 'Ожид. дата')}<input type="date" value={form.expected_at || ''} onChange={(e) => setForm({ ...form, expected_at: e.target.value })} /></label>
                <label className="span-2">{tr('Комментарий', 'Comment')}<input value={form.comment || ''} onChange={(e) => setForm({ ...form, comment: e.target.value })} /></label>
                <div className="span-2">
                  <div className="section-label">{tr('Строки', 'Fromтроки')}</div>
                  {(form.lines || []).map((line: any, idx: number) => (
                    <div key={idx} style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 1fr auto', gap: 8, marginBottom: 8 }}>
                      <input
                        placeholder={tr('Товар', 'Item')}
                        value={line.item_name || ''}
                        onChange={(e) => {
                          const lines = [...(form.lines || [])];
                          lines[idx] = { ...lines[idx], item_name: e.target.value };
                          setForm({ ...form, lines });
                        }}
                      />
                      <input
                        type="number"
                        step="any"
                        placeholder={tr('Кол-во', 'Кол-во')}
                        value={line.quantity ?? 1}
                        onChange={(e) => {
                          const lines = [...(form.lines || [])];
                          lines[idx] = { ...lines[idx], quantity: e.target.value };
                          setForm({ ...form, lines });
                        }}
                      />
                      <input
                        type="number"
                        step="any"
                        placeholder={tr('Цена', 'Цена')}
                        value={line.price ?? 0}
                        onChange={(e) => {
                          const lines = [...(form.lines || [])];
                          lines[idx] = { ...lines[idx], price: e.target.value };
                          setForm({ ...form, lines });
                        }}
                      />
                      <button
                        type="button"
                        className="btn btn-secondary"
                        onClick={() => setForm({ ...form, lines: (form.lines || []).filter((_: any, i: number) => i !== idx) })}
                      >
                        ×
                      </button>
                    </div>
                  ))}
                  <button type="button" className="btn btn-secondary" onClick={() => setForm({ ...form, lines: [...(form.lines || []), { item_name: '', quantity: 1, price: 0 }] })}>
                    {tr('+ строка', '+ строка')}
                                      </button>
                </div>
              </>
            )}

            {editing.kind === 'prices' && (
              <>
                <label className="span-2">{tr('Название', 'Name')}<input value={form.name || ''} onChange={(e) => setForm({ ...form, name: e.target.value })} required /></label>
                <label style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                  <input type="checkbox" checked={Boolean(form.is_default)} onChange={(e) => setForm({ ...form, is_default: e.target.checked })} />
                  {tr('По умолчанию', 'To умолчанию')}
                                  </label>
              </>
            )}

            {editing.kind === 'directions' && (
              <>
                <label>{tr('Код', 'Код')}<input value={form.code || ''} onChange={(e) => setForm({ ...form, code: e.target.value })} /></label>
                <label>{tr('Порядок', 'Toрядок')}<input type="number" value={form.sort_order ?? 0} onChange={(e) => setForm({ ...form, sort_order: e.target.value })} /></label>
                <label className="span-2">{tr('Название', 'Name')}<input value={form.name || ''} onChange={(e) => setForm({ ...form, name: e.target.value })} required /></label>
                <label className="span-2">{tr('Описание', 'Description')}<textarea value={form.description || ''} onChange={(e) => setForm({ ...form, description: e.target.value })} rows={3} /></label>
                <label style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                  <input type="checkbox" checked={form.is_active !== 0 && form.is_active !== false} onChange={(e) => setForm({ ...form, is_active: e.target.checked })} />
                  {tr('Активно', 'Активно')}
                                  </label>
              </>
            )}

            <div className="modal-actions span-2">
              <button type="button" className="btn btn-secondary" onClick={() => setEditing(null)}>{tr('Отмена', 'Cancel')}</button>
              <button type="submit" className="btn btn-primary">{tr('Сохранить', 'Save')}</button>
            </div>
          </form>
        </FloatingWidget>
      )}
    </>
  );
}
