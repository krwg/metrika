import { useI18n } from '../i18n';
import { askConfirm, askPrompt } from '../confirm';
import { useEffect, useMemo, useState } from 'react';

type Column = { key: string; title: string; align?: string; width?: string; enabled?: boolean };
type Sign = { role: string; hint?: string };
type Template = {
  id: string;
  name: string;
  hint?: string;
  group?: 'gost' | 'metrika' | 'stock';
  kinds: string[];
  style: string;
  formCode?: string;
  okud?: string;
  titleOverride?: string;
  landscape?: boolean;
  paper?: 'A4' | 'A5';
  showOrg?: boolean;
  showRowNumbers?: boolean;
  showTotals?: boolean;
  columns: Column[];
  signs: Sign[];
  customCss?: string;
  footerNote?: string;
  isSystem?: boolean;
};

type TabId = 'main' | 'columns' | 'signs' | 'look';

type TrFn = (ru: string, en: string) => string;

function buildKindOptions(tr: TrFn) {
  return [
    { id: 'stock', label: tr('Остатки', 'Stock') },
    { id: 'transfer', label: tr('Перемещение', 'Transfer') },
    { id: 'writeoff', label: tr('Списание', 'Write-off') },
    { id: 'surplus', label: tr('Излишки', 'Surplus') },
    { id: 'regrade', label: tr('Пересортица', 'Regrade') },
    { id: 'disassemble', label: tr('Разукомплектация', 'Disassembly') },
    { id: 'assemble', label: tr('Комплектация', 'Assembly') },
    { id: 'revision', label: tr('Ревизия', 'Stocktake') },
    { id: 'po', label: tr('Закупка', 'Purchase') },
    { id: 'project', label: tr('Заказ-наряд', 'Work order') },
    { id: 'movement', label: tr('Движение', 'Movement') },
  ];
}

function buildStyleOptions(tr: TrFn) {
  return [
    { id: 'gost-act', label: tr('ГОСТ акт (М-11 / ТОРГ-15)', 'GOST act (M-11 / TORG-15)') },
    { id: 'gost-waybill', label: tr('ГОСТ накладная (М-15 / ТОРГ-12)', 'GOST waybill (M-15 / TORG-12)') },
    { id: 'gost-inventory', label: tr('ГОСТ опись (ИНВ-3)', 'GOST inventory list (INV-3)') },
    { id: 'gost-order', label: tr('Заказ / приказ', 'Order / directive') },
    { id: 'gost-stock', label: tr('Ведомость остатков', 'Stock statement') },
    { id: 'simple', label: tr('Краткая форма Метрики', 'Metrika short form') },
  ];
}

function buildGroupLabel(tr: TrFn): Record<string, string> {
  return {
    gost: tr('ГОСТ / унифицированные РФ', 'GOST / Russian unified forms'),
    stock: tr('Остатки', 'Stock'),
    metrika: tr('Формы Метрики', 'Metrika forms'),
    custom: tr('Пользовательские', 'Custom'),
  };
}

function buildColumnKeys(tr: TrFn) {
  return [
    { key: 'name', title: tr('Наименование', 'Name') },
    { key: 'sku', title: tr('Артикул', 'SKU') },
    { key: 'print_name', title: tr('Для печати', 'Print name') },
    { key: 'barcode', title: tr('Штрихкод', 'Barcode') },
    { key: 'category', title: tr('Категория', 'Category') },
    { key: 'unit', title: tr('Ед.', 'Unit') },
    { key: 'okei', title: tr('ОКЕИ', 'OKEI') },
    { key: 'qty', title: tr('Количество', 'Quantity') },
    { key: 'on_hand', title: tr('Физический остаток', 'Physical stock') },
    { key: 'reserved', title: tr('Резерв', 'Reserved') },
    { key: 'available', title: tr('Доступно', 'Available') },
    { key: 'min_stock', title: tr('Минимум', 'Minimum') },
    { key: 'price', title: tr('Цена', 'Price') },
    { key: 'sum', title: tr('Сумма', 'Amount') },
    { key: 'book', title: tr('По учёту', 'Book qty') },
    { key: 'fact', title: tr('Фактически', 'Actual') },
    { key: 'diff', title: tr('Отклонение', 'Variance') },
    { key: 'from', title: tr('Откуда', 'From') },
    { key: 'to', title: tr('Куда', 'To') },
    { key: 'locations', title: tr('Размещение', 'Locations') },
  ];
}

