import { useEffect, useMemo, useState } from 'react';
import { useI18n } from '../i18n';

type Props = {
  refreshToken: number;
  onNotice: (message: string) => void;
  onChanged?: () => void;
  onOpenPage: (page: 'projects' | 'items' | 'locations') => void;
};

export default function ReservesPage({ refreshToken, onNotice, onChanged, onOpenPage }: Props) {
  const { tr, locale } = useI18n();
  const STATUS_LABEL = useMemo(() => ({
    reserved: tr('Зарезервирован', 'Reserved'),
    picking: tr('Комплектация', 'Picking'),
    picked: tr('Скомплектован', 'Picked'),
    assembly: tr('Сборка', 'Assembly'),
  }), [tr, locale]);
  const [rows, setRows] = useState<any[]>([]);
  const [summary, setSummary] = useState<any | null>(null);
  const [search, setSearch] = useState('');
  const [busy, setBusy] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [savedViews, setSavedViews] = useState<any[]>([]);
  const [viewName, setViewName] = useState('');
  const [activeViewId, setActiveViewId] = useState<number | null>(null);

  async function reloadViews() {
    try {
      const rows = await (window as any).api.listSavedListViews('reserves');
      setSavedViews(Array.isArray(rows) ? rows : []);
    } catch {
      setSavedViews([]);
    }
  }

  function applyView(row: any) {
    try {
      const params = typeof row.params_json === 'string' ? JSON.parse(row.params_json || '{}') : (row.params || {});
      setSearch(String(params.search || ''));
      setActiveViewId(Number(row.id) || null);
    } catch {
      onNotice(tr('Не удалось применить представление', 'Failed to apply view'));
    }
  }

  async function saveCurrentView() {
    const name = viewName.trim() || (search.trim() ? `${tr('Поиск', 'Search')}: ${search.trim()}` : tr('Резервы', 'Reserves'));
    try {
      await (window as any).api.saveListView({
        name,
        list_key: 'reserves',
        params: { search },
      });
      setViewName('');
      await reloadViews();
      onNotice(tr(`Представление «${name}» сохранено`, `View «${name}» saved`));
    } catch (e: any) {
      onNotice(e?.message || tr('Не удалось сохранить представление', 'Failed to save view'));
    }
  }

  async function removeView(id: number) {
    try {
      await (window as any).api.deleteSavedListView(id);
      if (activeViewId === id) setActiveViewId(null);
      await reloadViews();
    } catch (e: any) {
      onNotice(e?.message || tr('Не удалось удалить представление', 'Failed to delete view'));
    }
  }

  async function load() {
    setBusy(true);
    setLoadError('');
    const api = (window as any).api;
    if (typeof api?.listStockReserves !== 'function' || typeof api?.summarizeStockReserves !== 'function') {
      setLoadError(tr('API регистра резервов недоступен — перезапустите приложение (npm run dev).', 'Reserves API unavailable — restart the app (npm run dev).'));
      setRows([]);
      setSummary(null);
      setBusy(false);
      return;
    }
    try {
      const [list, sum] = await Promise.all([
        api.listStockReserves({}),
        api.summarizeStockReserves(),
      ]);
      setRows(Array.isArray(list) ? list : []);
      setSummary(sum || {
        line_count: 0, qty_total: 0, project_count: 0, over_reserved: [], by_project: [],
      });
    } catch (e: any) {
      const msg = e?.message || tr('Не удалось загрузить регистр резервов', 'Failed to load reserves register');
      setLoadError(msg);
      onNotice(msg);
      setRows([]);
      setSummary(null);
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => { void load(); }, [refreshToken]);
  useEffect(() => { void reloadViews(); }, [refreshToken]);

  async function releaseProject(projectId: number, label: string) {
    if (!window.confirm(tr(`Снять резерв по заказу ${label}?`, `Release reserve for order ${label}?`))) return;
    setBusy(true);
    try {
      await (window as any).api.releaseProject(projectId);
      onNotice(tr(`Резерв снят: ${label}`, `Reserve released: ${label}`));
      onChanged?.();
      await load();
    } catch (e: any) {
      onNotice(e?.message || tr('Не удалось снять резерв', 'Failed to release reserve'));
    } finally {
      setBusy(false);
    }
  }

  const visible = useMemo(() => {
    const q = search.trim().toLocaleLowerCase();
    if (!q) return rows;
    return rows.filter((row) => {
      const hay = `${row.project_no} ${row.project_name} ${row.item_name} ${row.item_sku} ${row.location_name}`.toLocaleLowerCase();
      return hay.includes(q);
    });
  }, [rows, search]);

  return (
    <>
      <div className="page-header">
        <div>
          <div className="section-label">{tr('Складской регистр', 'Warehouse register')}</div>
          <h1>{tr('Резервы', 'Reserves')}</h1>
          <p>{tr('Отдельный регистр удерживаемого остатка по активным заказ-нарядам. Available = on_hand − reserved.', 'Separate register of stock held for active work orders. Available = on_hand − reserved.')}</p>
        </div>
        <div className="settings-actions">
          <button type="button" className="btn btn-secondary" onClick={() => onOpenPage('projects')}>{tr('Проекты', 'Projects')}</button>
          <button type="button" className="btn btn-primary" disabled={busy} onClick={() => void load()}>{tr('Обновить', 'Refresh')}</button>
        </div>
      </div>

      {loadError && (
        <div className="form-error page-error" style={{ marginBottom: 12 }}>
          {loadError}
        </div>
      )}

      <div className="dashboard-grid" style={{ marginBottom: 16 }}>
        <div className="stat-card">
          <div className="stat-label">{tr('Строк резерва', 'Reserve lines')}</div>
          <div className="stat-value">{summary?.line_count ?? '—'}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">{tr('Единиц в резерве', 'Units reserved')}</div>
          <div className="stat-value">{summary?.qty_total ?? '—'}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">{tr('Проектов', 'Projects')}</div>
          <div className="stat-value">{summary?.project_count ?? '—'}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">{tr('Сверх on_hand', 'Over on_hand')}</div>
          <div className="stat-value">{summary?.over_reserved?.length ?? 0}</div>
          <div className="stat-hint">{tr('должно быть 0', 'should be 0')}</div>
        </div>
      </div>

      {Array.isArray(summary?.over_reserved) && summary.over_reserved.length > 0 && (
        <div className="form-error page-error" style={{ marginBottom: 12 }}>
          {tr(
            `Резерв превышает учётный остаток по ${summary.over_reserved.length} позициям — проверьте проекты или пересчитайте остатки.`,
            `Reserve exceeds on-hand for ${summary.over_reserved.length} lines — check projects or recalculate stock.`,
          )}
        </div>
      )}

      {!loadError && summary && Number(summary.line_count) === 0 && (
        <div className="project-scan-hint" style={{ marginBottom: 12 }}>
          {tr(
            'Регистр пуст. Если в «Проектах» заказ уже «Зарезервирован», нажмите «Снять резерв» → снова «Зарезервировать» — строки появятся здесь. После обновления кода нужен полный перезапуск приложения.',
            'Register is empty. If a project is already Reserved, use Release reserve → Reserve again — lines will appear here. After code updates, fully restart the app.',
          )}
        </div>
      )}

      <section className="table-wrap">
        <div className="table-header">
          <div><h2>{tr('Активные резервы', 'Active reserves')}</h2></div>
          <span className="table-caption">{visible.length}</span>
        </div>
        <div className="analytics-list-tools compact-filters">
          <input
            placeholder={tr('Проект, товар, ячейка…', 'Project, item, bin…')}
            value={search}
            onChange={(e) => { setSearch(e.target.value); setActiveViewId(null); }}
          />
        </div>
        <div className="filter-row" style={{ margin: '8px 0 12px', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
          <span className="subtext">{tr('Представления', 'Views')}</span>
          <input
            className="search-input"
            style={{ maxWidth: 180 }}
            value={viewName}
            onChange={(e) => setViewName(e.target.value)}
            placeholder={tr('Название среза…', 'View name…')}
            onKeyDown={(e) => { if (e.key === 'Enter') void saveCurrentView(); }}
          />
          <button type="button" className="btn btn-secondary" onClick={() => void saveCurrentView()}>{tr('Сохранить', 'Save')}</button>
          {savedViews.map((row) => (
            <span key={row.id} className={`filter-chip ${activeViewId === row.id ? 'active' : ''}`} style={{ display: 'inline-flex', gap: 6, alignItems: 'center' }}>
              <button type="button" className="btn btn-text" style={{ padding: 0 }} onClick={() => applyView(row)}>{row.name}</button>
              <button type="button" className="btn btn-text" style={{ padding: 0 }} title={tr('Удалить', 'Delete')} onClick={() => void removeView(row.id)}>×</button>
            </span>
          ))}
        </div>
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>{tr('Проект', 'Project')}</th>
                <th>{tr('Статус', 'Status')}</th>
                <th>{tr('Товар', 'Item')}</th>
                <th>{tr('Ячейка', 'Bin')}</th>
                <th>{tr('Резерв', 'Reserved')}</th>
                <th>On hand</th>
                <th>{tr('Срок', 'Due')}</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {visible.length === 0 && (
                <tr>
                  <td colSpan={8} style={{ textAlign: 'center', color: 'var(--muted)', padding: 28 }}>
                    {tr('Активных резервов нет', 'No active reserves')}
                  </td>
                </tr>
              )}
              {visible.map((row) => (
                <tr key={`${row.project_id}-${row.item_id}-${row.location_id}`}>
                  <td className="strong">
                    <button type="button" className="btn btn-text" onClick={() => onOpenPage('projects')}>
                      {row.project_no || `#${row.project_id}`}
                    </button>
                    <div className="subtext">{row.project_name}</div>
                  </td>
                  <td>{STATUS_LABEL[row.project_status as keyof typeof STATUS_LABEL] || row.project_status}</td>
                  <td>
                    {row.item_name}
                    <div className="subtext mono">{row.item_sku || row.item_barcode || ''}</div>
                  </td>
                  <td>{row.location_name}</td>
                  <td className="strong">{row.quantity}</td>
                  <td>{row.on_hand}</td>
                  <td className="mono">{row.project_due || '—'}</td>
                  <td>
                    <button
                      type="button"
                      className="btn btn-text"
                      disabled={busy}
                      onClick={() => void releaseProject(row.project_id, row.project_no || `#${row.project_id}`)}
                    >
                      {tr('Снять', 'Release')}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {Array.isArray(summary?.by_project) && summary.by_project.length > 0 && (
        <section className="table-wrap" style={{ marginTop: 16 }}>
          <div className="table-header">
            <div><h2>{tr('По проектам', 'By project')}</h2></div>
          </div>
          <div className="table-scroll" style={{ maxHeight: 280 }}>
            <table>
              <thead>
                <tr>
                  <th>{tr('Проект', 'Project')}</th>
                  <th>{tr('Статус', 'Status')}</th>
                  <th>{tr('Строк', 'Lines')}</th>
                  <th>{tr('Кол-во', 'Qty')}</th>
                  <th>{tr('Срок', 'Due')}</th>
                </tr>
              </thead>
              <tbody>
                {summary.by_project.map((row: any) => (
                  <tr key={row.project_id}>
                    <td className="strong">{row.project_no || `#${row.project_id}`}<div className="subtext">{row.project_name}</div></td>
                    <td>{STATUS_LABEL[row.project_status as keyof typeof STATUS_LABEL] || row.project_status}</td>
                    <td>{row.lines}</td>
                    <td>{row.qty}</td>
                    <td className="mono">{row.project_due || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </>
  );
}