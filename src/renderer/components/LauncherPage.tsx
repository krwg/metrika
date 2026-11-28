import { useEffect, useMemo, useState } from 'react';
import { useI18n } from '../i18n';

type Org = any;
type User = any;

type Props = {
  onOpened: (session: any, opts?: { startPage?: string; openedConfigurator?: boolean; settingsSection?: string }) => void;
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
  const [enterMode, setEnterMode] = useState<'workspace' | 'config' | 'miapi'>('workspace');

  async function load() {
    const list = (await (window as any).api.listOrganizations()) || [];
    setOrgs(list);
    if (orgId && !list.some((o: Org) => o.id === orgId)) {
      setOrgId(null);
    }
  }

  useEffect(() => { void load(); }, []);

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
      setError(e?.message || tr('Не удалось сохранить организацию', 'Could not save organization'));
    } finally {
      setBusy(false);
    }
  }

  async function removeOrg() {
    if (!orgId || !selectedOrg) return;
    if (!window.confirm(tr(`Удалить организацию «${selectedOrg.name}»?\nБаза будет сохранена как архив на диске.`, `Delete organization «${selectedOrg.name}»?\nDatabase will be archived on disk.`))) return;
    setBusy(true);
    try {
      await (window as any).api.deleteOrganization(orgId);
      setOrgId(null);
      await load();
      setStage('orgs');
    } catch (e: any) {
      setError(e?.message || tr('Не удалось удалить', 'Could not delete'));
    } finally {
      setBusy(false);
    }
  }

  function goToUsers(mode: 'workspace' | 'config' | 'miapi' = 'workspace') {
    if (!orgId) { setError(tr('Выберите организацию', 'Select an organization')); return; }
    setEnterMode(mode);
    setError('');
    setStage('users');
  }

  function openConfigurator() {
    if (!orgId) { setError(tr('Выберите организацию для редактора', 'Select an organization for the editor')); return; }
    goToUsers('config');
  }

  function openMiapi() {
    if (!orgId) { setError(tr('Выберите организацию для MIAPI', 'Select an organization for MIAPI')); return; }
    goToUsers('miapi');
  }

  function backToOrgs() {
    setError('');
    setPassword('');
    setEnterMode('workspace');
    setStage('orgs');
  }

  async function enter() {
    if (!orgId || !userId) { setError(tr('Выберите пользователя', 'Select a user')); return; }
    setBusy(true);
    setError('');
    try {
      const session = await (window as any).api.openSession(orgId, userId, password);
      if (enterMode === 'config') {
        if (session?.user?.role !== 'admin') {
          try { await (window as any).api.closeSession?.(); } catch {  }
          throw new Error(tr('Редактор конфигурации доступен только администратору', 'Configuration editor is admin-only'));
        }
        await (window as any).api.openConfigurator();
        onOpened(session, { startPage: 'dashboard', openedConfigurator: true });
        return;
      }
      if (enterMode === 'miapi') {
        if (session?.user?.role !== 'admin') {
          try { await (window as any).api.closeSession?.(); } catch {  }
          throw new Error(tr('MIAPI доступен только администратору', 'MIAPI is admin-only'));
        }
        try { sessionStorage.setItem('metrika.settings.section', 'integrations'); } catch {  }
        onOpened(session, { startPage: 'settings', settingsSection: 'integrations' });
        return;
      }
      onOpened(session);
    } catch (e: any) {
      setError(e?.message || tr('Не удалось открыть организацию', 'Could not open organization'));
    } finally {
      setBusy(false);
    }
  }

  if (stage === 'create' || stage === 'edit') {
    return (
      <div className="launcher-shell">
        <form className="launcher-1c launcher-1c-form" onSubmit={saveOrg}>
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
            <div className="logo-mark">М</div>
            <div>
              <div className="logo-text">Metrika Home</div>
              <div className="subtext">{selectedOrg?.name || tr('Организация', 'Organization')}</div>
            </div>
          </div>
          <div className="launcher-1c-title">
            {enterMode === 'config' ? tr('Редактор конфигурации', 'Configuration editor')
              : enterMode === 'miapi' ? tr('MIAPI — интеграции', 'MIAPI — integrations')
                : tr('Вход в организацию', 'Sign in to organization')}
          </div>
          <p className="launcher-hint">
            {enterMode === 'config' || enterMode === 'miapi'
              ? tr(`Войдите как администратор организации «${selectedOrg?.name}»`, `Sign in as admin of «${selectedOrg?.name}»`)
              : tr(`Выберите пользователя организации «${selectedOrg?.name}»`, `Choose a user for «${selectedOrg?.name}»`)}
          </p>
          {error && <div className="form-error">{error}</div>}

          <div className="launcher-1c-body">
            <div className="launcher-1c-list-col">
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
                    <span>{user.role === 'admin' ? tr('Админ', 'Admin') : user.role === 'operator' ? tr('Оператор', 'Operator') : tr('Пользователь', 'User')}{user.has_password ? ' · ●' : ''}</span>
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
            </div>

            <div className="launcher-1c-actions">
              <button type="button" className="btn btn-primary launcher-1c-main" disabled={!userId || busy} onClick={enter}>
                {busy ? tr('Открытие…', 'Opening…') : (enterMode === 'config' ? tr('Открыть редактор', 'Open editor') : tr('Войти', 'Sign in'))}
              </button>
              <div className="launcher-1c-sep" />
              <button type="button" className="btn btn-secondary" onClick={backToOrgs}>← {tr('Организации', 'Organizations')}</button>
            </div>
          </div>

          {selectedOrg && (
            <div className="launcher-1c-meta">
              {[selectedOrg.legal_name || selectedOrg.name, selectedOrg.address || selectedOrg.legal_address, selectedOrg.email, selectedOrg.phone]
                .filter(Boolean)
                .join(' · ') || tr('Реквизиты не заполнены', 'Details not filled in')}
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="launcher-shell">
      <div className="launcher-1c">
        <div className="launcher-1c-brand">
          <div className="logo-mark">М</div>
          <div>
            <div className="logo-text">Metrika Home</div>
            <div className="subtext">Metrika Home [0.5]</div>
          </div>
        </div>
        <div className="launcher-1c-title">{tr('Организации', 'Organizations')}</div>
        <p className="launcher-hint">{tr('Сначала выберите организацию, затем войдите под пользователем', 'Select an organization, then sign in as a user')}</p>
        {error && <div className="form-error">{error}</div>}

        <div className="launcher-1c-body">
          <div className="launcher-1c-list-col">
            <div className="launcher-1c-label">{tr('Организации', 'Organizations')}</div>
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
              {orgs.length === 0 && <div className="launcher-1c-empty">{tr('Нет организаций — нажмите «Добавить…»', 'No organizations — click “Add…”')}</div>}
            </div>
          </div>

          <div className="launcher-1c-actions">
            <button type="button" className="btn btn-primary launcher-1c-main" disabled={!orgId || busy} onClick={() => goToUsers('workspace')}>
              {tr('Далее →', 'Next →')}
            </button>
            <div className="launcher-1c-sep" />
            <button type="button" className="btn btn-secondary" onClick={openCreate}>{tr('Добавить…', 'Add…')}</button>
            <button type="button" className="btn btn-secondary" onClick={openEdit} disabled={!orgId}>{tr('Изменить…', 'Edit…')}</button>
            <button type="button" className="btn btn-secondary" onClick={removeOrg} disabled={!orgId || busy}>{t('delete')}</button>
            <div className="launcher-1c-sep" />
            <button type="button" className="btn btn-secondary" onClick={openConfigurator} disabled={!orgId || busy} title={tr('Конфигуратор метаданных и БД', 'Metadata and DB configurator')}>
              {t('config')}
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={openMiapi}
              disabled={!orgId || busy}
              title={tr('MIAPI — интеграционный REST API и входящие webhooks', 'MIAPI — integration REST API and inbound webhooks')}
            >
              MIAPI
            </button>
          </div>
        </div>

        {selectedOrg && (
          <div className="launcher-1c-meta">
            {[selectedOrg.legal_name || selectedOrg.name, selectedOrg.address || selectedOrg.legal_address, selectedOrg.email, selectedOrg.phone]
              .filter(Boolean)
              .join(' · ') || tr('Реквизиты не заполнены', 'Details not filled in')}
          </div>
        )}
      </div>
    </div>
  );
}
