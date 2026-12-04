import { useEffect, useState } from 'react';
import CategoryPicker from './CategoryPicker';
import { useI18n } from '../i18n';
import { askConfirm, askPrompt } from '../confirm';

export default function TemplatesPage({ refreshToken }: { refreshToken: number }) {
  const { tr } = useI18n();
  const [templates, setTemplates] = useState<any[]>([]);
  const [editId, setEditId] = useState<number | null>(null);
  const [form, setForm] = useState({ name: '', category: '', sku_prefix: '', min_stock: 0, description: '' });
  const [error, setError] = useState('');

  async function load() {
    setTemplates((await (window as any).api.getTemplates()) || []);
  }

  useEffect(() => { load(); }, [refreshToken]);

  function resetForm() {
    setEditId(null);
    setForm({ name: '', category: '', sku_prefix: '', min_stock: 0, description: '' });
    setError('');
  }

  function startEdit(template: any) {
    setEditId(template.id);
    setForm({
      name: template.name || '',
      category: template.category || '',
      sku_prefix: template.sku_prefix || '',
      min_stock: Number(template.min_stock) || 0,
      description: template.description || '',
    });
    setError('');
  }

  async function save(event: React.FormEvent) {
    event.preventDefault();
    try {
      if (editId) {
        await (window as any).api.updateTemplate(editId, form);
      } else {
        await (window as any).api.createTemplate(form);
      }
      resetForm();
      await load();
    } catch (e: any) {
      setError(e?.message || tr('Не удалось сохранить шаблон', 'Could not save template'));
    }
  }

  async function remove(template: any) {
    if (!(await askConfirm(tr(`Удалить шаблон «${template.name}»?`, `Delete template "${template.name}"?`)))) return;
    try {
      await (window as any).api.deleteTemplate(template.id);
      if (editId === template.id) resetForm();
      await load();
    } catch (e: any) {
      setError(e?.message || tr('Не удалось удалить шаблон', 'Could not delete template'));
    }
  }

  return (
    <>
      <div className="page-header">
        <div>
          <div className="section-label">{tr('Быстрая регистрация', 'Quick registration')}</div>
          <h1>{tr('Шаблоны товаров', 'Item templates')}</h1>
          <p>{tr('Типовые параметры для быстрой регистрации. Можно создавать, изменять и удалять.', 'Preset defaults for quick item registration. Create, edit and remove.')}</p>
        </div>
      </div>
      {error && <div className="form-error page-error">{error}</div>}
      <section className="card template-form">
        <div className="section-label">{editId ? tr('Редактирование шаблона', 'Edit template') : tr('Новый шаблон', 'New template')}</div>
        <form className="form-grid" onSubmit={save}>
          <label>{tr('Название шаблона', 'Template name')}<input required value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} /></label>
          <CategoryPicker value={form.category} onChange={(category) => setForm({ ...form, category })} />
          <label>{tr('Префикс артикула', 'SKU prefix')}<input value={form.sku_prefix} onChange={(event) => setForm({ ...form, sku_prefix: event.target.value })} /></label>
          <label>{tr('Минимальный остаток', 'Minimum stock')}<input type="number" min="0" value={form.min_stock} onChange={(event) => setForm({ ...form, min_stock: Number(event.target.value) })} /></label>
          <label className="field-wide">{tr('Описание', 'Description')}<textarea value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} /></label>
          <div className="modal-actions" style={{ gridColumn: '1 / -1' }}>
            {editId && <button type="button" className="btn btn-secondary" onClick={resetForm}>{tr('Отмена', 'Cancel')}</button>}
            <button className="btn btn-primary" type="submit">{editId ? tr('Сохранить изменения', 'Save changes') : tr('Создать шаблон', 'Create template')}</button>
          </div>
        </form>
      </section>
      <div className="template-grid">
        {templates.map((template) => (
          <article className={`card template-card ${editId === template.id ? 'row-selected' : ''}`} key={template.id}>
            <div className="section-label">{tr('Шаблон', 'Template')}</div>
            <h2>{template.name}</h2>
            <p>{template.description || tr('Без описания', 'No description')}</p>
            <span>
              {template.category || tr('Категория не задана', 'No category')}
              {' · '}
              {tr('префикс', 'prefix')} {template.sku_prefix || '—'}
              {' · '}
              {tr('минимум', 'min')} {template.min_stock}
            </span>
            <div className="row-actions" style={{ marginTop: 12 }}>
              <button type="button" className="btn btn-secondary" onClick={() => startEdit(template)}>{tr('Изменить', 'Edit')}</button>
              <button type="button" className="btn btn-danger" onClick={() => remove(template)}>{tr('Удалить', 'Delete')}</button>
            </div>
          </article>
        ))}
      </div>
    </>
  );
}