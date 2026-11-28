import React from 'react';
import { useEffect, useMemo, useState } from 'react';
import CategoryPicker from './CategoryPicker';
import FloatingWidget from './FloatingWidget';
import { useI18n } from '../i18n';

const PALETTE = ['#397c74', '#4f6f9f', '#9b5d65', '#9a7134', '#705c9c', '#497d50', '#397b91', '#a35d37'];

type Category = {
  id: number;
  name: string;
  color: string;
  parent_id: number | null;
  sku_prefix: string | null;
  code?: string | null;
  description?: string | null;
  default_min_stock?: number | null;
  default_max_stock?: number | null;
  default_reorder_point?: number | null;
  default_brand?: string | null;
  default_track_serials?: number | null;
  default_track_lots?: number | null;
  default_lot_policy?: string | null;
  default_price_basis?: string | null;
  default_package_qty?: number | null;
  default_unit_id?: number | null;
  default_storage_note?: string | null;
  archived: number | null;
  item_count: number;
  child_count?: number;
};

type DialogState = { mode: 'create' | 'edit'; category?: Category };

const emptyForm = () => ({
  name: '',
  color: PALETTE[0],
  parent_id: '',
  sku_prefix: '',
  code: '',
  description: '',
  default_min_stock: '',
  default_max_stock: '',
  default_reorder_point: '',
  default_brand: '',
  default_track_serials: '',
  default_track_lots: '',
  default_lot_policy: '',
  default_price_basis: '',
  default_package_qty: '',
  default_unit_id: '',
  default_storage_note: '',
});

function formFromCategory(category: Category) {
  const n = (v: number | null | undefined) => (v == null ? '' : String(v));
  const b = (v: number | null | undefined) => (v == null ? '' : String(Number(v) ? 1 : 0));
  return {
    name: category.name || '',
    color: category.color || PALETTE[0],
    parent_id: category.parent_id ? String(category.parent_id) : '',
    sku_prefix: category.sku_prefix || '',
    code: category.code || '',
    description: category.description || '',
    default_min_stock: n(category.default_min_stock),
    default_max_stock: n(category.default_max_stock),
    default_reorder_point: n(category.default_reorder_point),
    default_brand: category.default_brand || '',
    default_track_serials: b(category.default_track_serials),
    default_track_lots: b(category.default_track_lots),
    default_lot_policy: category.default_lot_policy || '',
    default_price_basis: category.default_price_basis || '',
    default_package_qty: n(category.default_package_qty),
    default_unit_id: category.default_unit_id == null ? '' : String(category.default_unit_id),
    default_storage_note: category.default_storage_note || '',
  };
}

function payloadFromForm(form: ReturnType<typeof emptyForm>) {
  return {
    name: form.name.trim(),
    color: form.color,
    parent_id: form.parent_id ? Number(form.parent_id) : null,
    sku_prefix: form.sku_prefix.trim() || null,
    code: form.code.trim() || null,
    description: form.description.trim() || null,
    default_min_stock: form.default_min_stock === '' ? null : Number(form.default_min_stock),
    default_max_stock: form.default_max_stock === '' ? null : Number(form.default_max_stock),
    default_reorder_point: form.default_reorder_point === '' ? null : Number(form.default_reorder_point),
    default_brand: form.default_brand.trim() || null,
    default_track_serials: form.default_track_serials === '' ? null : Number(form.default_track_serials),
    default_track_lots: form.default_track_lots === '' ? null : Number(form.default_track_lots),
    default_lot_policy: form.default_lot_policy || null,
    default_price_basis: form.default_price_basis || null,
    default_package_qty: form.default_package_qty === '' ? null : Number(form.default_package_qty),
    default_unit_id: form.default_unit_id === '' ? null : Number(form.default_unit_id),
    default_storage_note: form.default_storage_note.trim() || null,
  };
}

