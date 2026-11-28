import { useEffect, useMemo, useState } from 'react';
import { useI18n } from '../i18n';
import ConfigEditorPage from './ConfigEditorPage';

const NAV_IDS = [
  'dashboard', 'items', 'categories', 'units', 'replenishment', 'purchases', 'locations',
  'inventory', 'projects', 'reserves', 'tsd', 'abc', 'templates', 'quality', 'documents',
  'edo', 'employees', 'company', 'assets', 'organizations', 'cabinet', 'audit', 'history', 'info', 'settings',
] as const;

function navLabelKey(id: string) {
  if (id === 'dashboard') return 'overview';
  if (id === 'abc') return 'analytics';
  return id;
}

type Tab = 'meta' | 'visual' | 'sections' | 'forms' | 'sandbox';

export default function ConfiguratorShell() {
  const { tr, t } = useI18n();
  const NAV_SECTIONS = useMemo(
    () => NAV_IDS.map((id) => ({ id, label: t(navLabelKey(id)) })),
    [t],
  );
  const ROLE_PRESETS = useMemo(() => ({
    full: { label: tr('Полное меню', 'Full menu'), hidden: [] as string[] },
    warehouse: {
      label: tr('Складской контур', 'Warehouse scope'),
      hidden: ['abc', 'templates', 'organizations', 'audit', 'settings', 'info', 'quality'],
    },
    supply: {
      label: tr('Снабжение', 'Supply chain'),
      hidden: ['tsd', 'templates', 'reserves', 'inventory', 'audit', 'info'],
    },
    minimal: {
      label: tr('Минимум', 'Minimal'),
      hidden: NAV_IDS.filter((id) => !['dashboard', 'items', 'locations', 'history', 'info'].includes(id)),
    },
  }), [tr]);
  const [tab, setTab] = useState<Tab>('meta');
  const [session, setSession] = useState<any>(null);
  const [notice, setNotice] = useState('');
  const [theme, setTheme] = useState('1c-light');
  const [sections, setSections] = useState<Array<{ id: string; label: string; hidden: boolean }>>([]);
  const [dragId, setDragId] = useState<string | null>(null);
  const [refreshToken, setRefreshToken] = useState(0);
  const [sandboxBusy, setSandboxBusy] = useState(false);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    document.title = tr('Metrika Home [0.5] — Редактор', 'Metrika Home [0.5] — Editor');
    (window as any).api.setTitleBarTheme?.(theme).catch(() => {});
  }, [theme, tr]);

  useEffect(() => {
    (async () => {
      const s = await (window as any).api.getAuthSession?.();
      setSession(s);
      if (!s || s.user?.role !== 'admin') return;
      const savedTheme = await (window as any).api.getSetting('theme', '1c-light');
      setTheme(savedTheme || '1c-light');
      let order: string[] = NAV_SECTIONS.map((x) => x.id);
      let hidden: string[] = [];
      try {
        const raw = await (window as any).api.getSetting('workspace.nav', '');
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed.order)) order = parsed.order;
          if (Array.isArray(parsed.hidden)) hidden = parsed.hidden;
        }
      } catch {  }
      const known = new Map(NAV_SECTIONS.map((x) => [x.id, x.label]));
      const merged = order.filter((id) => known.has(id)).map((id) => ({
        id,
        label: known.get(id) || id,
        hidden: hidden.includes(id),
      }));
      for (const row of NAV_SECTIONS) {
        if (!merged.some((m) => m.id === row.id)) merged.push({ ...row, hidden: false });
      }
      setSections(merged);
    })();
  }, [NAV_SECTIONS]);

  useEffect(() => {
    const off = (window as any).api.onSettingsChanged?.((payload: { key: string; value: string }) => {
      if (payload?.key === 'theme' && payload.value) setTheme(payload.value);
    });
    return () => { try { off?.(); } catch {  } };
  }, []);

  async function saveTheme(next: string) {
    setTheme(next);
    await (window as any).api.setSetting('theme', next);
    setNotice(tr('Тема организации обновлена во всех окнах', 'Organization theme updated in all windows'));
  }

  async function saveSections(next: typeof sections) {
    setSections(next);
    await (window as any).api.setSetting('workspace.nav', JSON.stringify({
      order: next.map((s) => s.id),
      hidden: next.filter((s) => s.hidden).map((s) => s.id),
    }));
    setNotice(tr('Разделы меню сохранены — переоткройте клиент или обновите сводку', 'Menu sections saved — reopen the client or refresh the summary'));
  }

  function applyPreset(key: string) {
    const preset = ROLE_PRESETS[key];
    if (!preset) return;
    const next = NAV_SECTIONS.map((row) => ({
      ...row,
      hidden: preset.hidden.includes(row.id),
    }));
    void saveSections(next);
  }

  function onDrop(targetId: string) {
    if (!dragId || dragId === targetId) return;
    const next = [...sections];
    const from = next.findIndex((s) => s.id === dragId);
    const to = next.findIndex((s) => s.id === targetId);
    if (from < 0 || to < 0) return;
    const [row] = next.splice(from, 1);
    next.splice(to, 0, row);
    void saveSections(next);
    setDragId(null);
  }

  async function seedSandbox() {
    if (!window.confirm(tr('Добавить демо-данные песочницы (категории, ячейка, 3 товара с остатком)?', 'Add sandbox demo data (categories, bin, 3 items with stock)?'))) return;
    setSandboxBusy(true);
    try {
      const result = await (window as any).api.configSeedSandbox();
      const c = result?.created || {};
      setNotice(tr(`Песочница: +${c.categories || 0} кат. · +${c.locations || 0} адр. · +${c.items || 0} тов.`, `Sandbox: +${c.categories || 0} cat. · +${c.locations || 0} loc. · +${c.items || 0} items.`));
      setRefreshToken((n) => n + 1);
    } catch (e: any) {
      setNotice(e?.message || tr('Не удалось заполнить песочницу', 'Could not seed sandbox'));
    } finally {
      setSandboxBusy(false);
    }
  }

  async function clearSandbox() {
    if (!window.confirm(tr('Удалить только объекты с префиксом «Песочница · …»? Остальные данные не трогаем.', 'Delete only objects prefixed “Sandbox · …”? Other data is untouched.'))) return;
    setSandboxBusy(true);
    try {
      const result = await (window as any).api.configClearSandbox();
      const c = result?.cleared || {};
      setNotice(tr(`Удалено: ${c.items || 0} тов. · ${c.locations || 0} адр. · ${c.categories || 0} кат.`, `Removed: ${c.items || 0} items · ${c.locations || 0} loc. · ${c.categories || 0} cat.`));
      setRefreshToken((n) => n + 1);
    } catch (e: any) {
      setNotice(e?.message || tr('Не удалось очистить песочницу', 'Could not clear sandbox'));
    } finally {
      setSandboxBusy(false);
    }
  }

  if (!session) {
    return (
      <div className="app-shell launcher-only">
        <div className="title-bar">
          <div className="title-bar-title">{tr('Метрика — Редактор', 'Metrika — Editor')}</div>
          <div className="title-bar-drag" />
        </div>
        <div className="empty" style={{ padding: 48 }}>
          <h3>{tr('Нет сессии', 'No session')}</h3>
          <p>{tr('Откройте редактор из лаунчера кнопкой «Редактор» (вход администратора).', 'Open the editor from the launcher with Editor (admin sign-in).')}</p>
        </div>
      </div>
    );
  }

  if (session.user?.role !== 'admin') {
    return (
      <div className="app-shell launcher-only">
        <div className="title-bar">
          <div className="title-bar-title">{tr('Metrika Home [0.5] — Редактор', 'Metrika Home [0.5] — Editor')}</div>
          <div className="title-bar-drag" />
        </div>
        <div className="form-error page-error">{tr('Редактор доступен только администратору', 'Editor is available to administrators only')}</div>
      </div>
    );
  }

  return (
    <div className="app-shell configurator-app">
      <div className="title-bar">
        <div className="title-bar-title">{tr('Metrika Home [0.5] — Редактор', 'Metrika Home [0.5] — Editor')}</div>
        <div className="title-bar-drag" />
        <div className="title-bar-session">{session.organization?.name || '—'}</div>
      </div>
      <div className="configurator-toolbar">
        <button type="button" className={`filter-chip ${tab === 'meta' ? 'active' : ''}`} onClick={() => setTab('meta')}>{tr('Метаданные', 'Metadata')}</button>
        <button type="button" className={`filter-chip ${tab === 'forms' ? 'active' : ''}`} onClick={() => setTab('forms')}>{tr('Формы', 'Forms')}</button>
        <button type="button" className={`filter-chip ${tab === 'visual' ? 'active' : ''}`} onClick={() => setTab('visual')}>{tr('Визуал', 'Visual')}</button>
        <button type="button" className={`filter-chip ${tab === 'sections' ? 'active' : ''}`} onClick={() => setTab('sections')}>{tr('Разделы', 'Sections')}</button>
        <button type="button" className={`filter-chip ${tab === 'sandbox' ? 'active' : ''}`} onClick={() => setTab('sandbox')}>{tr('Песочница', 'Sandbox')}</button>
        <button type="button" className="btn btn-text" onClick={() => setRefreshToken((n) => n + 1)}>{tr('Обновить', 'Refresh')}</button>
      </div>
      <main className="main configurator-main">
        {tab === 'meta' && (
          <ConfigEditorPage refreshToken={refreshToken} onNotice={setNotice} standalone />
        )}
        {tab === 'visual' && (
          <section className="card settings-card">
            <div className="section-label">{tr('Оформление', 'Appearance')}</div>
            <h2>{tr('Визуал Метрики', 'Metrika look & feel')}</h2>
            <p className="subtext">{tr('Тема по умолчанию для рабочей области организации. Меняйте и сразу смотрите превью — клиент подхватит тему при следующем обновлении настроек.', 'Default theme for the organization workspace. Change and preview — the client picks it up on the next settings refresh.')}</p>
            <div className="form-grid" style={{ marginTop: 16 }}>
              <label>{tr('Тема', 'Theme')}
                <select value={theme} onChange={(e) => void saveTheme(e.target.value)}>
                  <option value="light">{tr('Синяя светлая', 'Blue light')}</option>
                  <option value="dark">{tr('Синяя тёмная', 'Blue dark')}</option>
                  <option value="oled">OLED</option>
                  <option value="aurora">{tr('Аврора', 'Aurora')}</option>
                  <option value="1c-light">{tr('Жёлтая светлая', 'Yellow light')}</option>
                  <option value="1c-dark">{tr('Жёлтая тёмная', 'Yellow dark')}</option>
                </select>
              </label>
            </div>
            <div className={`config-visual-preview theme-preview-${theme}`}>
              <strong>Metrika Home</strong>
              <span>{tr('Превью шапки и акцента', 'Header and accent preview')} · {session.organization?.name}</span>
            </div>
          </section>
        )}
        {tab === 'sections' && (
          <section className="card settings-card">
            <div className="section-label">{tr('Навигация клиента', 'Client navigation')}</div>
            <h2>{tr('Разделы бокового меню', 'Sidebar sections')}</h2>
            <p className="subtext">{tr('Порядок и видимость разделов обычного клиента (не этого окна). Редактор в меню клиента не показывается.', 'Order and visibility of main client sections (not this window). Editor is hidden from the client menu.')}</p>
            <div className="filter-row" style={{ marginTop: 12, flexWrap: 'wrap', gap: 8 }}>
              {Object.entries(ROLE_PRESETS).map(([key, preset]) => (
                <button key={key} type="button" className="btn btn-secondary" onClick={() => applyPreset(key)}>
                  {preset.label}
                </button>
              ))}
            </div>
            <div className="config-section-list">
              {sections.map((row) => (
                <div
                  key={row.id}
                  className={`config-section-row ${dragId === row.id ? 'dragging' : ''}`}
                  draggable
                  onDragStart={() => setDragId(row.id)}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={() => onDrop(row.id)}
                >
                  <span className="config-tree-twist">⠿</span>
                  <strong>{row.label}</strong>
                  <span className="mono subtext">{row.id}</span>
                  <label style={{ marginLeft: 'auto', display: 'flex', gap: 6, alignItems: 'center' }}>
                    <input
                      type="checkbox"
                      checked={!row.hidden}
                      onChange={(e) => {
                        const next = sections.map((s) => (s.id === row.id ? { ...s, hidden: !e.target.checked } : s));
                        void saveSections(next);
                      }}
                    />
                    {tr('Показывать', 'Show')}
                  </label>
                </div>
              ))}
            </div>
          </section>
        )}
        {tab === 'forms' && (
          <CustomFormsEditor onNotice={setNotice} refreshToken={refreshToken} />
        )}
        {tab === 'sandbox' && (
          <section className="card settings-card">
            <div className="section-label">{tr('Эксперименты', 'Experiments')}</div>
            <h2>{tr('Песочница Метрики', 'Metrika sandbox')}</h2>
            <p className="subtext">
              {tr('Отдельное окно конфигуратора — безопасная зона для правки метаданных, меню и демо-данных.', 'Separate configurator window — safe zone for metadata, menu, and demo data.')}
              {tr('Объекты песочницы помечены префиксом «Песочница · …» и удаляются одной кнопкой.', 'Sandbox objects use the “Sandbox · …” prefix and are removed in one click.')}
            </p>
            <div className="sandbox-actions" style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginTop: 16 }}>
              <button type="button" className="btn btn-primary" disabled={sandboxBusy} onClick={() => void seedSandbox()}>
                {tr('Заполнить демо-данными', 'Seed demo data')}
              </button>
              <button type="button" className="btn btn-danger" disabled={sandboxBusy} onClick={() => void clearSandbox()}>
                {tr('Убрать демо-данные', 'Remove demo data')}
              </button>
              <button type="button" className="btn btn-secondary" onClick={() => setTab('meta')}>
                {tr('К метаданным →', 'To metadata →')}
              </button>
            </div>
            <ul className="config-welcome-list" style={{ marginTop: 18 }}>
              <li><b>{tr('Метаданные', 'Metadata')}</b> {tr(' — дерево справочников/документов/регистров и прямая правка SQLite', ' — directory/document/register tree and direct SQLite edit')}</li>
              <li><b>{tr('Формы', 'Forms')}</b> — создание новых форм и типов данных без кода; клиент читает их как разделы</li>
              <li><b>{tr('Визуал', 'Visual')}</b> — тема организации</li>
              <li><b>{tr('Разделы', 'Sections')}</b> — состав и порядок меню обычного клиента + пресеты</li>
              <li><b>{tr('Песочница', 'Sandbox')}</b> — демо-склад для проверки сценариев без порчи боевых справочников</li>
            </ul>
          </section>
        )}
      </main>
      {notice && <div className="toast" role="status">{notice}</div>}
    </div>
  );
}

