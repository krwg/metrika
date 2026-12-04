import { useEffect, useMemo, useRef, useState, type ReactElement } from 'react';
import FloatingWidget from './FloatingWidget';
import { buildCategoryTree, categoryPathOf, parentKey, type CategoryNode } from '../categoryTree';
import { useI18n } from '../i18n';

type Category = CategoryNode;

type Props = {
  value: string;
  onChange: (name: string) => void;
  allowEmpty?: boolean;
  emptyLabel?: string;
  label?: string;
  valueMode?: 'name' | 'id';
};

export default function CategoryPicker({
  value,
  onChange,
  allowEmpty = true,
  emptyLabel = 'Без категории',
  label = 'Категория',
  valueMode = 'name',
}: Props) {
  const { tr } = useI18n();
  const defaultEmptyLabel = tr('Без категории', 'No category');
  const defaultLabel = tr('Категория', 'Category');
  const resolvedEmptyLabel = emptyLabel === 'Без категории' ? defaultEmptyLabel : emptyLabel;
  const resolvedLabel = label === 'Категория' ? defaultLabel : label;
  const [categories, setCategories] = useState<Category[]>([]);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [expanded, setExpanded] = useState<Record<number, boolean>>({});
  const [browseId, setBrowseId] = useState<number | null>(null);
  const triggerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    (window as any).api.getCategories().then((list: Category[]) => setCategories(list || [])).catch(() => setCategories([]));
  }, [open]);

  const byId = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);
  const tree = useMemo(() => buildCategoryTree(categories), [categories]);

  const selectedCat = useMemo(() => {
    if (!value) return null;
    if (valueMode === 'id') return byId.get(Number(value)) || null;
    return categories.find((c) => c.name === value)
      || categories.find((c) => c.name.toLowerCase() === value.toLowerCase())
      || null;
  }, [value, valueMode, categories, byId]);

  const selectedPath = selectedCat
    ? categoryPathOf(selectedCat, byId)
    : (value ? value : resolvedEmptyLabel);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return null;
    return categories
      .filter((c) => !c.archived)
      .filter((c) => {
        const path = categoryPathOf(c, byId).toLowerCase();
        return path.includes(q) || String(c.sku_prefix || '').toLowerCase().includes(q);
      })
      .sort((a, b) => categoryPathOf(a, byId).localeCompare(categoryPathOf(b, byId), 'ru'));
  }, [query, categories, byId]);

  const browseChildren = useMemo(() => {
    if (browseId == null) return tree.get(null) || [];
    return tree.get(browseId) || [];
  }, [browseId, tree]);

  const browseTitle = browseId == null
    ? tr('Корень', 'Root')
    : (byId.get(browseId) ? categoryPathOf(byId.get(browseId)!, byId) : tr('Папка', 'Folder'));

  function toggleExpand(id: number) {
    setExpanded((current) => ({ ...current, [id]: !current[id] }));
  }

  function pick(cat: Category | null) {
    if (!cat) onChange('');
    else if (valueMode === 'id') onChange(String(cat.id));
    else onChange(cat.name);
    setOpen(false);
    setQuery('');
  }

  function renderNode(cat: Category, depth: number): ReactElement {
    const children = tree.get(cat.id) || [];
    const isOpen = expanded[cat.id] ?? depth < 1;
    const selected = valueMode === 'id' ? String(cat.id) === value : value === cat.name;
    return (
      <div key={cat.id} className="cat-picker-node">
        <div className="cat-picker-row" style={{ paddingLeft: 6 + depth * 12 }}>
          {children.length > 0 ? (
            <button type="button" className="cat-picker-fold" onClick={() => toggleExpand(cat.id)} aria-label={tr('Развернуть', 'Expand')}>
              {isOpen ? '▾' : '▸'}
            </button>
          ) : (
            <span className="cat-picker-fold spacer" />
          )}
          <button
            type="button"
            className={`cat-picker-item ${selected ? 'selected' : ''} ${browseId === cat.id ? 'browsing' : ''}`}
            onClick={() => pick(cat)}
            onDoubleClick={() => { if (children.length) { setBrowseId(cat.id); setExpanded((c) => ({ ...c, [cat.id]: true })); } }}
          >
            <span className={`cat-picker-folder ${children.length ? 'is-folder' : 'is-leaf'}`}>{children.length ? '[+]' : '·'}</span>
            <span className="cat-picker-name">{cat.name}</span>
            {cat.sku_prefix && <span className="cat-picker-prefix">{cat.sku_prefix}</span>}
          </button>
          {children.length > 0 && (
            <button type="button" className="cat-picker-browse" title={tr('Открыть папку', 'Open folder')} onClick={() => setBrowseId(cat.id)}>→</button>
          )}
        </div>
        {isOpen && children.map((child) => renderNode(child, depth + 1))}
      </div>
    );
  }

  const roots = tree.get(null) || [];
  const anchor = triggerRef.current?.getBoundingClientRect();

  return (
    <div className="cat-picker" ref={triggerRef}>
      <span className="cat-picker-label">{resolvedLabel}</span>
      <button
        type="button"
        className="cat-picker-trigger"
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setOpen((v) => !v);
        }}
      >
        <span>{selectedPath}</span>
        <span className="cat-picker-caret">{open ? '▴' : '▾'}</span>
      </button>

      <FloatingWidget
        title={tr('Выбор категории', 'Select category')}
        open={open}
        onClose={() => setOpen(false)}
        width={640}
        zIndex={1800}
        initialX={anchor ? Math.min(Math.max(16, anchor.left), window.innerWidth - 660) : undefined}
        initialY={anchor ? Math.min(anchor.bottom + 8, window.innerHeight - 420) : undefined}
      >
        <div className="cat-picker-float-body">
          <input
            className="cat-picker-search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={tr('Поиск по пути или префиксу', 'Search path or prefix')}
            autoFocus
          />
          {allowEmpty && (
            <button type="button" className={`cat-picker-item flat cat-picker-empty-opt ${!value ? 'selected' : ''}`} onClick={() => pick(null)}>
              {resolvedEmptyLabel}
            </button>
          )}
          <div className={`cat-picker-body ${filtered ? 'is-search' : ''}`}>
            <div className="cat-picker-col">
              <div className="cat-picker-col-head">{filtered ? tr('Результаты', 'Results') : tr('Дерево', 'Tree')}</div>
              <div className="cat-picker-tree">
                {filtered ? (
                  filtered.length === 0 ? (
                    <div className="cat-picker-empty">{tr('Ничего не найдено', 'Nothing found')}</div>
                  ) : filtered.map((cat) => {
                    const selected = valueMode === 'id' ? String(cat.id) === value : value === cat.name;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        className={`cat-picker-item flat ${selected ? 'selected' : ''}`}
                        onClick={() => pick(cat)}
                      >
                        <span className="cat-picker-name">{categoryPathOf(cat, byId)}</span>
                        {cat.sku_prefix && <span className="cat-picker-prefix">{cat.sku_prefix}</span>}
                      </button>
                    );
                  })
                ) : roots.length === 0 ? (
                  <div className="cat-picker-empty">{tr('Категорий пока нет', 'No categories yet')}</div>
                ) : (
                  roots.map((root) => renderNode(root, 0))
                )}
              </div>
            </div>
            {!filtered && (
              <div className="cat-picker-col">
                <div className="cat-picker-col-head">
                  <button
                    type="button"
                    className="btn btn-text"
                    disabled={browseId == null}
                    onClick={() => {
                      if (browseId == null) return;
                      const parent = byId.get(browseId);
                      setBrowseId(parentKey(parent?.parent_id));
                    }}
                  >
                    {tr('← Назад', '← Back')}
                  </button>
                  <strong title={browseTitle}>{browseTitle}</strong>
                </div>
                <div className="cat-picker-folder-list">
                  {browseId != null && byId.get(browseId) && (
                    <button type="button" className="cat-picker-folder-card select-here" onClick={() => pick(byId.get(browseId)!)}>
                      {tr('Выбрать эту папку', 'Select this folder')}
                    </button>
                  )}
                  {browseChildren.length === 0 ? (
                    <div className="cat-picker-empty">{tr('Пустая папка', 'Empty folder')}</div>
                  ) : browseChildren.map((cat) => {
                    const kids = tree.get(cat.id) || [];
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        className="cat-picker-folder-card"
                        onClick={() => (kids.length ? setBrowseId(cat.id) : pick(cat))}
                        onDoubleClick={() => pick(cat)}
                      >
                        <span className={`cat-picker-folder-icon ${kids.length ? 'is-folder' : 'is-leaf'}`}>{kids.length ? '[+]' : '·'}</span>
                        <span>
                          <strong>{cat.name}</strong>
                          {cat.sku_prefix && <small>{cat.sku_prefix}</small>}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      </FloatingWidget>
    </div>
  );
}