function buildColumnPresets(tr: TrFn) {
  return [
    {
      id: 'brief',
      label: tr('Краткий набор', 'Brief set'),
      columns: [
        { key: 'name', title: tr('Наименование', 'Name'), enabled: true },
        { key: 'sku', title: tr('Артикул', 'SKU'), enabled: true },
        { key: 'unit', title: tr('Ед.', 'Unit'), align: 'center', enabled: true },
        { key: 'qty', title: tr('Кол-во', 'Qty'), align: 'right', enabled: true },
      ],
    },
    {
      id: 'gost',
      label: tr('ГОСТ (имя / арт / ед / ОКЕИ / кол-во)', 'GOST (name / SKU / unit / OKEI / qty)'),
      columns: [
        { key: 'name', title: tr('Наименование', 'Name'), enabled: true },
        { key: 'sku', title: tr('Артикул', 'SKU'), enabled: true },
        { key: 'unit', title: tr('Ед.', 'Unit'), align: 'center', enabled: true },
        { key: 'okei', title: tr('ОКЕИ', 'OKEI'), align: 'center', enabled: true },
        { key: 'qty', title: tr('Количество', 'Quantity'), align: 'right', enabled: true },
      ],
    },
    {
      id: 'price',
      label: tr('С ценой', 'With price'),
      columns: [
        { key: 'name', title: tr('Наименование', 'Name'), enabled: true },
        { key: 'sku', title: tr('Артикул', 'SKU'), enabled: true },
        { key: 'unit', title: tr('Ед.', 'Unit'), align: 'center', enabled: true },
        { key: 'qty', title: tr('Кол-во', 'Qty'), align: 'right', enabled: true },
        { key: 'price', title: tr('Цена', 'Price'), align: 'right', enabled: true },
        { key: 'sum', title: tr('Сумма', 'Amount'), align: 'right', enabled: true },
      ],
    },
    {
      id: 'transfer',
      label: tr('Перемещение', 'Transfer'),
      columns: [
        { key: 'name', title: tr('Наименование', 'Name'), enabled: true },
        { key: 'sku', title: tr('Артикул', 'SKU'), enabled: true },
        { key: 'unit', title: tr('Ед.', 'Unit'), align: 'center', enabled: true },
        { key: 'qty', title: tr('Кол-во', 'Qty'), align: 'right', enabled: true },
        { key: 'from', title: tr('Откуда', 'From'), enabled: true },
        { key: 'to', title: tr('Куда', 'To'), enabled: true },
      ],
    },
    {
      id: 'inventory',
      label: tr('Инвентаризация', 'Inventory count'),
      columns: [
        { key: 'name', title: tr('Наименование', 'Name'), enabled: true },
        { key: 'sku', title: tr('Номенклатурный №', 'Item number'), enabled: true },
        { key: 'unit', title: tr('Ед.', 'Unit'), align: 'center', enabled: true },
        { key: 'book', title: tr('По учёту', 'Book qty'), align: 'right', enabled: true },
        { key: 'fact', title: tr('Фактически', 'Actual'), align: 'right', enabled: true },
        { key: 'diff', title: tr('Отклонение', 'Variance'), align: 'right', enabled: true },
      ],
    },
    {
      id: 'stock',
      label: tr('Остатки полные', 'Full stock'),
      columns: [
        { key: 'sku', title: tr('Артикул', 'SKU'), enabled: true, width: '18mm' },
        { key: 'name', title: tr('Наименование', 'Name'), enabled: true },
        { key: 'unit', title: tr('Ед.', 'Unit'), align: 'center', enabled: true, width: '10mm' },
        { key: 'okei', title: tr('ОКЕИ', 'OKEI'), align: 'center', enabled: true, width: '12mm' },
        { key: 'on_hand', title: tr('Физич.', 'On hand'), align: 'right', enabled: true, width: '14mm' },
        { key: 'reserved', title: tr('Резерв', 'Reserved'), align: 'right', enabled: true, width: '14mm' },
        { key: 'available', title: tr('Доступно', 'Available'), align: 'right', enabled: true, width: '14mm' },
        { key: 'locations', title: tr('Размещение', 'Locations'), enabled: true, width: '36mm' },
      ],
    },
  ];
}

