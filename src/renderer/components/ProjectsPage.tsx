import { useEffect, useMemo, useState } from 'react';
import ItemPickerDialog from './ItemPickerDialog';
import DateField from './DateField';
import LocationPicker from './LocationPicker';
import ThemedSelect from './ThemedSelect';
import { useCurrency } from '../currency';
import { useI18n } from '../i18n';
import { askConfirm, askPrompt } from '../confirm';

type OrderForm = {
  name: string;
  description: string;
  target_name: string;
  build_quantity: number;
  priority: string;
  due_date: string;
  planned_start: string;
  assignee_user_id: string;
  assignee_name: string;
  control_note: string;
  result_item_id: string;
  result_location_id: string;
};

const emptyForm = (): OrderForm => ({
  name: '', description: '', target_name: '', build_quantity: 1, priority: 'normal', due_date: '',
  planned_start: '', assignee_user_id: '', assignee_name: '', control_note: '',
  result_item_id: '', result_location_id: '',
});

function isOverdue(project: any) {
  if (!project?.due_date) return false;
  if (['consumed', 'finished', 'completed'].includes(String(project.status))) return false;
  return String(project.due_date) < new Date().toISOString().slice(0, 10);
}

const STATUS_BADGE: Record<string, string> = {
  'В наличии': 'in',
  'Отсутствует': 'out',
  'Недостаточно': 'out',
  'Зарезервировано': 'reserve',
};

const HOLDING = new Set(['reserved', 'picking', 'picked', 'assembly']);