export default function CategoriesPage({ refreshToken, onChanged }: { refreshToken: number; onChanged: () => void }) {
  const { tr, t } = useI18n();
  const [categories, setCategories] = useState<Category[]>([]);
  const [units, setUnits] = useState<any[]>([]);
  const [dialog, setDialog] = useState<DialogState | null>(null);
  const [form, setForm] = useState(emptyForm());
  const [search, setSearch] = useState('');
  const [showArchived, setShowArchived] = useState(false);
  const [error, setError] = useState('');
  const [applyBusy, setApplyBusy] = useState(false);

  async function load() {
    try {
      const [cats, unitRows] = await Promise.all([
        (window as any).api.getCategories(),
        (window as any).api.getUnits?.() || [],
      ]);
      setCategories(cats || []);
      setUnits(unitRows || []);
    } catch (loadError: any) {
      setError(loadError?.message || tr('Не удалось загрузить категории', 'Could not load categories'));
    }
  }
  useEffect(() => { load(); }, [refreshToken]);

  function openCreate(parentId?: number) {
    setDialog({ mode: 'create' });
    setForm({
      ...emptyForm(),
      color: PALETTE[categories.length % PALETTE.length],
      parent_id: parentId ? String(parentId) : '',
    });
    setError('');
    void (window as any).api.nextCatalogCode?.('categories').then((res: any) => {
      if (res?.code) setForm((f) => (f.code ? f : { ...f, code: res.code }));
    }).catch(() => {});
  }

  function openEdit(category: Category) {
    setDialog({ mode: 'edit', category });
    setForm(formFromCategory(category));
    setError('');
  }

  function closeDialog() {
    setDialog(null);
    setError('');
  }

  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (!form.name.trim()) {
      setError(tr('Введите название категории', 'Enter category name'));
      return;
    }
    try {
      const payload = payloadFromForm(form);
      if (dialog?.mode === 'edit' && dialog.category) {
        await (window as any).api.updateCategory(dialog.category.id, payload);
      } else {
        await (window as any).api.createCategory(payload);
      }
      closeDialog();
      await load();
      onChanged();
    } catch (saveError: any) {
      setError(saveError?.message || tr('Не удалось сохранить категорию', 'Could not save category'));
    }
  }

  async function applyTemplate(mode: 'empty' | 'all') {
    if (!dialog?.category) return;
    const count = dialog.category.item_count || 0;
    if (!count) {
      window.alert(tr('В категории пока нет товаров', 'No items in this category yet'));
      return;
    }
    const label = mode === 'all'
      ? tr(`Перезаписать шаблоном все ${count} товаров категории «${dialog.category.name}»?`, `Overwrite all ${count} items in «${dialog.category.name}» with template?`)
      : tr(`Заполнить пустые поля у ${count} товаров категории «${dialog.category.name}»?`, `Fill empty fields for ${count} items in «${dialog.category.name}»?`);
    if (!window.confirm(label)) return;
    setApplyBusy(true);
    try {

      await (window as any).api.updateCategory(dialog.category.id, payloadFromForm(form));
      const result = await (window as any).api.applyCategoryDefaults(dialog.category.id, { mode });
      setError('');
      await load();
      onChanged();
      window.alert(tr(`Готово: обновлено ${result.updated}, пропущено ${result.skipped} из ${result.total}`, `Done: updated ${result.updated}, skipped ${result.skipped} of ${result.total}`));
    } catch (applyError: any) {
      setError(applyError?.message || tr('Не удалось применить шаблон', 'Could not apply template'));
    } finally {
      setApplyBusy(false);
    }
  }

  async function archive(category: Category) {
    if (!window.confirm(tr(`Архивировать категорию «${category.name}»? Товары сохранят привязку.`, `Archive category «${category.name}»? Items keep their link.`))) return;
    try {
      await (window as any).api.archiveCategory(category.id);
      await load();
      onChanged();
    } catch (archiveError: any) {
      setError(archiveError?.message || tr('Не удалось архивировать', 'Could not archive'));
    }
  }

  async function restore(category: Category) {
    try {
      await (window as any).api.updateCategory(category.id, {
        ...payloadFromForm(formFromCategory(category)),
        archived: 0,
      });
      await load();
      onChanged();
    } catch (restoreError: any) {
      setError(restoreError?.message || tr('Не удалось восстановить категорию', 'Could not restore category'));
    }
  }

  async function remove(category: Category) {
    if (!window.confirm(tr(`Удалить категорию «${category.name}»?`, `Delete category «${category.name}»?`))) return;
    try {
      await (window as any).api.deleteCategory(category.id);
      setError('');
      await load();
      onChanged();
    } catch (removeError: any) {
      setError(removeError?.message || tr('Не удалось удалить', 'Could not delete'));
    }
  }

  const categoryPath = useMemo(() => {
    const map = new Map<number, Category>();
    categories.forEach((category) => map.set(category.id, category));
    const getPath = (id: number): string => {
      const chain: string[] = [];
      let current: Category | undefined = map.get(id);
      const seen = new Set<number>();
      while (current && !seen.has(current.id)) {
        seen.add(current.id);
        chain.unshift(current.name);
        current = current.parent_id ? map.get(current.parent_id) : undefined;
      }
      return chain.join(' / ');
    };
    const result = new Map<number, string>();
    categories.forEach((category) => result.set(category.id, getPath(category.id)));
    return result;
  }, [categories]);

  const tree = useMemo(() => {
    const children = new Map<number, Category[]>();
    categories.forEach((category) => {
      const key = category.parent_id || 0;
      if (!children.has(key)) children.set(key, []);
      children.get(key)!.push(category);
    });
    for (const list of children.values()) {
      list.sort((left, right) => left.name.localeCompare(right.name, 'ru'));
    }
    return children;
  }, [categories]);

  const matchingIds = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return null;
    const matched = new Set<number>();
    const map = new Map(categories.map((category) => [category.id, category]));
    for (const category of categories) {
      const path = (categoryPath.get(category.id) || category.name).toLowerCase();
      if (!path.includes(query) && !category.name.toLowerCase().includes(query)) continue;
      matched.add(category.id);
      let parentId = category.parent_id;
      while (parentId) {
        matched.add(parentId);
        parentId = map.get(parentId)?.parent_id || null;
      }
    }
    return matched;
  }, [categories, categoryPath, search]);

  const renderRow = (category: Category, depth = 0): React.ReactNode => {
    const path = categoryPath.get(category.id) || category.name;
    const kids = tree.get(category.id) || [];
    const isArchived = Boolean(category.archived ?? 0);
    if (!showArchived && isArchived) return null;
    if (matchingIds && !matchingIds.has(category.id)) return null;
    const hasTemplate = [
      category.default_min_stock, category.default_max_stock, category.default_reorder_point,
      category.default_brand, category.default_track_serials, category.default_track_lots,
      category.default_price_basis, category.default_package_qty, category.default_unit_id, category.default_storage_note,
    ].some((v) => v != null && v !== '');

    return (
      <React.Fragment key={category.id}>
        <tr style={{ background: isArchived ? 'var(--surface-muted)' : undefined }}>
          <td>
            <span className="category-swatch" style={{ backgroundColor: category.color, marginLeft: depth * 20 }} />
            <span className="strong" style={{ marginLeft: 8 }}>{category.name}</span>
            {category.sku_prefix ? <span className="mono" style={{ marginLeft: 8, fontSize: 11, color: 'var(--muted)' }}>{category.sku_prefix}</span> : null}
            {hasTemplate ? <span className="item-unknown-status" style={{ marginLeft: 8 }} title={tr('Задан шаблон категории', 'Category template set')}>{tr('Шаблон', 'Template')}</span> : null}
            {isArchived ? <span className="item-unknown-status" style={{ marginLeft: 8 }}>{tr('Архив', 'Archive')}</span> : null}
          </td>
          <td className="mono" style={{ fontSize: 12, color: 'var(--muted)' }}>{path}</td>
          <td>
            <span className={`qty-badge ${category.item_count === 0 ? 'low' : 'ok'}`}>{category.item_count}</span>
          </td>
          <td>
            <div className="row-actions">
              <button className="btn btn-text" onClick={() => openEdit(category)}>{tr('Изменить', 'Edit')}</button>
              {!isArchived && <button className="btn btn-text" onClick={() => openCreate(category.id)}>{tr('Подкатегория', 'Subcategory')}</button>}
              {!isArchived && <button className="btn btn-text" onClick={() => archive(category)}>{tr('В архив', 'Archive')}</button>}
              {isArchived && <button className="btn btn-text" onClick={() => restore(category)}>{tr('Восстановить', 'Restore')}</button>}
              <button className="btn btn-danger" onClick={() => remove(category)} disabled={category.item_count > 0 || (category.child_count || 0) > 0}>{t('delete')}</button>
            </div>
          </td>
        </tr>
        {kids.map((kid) => renderRow(kid, depth + 1))}
      </React.Fragment>
    );
  };

  const roots = tree.get(0) || [];
  const visibleCount = categories.filter((category) => (!(category.archived ?? 0) || showArchived) && (!matchingIds || matchingIds.has(category.id))).length;

  return <>
    <div className="page-header">
      <div>
        <div className="section-label">{tr('Классификация каталога', 'Catalog classification')}</div>
        <h1>{tr('Категории товаров', 'Product categories')}</h1>
        <p>{tr('Иерархия, префиксы SKU и шаблон свойств для новых товаров категории.', 'Hierarchy, SKU prefixes and default properties for new items in the category.')}</p>
      </div>
      <div style={{ display: 'flex', gap: 8 }}>
        <button className="btn btn-secondary" onClick={() => setShowArchived(!showArchived)}>
          {showArchived ? tr('Скрыть архив', 'Hide archive') : tr('Показать архив', 'Show archive')}
        </button>
        <button
          className="btn btn-secondary"
          onClick={async () => {
            try {
              const result = await (window as any).api.syncCategoryTaxonomy();
              setError('');
              await load();
              onChanged();
              window.alert(tr(`Иерархия обновлена.\nКорни: ${(result.roots || []).join(', ')}\nТоваров перепривязано: ${result.updated}`, `Hierarchy updated.\nRoots: ${(result.roots || []).join(', ')}\nItems re-linked: ${result.updated}`));
            } catch (e: any) {
              setError(e?.message || tr('Не удалось синхронизировать категории', 'Could not sync categories'));
            }
          }}
        >
          {tr('Синхронизировать иерархию', 'Sync hierarchy')}
        </button>
        <button className="btn btn-primary" onClick={() => openCreate()}>{tr('Новая категория', 'New category')}</button>
      </div>
    </div>

    {error && !dialog && <div className="form-error page-error">{error}</div>}

    <section className="table-wrap">
      <div className="table-header">
        <div><h2>{tr('Дерево категорий', 'Category tree')}</h2></div>
        <span className="table-caption">{visibleCount} {tr('из', 'of')} {categories.length}</span>
      </div>

      <div style={{ padding: '12px 20px 0' }}>
        <input
          aria-label={tr('Поиск категории', 'Search categories')}
          placeholder={tr('Найти по названию или пути', 'Find by name or path')}
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          style={{ maxWidth: 420 }}
        />
      </div>

      {categories.length ? (
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>{t('categories')}</th>
                <th>{tr('Полный путь', 'Full path')}</th>
                <th style={{ width: 100 }}>{tr('Товаров', 'Items')}</th>
                <th style={{ width: 360 }}>{tr('Действия', 'Actions')}</th>
              </tr>
            </thead>
            <tbody>
              {roots.map((root) => renderRow(root, 0))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="empty">
          <h3>{tr('Категорий пока нет', 'No categories yet')}</h3>
          <p>{tr('Создайте первую категорию, чтобы строить иерархию каталога.', 'Create the first category to build the catalog hierarchy.')}</p>
          <button className="btn btn-primary" onClick={() => openCreate()}>{tr('Создать категорию', 'Create category')}</button>
        </div>
      )}
    </section>

    {dialog && (
      <FloatingWidget
        title={dialog.mode === 'edit' ? `${t('categories')}: ${dialog.category?.name || form.name || '…'}` : tr('Новая категория', 'New category')}
        open
        onClose={closeDialog}
        width={640}
        zIndex={1750}
      >
        <form onSubmit={save}>
          <p className="subtext" style={{ marginTop: 0 }}>{tr('Цвет и префикс SKU — в каталоге и генераторе артикулов. Шаблон подставляет свойства новым товарам.', 'Color and SKU prefix appear in the catalog and SKU generator. Template fills defaults for new items.')}</p>
          <div className="form-grid">
            <label>{tr('Название', 'Name')}
              <input autoFocus required value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} />
            </label>
            <CategoryPicker
              label={tr('Родительская категория', 'Parent category')}
              value={form.parent_id}
              valueMode="id"
              onChange={(parent_id) => setForm({ ...form, parent_id })}
              emptyLabel={tr('Без родителя (корневая)', 'No parent (root)')}
            />
            <label>{tr('Префикс SKU', 'SKU prefix')}
              <input value={form.sku_prefix} onChange={(event) => setForm({ ...form, sku_prefix: event.target.value.toUpperCase() })} placeholder={tr('Например, MCU', 'e.g. MCU')} maxLength={12} />
            </label>
            <label>{tr('Код справочника', 'Reference code')}
              <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                <input value={form.code} onChange={(event) => setForm({ ...form, code: event.target.value })} placeholder="00-000001" maxLength={32} style={{ flex: 1 }} />
                {dialog?.mode === 'create' && (
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => {
                      void (window as any).api.nextCatalogCode?.('categories').then((res: any) => {
                        if (res?.code) setForm((f) => ({ ...f, code: res.code }));
                      });
                    }}
                  >
                    {tr('Авто', 'Auto')}
                  </button>
                )}
              </div>
            </label>
            <label className="field-wide">{tr('Описание / правила хранения', 'Description / storage rules')}
              <textarea value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} placeholder={tr('Назначение категории, условия учёта', 'Category purpose, accounting rules')} />
            </label>
            <label>{tr('Цвет категории', 'Category color')}
              <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginTop: 4 }}>
                <input type="color" value={form.color} onChange={(event) => setForm({ ...form, color: event.target.value })} style={{ width: 52, height: 42, padding: 4 }} />
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  {PALETTE.map((swatch) => (
                    <button
                      key={swatch}
                      type="button"
                      aria-label={tr(`Цвет ${swatch}`, `Color ${swatch}`)}
                      onClick={() => setForm({ ...form, color: swatch })}
                      style={{
                        width: 28,
                        height: 28,
                        borderRadius: 4,
                        border: form.color === swatch ? '2px solid var(--text)' : '1px solid var(--border)',
                        background: swatch,
                        cursor: 'pointer',
                      }}
                    />
                  ))}
                </div>
              </div>
            </label>
          </div>

          <div style={{ marginTop: 16 }}>
            <h3 style={{ margin: '0 0 8px', fontSize: 15 }}>{tr('Шаблон категории', 'Category template')}</h3>
            <p className="subtext" style={{ marginTop: 0 }}>{tr('Пустое поле = не задано. У подкатегории свой шаблон перекрывает родителя; пустые поля берутся с предка.', 'Empty field = not set. Subcategory template overrides parent; empty fields inherit from ancestor.')}</p>
            <div className="form-grid">
              <label>{tr('Мин. остаток', 'Min. stock')}
                <input type="number" min="0" value={form.default_min_stock} onChange={(event) => setForm({ ...form, default_min_stock: event.target.value })} placeholder={tr('Для новых товаров', 'For new items')} />
              </label>
              <label>{tr('Точка заказа', 'Reorder point')}
                <input type="number" min="0" value={form.default_reorder_point} onChange={(event) => setForm({ ...form, default_reorder_point: event.target.value })} />
              </label>
              <label>{tr('Макс. остаток', 'Max. stock')}
                <input type="number" min="0" value={form.default_max_stock} onChange={(event) => setForm({ ...form, default_max_stock: event.target.value })} />
              </label>
              <label>{tr('Бренд', 'Brand')}
                <input value={form.default_brand} onChange={(event) => setForm({ ...form, default_brand: event.target.value })} placeholder={tr('Торговая марка', 'Brand name')} />
              </label>
              <label>{tr('Единица измерения', 'Unit of measure')}
                <select value={form.default_unit_id} onChange={(event) => setForm({ ...form, default_unit_id: event.target.value })}>
                  <option value="">{tr('Не задана', 'Not set')}</option>
                  {units.map((unit) => (
                    <option key={unit.id} value={unit.id}>{unit.name} ({unit.symbol})</option>
                  ))}
                </select>
              </label>
              <label>{tr('Режим цены', 'Price mode')}
                <select value={form.default_price_basis} onChange={(event) => setForm({ ...form, default_price_basis: event.target.value })}>
                  <option value="">{tr('Не задан', 'Not set')}</option>
                  <option value="unit">{tr('За единицу', 'Per unit')}</option>
                  <option value="package">{tr('Упаковочная закупка', 'Package purchase')}</option>
                </select>
              </label>
              <label>{tr('Шт в упаковке', 'Units per pack')}
                <input type="number" min="1" value={form.default_package_qty} onChange={(event) => setForm({ ...form, default_package_qty: event.target.value })} placeholder={tr('Напр. 150', 'e.g. 150')} />
              </label>
              <label>{tr('Серийные номера', 'Serial numbers')}
                <select value={form.default_track_serials} onChange={(event) => setForm({ ...form, default_track_serials: event.target.value })}>
                  <option value="">{tr('Не задано', 'Not set')}</option>
                  <option value="0">{tr('Выкл', 'Off')}</option>
                  <option value="1">{tr('Вкл', 'On')}</option>
                </select>
              </label>
              <label>{tr('Партии', 'Lots')}
                <select value={form.default_track_lots} onChange={(event) => setForm({ ...form, default_track_lots: event.target.value })}>
                  <option value="">{tr('Не задано', 'Not set')}</option>
                  <option value="0">{tr('Выкл', 'Off')}</option>
                  <option value="1">{tr('Вкл', 'On')}</option>
                </select>
              </label>
              <label>{tr('Политика партий', 'Lot policy')}
                <select value={form.default_lot_policy} onChange={(event) => setForm({ ...form, default_lot_policy: event.target.value })}>
                  <option value="">{tr('Не задана', 'Not set')}</option>
                  <option value="fifo">FIFO</option>
                  <option value="fefo">FEFO</option>
                  <option value="manual">{tr('Вручную', 'Manual')}</option>
                </select>
              </label>
              <label className="field-wide">{tr('Условия хранения (по умолчанию)', 'Storage conditions (default)')}
                <textarea value={form.default_storage_note} onChange={(event) => setForm({ ...form, default_storage_note: event.target.value })} placeholder={tr('Температура, влажность…', 'Temperature, humidity…')} />
              </label>
            </div>
            {dialog.mode === 'edit' && dialog.category && (
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 12 }}>
                <button type="button" className="btn btn-secondary" disabled={applyBusy} onClick={() => applyTemplate('empty')}>
                  {tr('Применить к пустым полям товаров', 'Apply to empty item fields')}
                </button>
                <button type="button" className="btn btn-text" disabled={applyBusy} onClick={() => applyTemplate('all')}>
                  {tr('Перезаписать все товары', 'Overwrite all items')}
                </button>
              </div>
            )}
          </div>

          <div style={{ marginTop: 16, padding: 12, border: '1px solid var(--border)', background: 'var(--surface-muted)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span className="category-swatch" style={{ backgroundColor: form.color }} />
              <strong>{form.name || tr('Название категории', 'Category name')}</strong>
              {form.sku_prefix ? <span className="mono" style={{ fontSize: 12, color: 'var(--muted)' }}>{form.sku_prefix}</span> : null}
            </div>
            <div className="subtext" style={{ marginTop: 6 }}>
              {tr('Путь', 'Path')}: {form.parent_id ? `${categoryPath.get(Number(form.parent_id))} / ${form.name || '...'}` : form.name || '...'}
            </div>
          </div>

          {error && <div className="form-error">{error}</div>}
          <div className="modal-actions">
            <button type="button" className="btn btn-text" onClick={closeDialog}>{t('cancel')}</button>
            <button className="btn btn-primary" type="submit">{t('save')}</button>
          </div>
        </form>
      </FloatingWidget>
    )}
  </>;
}