function buildSignPresets(tr: TrFn) {
  const hint = tr('подпись / ФИО', 'signature / name');
  return [
    {
      id: 'mol',
      label: tr('Отпустил / Получил / МОЛ', 'Issued / Received / custodian'),
      signs: [
        { role: tr('Отпустил', 'Issued by'), hint },
        { role: tr('Получил', 'Received by'), hint },
        { role: tr('МОЛ', 'Custodian'), hint },
      ],
    },
    {
      id: 'commission',
      label: tr('Комиссия', 'Commission'),
      signs: [
        { role: tr('Председатель комиссии', 'Commission chair'), hint },
        { role: tr('Член комиссии', 'Commission member'), hint },
        { role: tr('МОЛ / кладовщик', 'Custodian / storekeeper'), hint },
      ],
    },
    {
      id: 'brief',
      label: tr('Один ответственный', 'Single responsible person'),
      signs: [{ role: tr('Ответственный', 'Responsible'), hint }],
    },
  ];
}

type Props = { onNotice: (message: string) => void };

export default function PrintFormBuilder({ onNotice }: Props) {
  const { tr } = useI18n();
  const KIND_OPTIONS = useMemo(() => buildKindOptions(tr), [tr]);
  const STYLE_OPTIONS = useMemo(() => buildStyleOptions(tr), [tr]);
  const GROUP_LABEL = useMemo(() => buildGroupLabel(tr), [tr]);
  const COLUMN_KEYS = useMemo(() => buildColumnKeys(tr), [tr]);
  const COLUMN_PRESETS = useMemo(() => buildColumnPresets(tr), [tr]);
  const SIGN_PRESETS = useMemo(() => buildSignPresets(tr), [tr]);
  const [templates, setTemplates] = useState<Template[]>([]);
  const [selectedId, setSelectedId] = useState('');
  const [draft, setDraft] = useState<Template | null>(null);
  const [busy, setBusy] = useState(false);
  const [filter, setFilter] = useState('');
  const [groupFilter, setGroupFilter] = useState<'all' | 'gost' | 'stock' | 'metrika' | 'custom'>('all');
  const [tab, setTab] = useState<TabId>('main');

  async function reload(selectId?: string) {
    const rows = await (window as any).api.listPrintTemplates();
    setTemplates(rows || []);
    const id = selectId || selectedId || rows?.[0]?.id;
    if (id) {
      setSelectedId(id);
      const found = (rows || []).find((t: Template) => t.id === id);
      setDraft(found ? JSON.parse(JSON.stringify(found)) : null);
    }
  }

  useEffect(() => { void reload(); }, []);

  const filtered = useMemo(() => {
    const q = filter.trim().toLocaleLowerCase();
    return templates.filter((t) => {
      const group = t.isSystem ? (t.group || 'gost') : 'custom';
      if (groupFilter !== 'all' && group !== groupFilter) return false;
      if (!q) return true;
      const hay = `${t.name} ${t.formCode || ''} ${t.okud || ''} ${t.hint || ''}`.toLocaleLowerCase();
      return hay.includes(q);
    });
  }, [templates, filter, groupFilter]);

  const grouped = useMemo(() => {
    const order = ['gost', 'stock', 'metrika', 'custom'];
    const map = new Map<string, Template[]>();
    for (const t of filtered) {
      const g = t.isSystem ? (t.group || 'gost') : 'custom';
      if (!map.has(g)) map.set(g, []);
      map.get(g)!.push(t);
    }
    return order.filter((g) => map.has(g)).map((g) => ({ id: g, label: GROUP_LABEL[g] || g, items: map.get(g)! }));
  }, [filtered, GROUP_LABEL]);

  const counts = useMemo(() => {
    const c = { all: templates.length, gost: 0, stock: 0, metrika: 0, custom: 0 };
    for (const t of templates) {
      if (!t.isSystem) c.custom += 1;
      else if (t.group === 'stock') c.stock += 1;
      else if (t.group === 'metrika') c.metrika += 1;
      else c.gost += 1;
    }
    return c;
  }, [templates]);

  function select(id: string) {
    setSelectedId(id);
    setTab('main');
    const found = templates.find((t) => t.id === id);
    setDraft(found ? JSON.parse(JSON.stringify(found)) : null);
  }

  async function onClone() {
    if (!selectedId) return;
    setBusy(true);
    try {
      const copy = await (window as any).api.clonePrintTemplate(selectedId);
      onNotice(tr(`Создана копия: ${copy.name}`, `Copy created: ${copy.name}`));
      await reload(copy.id);
    } catch (e: any) {
      onNotice(e?.message || tr('Не удалось клонировать', 'Could not clone'));
    } finally { setBusy(false); }
  }

  async function onCreate() {
    setBusy(true);
    try {
      const blank = await (window as any).api.createPrintTemplate();
      onNotice(tr('Создан пустой шаблон', 'Empty template created'));
      await reload(blank.id);
    } catch (e: any) {
      onNotice(e?.message || tr('Не удалось создать', 'Could not create'));
    } finally { setBusy(false); }
  }

  async function onSave() {
    if (!draft) return;
    if (draft.isSystem) {
      onNotice(tr('Системный шаблон только для чтения — сделайте копию', 'System template is read-only — make a copy'));
      return;
    }
    setBusy(true);
    try {
      const saved = await (window as any).api.savePrintTemplate(draft);
      onNotice(tr(`Сохранено: ${saved.name}`, `Saved: ${saved.name}`));
      await reload(saved.id);
    } catch (e: any) {
      onNotice(e?.message || tr('Не удалось сохранить', 'Could not save'));
    } finally { setBusy(false); }
  }

  async function onDelete() {
    if (!draft || draft.isSystem) return;
    if (!(await askConfirm(tr(`Удалить форму «${draft.name}»?`, `Delete form «${draft.name}»?`)))) return;
    setBusy(true);
    try {
      await (window as any).api.deletePrintTemplate(draft.id);
      onNotice(tr('Шаблон удалён', 'Template deleted'));
      setSelectedId('');
      setDraft(null);
      await reload();
    } catch (e: any) {
      onNotice(e?.message || tr('Не удалось удалить', 'Could not delete'));
    } finally { setBusy(false); }
  }

  function toggleKind(kind: string) {
    if (!draft || draft.isSystem) return;
    const kinds = new Set(draft.kinds || []);
    if (kinds.has(kind)) kinds.delete(kind);
    else kinds.add(kind);
    setDraft({ ...draft, kinds: [...kinds] });
  }

  function updateColumn(index: number, patch: Partial<Column>) {
    if (!draft || draft.isSystem) return;
    const columns = draft.columns.map((c, i) => (i === index ? { ...c, ...patch } : c));
    setDraft({ ...draft, columns });
  }

  function addColumn(fromKey?: string) {
    if (!draft || draft.isSystem) return;
    const catalog = COLUMN_KEYS.find((k) => k.key === fromKey);
    setDraft({
      ...draft,
      columns: [
        ...draft.columns,
        catalog
          ? { key: catalog.key, title: catalog.title, enabled: true }
          : { key: `col_${draft.columns.length + 1}`, title: tr('Новая колонка', 'New column'), enabled: true },
      ],
    });
  }

  function removeColumn(index: number) {
    if (!draft || draft.isSystem || draft.columns.length <= 1) return;
    setDraft({ ...draft, columns: draft.columns.filter((_, i) => i !== index) });
  }

  function moveColumn(index: number, dir: -1 | 1) {
    if (!draft || draft.isSystem) return;
    const next = index + dir;
    if (next < 0 || next >= draft.columns.length) return;
    const columns = [...draft.columns];
    const tmp = columns[index];
    columns[index] = columns[next];
    columns[next] = tmp;
    setDraft({ ...draft, columns });
  }

  function applyPreset(presetId: string) {
    if (!draft || draft.isSystem) return;
    const preset = COLUMN_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setDraft({ ...draft, columns: preset.columns.map((c) => ({ ...c })) });
    onNotice(tr(`Применён набор колонок: ${preset.label}`, `Column preset applied: ${preset.label}`));
  }

  function applySignPreset(presetId: string) {
    if (!draft || draft.isSystem) return;
    const preset = SIGN_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setDraft({ ...draft, signs: preset.signs.map((s) => ({ ...s })) });
    onNotice(tr(`Применены подписи: ${preset.label}`, `Sign preset applied: ${preset.label}`));
  }

  function updateSign(index: number, patch: Partial<Sign>) {
    if (!draft || draft.isSystem) return;
    const signs = draft.signs.map((s, i) => (i === index ? { ...s, ...patch } : s));
    setDraft({ ...draft, signs });
  }

  function addSign() {
    if (!draft || draft.isSystem) return;
    setDraft({ ...draft, signs: [...draft.signs, { role: tr('Подпись', 'Signature'), hint: tr('подпись / ФИО', 'signature / name') }] });
  }

  function removeSign(index: number) {
    if (!draft || draft.isSystem) return;
    setDraft({ ...draft, signs: draft.signs.filter((_, i) => i !== index) });
  }

  const readOnly = Boolean(draft?.isSystem);
  const enabledCols = (draft?.columns || []).filter((c) => c.enabled !== false).length;
  const totalsOn = draft?.showTotals !== false;
  const previewCols = (draft?.columns || []).filter((c) => c.enabled !== false).slice(0, 8);

  return (
    <div className="print-builder print-builder-1c">
      <div className="print-builder-cmdbar">
        <div className="print-builder-cmdbar-left">
          <span className="section-label">{tr('Печатные формы', 'Print forms')}</span>
          <strong>{counts.all} {tr('шаблонов', 'templates')}</strong>
        </div>
        <div className="print-builder-cmdbar-actions">
          <button type="button" className="btn btn-secondary" disabled={busy} onClick={() => void onCreate()}>{tr('Создать', 'Create')}</button>
          <button type="button" className="btn btn-secondary" disabled={busy || !selectedId} onClick={() => void onClone()}>{tr('Копировать', 'Duplicate')}</button>
          {!readOnly && draft && (
            <>
              <button type="button" className="btn btn-primary" disabled={busy} onClick={() => void onSave()}>{tr('Записать', 'Save')}</button>
              <button type="button" className="btn btn-text" disabled={busy} onClick={() => void onDelete()}>{tr('Удалить', 'Delete')}</button>
            </>
          )}
        </div>
      </div>
      <p className="subtext" style={{ marginTop: 8 }}>
        {tr('Каталог унифицированных форм РФ и форм Метрики. Системные — только чтение; правки через «Копировать» → «Записать». Строка «Итого» и сводка сумм включаются для форм с ценой / количеством.', 'Catalog of Russian unified forms and Metrika forms. System templates are read-only; edit via Duplicate → Save. The Total row and amount summary appear on forms with price / quantity.')}
      </p>
      <div className="print-builder-layout">
        <aside className="print-builder-list card">
          <div className="print-builder-list-head">
            <input
              className="search-input"
              placeholder={tr('Поиск: М-11, ТОРГ, ИНВ, цена', 'Search: M-11, TORG, INV, price')}
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
            />
            <div className="print-builder-filters">
              {([
                ['all', tr('Все', 'All')],
                ['gost', tr('ГОСТ', 'GOST')],
                ['stock', tr('Остатки', 'Stock')],
                ['metrika', tr('Метрика', 'Metrika')],
                ['custom', tr('Свои', 'Custom')],
              ] as const).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  className={`filter-chip compact ${groupFilter === id ? 'active' : ''}`}
                  onClick={() => setGroupFilter(id)}
                >
                  {label}{id === 'all' ? ` (${counts.all})` : id === 'gost' ? ` (${counts.gost})` : id === 'stock' ? ` (${counts.stock})` : id === 'metrika' ? ` (${counts.metrika})` : ` (${counts.custom})`}
                </button>
              ))}
            </div>
          </div>
          <div className="print-builder-items">
            {grouped.map((g) => (
              <div key={g.id} className="print-builder-group">
                <div className="print-builder-group-title">{g.label}</div>
                {g.items.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    className={`print-builder-item${t.id === selectedId ? ' active' : ''}`}
                    onClick={() => select(t.id)}
                  >
                    <strong>{t.name}</strong>
                    <span>
                      {t.formCode || t.style}
                      {t.okud ? ` · ${t.okud}` : ''}
                      {t.showTotals !== false && (t.columns || []).some((c) => c.key === 'sum' || c.key === 'price') ? tr(' · итоги', ' · totals') : ''}
                    </span>
                  </button>
                ))}
              </div>
            ))}
            {!filtered.length && <div className="print-builder-empty">{tr('Ничего не найдено', 'Nothing found')}</div>}
          </div>
        </aside>

        <section className="card print-builder-editor">
          {!draft ? (
            <p className="subtext">{tr('Выберите форму слева или нажмите «Создать»', 'Select a form on the left or click Create')}</p>
          ) : (
            <>
              <div className="print-builder-editor-head">
                <div>
                  <div className="section-label">{readOnly ? tr('Системный · только просмотр', 'System · view only') : tr('Свой шаблон', 'Custom template')}</div>
                  <h2 style={{ margin: 0 }}>{draft.name}</h2>
                  {draft.hint && <p className="subtext" style={{ margin: '4px 0 0' }}>{draft.hint}</p>}
                </div>
              </div>

              <div className="print-builder-preview" aria-hidden>
                <div className="print-builder-preview-head">
                  <span>{draft.okud ? tr(`ОКУД ${draft.okud}`, `OKUD ${draft.okud}`) : tr('Без ОКУД', 'No OKUD')}{draft.formCode ? ` · ${draft.formCode}` : ''}</span>
                  <span>{draft.paper || 'A4'} {draft.landscape ? tr('альбом', 'landscape') : tr('портрет', 'portrait')} · {enabledCols} {tr('кол.', 'cols')}</span>
                </div>
                <div className="print-builder-preview-title">{draft.titleOverride || draft.name}</div>
                <div className="print-builder-preview-table">
                  <div className="print-builder-preview-cols">
                    {previewCols.map((c) => (
                      <span key={c.key}>{c.title}</span>
                    ))}
                  </div>
                  {totalsOn && previewCols.some((c) => ['qty', 'sum', 'on_hand', 'available'].includes(c.key)) && (
                    <div className="print-builder-preview-total">
                      <span>{tr('Итого', 'Total')}</span>
                      <span className="print-builder-preview-total-hint">{tr('суммы по количеству / сумме · сводка под таблицей', 'qty / amount totals · summary below table')}</span>
                    </div>
                  )}
                </div>
              </div>

              <div className="print-builder-tabs">
                {([
                  ['main', tr('Основные', 'Main')],
                  ['columns', tr('Колонки', 'Columns')],
                  ['signs', tr('Подписи', 'Signatures')],
                  ['look', tr('Оформление', 'Appearance')],
                ] as const).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    className={`print-builder-tab ${tab === id ? 'active' : ''}`}
                    onClick={() => setTab(id)}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {tab === 'main' && (
                <>
                  <div className="form-grid print-builder-props" style={{ marginTop: 12 }}>
                    <label className="field-wide">{tr('Название', 'Name')}<input disabled={readOnly} value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
                    </label>
                    <label className="field-wide">{tr('Подсказка', 'Hint')}
                      <input disabled={readOnly} value={draft.hint || ''} onChange={(e) => setDraft({ ...draft, hint: e.target.value })} placeholder={tr('Когда использовать эту форму', 'When to use this form')} />
                    </label>
                    <label>{tr('Код формы', 'Form code')}
                      <input disabled={readOnly} value={draft.formCode || ''} onChange={(e) => setDraft({ ...draft, formCode: e.target.value })} placeholder="M-11" />
                    </label>
                    <label>{tr('ОКУД', 'OKUD')}
                      <input disabled={readOnly} value={draft.okud || ''} onChange={(e) => setDraft({ ...draft, okud: e.target.value })} placeholder="0315006" />
                    </label>
                    <label>{tr('Стиль', 'Style')}
                      <select disabled={readOnly} value={draft.style} onChange={(e) => setDraft({ ...draft, style: e.target.value })}>
                        {STYLE_OPTIONS.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
                      </select>
                    </label>
                    <label>{tr('Заголовок (если свой)', 'Title (override)')}
                      <input disabled={readOnly} value={draft.titleOverride || ''} onChange={(e) => setDraft({ ...draft, titleOverride: e.target.value })} placeholder={tr('Оставить из документа', 'Use document title')} />
                    </label>
                    <label>{tr('Бумага', 'Paper')}
                      <select disabled={readOnly} value={draft.paper || 'A4'} onChange={(e) => setDraft({ ...draft, paper: e.target.value as 'A4' | 'A5' })}>
                        <option value="A4">A4</option>
                        <option value="A5">A5</option>
                      </select>
                    </label>
                    <label className="settings-check">
                      <input type="checkbox" disabled={readOnly} checked={Boolean(draft.landscape)} onChange={(e) => setDraft({ ...draft, landscape: e.target.checked })} />
                      {tr('Альбомная ориентация', 'Landscape orientation')}
                                          </label>
                    <label className="settings-check">
                      <input type="checkbox" disabled={readOnly} checked={draft.showOrg !== false} onChange={(e) => setDraft({ ...draft, showOrg: e.target.checked })} />
                      {tr('Блок организации', 'Organization block')}
                                          </label>
                    <label className="settings-check">
                      <input type="checkbox" disabled={readOnly} checked={draft.showRowNumbers !== false} onChange={(e) => setDraft({ ...draft, showRowNumbers: e.target.checked })} />
                      {tr('Нумерация строк', 'Row numbers')}
                                          </label>
                    <label className="settings-check">
                      <input type="checkbox" disabled={readOnly} checked={totalsOn} onChange={(e) => setDraft({ ...draft, showTotals: e.target.checked })} />
                      {tr('Итоги внизу таблицы', 'Totals below table')}
                                          </label>
                  </div>
                  <div className="section-label" style={{ marginTop: 16 }}>{tr('Виды документов', 'Document kinds')}</div>
                  <p className="subtext" style={{ marginTop: 0 }}>{tr('Пустой список = форма доступна для всех видов.', 'Empty list = form available for all kinds.')}</p>
                  <div className="settings-check-grid">
                    {KIND_OPTIONS.map((k) => (
                      <label key={k.id} className="settings-check">
                        <input
                          type="checkbox"
                          disabled={readOnly}
                          checked={(draft.kinds || []).includes(k.id)}
                          onChange={() => toggleKind(k.id)}
                        />
                        {k.label}
                      </label>
                    ))}
                  </div>
                </>
              )}

              {tab === 'columns' && (
                <>
                  <div className="table-header" style={{ marginTop: 12 }}>
                    <div className="section-label">{tr('Колонки таблицы', 'Table columns')} · {enabledCols} {tr('вкл.', 'on')}</div>
                    <div className="table-actions" style={{ flexWrap: 'wrap' }}>
                      {!readOnly && (
                        <>
                          <select
                            defaultValue=""
                            onChange={(e) => {
                              if (e.target.value) applyPreset(e.target.value);
                              e.target.value = '';
                            }}
                            style={{ maxWidth: 200 }}
                          >
                            <option value="">{tr('Пресет колонок', 'Column preset')}</option>
                            {COLUMN_PRESETS.map((p) => (
                              <option key={p.id} value={p.id}>{p.label}</option>
                            ))}
                          </select>
                          <select
                            defaultValue=""
                            onChange={(e) => {
                              if (e.target.value) addColumn(e.target.value);
                              e.target.value = '';
                            }}
                            style={{ maxWidth: 180 }}
                          >
                            <option value="">{tr('+ из каталога', '+ from catalog')}</option>
                            {COLUMN_KEYS.map((k) => (
                              <option key={k.key} value={k.key}>{k.title} ({k.key})</option>
                            ))}
                          </select>
                          <button type="button" className="btn btn-text" onClick={() => addColumn()}>{tr('+ своя', '+ custom')}</button>
                        </>
                      )}
                    </div>
                  </div>
                  <div className="table-scroll" style={{ maxHeight: 360 }}>
                    <table>
                      <thead>
                        <tr>
                          <th></th>
                          <th>{tr('Ключ', 'Key')}</th>
                          <th>{tr('Заголовок', 'Title')}</th>
                          <th>{tr('Ширина', 'Width')}</th>
                          <th>{tr('Выравнивание', 'Alignment')}</th>
                          {!readOnly && <th />}
                        </tr>
                      </thead>
                      <tbody>
                        {draft.columns.map((col, index) => (
                          <tr key={`${col.key}-${index}`}>
                            <td>
                              <input
                                type="checkbox"
                                disabled={readOnly}
                                checked={col.enabled !== false}
                                onChange={(e) => updateColumn(index, { enabled: e.target.checked })}
                              />
                            </td>
                            <td>
                              <select
                                disabled={readOnly}
                                value={COLUMN_KEYS.some((k) => k.key === col.key) ? col.key : ''}
                                onChange={(e) => {
                                  const k = COLUMN_KEYS.find((x) => x.key === e.target.value);
                                  if (k) updateColumn(index, { key: k.key, title: col.title || k.title });
                                }}
                                style={{ width: 120 }}
                              >
                                <option value="">{tr('свой ключ', 'custom key')}</option>
                                {COLUMN_KEYS.map((k) => (
                                  <option key={k.key} value={k.key}>{k.key}</option>
                                ))}
                              </select>
                              {!COLUMN_KEYS.some((k) => k.key === col.key) && (
                                <input disabled={readOnly} value={col.key} style={{ width: 100, marginTop: 4 }} onChange={(e) => updateColumn(index, { key: e.target.value })} />
                              )}
                            </td>
                            <td>
                              <input disabled={readOnly} value={col.title} onChange={(e) => updateColumn(index, { title: e.target.value })} />
                            </td>
                            <td>
                              <input
                                disabled={readOnly}
                                value={col.width || ''}
                                placeholder="18mm"
                                style={{ width: 72 }}
                                onChange={(e) => updateColumn(index, { width: e.target.value })}
                              />
                            </td>
                            <td>
                              <select disabled={readOnly} value={col.align || 'left'} onChange={(e) => updateColumn(index, { align: e.target.value })}>
                                <option value="left">{tr('влево', 'left')}</option>
                                <option value="center">{tr('центр', 'center')}</option>
                                <option value="right">{tr('вправо', 'right')}</option>
                              </select>
                            </td>
                            {!readOnly && (
                              <td style={{ whiteSpace: 'nowrap' }}>
                                <button type="button" className="btn btn-text" onClick={() => moveColumn(index, -1)} title={tr('Выше', 'Up')}>↑</button>
                                <button type="button" className="btn btn-text" onClick={() => moveColumn(index, 1)} title={tr('Ниже', 'Down')}>↓</button>
                                <button type="button" className="btn btn-text" onClick={() => removeColumn(index)} title={tr('Удалить', 'Delete')}>×</button>
                              </td>
                            )}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <p className="subtext">{tr('Колонки qty, sum, on_hand, available входят в строку «Итого», если включены итоги.', 'Columns qty, sum, on_hand, available appear in the Total row when totals are enabled.')}</p>
                </>
              )}

              {tab === 'signs' && (
                <>
                  <div className="table-header" style={{ marginTop: 12 }}>
                    <div className="section-label">{tr('Подписи', 'Signatures')}</div>
                    <div className="table-actions">
                      {!readOnly && (
                        <>
                          <select
                            defaultValue=""
                            onChange={(e) => {
                              if (e.target.value) applySignPreset(e.target.value);
                              e.target.value = '';
                            }}
                          >
                            <option value="">{tr('Пресет подписей', 'Sign preset')}</option>
                            {SIGN_PRESETS.map((p) => (
                              <option key={p.id} value={p.id}>{p.label}</option>
                            ))}
                          </select>
                          <button type="button" className="btn btn-text" onClick={addSign}>{tr('+ подпись', '+ signature')}</button>
                        </>
                      )}
                    </div>
                  </div>
                  <div className="form-grid">
                    {draft.signs.map((sign, index) => (
                      <label key={index} className="print-builder-sign">
                        {tr('Роль', 'Role')}
                                                <input disabled={readOnly} value={sign.role} onChange={(e) => updateSign(index, { role: e.target.value })} />
                        <input disabled={readOnly} value={sign.hint || ''} placeholder={tr('подсказка', 'hint')} onChange={(e) => updateSign(index, { hint: e.target.value })} style={{ marginTop: 6 }} />
                        {!readOnly && (
                          <button type="button" className="btn btn-text" style={{ marginTop: 4 }} onClick={() => removeSign(index)}>{tr('Убрать', 'Remove')}</button>
                        )}
                      </label>
                    ))}
                    {!draft.signs.length && <p className="subtext">{tr('Без блока подписей', 'No signature block')}</p>}
                  </div>
                </>
              )}

              {tab === 'look' && (
                <>
                  <label className="field-wide" style={{ marginTop: 12, display: 'grid', gap: 6 }}>
                    {tr('Примечание внизу формы', 'Footer note')}
                                        <input disabled={readOnly} value={draft.footerNote || ''} onChange={(e) => setDraft({ ...draft, footerNote: e.target.value })} />
                  </label>
                  <label className="field-wide" style={{ marginTop: 12, display: 'grid', gap: 6 }}>
                    {tr('Доп. CSS', 'Extra CSS')}
                                        <textarea
                      disabled={readOnly}
                      rows={8}
                      value={draft.customCss || ''}
                      onChange={(e) => setDraft({ ...draft, customCss: e.target.value })}
                      placeholder={'.gost-title { font-size: 16pt; }\n.gost-table td { font-size: 9pt; }\n.gost-totals-bar { font-size: 10pt; }'}
                    />
                  </label>
                  <p className="subtext">
                    {tr('Классы:', 'Classes:')} <code>.gost-page</code>, <code>.gost-title</code>, <code>.gost-table</code>, <code>.gost-totals-bar</code>, <code>.gost-signs</code>, <code>.gost-meta</code>.
                  </p>
                </>
              )}
            </>
          )}
        </section>
      </div>
    </div>
  );
}
