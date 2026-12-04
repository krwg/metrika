import { useI18n } from '../i18n';
import { askConfirm, askPrompt } from '../confirm';
import { useEffect, useMemo, useState } from 'react';
import FloatingWidget from './FloatingWidget';

type Props = {
  refreshToken: number;
  onNotice: (msg: string) => void;
  onChanged: () => void;
  session: any;
};

type Mode = 'docs' | 'catalog' | 'templates';

export default function EdoPage({ refreshToken, onNotice, onChanged, session }: Props) {
  const { tr, t, locale } = useI18n();
  const [mode, setMode] = useState<Mode>('catalog');
  const [rows, setRows] = useState<any[]>([]);
  const [forms, setForms] = useState<any[]>([]);
  const [templates, setTemplates] = useState<any[]>([]);
  const [catalog, setCatalog] = useState<any[]>([]);
  const [users, setUsers] = useState<any[]>([]);
  const [employees, setEmployees] = useState<any[]>([]);
  const [status, setStatus] = useState('');
  const [search, setSearch] = useState('');
  const [catalogQ, setCatalogQ] = useState('');
  const [catalogCat, setCatalogCat] = useState('');
  const [editing, setEditing] = useState<any | null>(null);
  const [editingTpl, setEditingTpl] = useState<any | null>(null);
  const [wizard, setWizard] = useState<any | null>(null);
  const [fieldValues, setFieldValues] = useState<Record<string, string>>({});
  const [previewHtml, setPreviewHtml] = useState('');
  const [form, setForm] = useState({
    form_type: 'application',
    title: '',
    body: '',
    to_user_id: '',
    from_employee_id: '',
    to_employee_id: '',
    template_id: '' as string | number,
    catalog_code: '',
  });
  const [tplForm, setTplForm] = useState({
    name: '', code: '', form_type: 'application', title_template: '', body_template: '', description: '', is_active: true,
  });
  const [error, setError] = useState('');

  async function loadEmployees() {
    try {

      const synced = await (window as any).api.syncEdoEmployees?.();
      let list = synced?.employees;
      if (!list?.length) {
        await (window as any).api.ensureEdoEmployee?.();
        list = await (window as any).api.listEmployees?.({ activeOnly: true });
      }

      const meId = Number(session?.user?.id) || 0;
      if (meId && !(list || []).some((e: any) => Number(e.registry_user_id) === meId)) {
        const me = await (window as any).api.ensureEdoEmployee?.();
        if (me) list = [...(list || []), me];
      }
      setEmployees(list || []);
      setForm((prev) => {
        if (prev.from_employee_id) return prev;
        const mine = (list || []).find((e: any) => Number(e.registry_user_id) === meId);
        return mine?.id ? { ...prev, from_employee_id: String(mine.id) } : prev;
      });
      return list || [];
    } catch (e: any) {
      try {
        const me = await (window as any).api.ensureEdoEmployee?.();
        const list = await (window as any).api.listEmployees?.({ activeOnly: true });
        const merged = list?.length ? list : (me ? [me] : []);
        setEmployees(merged);
        if (me?.id) {
          setForm((prev) => (prev.from_employee_id ? prev : { ...prev, from_employee_id: String(me.id) }));
        }
        return merged;
      } catch (e2: any) {
        setEmployees([]);
        onNotice(e2?.message || e?.message || tr('Не удалось загрузить сотрудников', 'Could not загрузить сотрудников'));
        return [];
      }
    }
  }

  async function linkRecipientFromUser(userId: string | number, prevForm = form) {
    const uid = Number(userId) || 0;
    if (!uid) return { ...prevForm, to_user_id: '', to_employee_id: prevForm.to_employee_id };
    let linked = employees.find((emp) => Number(emp.registry_user_id) === uid);
    if (!linked) {
      try {
        linked = await (window as any).api.ensureEdoEmployeeForUser?.(uid);
        if (linked) setEmployees((prev) => (prev.some((e) => Number(e.id) === Number(linked.id)) ? prev : [...prev, linked]));
      } catch {  }
    }
    return {
      ...prevForm,
      to_user_id: String(uid),
      to_employee_id: linked?.id ? String(linked.id) : prevForm.to_employee_id,
    };
  }

  async function load() {
    try {
      const list = await (window as any).api.listEdoDocuments({
        status: status || undefined,
        q: search || undefined,
      });
      setRows(list || []);
    } catch (e: any) {
      onNotice(e?.message || tr('Не удалось загрузить ЭДО', 'Could not загрузить EDI'));
    }
  }

  async function loadTemplates() {
    try {
      const list = await (window as any).api.listEdoTemplates({ activeOnly: false });
      setTemplates(list || []);
    } catch (e: any) {
      onNotice(e?.message || tr('Не удалось загрузить шаблоны', 'Could not загрузить шаблоны'));
    }
  }

  async function loadCatalog() {
    try {
      const list = await (window as any).api.listEdoCatalog({
        q: catalogQ || undefined,
        category: catalogCat || undefined,
      });
      setCatalog(list || []);
    } catch (e: any) {
      onNotice(e?.message || tr('Не удалось загрузить каталог форм', 'Could not загрузить каталог форм'));
    }
  }

  useEffect(() => {
    (window as any).api.listEdoForms().then((f: any[]) => setForms(f || [])).catch(() => setForms([]));
    void (window as any).api.syncEdoCatalog?.().then(() => loadCatalog()).catch(() => void loadCatalog());
  }, []);

  useEffect(() => { void load(); }, [refreshToken, status]);
  useEffect(() => { void loadTemplates(); }, [refreshToken]);
  useEffect(() => {
    const t = window.setTimeout(() => { void load(); }, 220);
    return () => window.clearTimeout(t);
  }, [search]);
  useEffect(() => {
    const t = window.setTimeout(() => { void loadCatalog(); }, 180);
    return () => window.clearTimeout(t);
  }, [catalogQ, catalogCat]);

  useEffect(() => {
    const orgId = session?.organization?.id;
    if (!orgId) return;
    (window as any).api.listUsers(orgId).then((list: any[]) => setUsers(list || [])).catch(() => setUsers([]));
    void loadEmployees();
  }, [session?.organization?.id, refreshToken]);

  const categories = useMemo(() => {
    const map = new Map<string, string>();
    for (const row of catalog) map.set(row.category, row.category_label || row.category);
    return Array.from(map.entries());
  }, [catalog]);

  function open(row?: any) {
    setEditing(row || {});
    setPreviewHtml('');
    setForm({
      form_type: row?.form_type || 'application',
      title: row?.title || '',
      body: row?.body || '',
      to_user_id: row?.to_user_id || '',
      from_employee_id: row?.from_employee_id || '',
      to_employee_id: row?.to_employee_id || '',
      template_id: row?.template_id || '',
      catalog_code: row?.catalog_code || '',
    });
    setError('');
    if (row?.id) void refreshPreview(row.id);
  }

  async function startWizard(item: any) {
    const emps = employees.length ? employees : await loadEmployees();
    const me = emps.find((e: any) => Number(e.registry_user_id) === Number(session?.user?.id)) || emps[0];
    const defaults: Record<string, string> = {};
    for (const f of item.fields || []) {
      if (f.type === 'date') defaults[f.key] = new Date().toISOString().slice(0, 10);
      else if (f.placeholder) defaults[f.key] = f.placeholder;
      else defaults[f.key] = '';
    }
    setFieldValues(defaults);
    setWizard(item);
    setForm({
      form_type: item.form_type || 'application',
      title: item.name,
      body: '',
      to_user_id: '',
      from_employee_id: me?.id ? String(me.id) : '',
      to_employee_id: '',
      template_id: '',
      catalog_code: item.code,
    });
    setError('');
    setPreviewHtml('');
  }

  async function buildFromWizard() {
    if (!wizard) return;
    for (const f of wizard.fields || []) {
      if (f.required && !String(fieldValues[f.key] || '').trim()) {
        setError(tr(`Заполните поле «${f.label}»`, `Заполните поле «${f.label}»`));
        return;
      }
    }
    const fromEmp = employees.find((e) => Number(e.id) === Number(form.from_employee_id));
    const toEmp = employees.find((e) => Number(e.id) === Number(form.to_employee_id));
    const toUser = users.find((u) => Number(u.id) === Number(form.to_user_id));
    try {
      const applied = await (window as any).api.applyEdoCatalog(wizard.code, {
        ...fieldValues,
        org: session?.organization?.name || '',
        date: new Date().toLocaleDateString('ru-RU'),
        user: [session?.user?.last_name, session?.user?.first_name].filter(Boolean).join(' ') || session?.user?.login,
        from_employee: fromEmp?.full_name || '',
        from_position: fromEmp?.position || '',
        to_employee: toEmp?.full_name || '',
        to_position: toEmp?.position || '',
        to_user: toUser
          ? [toUser.last_name, toUser.first_name || toUser.display_name].filter(Boolean).join(' ') || toUser.login
          : '',
      });
      const toName = toUser
        ? [toUser.last_name, toUser.first_name || toUser.display_name].filter(Boolean).join(' ') || toUser.login
        : '';
      const saved = await (window as any).api.saveEdoDocument({
        form_type: applied.form_type,
        title: applied.title,
        body: applied.body,
        to_user_id: form.to_user_id || null,
        to_user_name: toName || null,
        from_employee_id: form.from_employee_id || null,
        to_employee_id: form.to_employee_id || null,
        catalog_code: wizard.code,
        fields: fieldValues,
      });
      setWizard(null);
      setEditing(saved);
      setForm({
        form_type: saved.form_type,
        title: saved.title,
        body: saved.body,
        to_user_id: saved.to_user_id || '',
        from_employee_id: saved.from_employee_id || '',
        to_employee_id: saved.to_employee_id || '',
        template_id: saved.template_id || '',
        catalog_code: saved.catalog_code || wizard.code,
      });
      await load();
      onChanged();
      await refreshPreview(saved.id);
      onNotice(tr('Черновик сформирован — проверьте предпросмотр PDF', 'Draft сформирован — проверьте прunitпросмотр PDF'));
    } catch (e: any) {
      setError(e?.message || tr('Не удалось сформировать документ', 'Could not сформировать документ'));
    }
  }

  async function refreshPreview(id?: number) {
    const docId = id || editing?.id;
    if (!docId) return;
    try {
      const res = await (window as any).api.previewEdoDocument(docId);
      setPreviewHtml(res?.html || '');
      if (res?.doc) setEditing(res.doc);
    } catch (e: any) {
      setPreviewHtml('');
      onNotice(e?.message || tr('Нет предпросмотра', 'Нет прunitпросмотра'));
    }
  }

  async function applyTemplate(templateId: number | string) {
    if (!templateId) return;
    try {
      const fromEmp = employees.find((e) => Number(e.id) === Number(form.from_employee_id));
      const toEmp = employees.find((e) => Number(e.id) === Number(form.to_employee_id));
      const toUser = users.find((u) => Number(u.id) === Number(form.to_user_id));
      const applied = await (window as any).api.applyEdoTemplate(Number(templateId), {
        from_employee: fromEmp?.full_name || '',
        to_employee: toEmp?.full_name || '',
        to_user: toUser
          ? [toUser.last_name, toUser.first_name || toUser.display_name].filter(Boolean).join(' ') || toUser.login
          : '',
      });
      setForm((prev) => ({
        ...prev,
        template_id: templateId,
        form_type: applied.form_type || prev.form_type,
        title: applied.title || prev.title,
        body: applied.body || prev.body,
      }));
      onNotice(tr(`Применён шаблон «${applied.template_name}»`, `Применён шаблон «${applied.template_name}»`));
    } catch (e: any) {
      setError(e?.message || tr('Не удалось применить шаблон', 'Could not применить шаблон'));
    }
  }

  async function save(event: React.FormEvent) {
    event.preventDefault();
    try {
      const toUser = users.find((u) => Number(u.id) === Number(form.to_user_id));
      const toName = toUser
        ? [toUser.last_name, toUser.first_name || toUser.display_name].filter(Boolean).join(' ') || toUser.login
        : '';
      const saved = await (window as any).api.saveEdoDocument({
        id: editing?.id,
        form_type: form.form_type,
        title: form.title,
        body: form.body,
        to_user_id: form.to_user_id || null,
        to_user_name: toName || null,
        from_employee_id: form.from_employee_id || null,
        to_employee_id: form.to_employee_id || null,
        template_id: form.template_id || null,
        catalog_code: form.catalog_code || null,
      });
      setEditing(saved);
      await load();
      onChanged();
      await refreshPreview(saved.id);
      onNotice(tr('Документ сохранён', 'Document сохранён'));
    } catch (e: any) {
      setError(e?.message || tr('Ошибка сохранения', 'Save failed'));
    }
  }

  async function send() {
    if (!editing?.id) return;
    try {
      const sent = await (window as any).api.sendEdoDocument(editing.id, form.to_user_id || undefined);
      setEditing(sent);
      await load();
      onChanged();
      await refreshPreview(sent.id);
      onNotice(tr(`Отправлено на подписание: ${sent?.to_user_name || ''}`, `Отправлено на подписание: ${sent?.to_user_name || ''}`));
    } catch (e: any) {
      setError(e?.message || tr('Не удалось отправить', 'Could not отправить'));
    }
  }

  async function removeDoc(id: number) {
    if (!(await askConfirm(tr('Удалить документ безвозвратно?', 'Delete документ безвозвратно?')))) return;
    try {
      await (window as any).api.deleteEdoDocument(id);
      setEditing(null);
      await load();
      onChanged();
      onNotice(tr('Документ удалён', 'Document удалён'));
    } catch (e: any) {
      onNotice(e?.message || tr('Не удалось удалить', 'Could not удалить'));
    }
  }

  function openTpl(row?: any) {
    setEditingTpl(row || {});
    setTplForm(row ? {
      name: row.name || '',
      code: row.code || '',
      form_type: row.form_type || 'application',
      title_template: row.title_template || '',
      body_template: row.body_template || '',
      description: row.description || '',
      is_active: row.is_active !== 0,
    } : {
      name: '', code: '', form_type: 'application', title_template: '', body_template: '', description: '', is_active: true,
    });
    setError('');
  }

  async function saveTpl(event: React.FormEvent) {
    event.preventDefault();
    try {
      await (window as any).api.saveEdoTemplate({
        id: editingTpl?.id,
        ...tplForm,
        is_active: tplForm.is_active ? 1 : 0,
      });
      setEditingTpl(null);
      await loadTemplates();
      onChanged();
      onNotice(tr('Шаблон сохранён', 'Template сохранён'));
    } catch (e: any) {
      setError(e?.message || tr('Ошибка сохранения шаблона', 'Save failed шаблона'));
    }
  }

  const activeTemplates = templates.filter((t) => t.is_active !== 0);
  const canEdit = !editing?.status || editing.status === 'draft' || editing.status === 'rejected';

  return (
    <>
      <div className="page-header">
        <div>
          <div className="section-label">{tr('Документооборот', 'Document flow')}</div>
          <h1>{tr('ЭДО', 'EDI')}</h1>
          <p>
            {tr('Внутренний контур организации: каталог заявлений, шаблоны, журнал статусов.', 'In-org workflow: request catalog, templates, status journal.')}
            {tr('«Подпись» — штамп Metrika. Юридический контур: кнопка «Пакет оператору» (Диадок/СБИС/файл) и Настройки → Интеграции (КЭП/API).', '“Sign” is a Metrika stamp. Legal contour: “Operator package” (Diadoc/Saby/file) and Settings → Integrations (QES/API).')}
                      </p>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button type="button" className={`btn ${mode === 'catalog' ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setMode('catalog')}>{tr('Формы', 'Формы')}</button>
          <button type="button" className={`btn ${mode === 'docs' ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setMode('docs')}>{tr('Журнал', 'Журнал')}</button>
          <button type="button" className={`btn ${mode === 'templates' ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setMode('templates')}>{tr('Шаблоны', 'Templateы')}</button>
          {mode === 'docs' && <button type="button" className="btn btn-primary" onClick={() => open()}>{tr('Вручную', 'Вручную')}</button>}
        </div>
      </div>

      {mode === 'catalog' && (
        <section className="table-wrap">
          <div className="table-header">
            <h2>{tr('Каталог обращений', 'Каталог обращений')}</h2>
            <span className="table-caption">{catalog.length}</span>
          </div>
          <div style={{ padding: '12px 20px 0', display: 'flex', gap: 12, flexWrap: 'wrap' }}>
            <input
              placeholder={tr('Поиск по формам', 'Search по формам')}
              value={catalogQ}
              onChange={(e) => setCatalogQ(e.target.value)}
              style={{ maxWidth: 320 }}
            />
            <select value={catalogCat} onChange={(e) => setCatalogCat(e.target.value)} aria-label={tr('Категория', 'Category')}>
              <option value="">{tr('Все категории', 'All категории')}</option>
              {categories.map(([id, label]) => (
                <option key={id} value={id}>{label}</option>
              ))}
            </select>
          </div>
          <div className="edo-catalog-grid">
            {catalog.map((item) => (
              <article key={item.code} className="edo-catalog-card">
                <div className="edo-tag-row">
                  <span className="edo-doc-tag">{item.doc_tag || item.category_tag || '—'}</span>
                  <span className="section-label" style={{ margin: 0 }}>{item.category_label}</span>
                </div>
                <h3>{item.name}</h3>
                <p className="edo-code-hint mono">{tr('поток', 'stream')} {item.reg_stream || item.code}</p>
                <p>{item.description}</p>
                <button type="button" className="btn btn-primary" onClick={() => void startWizard(item)}>
                  {tr('Создать', 'Create')}
                                  </button>
              </article>
            ))}
            {catalog.length === 0 && <div className="muted" style={{ padding: 20 }}>{tr('Ничего не найдено', 'Ничего не найдено')}</div>}
          </div>
        </section>
      )}

      {mode === 'docs' && (
        <section className="table-wrap">
          <div className="table-header">
            <h2>{tr('Журнал ЭДО', 'Журнал EDI')}</h2>
            <span className="table-caption">{rows.length}</span>
          </div>
          <div style={{ padding: '12px 20px 0', display: 'flex', gap: 12, flexWrap: 'wrap' }}>
            <input placeholder={tr('Поиск', 'Search')} value={search} onChange={(e) => setSearch(e.target.value)} style={{ maxWidth: 280 }} />
            <select value={status} onChange={(e) => setStatus(e.target.value)} aria-label={tr('Статус', 'Status')}>
              <option value="">{tr('Все статусы', 'All statuses')}</option>
              <option value="draft">{tr('Черновик', 'Draft')}</option>
              <option value="sent">{tr('На подписании', 'На подписании')}</option>
              <option value="signed">{tr('Подписан', 'Toдписан')}</option>
              <option value="rejected">{tr('Отклонён', 'Отклонён')}</option>
              <option value="cancelled">{tr('Отменён', 'Cancelled')}</option>
            </select>
          </div>
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>{tr('Тег', 'Tag')}</th><th>{tr('Рег. №', 'Reg. #')}</th><th>{tr('Вид', 'Kind')}</th><th>{tr('Заголовок', 'Title')}</th><th>{tr('Статус', 'Status')}</th><th>{tr('Автор', 'Author')}</th><th>{tr('Кому', 'To')}</th><th></th>
                </tr>
              </thead>
              <tbody>
                {rows.length === 0 ? (
                  <tr><td colSpan={8} className="muted">{tr('Документов пока нет.', 'Documentов пока нет.')}</td></tr>
                ) : rows.map((row) => (
                  <tr key={row.id}>
                    <td><span className="edo-doc-tag" title={row.tags_label || row.doc_tag}>{row.doc_tag || '—'}</span></td>
                    <td className="mono">{row.doc_no}</td>
                    <td>
                      <div>{row.kind_label || row.form_label}</div>
                      <div className="subtext">{row.category_tag || row.form_tag || ''}</div>
                    </td>
                    <td><button type="button" className="linkish" onClick={() => open(row)}>{row.title}</button></td>
                    <td>{row.status_label}</td>
                    <td>{row.author_name}</td>
                    <td>{row.to_user_name || '—'}</td>
                    <td>
                      <button type="button" className="btn btn-secondary" onClick={() => open(row)}>{tr('Открыть', 'Open')}</button>{' '}
                      <button
                        type="button"
                        className="btn btn-secondary"
                        onClick={() => void (window as any).api.exportEdoPdf(row.id).then((r: any) => onNotice(r?.ok ? `PDF: ${r.path}` : tr('Отменено', 'Cancelled'))).catch((e: any) => onNotice(e?.message || tr('Ошибка PDF', 'Error PDF')))}
                      >
                        PDF
                      </button>{' '}
                      <button type="button" className="btn btn-secondary" onClick={() => void removeDoc(row.id)}>{tr('Удалить', 'Delete')}</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {mode === 'templates' && (
        <section className="table-wrap">
          <div className="table-header">
            <h2>{tr('Шаблоны документов', 'Templateы документов')}</h2>
            <span className="table-caption">{templates.length}</span>
          </div>
          <div style={{ padding: '12px 20px', display: 'flex', gap: 8 }}>
            <button type="button" className="btn btn-secondary" onClick={() => void (window as any).api.syncEdoCatalog().then((r: any) => { loadTemplates(); loadCatalog(); onNotice(tr(`Синхронизировано форм: ${r?.synced || 0}`, `Fromинхронизировано форм: ${r?.synced || 0}`)); })}>
              {tr('Обновить из каталога', 'Refresh из каталога')}
                          </button>
            <button type="button" className="btn btn-primary" onClick={() => openTpl()}>{tr('Новый шаблон', 'Новый шаблон')}</button>
          </div>
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>{tr('Название', 'Name')}</th><th>{tr('Код', 'Код')}</th><th>{tr('Категория', 'Category')}</th><th>{tr('Форма', 'Form')}</th><th>{tr('Активен', 'Active')}</th><th></th>
                </tr>
              </thead>
              <tbody>
                {templates.length === 0 ? (
                  <tr><td colSpan={6} className="muted">{tr('Шаблонов нет.', 'Templateов нет.')}</td></tr>
                ) : templates.map((row) => (
                  <tr key={row.id} className={row.is_active ? '' : 'is-muted'}>
                    <td><button type="button" className="linkish" onClick={() => openTpl(row)}>{row.name}</button></td>
                    <td>{row.code || '—'}</td>
                    <td>{row.category || '—'}</td>
                    <td>{row.form_label}</td>
                    <td>{row.is_active ? tr('да', 'да') : tr('нет', 'нет')}</td>
                    <td>
                      <button type="button" className="btn btn-secondary" onClick={() => openTpl(row)}>{tr('Изменить', 'Edit')}</button>{' '}
                      {row.is_active !== 0 && (
                        <button
                          type="button"
                          className="btn btn-secondary"
                          onClick={() => void (window as any).api.deleteEdoTemplate(row.id).then(loadTemplates).then(onChanged)}
                        >
                          {tr('Скрыть', 'Hide')}
                                                  </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {wizard && (
        <FloatingWidget title={tr(`Новая форма · ${wizard.name}`, `Новая форма · ${wizard.name}`)} open onClose={() => setWizard(null)} width={720}>
          <div className="form-grid" style={{ padding: '4px 4px 12px' }}>
            {error && <div className="form-error span-2">{error}</div>}
            <p className="span-2 muted" style={{ margin: 0 }}>{wizard.description}</p>
            <label>{tr('От сотрудника', 'От сотрудника')}<select value={form.from_employee_id} onChange={(e) => setForm({ ...form, from_employee_id: e.target.value })}>
                <option value="">—</option>
                {employees.map((e) => <option key={e.id} value={e.id}>{e.full_name}{e.position ? ` · ${e.position}` : ''}</option>)}
              </select>
            </label>
            <label>{tr('Кому (профиль Метрики)', 'To (профиль Метрики)')}<select
                value={form.to_user_id}
                onChange={(e) => {
                  const uid = e.target.value;
                  void linkRecipientFromUser(uid).then(setForm);
                }}
              >
                <option value="">{tr('— выберите подписанта —', '— choose signatory —')}</option>
                {users.map((u) => (
                  <option key={u.id} value={u.id}>
                    {[u.last_name, u.first_name || u.display_name].filter(Boolean).join(' ') || u.login} ({u.login})
                  </option>
                ))}
              </select>
            </label>
            <label className="span-2">{tr('Сотрудник-получатель', 'Employee-получатель')}<select value={form.to_employee_id} onChange={(e) => setForm({ ...form, to_employee_id: e.target.value })}>
                <option value="">—</option>
                {employees.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.full_name}{e.position ? ` · ${e.position}` : ''}{e.registry_user_id ? '' : tr(' · без входа', ' · без входа')}
                  </option>
                ))}
              </select>
              <span className="muted" style={{ fontSize: 12 }}>
                {tr('Тот же человек, что и профиль Метрики: при выборе «Кому» карточка создаётся/подставляется автоматически.', 'Тот же человек, что и профиль Метрики: при выборе «To» карточка создаётся/подставляется автоматически.')}
                              </span>
            </label>
            {(wizard.fields || []).map((f: any) => (
              <label key={f.key} className={f.type === 'textarea' ? 'span-2' : undefined}>
                {f.label}{f.required ? ' *' : ''}
                {f.type === 'textarea' ? (
                  <textarea
                    rows={3}
                    value={fieldValues[f.key] || ''}
                    onChange={(e) => setFieldValues({ ...fieldValues, [f.key]: e.target.value })}
                    placeholder={f.placeholder}
                    required={f.required}
                  />
                ) : f.type === 'select' ? (
                  <select
                    value={fieldValues[f.key] || ''}
                    onChange={(e) => setFieldValues({ ...fieldValues, [f.key]: e.target.value })}
                    required={f.required}
                  >
                    <option value="">—</option>
                    {(f.options || []).map((o: string) => <option key={o} value={o}>{o}</option>)}
                  </select>
                ) : (
                  <input
                    type={f.type === 'number' ? 'number' : f.type === 'date' ? 'date' : 'text'}
                    value={fieldValues[f.key] || ''}
                    onChange={(e) => setFieldValues({ ...fieldValues, [f.key]: e.target.value })}
                    placeholder={f.placeholder}
                    required={f.required}
                  />
                )}
              </label>
            ))}
            {employees.length === 0 && (
              <div className="span-2 muted">
                {tr('Нет карточек сотрудников — будет создана из вашего профиля при сохранении.', 'Нет карточек сотрудников — будет создана из вашего профиля при сохранении.')}
                                <button type="button" className="btn btn-secondary" style={{ marginLeft: 8 }} onClick={() => void loadEmployees()}>
                  {tr('Создать карточку', 'Create карточку')}
                                  </button>
              </div>
            )}
            <div className="modal-actions span-2">
              <button type="button" className="btn btn-secondary" onClick={() => setWizard(null)}>{tr('Отмена', 'Cancel')}</button>
              <button type="button" className="btn btn-primary" onClick={() => void buildFromWizard()}>
                {tr('Сформировать и предпросмотр', 'Fromформировать и прunitпросмотр')}
                              </button>
            </div>
          </div>
        </FloatingWidget>
      )}

      {editing && (
        <FloatingWidget
          title={editing.doc_no
            ? tr(`${editing.doc_tag || editing.form_tag || 'ЭДО'} · ${editing.doc_no}`, `${editing.doc_tag || editing.form_tag || 'ЭДО'} · ${editing.doc_no}`)
            : tr('Документ ЭДО', 'Document EDI')}
          open
          onClose={() => setEditing(null)}
          width={920}
        >
          <form className="form-grid" onSubmit={save} style={{ padding: '4px 4px 12px' }}>
            {error && <div className="form-error span-2">{error}</div>}
            {editing.status_label && (
              <div className="span-2 muted">{tr('Статус:', 'Status:')}<strong>{editing.status_label}</strong>
                {editing.signed_by_name ? tr(` · подписал ${editing.signed_by_name}`, ` · подписал ${editing.signed_by_name}`) : ''}
                {editing.stamp_key ? tr(` · ключ ${editing.stamp_key}`, ` · ключ ${editing.stamp_key}`) : ''}
              </div>
            )}
            <label>{tr('Форма', 'Form')}<select value={form.form_type} onChange={(e) => setForm({ ...form, form_type: e.target.value })} disabled={!canEdit}>
                {(forms.length ? forms : [{ id: 'application', label: tr('Заявление', 'Заявление') }]).map((f: any) => (
                  <option key={f.id} value={f.id}>{f.label}</option>
                ))}
              </select>
            </label>
            <label>{tr('Кому (профиль Метрики)', 'To (профиль Метрики)')}<select
                value={form.to_user_id}
                onChange={(e) => {
                  const uid = e.target.value;
                  void linkRecipientFromUser(uid).then(setForm);
                }}
                disabled={!canEdit}
              >
                <option value="">{tr('— выберите —', '— choose —')}</option>
                {users.map((u) => (
                  <option key={u.id} value={u.id}>
                    {[u.last_name, u.first_name || u.display_name].filter(Boolean).join(' ') || u.login} ({u.login})
                  </option>
                ))}
              </select>
            </label>
            <label>{tr('От сотрудника', 'От сотрудника')}<select value={form.from_employee_id} onChange={(e) => setForm({ ...form, from_employee_id: e.target.value })} disabled={!canEdit}>
                <option value="">—</option>
                {employees.map((e) => <option key={e.id} value={e.id}>{e.full_name}{e.position ? ` · ${e.position}` : ''}</option>)}
              </select>
            </label>
            <label>{tr('Сотрудник-получатель', 'Employee-получатель')}<select value={form.to_employee_id} onChange={(e) => setForm({ ...form, to_employee_id: e.target.value })} disabled={!canEdit}>
                <option value="">—</option>
                {employees.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.full_name}{e.position ? ` · ${e.position}` : ''}
                  </option>
                ))}
              </select>
            </label>
            <label className="span-2">{tr('Заголовок', 'Title')}<input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required disabled={!canEdit} />
            </label>
            {canEdit && (
              <label className="span-2">{tr('Шаблон (доп.)', 'Template (доп.)')}<select
                  value={form.template_id}
                  onChange={(e) => {
                    const id = e.target.value;
                    setForm({ ...form, template_id: id });
                    if (id) void applyTemplate(id);
                  }}
                >
                  <option value="">—</option>
                  {activeTemplates.map((t) => (
                    <option key={t.id} value={t.id}>{t.name}</option>
                  ))}
                </select>
              </label>
            )}
            <label className="span-2">{tr('Текст документа', 'Текст документа')}<textarea value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} rows={8} disabled={!canEdit} />
            </label>
            <div className="span-2 edo-preview-wrap">
              <div className="table-header" style={{ padding: '0 0 8px' }}>
                <h2 style={{ margin: 0, fontSize: 15 }}>{tr('Предпросмотр PDF', 'Прunitпросмотр PDF')}</h2>
                <button type="button" className="btn btn-secondary" onClick={() => void refreshPreview()}>{tr('Обновить', 'Refresh')}</button>
              </div>
              {previewHtml ? (
                <iframe title={tr('Предпросмотр ЭДО', 'EDI preview')} className="edo-preview-frame" srcDoc={previewHtml} />
              ) : (
                <div className="muted">{tr('Сохраните документ, чтобы увидеть бланк', 'Fromохраните документ, чтобы увидеть бланк')}</div>
              )}
            </div>
            <div className="modal-actions span-2">
              {editing.id && (
                <>
                  <button type="button" className="btn btn-secondary" onClick={() => void refreshPreview()}>{tr('Предпросмотр', 'Прunitпросмотр')}</button>
                  <button type="button" className="btn btn-secondary" onClick={() => void (window as any).api.printEdoDocument(editing.id)}>{tr('Печать', 'Print')}</button>
                  <button type="button" className="btn btn-secondary" onClick={() => void (window as any).api.exportEdoPdf(editing.id).then((r: any) => onNotice(r?.ok ? tr(`PDF сохранён: ${r.path}`, `PDF сохранён: ${r.path}`) : tr('Отменено', 'Cancelled')))}>PDF</button>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => void (window as any).api.buildEdoLegalPackage?.(editing.id)
                      .then((r: any) => onNotice(r?.note ? `${r.note} ${r.dir || ''}` : tr(`Пакет ${r?.package_id}`, `Пакет ${r?.package_id}`)))
                      .catch((e: any) => onNotice(e?.message || tr('Ошибка пакета', 'Error пакета')))}
                  >
                    {tr('Пакет оператору', 'Operator package')}
                                      </button>
                </>
              )}
              {canEdit && (
                <>
                  <button type="submit" className="btn btn-secondary">{tr('Сохранить', 'Save')}</button>
                  {editing.id && <button type="button" className="btn btn-primary" onClick={() => void send()}>{tr('Отправить на подпись', 'Отправить на подпись')}</button>}
                </>
              )}
              {editing.id && (
                <button type="button" className="btn btn-secondary" onClick={() => void removeDoc(editing.id)}>{tr('Удалить', 'Delete')}</button>
              )}
              {editing.status === 'draft' && editing.id && (
                <button type="button" className="btn btn-secondary" onClick={() => void (window as any).api.cancelEdoDocument(editing.id).then(() => { setEditing(null); load(); onChanged(); })}>{tr('Отменить', 'Отменить')}</button>
              )}
              <button type="button" className="btn btn-secondary" onClick={() => setEditing(null)}>{tr('Закрыть', 'Close')}</button>
            </div>
          </form>
        </FloatingWidget>
      )}

      {editingTpl && (
        <FloatingWidget
          title={editingTpl.id ? tr(`Шаблон · ${editingTpl.name || ''}`, `Template · ${editingTpl.name || ''}`) : tr('Новый шаблон ЭДО', 'Новый шаблон EDI')}
          open
          onClose={() => setEditingTpl(null)}
          width={720}
        >
          <form className="form-grid" onSubmit={saveTpl} style={{ padding: '4px 4px 12px' }}>
            {error && <div className="form-error span-2">{error}</div>}
            <label>{tr('Название', 'Name')}<input value={tplForm.name} onChange={(e) => setTplForm({ ...tplForm, name: e.target.value })} required /></label>
            <label>{tr('Код', 'Код')}<input value={tplForm.code} onChange={(e) => setTplForm({ ...tplForm, code: e.target.value })} /></label>
            <label>{tr('Форма', 'Form')}<select value={tplForm.form_type} onChange={(e) => setTplForm({ ...tplForm, form_type: e.target.value })}>
                {(forms.length ? forms : [{ id: 'other', label: tr('Прочий', 'Прочий') }]).map((f: any) => (
                  <option key={f.id} value={f.id}>{f.label}</option>
                ))}
              </select>
            </label>
            <label style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
              <input type="checkbox" checked={tplForm.is_active} onChange={(e) => setTplForm({ ...tplForm, is_active: e.target.checked })} />
              {tr('Активен', 'Active')}
                          </label>
            <label className="span-2">{tr('Шаблон заголовка', 'Template заголовка')}<input value={tplForm.title_template} onChange={(e) => setTplForm({ ...tplForm, title_template: e.target.value })} />
            </label>
            <label className="span-2">{tr('Шаблон текста', 'Template текста')}<textarea value={tplForm.body_template} onChange={(e) => setTplForm({ ...tplForm, body_template: e.target.value })} rows={12} />
            </label>
            <label className="span-2">{tr('Описание', 'Description')}<input value={tplForm.description} onChange={(e) => setTplForm({ ...tplForm, description: e.target.value })} />
            </label>
            <div className="modal-actions span-2">
              <button type="button" className="btn btn-secondary" onClick={() => setEditingTpl(null)}>{tr('Отмена', 'Cancel')}</button>
              <button type="submit" className="btn btn-primary">{tr('Сохранить', 'Save')}</button>
            </div>
          </form>
        </FloatingWidget>
      )}
    </>
  );
}
