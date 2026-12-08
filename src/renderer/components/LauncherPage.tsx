import { useEffect, useMemo, useState } from 'react';
import { useI18n } from '../i18n';
import { askConfirm, askPrompt } from '../confirm';
import { ipcErrorMessage } from '../ipcError';

type Org = any;
type User = any;

type Props = {
  onOpened: (session: any, opts?: { startPage?: string; settingsSection?: string }) => void;
};

const emptyOrgForm = {
  name: '',
  code: '',
  legal_name: '',
  address: '',
  legal_address: '',
  email: '',
  phone: '',
  inn: '',
  kpp: '',
  bank_details: '',
  note: '',
  admin_display_name: '',
  admin_login: '',
  admin_password: '',
};

type Stage = 'orgs' | 'users' | 'create' | 'edit';

export default function LauncherPage({ onOpened }: Props) {
  const { tr, t } = useI18n();
  const [orgs, setOrgs] = useState<Org[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [orgId, setOrgId] = useState<number | null>(null);
  const [userId, setUserId] = useState<number | null>(null);
  const [password, setPassword] = useState('');
  const [stage, setStage] = useState<Stage>('orgs');
  const [form, setForm] = useState({ ...emptyOrgForm });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function load() {
    const list = (await (window as any).api.listOrganizations()) || [];
    setOrgs(list);
    if (orgId && !list.some((o: Org) => o.id === orgId)) {
      setOrgId(null);
    }
  }

  useEffect(() => { void load(); }, []);
  useEffect(() => {
    const themePromise = (window as any).api.getSetting?.('theme', 'dark');
    void Promise.resolve(themePromise).then(async (theme: string) => {
      const { normalizeThemeId, resolveTheme } = await import('../theme');
      const stored = normalizeThemeId(theme);
      const resolved = resolveTheme(stored);
      document.documentElement.dataset.theme = resolved;
      void (window as any).api.setTitleBarTheme?.(resolved);
    });
  }, []);

  useEffect(() => {
    if (!orgId || stage !== 'users') {
      setUsers([]);
      setUserId(null);
      return;
    }
    (window as any).api.listUsers(orgId).then((list: User[]) => {
      setUsers(list || []);
      setUserId((list || [])[0]?.id || null);
      setPassword('');
    });
  }, [orgId, stage]);

  const selectedOrg = useMemo(() => orgs.find((o) => o.id === orgId) || null, [orgs, orgId]);
  const selectedUser = useMemo(() => users.find((u) => u.id === userId) || null, [users, userId]);

  function openCreate() {
    setForm({ ...emptyOrgForm });
    setStage('create');
    setError('');
  }

  function openEdit() {
    if (!selectedOrg) return;
    setForm({
      ...emptyOrgForm,
      name: selectedOrg.name || '',
      code: selectedOrg.code || '',
      legal_name: selectedOrg.legal_name || '',
      address: selectedOrg.address || '',
      legal_address: selectedOrg.legal_address || '',
      email: selectedOrg.email || '',
      phone: selectedOrg.phone || '',
      inn: selectedOrg.inn || '',
      kpp: selectedOrg.kpp || '',
      bank_details: selectedOrg.bank_details || '',
      note: selectedOrg.note || '',
    });
    setStage('edit');
    setError('');
  }

  async function saveOrg(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      if (stage === 'create') {
        const created = await (window as any).api.createOrganization(form);
        await load();
        setOrgId(created.id);
        setStage('orgs');
      } else if (stage === 'edit' && orgId) {
        await (window as any).api.updateOrganization(orgId, form);
        await load();
        setStage('orgs');
      }
    } catch (e: any) {
      setError(ipcErrorMessage(e, tr('Не удалось сохранить организацию', 'Could not save organization')));
    } finally {
      setBusy(false);
    }
  }

  async function removeOrg() {
    if (!orgId || !selectedOrg) return;
    if (!(await askConfirm(tr(`Удалить организацию «${selectedOrg.name}»?\nБаза будет сохранена как архив на диске.`, `Delete organization «${selectedOrg.name}»?\nDatabase will be archived on disk.`)))) return;
    setBusy(true);
    try {
      await (window as any).api.deleteOrganization(orgId);
      setOrgId(null);
      await load();
      setStage('orgs');
    } catch (e: any) {
      setError(ipcErrorMessage(e, tr('Не удалось удалить', 'Could not delete')));
    } finally {
      setBusy(false);
    }
  }

  function goToUsers() {
    if (!orgId) { setError(tr('Выберите организацию', 'Select an organization')); return; }
    setError('');
    setStage('users');
  }

  function backToOrgs() {
    setError('');
    setPassword('');
    setStage('orgs');
  }

  async function enter() {
    if (!orgId || !userId) { setError(tr('Выберите пользователя', 'Select a user')); return; }
    setBusy(true);
    setError('');
    try {
      const session = await (window as any).api.openSession(orgId, userId, password);
      onOpened(session);
    } catch (e: any) {
      setError(ipcErrorMessage(e, tr('Не удалось открыть организацию', 'Could not open organization')));
    } finally {
      setBusy(false);
    }
  }

  if (stage === 'create' || stage === 'edit') {
    return (
      <div className="launcher-shell">
        <form className="launcher-1c-form" onSubmit={saveOrg}>
          <div className="launcher-1c-title">{stage === 'create' ? tr('Новая организация', 'New organization') : tr('Реквизиты организации', 'Organization details')}</div>
          <p className="launcher-hint">{tr('Адреса, почта и реквизиты. Для каждой организации — своя база.', 'Addresses, email and legal details. Each organization has its own database.')}</p>
          {error && <div className="form-error">{error}</div>}
          <div className="form-grid">
            <label>{tr('Название', 'Name')} *<input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>
            <label>{tr('Код', 'Code')}<input value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} placeholder="HOME" /></label>
            <label className="field-wide">{tr('Юридическое название', 'Legal name')}<input value={form.legal_name} onChange={(e) => setForm({ ...form, legal_name: e.target.value })} /></label>
            <label className="field-wide">{tr('Фактический адрес', 'Physical address')}<input value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} /></label>
            <label className="field-wide">{tr('Юридический адрес', 'Legal address')}<input value={form.legal_address} onChange={(e) => setForm({ ...form, legal_address: e.target.value })} /></label>
            <label>Email<input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></label>
            <label>{tr('Телефон', 'Phone')}<input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></label>
            <label>{tr('ИНН', 'Tax ID (INN)')}<input value={form.inn} onChange={(e) => setForm({ ...form, inn: e.target.value })} /></label>
            <label>{tr('КПП', 'KPP')}<input value={form.kpp} onChange={(e) => setForm({ ...form, kpp: e.target.value })} /></label>
            <label className="field-wide">{tr('Банковские реквизиты', 'Bank details')}<textarea value={form.bank_details} onChange={(e) => setForm({ ...form, bank_details: e.target.value })} /></label>
            <label className="field-wide">{tr('Заметка', 'Note')}<textarea value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} /></label>
          </div>
          {stage === 'create' && (
            <>
              <div className="launcher-1c-title" style={{ marginTop: 18, fontSize: 15 }}>{tr('Первый администратор', 'First administrator')}</div>
              <p className="launcher-hint">{tr('Организация создаётся пустой — задайте своего администратора. Готовых логинов и паролей нет.', 'Organization starts empty — create your admin. No preset logins or passwords.')}</p>
              <div className="form-grid">
                <label>{tr('Имя', 'Name')} *<input required value={form.admin_display_name} onChange={(e) => setForm({ ...form, admin_display_name: e.target.value })} placeholder={tr('Как отображать в списке', 'Display name in lists')} /></label>
                <label>{tr('Логин', 'Login')} *<input required value={form.admin_login} onChange={(e) => setForm({ ...form, admin_login: e.target.value })} placeholder={tr('например, admin', 'e.g. admin')} autoComplete="username" /></label>
                <label className="field-wide">{tr('Пароль', 'Password')} *<input required type="password" minLength={4} value={form.admin_password} onChange={(e) => setForm({ ...form, admin_password: e.target.value })} placeholder={tr('не короче 4 символов', 'at least 4 characters')} autoComplete="new-password" /></label>
              </div>
            </>
          )}
          <div className="modal-actions">
            <button type="button" className="btn btn-secondary" onClick={() => setStage('orgs')}>{tr('Назад', 'Back')}</button>
            <button type="submit" className="btn btn-primary" disabled={busy}>{stage === 'create' ? t('create') : t('save')}</button>
          </div>
        </form>
      </div>
    );
  }

  if (stage === 'users') {
    return (
      <div className="launcher-shell">
        <div className="launcher-1c">
          <div className="launcher-1c-brand">
            <div className="logo-mark" aria-hidden="true"><img src={new URL('../assets/metrika-mark.png', import.meta.url).href} alt="" width={36} height={36} /></div>
            <div>
              <div className="logo-text">{selectedOrg?.name || tr('Организация', 'Organization')}</div>
              <div className="subtext">{tr('Складской учёт', 'Warehouse accounting')}</div>
            </div>
          </div>
          <div className="launcher-1c-title">{tr('Вход', 'Sign in')}</div>
          <p className="launcher-hint">
            {tr('Выберите пользователя', 'Select a user')}
          </p>
          {error && <div className="form-error">{error}</div>}

          <div className="launcher-1c-body launcher-1c-body-users">
            <div className="launcher-1c-label">{tr('Пользователи', 'Users')}</div>
            <div className="launcher-1c-list launcher-1c-list-users-tall" role="listbox">
              {users.map((user) => (
                <button
                  key={user.id}
                  type="button"
                  role="option"
                  aria-selected={user.id === userId}
                  className={`launcher-1c-item ${user.id === userId ? 'selected' : ''}`}
                  onClick={() => setUserId(user.id)}
                  onDoubleClick={() => void enter()}
                >
                  {user.display_name}
                  <span>{user.role === 'admin' ? tr('Админ', 'Admin') : user.role === 'operator' ? tr('Оператор', 'Operator') : tr('Пользователь', 'User')}{user.has_password ? ' •' : ''}</span>
                </button>
              ))}
              {users.length === 0 && <div className="launcher-1c-empty">{tr('Нет пользователей', 'No users')}</div>}
            </div>
            <label className="launcher-1c-password">
              {tr('Пароль', 'Password')}{selectedUser?.has_password ? '' : tr(' (не задан)', ' (not set)')}
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter') void enter(); }}
                autoComplete="current-password"
                autoFocus
                placeholder={selectedUser?.has_password ? '' : tr('необязательно', 'optional')}
              />
            </label>
            <div className="launcher-1c-actions">
              <button type="button" className="btn btn-primary launcher-1c-main" disabled={!userId || busy} onClick={enter}>
                {busy ? tr('Открытие', 'Opening') : tr('Войти', 'Sign in')}
              </button>
              <div className="launcher-1c-sep" />
              <button type="button" className="btn btn-secondary" onClick={backToOrgs}>{tr('Назад', 'Back')}</button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="launcher-shell">
      <div className="launcher-1c">
        <div className="launcher-1c-brand">
          <div className="logo-mark" aria-hidden="true"><img src={new URL('../assets/metrika-mark.png', import.meta.url).href} alt="" width={36} height={36} /></div>
          <div>
            <div className="logo-text">Metrika</div>
            <div className="subtext">{tr('Складской учёт', 'Warehouse accounting')}</div>
          </div>
        </div>
        <div className="launcher-1c-title">{tr('Организации', 'Organizations')}</div>
        <p className="launcher-hint">{tr('Выберите организацию', 'Select an organization')}</p>
        {error && <div className="form-error">{error}</div>}

        <div className="launcher-1c-body">
          <div className="launcher-1c-label">{tr('Список', 'List')}</div>
          <div className="launcher-1c-list launcher-1c-list-orgs-tall" role="listbox">
            {orgs.map((org) => (
              <button
                key={org.id}
                type="button"
                role="option"
                aria-selected={org.id === orgId}
                className={`launcher-1c-item ${org.id === orgId ? 'selected' : ''}`}
                onClick={() => { setOrgId(org.id); setError(''); }}
                onDoubleClick={() => { setOrgId(org.id); goToUsers(); }}
              >
                {org.name}
                {org.code ? <span>{org.code}</span> : null}
              </button>
            ))}
            {orgs.length === 0 && <div className="launcher-1c-empty">{tr('Нет организаций. Нажмите «Создать»', 'No organizations. Click “Create”')}</div>}
          </div>
          <div className="launcher-1c-actions">
            <button type="button" className="btn btn-primary launcher-1c-main" disabled={!orgId || busy} onClick={() => goToUsers()}>
              {tr('Далее', 'Next')}
            </button>
            <div className="launcher-1c-sep" />
            <button type="button" className="btn btn-secondary" onClick={openCreate}>{tr('Создать', 'Create')}</button>
            <button type="button" className="btn btn-secondary" onClick={openEdit} disabled={!orgId}>{tr('Изменить', 'Edit')}</button>
            <button type="button" className="btn btn-secondary" onClick={removeOrg} disabled={!orgId || busy}>{t('delete')}</button>
          </div>
        </div>
      </div>
    </div>
  );
}