export default function ProjectsPage({
  refreshToken,
  onChanged,
  focusProjectId,
  onFocusConsumed,
}: {
  refreshToken: number;
  onChanged: () => void;
  focusProjectId?: number | null;
  onFocusConsumed?: () => void;
}) {
  const { tr, t, locale } = useI18n();
  const numberLocale = locale === 'en' ? 'en-US' : 'ru-RU';
  const STATUS_LABEL = useMemo(() => ({
    draft: tr('Черновик', 'Draft'),
    in_progress: tr('В работе', 'In progress'),
    reserved: tr('Зарезервирован', 'Reserved'),
    picking: tr('Комплектация', 'Picking'),
    picked: tr('Скомплектован', 'Picked'),
    assembly: tr('Сборка', 'Assembly'),
    consumed: tr('Списан', 'Issued'),
    finished: tr('Завершен', 'Finished'),
    completed: tr('Завершен', 'Finished'),
  }), [tr, locale]);
  const statusLabel = (raw: string | null | undefined) => {
    const key = String(raw || '').trim();
    return (STATUS_LABEL as Record<string, string>)[key] || key || '—';
  };
  const statusBadgeClass = (raw: string | null | undefined) => {
    const key = String(raw || '');
    if (key === 'draft' || key === 'in_progress') return 'move';
    if (HOLDING.has(key)) return 'reserve';
    if (['consumed', 'finished', 'completed'].includes(key)) return 'in';
    return 'move';
  };
  const PRIORITY_LABEL = useMemo(() => ({
    low: tr('Низкий', 'Low'),
    normal: tr('Обычный', 'Normal'),
    high: tr('Высокий', 'High'),
    urgent: tr('Срочный', 'Urgent'),
  }), [tr, locale]);
  const COMPONENT_STATUS_LABEL = useMemo(() => ({
    'В наличии': tr('В наличии', 'In stock'),
    'Отсутствует': tr('Отсутствует', 'Missing'),
    'Недостаточно': tr('Недостаточно', 'Insufficient'),
    'Зарезервировано': tr('Зарезервировано', 'Reserved'),
  }), [tr, locale]);
  const unitPcs = tr('шт.', 'pcs');
  const unitPack = tr('уп.', 'pack');
  const { symbol } = useCurrency();
  const [projects, setProjects] = useState<any[]>([]);
  const [items, setItems] = useState<any[]>([]);
  const [selected, setSelected] = useState<any | null>(null);
  const [components, setComponents] = useState<any[]>([]);
  const [pickList, setPickList] = useState<any[]>([]);
  const [detailTab, setDetailTab] = useState<'bom' | 'pick' | 'ops'>('bom');
  const [form, setForm] = useState<OrderForm>(emptyForm());
  const [editing, setEditing] = useState<any>(null);
  const [editForm, setEditForm] = useState<OrderForm>(emptyForm());
  const [pickerOpen, setPickerOpen] = useState(false);
  const [projectSearch, setProjectSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [assigneeFilter, setAssigneeFilter] = useState('all');
  const [showCreate, setShowCreate] = useState(false);
  const [error, setError] = useState('');
  const [savedViews, setSavedViews] = useState<any[]>([]);
  const [viewName, setViewName] = useState('');
  const [activeViewId, setActiveViewId] = useState<number | null>(null);
  const [users, setUsers] = useState<any[]>([]);
  const [operations, setOperations] = useState<any[]>([]);
  const [opTitle, setOpTitle] = useState('');
  const [planBusy, setPlanBusy] = useState(false);

  async function reloadViews() {
    try {
      const rows = await (window as any).api.listSavedListViews('projects');
      setSavedViews(Array.isArray(rows) ? rows : []);
    } catch {
      setSavedViews([]);
    }
  }

  function applyView(row: any) {
    try {
      const params = typeof row.params_json === 'string' ? JSON.parse(row.params_json || '{}') : (row.params || {});
      setProjectSearch(String(params.search || ''));
      setStatusFilter(String(params.statusFilter || 'all'));
      setAssigneeFilter(String(params.assigneeFilter || 'all'));
      setActiveViewId(Number(row.id) || null);
    } catch {
      setError(tr('Не удалось применить представление', 'Failed to apply view'));
    }
  }

  async function saveCurrentView() {
    const name = viewName.trim()
      || (projectSearch.trim() ? `${tr('Поиск', 'Search')}: ${projectSearch.trim()}` : statusFilter !== 'all' ? `${tr('Статус', 'Status')}: ${STATUS_LABEL[statusFilter] || statusFilter}` : tr('Проекты', 'Projects'));
    try {
      await (window as any).api.saveListView({
        name,
        list_key: 'projects',
        params: { search: projectSearch, statusFilter, assigneeFilter },
      });
      setViewName('');
      await reloadViews();
    } catch (e: any) {
      setError(e?.message || tr('Не удалось сохранить представление', 'Failed to save view'));
    }
  }

  async function removeView(id: number) {
    try {
      await (window as any).api.deleteSavedListView(id);
      if (activeViewId === id) setActiveViewId(null);
      await reloadViews();
    } catch (e: any) {
      setError(e?.message || tr('Не удалось удалить представление', 'Failed to delete view'));
    }
  }

  async function load() {
    setProjects((await (window as any).api.getProjects()) || []);
    setItems((await (window as any).api.getItems()) || []);
    try {
      const session = await (window as any).api.getAuthSession?.();
      const orgId = session?.organization?.id;
      setUsers((await (window as any).api.listUsers?.(orgId)) || []);
    } catch {
      setUsers([]);
    }
  }

  function money(n: any) {
    const v = Number(n);
    if (!Number.isFinite(v)) return '—';
    return `${v.toLocaleString(numberLocale, { maximumFractionDigits: 2 })} ${symbol}`;
  }
  async function loadOperations(projectId: number) {
    try {
      setOperations((await (window as any).api.listProjectOperations(projectId)) || []);
    } catch {
      setOperations([]);
    }
  }
  async function loadDetails(order: any) {
    setSelected(order);
    setError('');
    setComponents((await (window as any).api.getProjectDetails(order.id)) || []);
    await loadOperations(order.id);
    if (HOLDING.has(order.status) || order.status === 'consumed') {
      setPickList((await (window as any).api.getProjectPickList(order.id)) || []);
    } else {
      setPickList([]);
    }
  }
  useEffect(() => { load(); }, [refreshToken]);
  useEffect(() => { void reloadViews(); }, [refreshToken]);

  function applyAssigneeToForm(next: OrderForm, userId: string): OrderForm {
    const user = users.find((u) => String(u.id) === String(userId));
    if (!user) return { ...next, assignee_user_id: userId, assignee_name: userId ? next.assignee_name : '' };
    const fio = [user.last_name, user.first_name || user.display_name, user.middle_name].filter(Boolean).join(' ')
      || user.display_name || user.login;
    return { ...next, assignee_user_id: userId, assignee_name: fio };
  }

  useEffect(() => {
    if (focusProjectId == null) return;
    void (async () => {
      try {
        const list = await (window as any).api.getProjects() || [];
        const order = (list || []).find((p: any) => Number(p.id) === Number(focusProjectId));
        if (order) await loadDetails(order);
      } catch {  }
      finally { onFocusConsumed?.(); }
    })();
  }, [focusProjectId]);
  useEffect(() => { if (selected) { const current = projects.find((p) => p.id === selected.id); if (current) setSelected(current); } }, [projects]);

  async function create(event: React.FormEvent) {
    event.preventDefault();
    setError('');
    if (!form.name.trim()) { setError(tr('Заполните название заказа', 'Enter order name')); return; }
    try {
      const payload = {
        ...form,
        assignee_user_id: form.assignee_user_id ? Number(form.assignee_user_id) : null,
        result_item_id: form.result_item_id ? Number(form.result_item_id) : null,
        result_location_id: form.result_location_id ? Number(form.result_location_id) : null,
      };
      const result = await (window as any).api.createProject(payload);
      setForm(emptyForm());
      setShowCreate(false);
      await load();
      const freshList = (await (window as any).api.getProjects()) || [];
      const created = freshList.find((p: any) => p.id === result.id);
      if (created) await loadDetails(created);
      onChanged();
    } catch (createError: any) { setError(createError?.message || tr('Не удалось создать заказ-наряд', 'Failed to create work order')); }
  }

  function startEdit(project: any) {
    setEditing(project);
    setEditForm({
      name: project.name || '',
      description: project.description || '',
      target_name: project.target_name || project.name || '',
      build_quantity: Number(project.build_quantity) || 1,
      priority: project.priority || 'normal',
      due_date: project.due_date || '',
      planned_start: project.planned_start || '',
      assignee_user_id: project.assignee_user_id ? String(project.assignee_user_id) : '',
      assignee_name: project.assignee_name || '',
      control_note: project.control_note || '',
      result_item_id: project.result_item_id ? String(project.result_item_id) : '',
      result_location_id: project.result_location_id ? String(project.result_location_id) : '',
    });
  }

  async function saveEdit(event: React.FormEvent) {
    event.preventDefault();
    setError('');
    if (!editForm.name.trim()) { setError(tr('Заполните название заказа', 'Enter order name')); return; }
    try {
      await (window as any).api.updateProject(editing.id, {
        ...editForm,
        assignee_user_id: editForm.assignee_user_id ? Number(editForm.assignee_user_id) : null,
        result_item_id: editForm.result_item_id ? Number(editForm.result_item_id) : null,
        result_location_id: editForm.result_location_id ? Number(editForm.result_location_id) : null,
      });
      setEditing(null);
      await load();
      const freshList = (await (window as any).api.getProjects()) || [];
      const updated = freshList.find((p: any) => p.id === editing.id);
      if (updated) await loadDetails(updated);
      onChanged();
    } catch (saveError: any) { setError(saveError?.message || tr('Не удалось обновить заказ-наряд', 'Failed to update work order')); }
  }

  async function pickComponent(item: any, quantity: number) {
    if (!selected) return;
    setError('');
    try {
      await (window as any).api.addProjectItem(selected.id, Number(item.id), Number(quantity));
      setPickerOpen(false);
      await loadDetails(selected);
      onChanged();
    } catch (addError: any) {
      setError(addError?.message || tr('Не удалось добавить компонент', 'Failed to add component'));
    }
  }

  async function copyOrder(project: any) {
    try {
      setError('');
      const result = await (window as any).api.copyProject(project.id);
      await load();
      const fresh = ((await (window as any).api.getProjects()) || []).find((p: any) => p.id === result.id);
      if (fresh) await loadDetails(fresh);
      onChanged();
    } catch (e: any) { setError(e?.message || tr('Не удалось скопировать', 'Failed to copy')); }
  }

  async function advance(status: string) {
    try {
      setError('');
      await (window as any).api.setProjectStatus(selected.id, status);
      await load();
      await loadDetails({ ...selected, status });
      onChanged();
    } catch (e: any) { setError(e?.message || tr('Не удалось сменить статус', 'Failed to change status')); }
  }

  async function reloadSelected(fallbackStatus?: string) {
    await load();
    const freshList = (await (window as any).api.getProjects()) || [];
    const fresh = freshList.find((p: any) => p.id === selected.id) || (fallbackStatus ? { ...selected, status: fallbackStatus } : null);
    if (fresh) await loadDetails(fresh);
  }
  async function reserve() {
    if (!(await askConfirm(tr(`Закрепить компоненты за заказом ${selected.order_no || selected.name}? Они станут недоступны для обычного расхода.`, `Reserve components for order ${selected.order_no || selected.name}? They will be unavailable for general issue.`)))) return;
    try {
      setError('');
      await (window as any).api.reserveProject(selected.id);
      await reloadSelected('reserved');
      setDetailTab('pick');
      onChanged();
    } catch (reserveError: any) {
      setError(reserveError?.message || tr('Не удалось зарезервировать заказ', 'Failed to reserve order'));
    }
  }
  async function release() {
    if (!(await askConfirm(tr('Снять резерв и очистить результаты сканирования комплекта?', 'Release reserve and clear kit scan results?')))) return;
    try {
      setError('');
      await (window as any).api.releaseProject(selected.id);
      await reloadSelected('draft');
      setDetailTab('bom');
      onChanged();
    } catch (releaseError: any) {
      setError(releaseError?.message || tr('Не удалось снять резерв', 'Failed to release reserve'));
    }
  }
  async function consume() {
    if (!(await askConfirm(tr(`Списать зарезервированные компоненты для заказа ${selected.order_no || selected.name}?`, `Issue reserved components for order ${selected.order_no || selected.name}?`)))) return;
    try {
      setError('');
      await (window as any).api.consumeProject(selected.id);
      await reloadSelected('consumed');
      onChanged();
    } catch (consumeError: any) {
      setError(consumeError?.message || tr('Недостаточно компонентов для сборки', 'Insufficient components for assembly'));
    }
  }
  async function complete() {
    if (!(await askConfirm(tr(`Завершить заказ ${selected.order_no || selected.name}?`, `Complete order ${selected.order_no || selected.name}?`)))) return;
    try {
      setError('');
      await (window as any).api.completeProjectTask(selected.id);
      await reloadSelected('finished');
      onChanged();
    } catch (e: any) {
      setError(e?.message || tr('Не удалось завершить заказ', 'Failed to complete order'));
    }
  }
  async function remove(project: any) {
    if (!(await askConfirm(tr(`Удалить заказ-наряд ${project.order_no || project.name}? Спецификация и сканы этого заказа будут удалены.`, `Delete work order ${project.order_no || project.name}? BOM and scans for this order will be removed.`)))) return;
    try {
      await (window as any).api.deleteProject(project.id);
      if (selected?.id === project.id) { setSelected(null); setComponents([]); setPickList([]); }
      if (editing?.id === project.id) setEditing(null);
      await load();
      onChanged();
    } catch (removeError: any) { setError(removeError?.message || tr('Не удалось удалить заказ-наряд', 'Failed to delete work order')); }
  }
  async function print() { setError(''); const file = await (window as any).api.printProject(selected.id); if (file) setError(tr(`Документ сохранен: ${file}`, `Document saved: ${file}`)); }

  const progress = components.length ? Math.round(components.reduce((sum, row) => sum + Math.min(1, HOLDING.has(selected?.status) || selected?.status === 'consumed' || selected?.status === 'finished' || selected?.status === 'completed' ? row.scanned / row.required : row.available / row.required), 0) / components.length * 100) : 0;

  async function savePlan() {
    if (!selected) return;
    setPlanBusy(true);
    setError('');
    try {
      const updated = await (window as any).api.assignProject(selected.id, {
        assignee_user_id: selected.assignee_user_id || null,
        assignee_name: selected.assignee_name || null,
        planned_start: selected.planned_start || null,
        due_date: selected.due_date || null,
        control_note: selected.control_note || null,
      });
      await load();
      if (updated) await loadDetails(updated);
    } catch (e: any) {
      setError(e?.message || tr('Не удалось сохранить план', 'Failed to save plan'));
    } finally {
      setPlanBusy(false);
    }
  }

  function projectListMeta(project: any) {
    const parts: string[] = [
      `${tr('тираж', 'batch')} ${project.build_quantity ?? 1}`,
    ];
    if (project.priority && project.priority !== 'normal') {
      parts.push(PRIORITY_LABEL[project.priority] || project.priority);
    }
    if (project.assignee_name) parts.push(project.assignee_name);
    if (project.due_date) parts.push(`${tr('до', 'due')} ${project.due_date}`);
    if (isOverdue(project)) parts.push(tr('просрочен', 'overdue'));
    if (project.planned_cost != null) {
      parts.push(`${tr('план', 'plan')} ${Number(project.planned_cost).toLocaleString(numberLocale, { maximumFractionDigits: 0 })}`);
    }
    if (HOLDING.has(project.status) && project.wip_value != null) {
      parts.push(`${tr('НЗП', 'WIP')} ${Number(project.wip_value).toLocaleString(numberLocale, { maximumFractionDigits: 0 })}`);
    }
    if (project.actual_cost != null) {
      parts.push(`${tr('факт', 'actual')} ${Number(project.actual_cost).toLocaleString(numberLocale, { maximumFractionDigits: 0 })}`);
    }
    if (Number(project.ops_total) > 0) {
      parts.push(`${tr('операции', 'ops')} ${project.ops_done || 0}/${project.ops_total}`);
    }
    return parts.join(' — ');
  }

  const filteredProjects = useMemo(() => {
    const query = projectSearch.trim().toLocaleLowerCase();
    return projects.filter((project) => {
      const statusOk = statusFilter === 'all'
        || project.status === statusFilter
        || (statusFilter === 'finished' && project.status === 'completed')
        || (statusFilter === 'overdue' && isOverdue(project));
      const assigneeOk = assigneeFilter === 'all'
        || (assigneeFilter === 'unassigned' && !project.assignee_name && !project.assignee_user_id)
        || String(project.assignee_user_id || '') === assigneeFilter
        || String(project.assignee_name || '').toLocaleLowerCase() === assigneeFilter.toLocaleLowerCase();
      const text = `${project.order_no || ''} ${project.name || ''} ${project.target_name || ''} ${project.description || ''} ${project.assignee_name || ''}`.toLocaleLowerCase();
      return statusOk && assigneeOk && (!query || text.includes(query));
    });
  }, [projects, projectSearch, statusFilter, assigneeFilter]);

  const recentProjects = useMemo(() => projects.slice(0, 5), [projects]);

  return <>
    <div className="page-header">
      <div>
        <div className="section-label">{tr('Операции', 'Operations')}</div>
        <h1>{t('projects')}</h1>
        <p>{tr('Спецификация, резерв, комплектация, списание', 'BOM, reserve, picking, issue')}</p>
      </div>
      <button type="button" className="btn btn-primary" onClick={() => setShowCreate((v) => !v)}>{showCreate ? tr('Скрыть форму', 'Hide form') : tr('Создать заказ', 'Create order')}</button>
    </div>
    <div className="project-layout">
      <section className="card project-list warehouse-panel">
        <div className="table-header"><h2>{tr('Заказы-наряды', 'Work orders')}</h2><span className="warehouse-count">{filteredProjects.length} / {projects.length}</span></div>
        {showCreate && (
          <form className="project-create order-create" onSubmit={create}>
            <input placeholder={tr('Название заказа *', 'Order name *')} value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} />
            <input placeholder={tr('Изделие', 'Product')} value={form.target_name} onChange={(event) => setForm({ ...form, target_name: event.target.value })} />
            <input placeholder={tr('Описание', 'Description')} value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} />
            <select value={form.priority} onChange={(event) => setForm({ ...form, priority: event.target.value })}>
              <option value="low">{tr('Приоритет: Низкий', 'Priority: Low')}</option>
              <option value="normal">{tr('Приоритет: Обычный', 'Priority: Normal')}</option>
              <option value="high">{tr('Приоритет: Высокий', 'Priority: High')}</option>
              <option value="urgent">{tr('Приоритет: Срочный', 'Priority: Urgent')}</option>
            </select>
            <DateField label={tr('Старт', 'Start')} value={form.planned_start} onChange={(planned_start) => setForm({ ...form, planned_start })} />
            <DateField label={tr('Срок', 'Due')} value={form.due_date} onChange={(due_date) => setForm({ ...form, due_date })} />
            <select
              value={form.assignee_user_id}
              onChange={(e) => setForm(applyAssigneeToForm(form, e.target.value))}
            >
              <option value="">{tr('Исполнитель не назначен', 'No assignee')}</option>
              {users.map((u) => (
                <option key={u.id} value={u.id}>{[u.last_name, u.first_name || u.display_name].filter(Boolean).join(' ') || u.login}</option>
              ))}
            </select>
            <input placeholder={tr('Заметка контроля', 'QC note')} value={form.control_note} onChange={(e) => setForm({ ...form, control_note: e.target.value })} />
            <input type="number" min="1" placeholder={tr('Тираж', 'Batch qty')} value={form.build_quantity} onChange={(event) => setForm({ ...form, build_quantity: Number(event.target.value) })} />
            <select value={form.result_item_id} onChange={(e) => setForm({ ...form, result_item_id: e.target.value })}>
              <option value="">{tr('ГП на склад: не оприходовать', 'FG to stock: do not post')}</option>
              {items.filter((row) => row.item_type !== 'service').slice(0, 500).map((row) => (
                <option key={row.id} value={row.id}>{row.name}{row.sku ? `, ${row.sku}` : ''}</option>
              ))}
            </select>
            {form.result_item_id && (
              <LocationPicker
                label={tr('Ячейка прихода ГП', 'FG receipt bin')}
                value={form.result_location_id}
                onChange={(result_location_id) => setForm({ ...form, result_location_id })}
                allowEmpty
                emptyLabel={tr('Из первой ячейки резерва', 'From first reserve bin')}
              />
            )}
            <button className="btn btn-primary">{tr('Создать', 'Create')}</button>
          </form>
        )}
        <div className="warehouse-toolbar-dense">
          <div className="warehouse-toolbar-row">
            <label className="warehouse-field warehouse-field-grow">
              <span>{tr('Поиск', 'Search')}</span>
              <input aria-label={tr('Поиск проекта', 'Search project')} placeholder={tr('Номер, изделие', 'Number, product')} value={projectSearch} onChange={(event) => { setProjectSearch(event.target.value); setActiveViewId(null); }} />
            </label>
          </div>
          <div className="warehouse-toolbar-row">
            <label className="warehouse-field">
              <span>{tr('Статус', 'Status')}</span>
              <ThemedSelect
                aria-label={tr('Фильтр статуса', 'Status filter')}
                value={statusFilter}
                onChange={(next) => { setStatusFilter(next); setActiveViewId(null); }}
                options={[
                  { value: 'all', label: tr('Все', 'All') },
                  { value: 'overdue', label: tr('Просроченные', 'Overdue') },
                  ...Object.entries(STATUS_LABEL).filter(([k]) => k !== 'completed').map(([value, label]) => ({ value, label })),
                ]}
              />
            </label>
            <label className="warehouse-field">
              <span>{tr('Исполнитель', 'Assignee')}</span>
              <ThemedSelect
                aria-label={tr('Фильтр исполнителя', 'Assignee filter')}
                value={assigneeFilter}
                onChange={(next) => { setAssigneeFilter(next); setActiveViewId(null); }}
                options={[
                  { value: 'all', label: tr('Все', 'All') },
                  { value: 'unassigned', label: tr('Без исполнителя', 'Unassigned') },
                  ...users.map((u) => ({
                    value: String(u.id),
                    label: [u.last_name, u.first_name || u.display_name].filter(Boolean).join(' ') || u.login,
                  })),
                ]}
              />
            </label>
            <label className="warehouse-field warehouse-field-view">
              <span>{tr('Срез', 'View')}</span>
              <input
                value={viewName}
                onChange={(e) => setViewName(e.target.value)}
                placeholder={tr('Название', 'Name')}
                onKeyDown={(e) => { if (e.key === 'Enter') void saveCurrentView(); }}
              />
            </label>
            <button type="button" className="btn btn-secondary warehouse-toolbar-inline-btn" onClick={() => void saveCurrentView()}>{tr('Сохранить', 'Save')}</button>
          </div>
        </div>
        {savedViews.length > 0 && (
          <div className="warehouse-toolbar-filters">
            {savedViews.map((row) => (
              <span key={row.id} className={`filter-chip ${activeViewId === row.id ? 'active' : ''}`}>
                <button type="button" className="btn btn-text warehouse-view-name" onClick={() => applyView(row)}>{row.name}</button>
                <button type="button" className="btn btn-text warehouse-view-remove" title={tr('Удалить', 'Delete')} onClick={() => void removeView(row.id)}>×</button>
              </span>
            ))}
          </div>
        )}
        {!projectSearch && statusFilter === 'all' && recentProjects.length > 0 && (
          <div className="project-recent">
            <div className="section-label">{tr('Последние', 'Recent')}</div>
            <div className="project-recent-chips">
              {recentProjects.map((project) => (
                <button key={`r-${project.id}`} type="button" className={`filter-chip ${selected?.id === project.id ? 'active' : ''}`} onClick={() => loadDetails(project)}>
                  {project.order_no}
                </button>
              ))}
            </div>
          </div>
        )}
        {filteredProjects.map((project) => (
          <div className="project-entry" key={project.id}>
            <button className={`project-row ${selected?.id === project.id ? 'active' : ''}`} onClick={() => loadDetails(project)}>
              <span>
                <strong className="project-row-title">{project.order_no || `WO-${String(project.id).padStart(4, '0')}`} — {project.target_name || project.name}</strong>
                <span className="project-row-meta">
                  <span className={`type-badge ${statusBadgeClass(project.status)}`}>{statusLabel(project.status)}</span>
                  <span className="project-row-meta-text">{projectListMeta(project)}</span>
                </span>
              </span>
              <span className="project-component-count">{project.component_count} {tr('поз.', 'lines')}</span>
            </button>
            <div className="project-entry-actions">
              {project.status === 'draft' && <button className="btn btn-text" onClick={() => startEdit(project)}>{tr('Настроить', 'Configure')}</button>}
              <button className="btn btn-text" onClick={() => copyOrder(project)}>{tr('Копировать', 'Copy')}</button>
              <button className="btn btn-danger" onClick={() => remove(project)}>{tr('Удалить', 'Delete')}</button>
            </div>
            {editing?.id === project.id && (
              <form className="project-create order-create" onSubmit={saveEdit} onClick={(e) => e.stopPropagation()} style={{ background: 'var(--surface-muted)' }}>
                <input placeholder={tr('Название *', 'Name *')} value={editForm.name} onChange={(e) => setEditForm({ ...editForm, name: e.target.value })} />
                <input placeholder={tr('Изделие', 'Product')} value={editForm.target_name} onChange={(e) => setEditForm({ ...editForm, target_name: e.target.value })} />
                <input placeholder={tr('Описание', 'Description')} value={editForm.description} onChange={(e) => setEditForm({ ...editForm, description: e.target.value })} />
                <select value={editForm.priority} onChange={(e) => setEditForm({ ...editForm, priority: e.target.value })}>
                  <option value="low">{PRIORITY_LABEL.low}</option>
                  <option value="normal">{PRIORITY_LABEL.normal}</option>
                  <option value="high">{PRIORITY_LABEL.high}</option>
                  <option value="urgent">{PRIORITY_LABEL.urgent}</option>
                </select>
                <DateField label={tr('Старт', 'Start')} value={editForm.planned_start} onChange={(planned_start) => setEditForm({ ...editForm, planned_start })} />
                <DateField label={tr('Срок', 'Due')} value={editForm.due_date} onChange={(due_date) => setEditForm({ ...editForm, due_date })} />
                <select
                  value={editForm.assignee_user_id}
                  onChange={(e) => setEditForm(applyAssigneeToForm(editForm, e.target.value))}
                >
                  <option value="">{tr('Исполнитель не назначен', 'No assignee')}</option>
                  {users.map((u) => (
                    <option key={u.id} value={u.id}>{[u.last_name, u.first_name || u.display_name].filter(Boolean).join(' ') || u.login}</option>
                  ))}
                </select>
                <input placeholder={tr('Заметка контроля', 'QC note')} value={editForm.control_note} onChange={(e) => setEditForm({ ...editForm, control_note: e.target.value })} />
                <input type="number" min="1" placeholder={tr('Тираж', 'Batch qty')} value={editForm.build_quantity} onChange={(e) => setEditForm({ ...editForm, build_quantity: Number(e.target.value) })} />
                <select value={editForm.result_item_id} onChange={(e) => setEditForm({ ...editForm, result_item_id: e.target.value })}>
                  <option value="">{tr('ГП на склад: не оприходовать', 'FG to stock: do not post')}</option>
                  {items.filter((row) => row.item_type !== 'service').slice(0, 500).map((row) => (
                    <option key={row.id} value={row.id}>{row.name}{row.sku ? ` — ${row.sku}` : ''}</option>
                  ))}
                </select>
                {editForm.result_item_id && (
                  <LocationPicker
                    label={tr('Ячейка прихода ГП', 'FG receipt bin')}
                    value={editForm.result_location_id}
                    onChange={(result_location_id) => setEditForm({ ...editForm, result_location_id })}
                    allowEmpty
                    emptyLabel={tr('Из первой ячейки резерва', 'From first reserve bin')}
                  />
                )}
                <button className="btn btn-primary" type="submit">{tr('Сохранить', 'Save')}</button>
                <button className="btn btn-secondary" type="button" onClick={() => setEditing(null)}>{tr('Отмена', 'Cancel')}</button>
              </form>
            )}
          </div>
        ))}
      </section>
      <section className="card project-detail">
        {selected ? <>
          <header className="project-detail-head">
            <div className="project-detail-title">
              <h2>{selected.order_no || `WO-${String(selected.id).padStart(4, '0')}`}</h2>
              <p className="project-detail-product">{selected.target_name || selected.name}</p>
            </div>
            <p className="project-detail-meta-line">
              <span className={`type-badge ${statusBadgeClass(selected.status)}`}>{statusLabel(selected.status)}</span>
              <span>
                {tr('Тираж', 'Batch')} {selected.build_quantity || 1}
                {selected.priority && selected.priority !== 'normal'
                  ? ` — ${tr('Приоритет', 'Priority')} ${PRIORITY_LABEL[selected.priority] || selected.priority}`
                  : ''}
                {isOverdue(selected) ? ` — ${tr('просрочен', 'overdue')}` : ''}
              </span>
            </p>
            {selected.description && <p className="subtext project-detail-desc">{selected.description}</p>}
          </header>
          <div className="project-detail-section">
            <div className="section-label">{tr('План', 'Plan')}</div>
            <form className="warehouse-toolbar-simple warehouse-toolbar-row-create project-plan-toolbar" onSubmit={(e) => { e.preventDefault(); void savePlan(); }}>
              <label className="warehouse-field">
                <span>{tr('Исполнитель', 'Assignee')}</span>
                <ThemedSelect
                  aria-label={tr('Исполнитель', 'Assignee')}
                  value={selected.assignee_user_id ? String(selected.assignee_user_id) : ''}
                  onChange={(nextId) => {
                    const next = applyAssigneeToForm({
                      ...emptyForm(),
                      assignee_user_id: selected.assignee_user_id ? String(selected.assignee_user_id) : '',
                      assignee_name: selected.assignee_name || '',
                    }, nextId);
                    setSelected({
                      ...selected,
                      assignee_user_id: next.assignee_user_id ? Number(next.assignee_user_id) : null,
                      assignee_name: next.assignee_name || null,
                    });
                  }}
                  options={[
                    { value: '', label: tr('Не назначен', 'Unassigned') },
                    ...users.map((u) => ({
                      value: String(u.id),
                      label: [u.last_name, u.first_name || u.display_name].filter(Boolean).join(' ') || u.login,
                    })),
                  ]}
                />
              </label>
              <div className="warehouse-field warehouse-field-date">
                <DateField
                  label={tr('Старт', 'Start')}
                  value={selected.planned_start || ''}
                  onChange={(planned_start) => setSelected({ ...selected, planned_start })}
                />
              </div>
              <div className="warehouse-field warehouse-field-date">
                <DateField
                  label={tr('Срок', 'Due')}
                  value={selected.due_date || ''}
                  onChange={(due_date) => setSelected({ ...selected, due_date })}
                />
              </div>
              <label className="warehouse-field warehouse-field-grow">
                <span>{tr('Заметка', 'Note')}</span>
                <input
                  value={selected.control_note || ''}
                  onChange={(e) => setSelected({ ...selected, control_note: e.target.value })}
                  placeholder={tr('Что проверить перед списанием', 'What to verify before issue')}
                />
              </label>
              <div className="warehouse-toolbar-actions">
                <button type="submit" className="btn btn-secondary" disabled={planBusy}>{tr('Сохранить', 'Save')}</button>
              </div>
            </form>
            <p className="warehouse-meta-line project-detail-costs">
              {tr('Себестоимость', 'Cost')}: {tr('план', 'plan')} <strong>{money(selected.planned_cost)}</strong>
              {' — '}
              {tr('НЗП', 'WIP')} <strong>{HOLDING.has(selected.status) ? money(selected.wip_value) : '—'}</strong>
              {' — '}
              {tr('факт', 'actual')} <strong>{money(selected.actual_cost)}</strong>
              {selected.actual_cost != null && selected.planned_cost != null
                ? <> — Δ <strong>{money(Number(selected.actual_cost) - Number(selected.planned_cost))}</strong></>
                : null}
            </p>
          </div>
          <div className="project-detail-section project-detail-actions-bar">
            <div className="order-actions">
              <button type="button" className="btn btn-secondary" onClick={print}>{tr('Печать PDF', 'Print PDF')}</button>
              <button type="button" className="btn btn-secondary" onClick={reserve} disabled={selected.status !== 'draft'}>{tr('Зарезервировать', 'Reserve')}</button>
              {HOLDING.has(selected.status) && <button type="button" className="btn btn-text" onClick={release}>{tr('Снять резерв', 'Release reserve')}</button>}
              {selected.status === 'reserved' && <button type="button" className="btn btn-secondary" onClick={() => advance('picking')}>{tr('В комплектацию', 'Start picking')}</button>}
              {(selected.status === 'reserved' || selected.status === 'picking') && (
                <button type="button" className="btn btn-secondary" onClick={() => advance('picked')}>{tr('Скомплектован', 'Picked')}</button>
              )}
              {selected.status === 'picked' && <button type="button" className="btn btn-secondary" onClick={() => advance('assembly')}>{tr('На сборку', 'To assembly')}</button>}
              <button
                type="button"
                className="btn btn-primary"
                onClick={consume}
                disabled={!HOLDING.has(selected.status)}
                title={selected.status === 'reserved' || selected.status === 'picking'
                  ? tr('Нужна полная комплектация в ТСД или статус «Скомплектован»', 'Full kit scan in handheld or «Picked» status required')
                  : undefined}
              >
                {selected.status === 'consumed' || selected.status === 'finished' || selected.status === 'completed' ? tr('Списано', 'Issued') : tr('Списать комплект', 'Issue kit')}
              </button>
              {selected.status === 'consumed' && <button type="button" className="btn btn-secondary" onClick={complete}>{tr('Завершить', 'Complete')}</button>}
            </div>
          </div>
          <div className="progress-track project-detail-progress"><span style={{ width: `${progress}%` }} /></div>
          <div className="progress-label">{HOLDING.has(selected.status) || selected.status === 'consumed' || selected.status === 'finished' ? tr('Отсканировано', 'Scanned') : tr('Доступность компонентов', 'Component availability')}: {progress}%{selected.reserved_at ? ` — ${tr('зарезервировано', 'reserved')} ${new Date(selected.reserved_at).toLocaleString(numberLocale)}` : ''}</div>
          {HOLDING.has(selected.status) && (
            <div className="project-scan-hint">
              {tr('Резерв не списывает товар. Отсканируйте комплект в ТСД или отметьте «Скомплектован», затем спишите.', 'Reserve does not issue stock. Scan the kit in the handheld or mark «Picked», then issue.')}
              {pickList.length === 0 ? ` ${tr('Маршрут комплектации пуст — снимите резерв и зарезервируйте снова.', 'Pick route is empty — release reserve and reserve again.')}` : ''}
            </div>
          )}
          <div className="project-tabs">
            <button type="button" className={`filter-chip ${detailTab === 'bom' ? 'active' : ''}`} onClick={() => setDetailTab('bom')}>{tr('Спецификация — что нужно', 'BOM — what is needed')}</button>
            <button type="button" className={`filter-chip ${detailTab === 'pick' ? 'active' : ''}`} onClick={() => setDetailTab('pick')}>{tr('Комплектация — откуда взять', 'Picking — where from')}</button>
            <button type="button" className={`filter-chip ${detailTab === 'ops' ? 'active' : ''}`} onClick={() => setDetailTab('ops')}>
              {tr('Операции', 'Operations')}{operations.length ? ` (${operations.filter((o) => o.is_done).length}/${operations.length})` : ''}
            </button>
          </div>
          {detailTab === 'bom' && <>
            <div className="project-add">
              <button className="btn btn-secondary" onClick={() => setPickerOpen(true)} disabled={selected.status !== 'draft'}>{tr('Найти в каталоге', 'Browse catalog')}</button>
              <span className="subtext">{tr('Каталог', 'Catalog')}: {items.length.toLocaleString(numberLocale)} {tr('поз.', 'lines')}. {tr('Поиск и фильтры — в отдельном окне. В доступность входят только исправные.', 'Search and filters in a separate dialog. Only good condition stock counts as available.')}</span>
            </div>
            <div className="table-scroll">
              <table>
                <thead><tr><th>{tr('Компонент', 'Component')}</th><th>{tr('Нужно', 'Required')}</th><th>{tr('Доступно', 'Available')}</th><th>{tr('Отсканировано', 'Scanned')}</th><th>{tr('Статус', 'Status')}</th><th></th></tr></thead>
                <tbody>
                  {components.length === 0 && <tr><td colSpan={6} className="table-empty-cell">{tr('Спецификация пуста', 'BOM is empty')}</td></tr>}
                  {components.map((entry) => (
                    <tr key={entry.item_id}>
                      <td className="strong">{entry.print_name || entry.name}<div className="subtext">{entry.sku} — {entry.barcode || tr('Еще не определен', 'Not set yet')} — {tr('на изд.', 'per unit')} {entry.per_unit}</div></td>
                      <td>{entry.required} {entry.unit_symbol || unitPcs}</td>
                      <td>{entry.available} {entry.unit_symbol || unitPcs}</td>
                      <td>{entry.scanned || 0} / {entry.required}</td>
                      <td><span className={`type-badge ${STATUS_BADGE[entry.component_status] || 'in'}`}>{COMPONENT_STATUS_LABEL[entry.component_status] || entry.component_status}</span></td>
                      <td>
                        <div className="row-actions">
                          <button className="btn btn-danger" onClick={async () => { try { setError(''); await (window as any).api.removeProjectItem(selected.id, entry.item_id); await loadDetails(selected); } catch (removeError: any) { setError(removeError?.message || tr('Не удалось удалить компонент', 'Failed to remove component')); } }} disabled={selected.status !== 'draft'}>{tr('Удалить', 'Delete')}</button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>}
          {detailTab === 'pick' && (
            <div className="table-scroll">
              <table>
                <thead><tr><th>{tr('Ячейка', 'Bin')}</th><th>{tr('Компонент', 'Component')}</th><th>{tr('Кол-во', 'Qty')}</th></tr></thead>
                <tbody>
                  {pickList.length === 0 && <tr><td colSpan={3} className="table-empty-cell">{HOLDING.has(selected.status) ? tr('Маршрут пуст', 'Pick route empty') : tr('Нужен резерв', 'Reserve first')}</td></tr>}
                  {pickList.map((row, index) => (
                    <tr key={`${row.location_id}-${row.item_id}-${index}`}>
                      <td className="strong">{row.location_name}<div className="subtext mono">{row.location_barcode}</div></td>
                      <td>{row.print_name || row.name}<div className="subtext">{row.sku}</div></td>
                      <td><strong>{row.quantity} {row.unit_symbol || unitPcs}</strong></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {detailTab === 'ops' && (
            <div>
              <p className="subtext">
                {tr('Чеклист техопераций / контроля по заказу. Отметки сохраняются с исполнителем.', 'Work-order QC / ops checklist. Marks are saved with assignee.')}
                {operations.length > 0
                  ? ` ${tr('Норма', 'Norm')}: ${operations.reduce((s: number, o: any) => s + (Number(o.norm_minutes) || 0), 0)} ${tr('мин.', 'min')}`
                  : ''}
              </p>
              <div style={{ display: 'flex', gap: 8, margin: '10px 0', flexWrap: 'wrap' }}>
                <input
                  placeholder={tr('Напр. Пайка — Контроль ОТК — Упаковка', 'e.g. Soldering — QC — Packing')}
                  value={opTitle}
                  onChange={(e) => setOpTitle(e.target.value)}
                  style={{ flex: '1 1 220px' }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      void (async () => {
                        if (!opTitle.trim()) return;
                        try {
                          await (window as any).api.addProjectOperation(selected.id, opTitle.trim());
                          setOpTitle('');
                          await loadOperations(selected.id);
                          await load();
                        } catch (err: any) {
                          setError(err?.message || tr('Не удалось добавить операцию', 'Failed to add operation'));
                        }
                      })();
                    }
                  }}
                />
                <button
                  type="button"
                  className="btn btn-secondary"
                  disabled={!opTitle.trim()}
                  onClick={async () => {
                    try {
                      await (window as any).api.addProjectOperation(selected.id, opTitle.trim());
                      setOpTitle('');
                      await loadOperations(selected.id);
                      await load();
                    } catch (err: any) {
                      setError(err?.message || tr('Не удалось добавить операцию', 'Failed to add operation'));
                    }
                  }}
                >
                  {tr('Добавить', 'Add')}
                </button>
                <button
                  type="button"
                  className="btn btn-secondary"
                  title={tr('Загрузить техоперации и нормы из спецификации ГП', 'Load tech ops and norms from FG BOM')}
                  onClick={async () => {
                    try {
                      await (window as any).api.applyTechOpsToProject(selected.id);
                      await loadOperations(selected.id);
                      await load();
                    } catch (err: any) {
                      setError(err?.message || tr('Не удалось загрузить из спецификации', 'Failed to load from BOM'));
                    }
                  }}
                >
                  {tr('Из спецификации ГП', 'From FG BOM')}
                </button>
              </div>
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th></th>
                      <th>{tr('Операция', 'Operation')}</th>
                      <th>{tr('Норма', 'Norm')}</th>
                      <th>{tr('Кто', 'Who')}</th>
                      <th>{tr('Когда', 'When')}</th>
                      <th></th>
                    </tr>
                  </thead>
                  <tbody>
                    {operations.length === 0 && (
                      <tr>
                        <td colSpan={6} style={{ padding: 28, textAlign: 'center', color: 'var(--muted)' }}>
                          {tr('Операций нет', 'No operations')}
                        </td>
                      </tr>
                    )}
                    {operations.map((op) => (
                      <tr key={op.id}>
                        <td>
                          <input
                            type="checkbox"
                            checked={Boolean(op.is_done)}
                            onChange={async (e) => {
                              try {
                                setOperations(await (window as any).api.setProjectOperationDone(op.id, e.target.checked));
                                await load();
                              } catch (err: any) {
                                setError(err?.message || tr('Не удалось отметить', 'Failed to update'));
                              }
                            }}
                          />
                        </td>
                        <td className={op.is_done ? 'subtext' : 'strong'}>{op.title}</td>
                        <td>{Number(op.norm_minutes) ? `${op.norm_minutes} ${tr('мин', 'min')}` : '—'}</td>
                        <td>{op.done_by || '—'}</td>
                        <td className="mono">{op.done_at ? new Date(op.done_at).toLocaleString(numberLocale) : '—'}</td>
                        <td>
                          <button
                            type="button"
                            className="btn btn-text"
                            onClick={async () => {
                              try {
                                setOperations(await (window as any).api.removeProjectOperation(op.id));
                                await load();
                              } catch (err: any) {
                                setError(err?.message || tr('Не удалось удалить', 'Failed to delete'));
                              }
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
            </div>
          )}
        </> : <div className="empty"><h3>{tr('Выберите заказ-наряд', 'Select a work order')}</h3><p>{tr('Добавьте спецификацию и резерв — откроется маршрут комплектации.', 'Add a BOM and reserve — the pick route appears.')}</p></div>}
      </section>
    </div>
    {pickerOpen && selected?.status === 'draft' && (
      <ItemPickerDialog items={items} onClose={() => setPickerOpen(false)} onPick={pickComponent} />
    )}
    {error && <div className="form-error page-error">{error}</div>}
  </>;
}
