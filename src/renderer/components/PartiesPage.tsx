import { useEffect, useState } from 'react';
import FloatingWidget from './FloatingWidget';
import { useI18n } from '../i18n';
import { askConfirm, askPrompt } from '../confirm';

type Props = {
  refreshToken: number;
  onNotice: (msg: string) => void;
  onChanged: () => void;
  session: any;
};

const empty = {
  kind: 'person' as 'person' | 'org',
  display_name: '',
  last_name: '', first_name: '', middle_name: '',
  inn: '', kpp: '', phone: '', email: '', address: '', contact_person: '',
  position: '', department: '', notes: '',
  is_customer: false, is_supplier: false, is_partner: false, is_employee: false, is_user: false,
  registry_user_id: '' as string | number,
  is_active: true,
};

export default function PartiesPage({ refreshToken, onNotice, onChanged, session }: Props) {
  const { tr, t } = useI18n();
  const [rows, setRows] = useState<any[]>([]);
  const [users, setUsers] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [role, setRole] = useState('');
  const [editing, setEditing] = useState<any | null>(null);
  const [form, setForm] = useState({ ...empty });
  const [error, setError] = useState('');

  async function load() {
    try {
      const list = await (window as any).api.listParties({ q: search, role: role || undefined, activeOnly: true });
      setRows(list || []);
    } catch (e: any) {
      onNotice(e?.message || tr('Не удалось загрузить справочник лиц', 'Could not load parties directory'));
    }
  }

  useEffect(() => { void load(); }, [refreshToken, role]);
  useEffect(() => {
    const t = window.setTimeout(() => { void load(); }, 200);
    return () => window.clearTimeout(t);
  }, [search]);

  useEffect(() => {
    const orgId = session?.organization?.id;
    if (!orgId) return;
    (window as any).api.listUsers(orgId).then((list: any[]) => setUsers(list || [])).catch(() => setUsers([]));
  }, [session?.organization?.id, refreshToken]);

  function open(row?: any) {
    setEditing(row || {});
    setForm(row ? {
      kind: row.kind === 'org' ? 'org' : 'person',
      display_name: row.display_name || '',
      last_name: row.last_name || '',
      first_name: row.first_name || '',
      middle_name: row.middle_name || '',
      inn: row.inn || '',
      kpp: row.kpp || '',
      phone: row.phone || '',
      email: row.email || '',
      address: row.address || '',
      contact_person: row.contact_person || '',
      position: row.position || '',
      department: row.department || '',
      notes: row.notes || '',
      is_customer: !!row.is_customer,
      is_supplier: !!row.is_supplier,
      is_partner: !!row.is_partner,
      is_employee: !!row.is_employee,
      is_user: !!row.is_user,
      registry_user_id: row.registry_user_id || '',
      is_active: row.is_active !== 0,
    } : { ...empty });
    setError('');
  }

  async function save(event: React.FormEvent) {
    event.preventDefault();
    try {
      await (window as any).api.saveParty({
        id: editing?.id,
        ...form,
        registry_user_id: form.registry_user_id || null,
        is_active: form.is_active ? 1 : 0,
      });
      setEditing(null);
      await load();
      onChanged();
      onNotice(tr('Карточка сохранена — связанные справочники обновлены', 'Card saved — linked directories updated'));
    } catch (e: any) {
      setError(e?.message || tr('Ошибка сохранения', 'Save failed'));
    }
  }

  return (
    <>
      <div className="page-header">
        <div>
          <div className="section-label">{tr('Организация', 'Organization')}</div>
          <h1>{tr('Единый справочник лиц', 'Unified parties directory')}</h1>
          <p>
            {tr(
              'Одна карточка вместо дублей: контрагент, поставщик, сотрудник и пользователь Метрики. Роли включаются флажками — данные синхронизируются в связанные справочники.',
              'One card instead of duplicates: customer, supplier, employee and Metrika user. Enable roles with checkboxes — data syncs to linked directories.',
            )}
          </p>
        </div>
        <button type="button" className="btn btn-primary" onClick={() => open()}>{tr('Новая карточка', 'New card')}</button>
      </div>

      <section className="table-wrap">
        <div className="table-header">
          <h2>{tr('Лица и организации', 'Parties and organizations')}</h2>
          <span className="table-caption">{rows.length}</span>
        </div>
        <div style={{ padding: '12px 20px 0', display: 'flex', gap: 12, flexWrap: 'wrap' }}>
          <input placeholder={tr('Поиск по ФИО, ИНН, телефону', 'Search by name, tax ID, phone')} value={search} onChange={(e) => setSearch(e.target.value)} style={{ maxWidth: 320 }} />
          <select value={role} onChange={(e) => setRole(e.target.value)} aria-label={tr('Роль', 'Role')}>
            <option value="">{tr('Все роли', 'All roles')}</option>
            <option value="customer">{tr('Покупатель', 'Customer')}</option>
            <option value="supplier">{tr('Поставщик', 'Supplier')}</option>
            <option value="partner">{tr('Партнёр', 'Partner')}</option>
            <option value="employee">{tr('Сотрудник', 'Employee')}</option>
            <option value="user">{tr('Пользователь', 'User')}</option>
          </select>
        </div>
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>{tr('Наименование', 'Name')}</th><th>{tr('Тип', 'Type')}</th><th>{tr('Роли', 'Roles')}</th><th>{tr('ИНН', 'Tax ID')}</th><th>{tr('Телефон', 'Phone')}</th><th></th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 ? (
                <tr><td colSpan={6} className="muted">{tr('Пока пусто — создайте карточку или дождитесь импорта из старых справочников.', 'Empty — create a card or wait for import from legacy directories.')}</td></tr>
              ) : rows.map((row) => (
                <tr key={row.id}>
                  <td><button type="button" className="linkish" onClick={() => open(row)}>{row.display_name}</button></td>
                  <td>{row.kind === 'org' ? tr('Организация', 'Organization') : tr('Физлицо', 'Individual')}</td>
                  <td>{(row.roles || []).join(', ') || '—'}</td>
                  <td>{row.inn || '—'}</td>
                  <td>{row.phone || '—'}</td>
                  <td>
                    <button type="button" className="btn btn-secondary" onClick={() => open(row)}>{tr('Изменить', 'Edit')}</button>{' '}
                    <button
                      type="button"
                      className="btn btn-secondary"
                      onClick={async () => {
                        if (!(await askConfirm(tr(`Скрыть «${row.display_name}»?`, `Hide "${row.display_name}"?`)))) return;
                        void (window as any).api.deleteParty(row.id).then(load).then(onChanged);
                      }}
                    >
                      {tr('Скрыть', 'Hide')}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {editing && (
        <FloatingWidget title={editing.id ? tr('Карточка лица', 'Party card') : tr('Новая карточка', 'New card')} open onClose={() => setEditing(null)} width={720}>
          <form className="form-grid" onSubmit={save} style={{ padding: '4px 4px 12px' }}>
            {error && <div className="form-error span-2">{error}</div>}
            <label>{tr('Тип', 'Type')}
              <select value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value as any })}>
                <option value="person">{tr('Физлицо', 'Individual')}</option>
                <option value="org">{tr('Организация', 'Organization')}</option>
              </select>
            </label>
            <label>{tr('Отображаемое имя', 'Display name')}<input value={form.display_name} onChange={(e) => setForm({ ...form, display_name: e.target.value })} placeholder={tr('ФИО или название', 'Full name or company name')} /></label>
            {form.kind === 'person' && (
              <>
                <label>{tr('Фамилия', 'Last name')}<input value={form.last_name} onChange={(e) => setForm({ ...form, last_name: e.target.value })} /></label>
                <label>{tr('Имя', 'First name')}<input value={form.first_name} onChange={(e) => setForm({ ...form, first_name: e.target.value })} /></label>
                <label className="span-2">{tr('Отчество', 'Middle name')}<input value={form.middle_name} onChange={(e) => setForm({ ...form, middle_name: e.target.value })} /></label>
              </>
            )}
            <label>{tr('ИНН', 'Tax ID')}<input value={form.inn} onChange={(e) => setForm({ ...form, inn: e.target.value })} /></label>
            <label>{tr('КПП', 'KPP')}<input value={form.kpp} onChange={(e) => setForm({ ...form, kpp: e.target.value })} /></label>
            <label>{tr('Телефон', 'Phone')}<input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></label>
            <label>E-mail<input value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></label>
            <label className="span-2">{tr('Адрес', 'Address')}<input value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} /></label>
            <label>{tr('Должность', 'Title')}<input value={form.position} onChange={(e) => setForm({ ...form, position: e.target.value })} /></label>
            <label>{tr('Отдел', 'Department')}<input value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value })} /></label>
            <label className="span-2">{tr('Контактное лицо (для орг.)', 'Contact person (org)')}<input value={form.contact_person} onChange={(e) => setForm({ ...form, contact_person: e.target.value })} /></label>
            <fieldset className="span-2" style={{ border: '1px solid var(--border)', padding: 12, display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0,1fr))', gap: 8 }}>
              <legend>{tr('Роли в системе', 'Roles in system')}</legend>
              <label style={{ display: 'flex', gap: 6, alignItems: 'center' }}><input type="checkbox" checked={form.is_customer} onChange={(e) => setForm({ ...form, is_customer: e.target.checked })} /> {tr('Покупатель', 'Customer')}</label>
              <label style={{ display: 'flex', gap: 6, alignItems: 'center' }}><input type="checkbox" checked={form.is_supplier} onChange={(e) => setForm({ ...form, is_supplier: e.target.checked })} /> {tr('Поставщик', 'Supplier')}</label>
              <label style={{ display: 'flex', gap: 6, alignItems: 'center' }}><input type="checkbox" checked={form.is_partner} onChange={(e) => setForm({ ...form, is_partner: e.target.checked })} /> {tr('Партнёр', 'Partner')}</label>
              <label style={{ display: 'flex', gap: 6, alignItems: 'center' }}><input type="checkbox" checked={form.is_employee} onChange={(e) => setForm({ ...form, is_employee: e.target.checked })} /> {tr('Сотрудник', 'Employee')}</label>
              <label style={{ display: 'flex', gap: 6, alignItems: 'center' }}><input type="checkbox" checked={form.is_user} onChange={(e) => setForm({ ...form, is_user: e.target.checked })} /> {tr('Пользователь Метрики', 'Metrika user')}</label>
            </fieldset>
            <label className="span-2">{tr('Учётная запись Метрики', 'Metrika login')}
              <select value={form.registry_user_id} onChange={(e) => setForm({ ...form, registry_user_id: e.target.value, is_user: Boolean(e.target.value) || form.is_user })}>
                <option value="">{tr('— без привязки —', '— not linked —')}</option>
                {users.map((u) => (
                  <option key={u.id} value={u.id}>
                    {[u.last_name, u.first_name || u.display_name].filter(Boolean).join(' ') || u.login} ({u.login})
                  </option>
                ))}
              </select>
            </label>
            <label className="span-2">{tr('Заметки', 'Notes')}<textarea value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} rows={3} /></label>
            <label style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
              <input type="checkbox" checked={form.is_active} onChange={(e) => setForm({ ...form, is_active: e.target.checked })} />
              {tr('Активна', 'Active')}
            </label>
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