function CustomFormsEditor({ onNotice, refreshToken }: { onNotice: (m: string) => void; refreshToken: number }) {
  const { tr } = useI18n();
  const [forms, setForms] = useState<any[]>([]);
  const [editing, setEditing] = useState<any | null>(null);
  const [form, setForm] = useState({
    code: '', title: '', nav_label: '', description: '',
    fieldsText: tr('name|Наименование|text\nnote|Примечание|text', 'name|Title|text\nnote|Note|text'),
    is_active: true,
  });
  const [rows, setRows] = useState<any[]>([]);
  const [selectedFormId, setSelectedFormId] = useState<number | null>(null);
  const [rowDraft, setRowDraft] = useState<Record<string, string>>({});

  async function load() {
    try {
      const list = await (window as any).api.listCustomForms();
      setForms(list || []);
    } catch (e: any) {
      onNotice(e?.message || tr('Не удалось загрузить формы', 'Could not load forms'));
    }
  }

  useEffect(() => { void load(); }, [refreshToken]);

  useEffect(() => {
    if (!selectedFormId) { setRows([]); return; }
    (window as any).api.listCustomFormRows(selectedFormId).then((r: any[]) => setRows(r || [])).catch(() => setRows([]));
  }, [selectedFormId, refreshToken]);

  function parseFields(text: string) {
    return text.split('\n').map((line) => line.trim()).filter(Boolean).map((line) => {
      const [key, label, type] = line.split('|').map((p) => p.trim());
      return { key: key || 'field', label: label || key || tr('Поле', 'Field'), type: type || 'text' };
    });
  }

  function openForm(row?: any) {
    setEditing(row || {});
    if (row) {
      let fieldsText = '';
      try {
        const fields = JSON.parse(row.fields_json || '[]');
        fieldsText = (fields || []).map((f: any) => `${f.key}|${f.label}|${f.type || 'text'}`).join('\n');
      } catch { fieldsText = ''; }
      setForm({
        code: row.code || '',
        title: row.title || '',
        nav_label: row.nav_label || '',
        description: row.description || '',
        fieldsText,
        is_active: row.is_active !== 0,
      });
    } else {
      setForm({
        code: '', title: '', nav_label: '', description: '',
        fieldsText: tr('name|Наименование|text\nnote|Примечание|text', 'name|Title|text\nnote|Note|text'),
        is_active: true,
      });
    }
  }

  async function saveForm(event: React.FormEvent) {
    event.preventDefault();
    try {
      const saved = await (window as any).api.saveCustomForm({
        id: editing?.id,
        code: form.code,
        title: form.title,
        nav_label: form.nav_label || form.title,
        description: form.description,
        fields: parseFields(form.fieldsText),
        is_active: form.is_active ? 1 : 0,
      });

      try {
        const raw = await (window as any).api.getSetting('workspace.nav', '');
        const parsed = raw ? JSON.parse(raw) : { order: [], hidden: [] };
        const pageId = `custom_${saved.code}`;
        const order = Array.isArray(parsed.order) ? parsed.order : [];
        if (!order.includes(pageId)) {
          await (window as any).api.setSetting('workspace.nav', JSON.stringify({
            order: [...order, pageId],
            hidden: Array.isArray(parsed.hidden) ? parsed.hidden : [],
            customLabels: { ...(parsed.customLabels || {}), [pageId]: saved.nav_label || saved.title },
          }));
        }
      } catch {  }
      setEditing(null);
      await load();
      onNotice(tr('Форма сохранена. Раздел появится в клиенте после обновления меню.', 'Form saved. Section appears in the client after menu refresh.'));
    } catch (e: any) {
      onNotice(e?.message || tr('Ошибка сохранения формы', 'Could not save form'));
    }
  }

  const selected = forms.find((f) => Number(f.id) === Number(selectedFormId));
  let selectedFields: any[] = [];
  try { selectedFields = JSON.parse(selected?.fields_json || '[]'); } catch { selectedFields = []; }

  return (
    <section className="card settings-card">
      <div className="section-label">{tr('Конструктор', 'Builder')}</div>
      <h2>{tr('Пользовательские формы', 'Custom forms')}</h2>
      <p className="subtext">
        {tr('Создавайте новые типы данных и карточки без программирования. Поля задаются строками', 'Create new data types and cards without coding. Fields are defined as lines')}
        {tr('«ключ|Подпись|text». Данные вводятся справа — клиент Метрики читает формы как рабочие разделы.', '“key|Label|text”. Data is entered on the right — the Metrika client uses forms as workspace sections.')}
      </p>
      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(240px, 320px) 1fr', gap: 16, marginTop: 16 }}>
        <div>
          <button type="button" className="btn btn-primary" style={{ marginBottom: 10 }} onClick={() => openForm()}>{tr('Новая форма', 'New form')}</button>
          <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: 6 }}>
            {forms.map((f) => (
              <li key={f.id}>
                <button
                  type="button"
                  className={`btn ${selectedFormId === f.id ? 'btn-primary' : 'btn-secondary'}`}
                  style={{ width: '100%', textAlign: 'left' }}
                  onClick={() => setSelectedFormId(Number(f.id))}
                >
                  {f.title}{f.is_active ? '' : tr(' (скрыта)', ' (hidden)')}
                </button>
              </li>
            ))}
          </ul>
        </div>
        <div>
          {selected ? (
            <>
              <div style={{ display: 'flex', gap: 8, marginBottom: 12, flexWrap: 'wrap' }}>
                <button type="button" className="btn btn-secondary" onClick={() => openForm(selected)}>{tr('Изменить форму', 'Edit form')}</button>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => void (window as any).api.deleteCustomForm(selected.id).then(load).then(() => setSelectedFormId(null))}
                >
                  {tr('Скрыть форму', 'Hide form')}
                </button>
              </div>
              <h3 style={{ marginTop: 0 }}>{selected.title}</h3>
              <p className="muted">{tr('Код:', 'Code:')} {selected.code}</p>
              <div className="form-grid" style={{ marginBottom: 12 }}>
                {selectedFields.map((field) => (
                  <label key={field.key}>
                    {field.label}
                    <input
                      value={rowDraft[field.key] || ''}
                      onChange={(e) => setRowDraft({ ...rowDraft, [field.key]: e.target.value })}
                    />
                  </label>
                ))}
              </div>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => {
                  void (window as any).api.saveCustomFormRow({ form_id: selected.id, data: rowDraft })
                    .then(() => (window as any).api.listCustomFormRows(selected.id))
                    .then((r: any[]) => { setRows(r || []); setRowDraft({}); onNotice(tr('Запись добавлена', 'Record added')); })
                    .catch((e: any) => onNotice(e?.message || tr('Ошибка', 'Error')));
                }}
              >
                {tr('Добавить запись', 'Add record')}
              </button>
              <div className="table-scroll" style={{ marginTop: 16 }}>
                <table>
                  <thead>
                    <tr>
                      {selectedFields.map((f) => <th key={f.key}>{f.label}</th>)}
                      <th />
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((row) => {
                      let data: any = {};
                      try { data = JSON.parse(row.data_json || '{}'); } catch { data = {}; }
                      return (
                        <tr key={row.id}>
                          {selectedFields.map((f) => <td key={f.key}>{data[f.key] ?? '—'}</td>)}
                          <td>
                            <button
                              type="button"
                              className="btn btn-secondary"
                              onClick={() => void (window as any).api.deleteCustomFormRow(row.id)
                                .then(() => (window as any).api.listCustomFormRows(selected.id))
                                .then((r: any[]) => setRows(r || []))}
                            >
                              {tr('Удалить', 'Delete')}
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          ) : (
            <p className="muted">{tr('Выберите форму слева или создайте новую.', 'Select a form on the left or create a new one.')}</p>
          )}
        </div>
      </div>

      {editing && (
        <form className="form-grid card" style={{ marginTop: 16, padding: 16 }} onSubmit={saveForm}>
          <h3 className="span-2" style={{ margin: 0 }}>{editing.id ? tr('Изменить форму', 'Edit form') : tr('Новая форма', 'New form')}</h3>
          <label>{tr('Код', 'Code')}<input value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} placeholder="claims" /></label>
          <label>{tr('Название', 'Title')}<input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required /></label>
          <label>{tr('Пункт меню', 'Menu item')}<input value={form.nav_label} onChange={(e) => setForm({ ...form, nav_label: e.target.value })} placeholder={tr('Претензии', 'Claims')} /></label>
          <label style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <input type="checkbox" checked={form.is_active} onChange={(e) => setForm({ ...form, is_active: e.target.checked })} />
            {tr('Активна', 'Active')}
          </label>
          <label className="span-2">{tr('Описание', 'Description')}<input value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></label>
          <label className="span-2">{tr('Поля (ключ|Подпись|тип, по строке)', 'Fields (key|Label|type, per line)')}
            <textarea value={form.fieldsText} onChange={(e) => setForm({ ...form, fieldsText: e.target.value })} rows={8} />
          </label>
          <div className="modal-actions span-2">
            <button type="button" className="btn btn-secondary" onClick={() => setEditing(null)}>{tr('Отмена', 'Cancel')}</button>
            <button type="submit" className="btn btn-primary">{tr('Сохранить форму', 'Save form')}</button>
          </div>
        </form>
      )}
    </section>
  );
}
