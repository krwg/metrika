import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { useI18n } from '../i18n';
import { canOpenPage } from '../permissions';
import type { Page } from './WorkspaceChrome';

type Props = {
  page: string;
  onChange: (p: Page, meta?: { title?: string }) => void;
  open?: boolean;
  onClose?: () => void;
  collapsed?: boolean;
  session?: any;
};

type NavItem = {
  id: Page | string;
  labelKey?: string;
  label?: string;
  mep?: { pluginId: string; uiId: string };
};

type NavGroup = {
  id: string;
  labelKey: string;
  items: NavItem[];
};

const NAV_GROUPS: NavGroup[] = [
  {
    id: 'home',
    labelKey: 'navGroupHome',
    items: [{ id: 'dashboard', labelKey: 'overview' }],
  },
  {
    id: 'catalog',
    labelKey: 'navGroupCatalog',
    items: [
      { id: 'items', labelKey: 'items' },
      { id: 'categories', labelKey: 'categories' },
      { id: 'units', labelKey: 'units' },
    ],
  },
  {
    id: 'warehouse',
    labelKey: 'navGroupWarehouse',
    items: [
      { id: 'locations', labelKey: 'locations' },
      { id: 'inventory', labelKey: 'inventory' },
      { id: 'reserves', labelKey: 'reserves' },
      { id: 'replenishment', labelKey: 'replenishment' },
      { id: 'tsd', labelKey: 'tsd' },
    ],
  },
  {
    id: 'ops',
    labelKey: 'navGroupOps',
    items: [
      { id: 'purchases', labelKey: 'purchases' },
      { id: 'projects', labelKey: 'projects' },
      { id: 'documents', labelKey: 'documents' },
    ],
  },
  {
    id: 'analytics',
    labelKey: 'navGroupAnalytics',
    items: [
      { id: 'abc', labelKey: 'analytics' },
      { id: 'quality', labelKey: 'quality' },
      { id: 'history', labelKey: 'warehouseJournal' },
    ],
  },
  {
    id: 'company',
    labelKey: 'navGroupCompany',
    items: [
      { id: 'company', labelKey: 'company' },
      { id: 'organizations', labelKey: 'organizations' },
      { id: 'employees', labelKey: 'employees' },
      { id: 'edo', labelKey: 'edo' },
      { id: 'assets', labelKey: 'assets' },
      { id: 'cabinet', labelKey: 'cabinet' },
    ],
  },
  {
    id: 'debug',
    labelKey: 'navGroupDebug',
    items: [
      { id: 'audit', labelKey: 'audit' },
    ],
  },
  {
    id: 'system',
    labelKey: 'navGroupSystem',
    items: [
      { id: 'templates', labelKey: 'templates' },
      { id: 'info', labelKey: 'info' },
      { id: 'settings', labelKey: 'settings' },
    ],
  },
];

const NAV_FLAT: NavItem[] = NAV_GROUPS.flatMap((g) => g.items);

function resolveMepTitle(u: any, locale: string) {
  const map = u?.title_i18n || u?.plugin_name_i18n;
  if (map && typeof map === 'object') {
    const hit = map[locale] || map.en || map.ru;
    if (hit) return String(hit);
  }
  return u?.title || u?.plugin_name || 'MEP';
}

export default function Sidebar({ page, onChange, open = true, onClose, collapsed = false, session }: Props) {
  const { t, tr, locale } = useI18n();
  const [navOrder, setNavOrder] = useState<string[]>(NAV_FLAT.map((x) => x.id));
  const [navHidden, setNavHidden] = useState<string[]>([]);
  const [customLabels, setCustomLabels] = useState<Record<string, string>>({});
  const [customForms, setCustomForms] = useState<NavItem[]>([]);
  const [mepItems, setMepItems] = useState<NavItem[]>([]);
  const [openGroupId, setOpenGroupId] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const raw = await (window as any).api.getSetting?.('workspace.nav', '');
        if (raw && !cancelled) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed.order)) setNavOrder(parsed.order);
          if (Array.isArray(parsed.hidden)) setNavHidden(parsed.hidden);
          if (parsed.customLabels && typeof parsed.customLabels === 'object') {
            setCustomLabels(parsed.customLabels);
          }
        }
      } catch { /* ignore */ }
      try {
        const forms = await (window as any).api.listActiveCustomForms?.();
        if (cancelled) return;
        setCustomForms((forms || []).map((f: any) => ({
          id: `custom_${f.code}` as Page,
          label: f.nav_label || f.title || f.code,
        })));
      } catch {
        if (!cancelled) setCustomForms([]);
      }
      try {
        const ui = await (window as any).api.listPluginUi?.();
        if (cancelled) return;
        setMepItems((ui || []).map((u: any) => ({
          id: `mep_${u.plugin_id}_${u.ui_id}`,
          label: resolveMepTitle(u, locale),
          mep: { pluginId: String(u.plugin_id), uiId: String(u.ui_id) },
        })));
      } catch {
        if (!cancelled) setMepItems([]);
      }
    })();
    function onPluginsChanged() {
      void (async () => {
        try {
          const ui = await (window as any).api.listPluginUi?.();
          if (cancelled) return;
          setMepItems((ui || []).map((u: any) => ({
            id: `mep_${u.plugin_id}_${u.ui_id}`,
            label: resolveMepTitle(u, locale),
            mep: { pluginId: String(u.plugin_id), uiId: String(u.ui_id) },
          })));
        } catch { /* ignore */ }
      })();
    }
    window.addEventListener('metrika:plugins-changed', onPluginsChanged);
    return () => {
      cancelled = true;
      window.removeEventListener('metrika:plugins-changed', onPluginsChanged);
    };
  }, [session?.organization?.id, locale]);

  const groups = useMemo(() => {
    const byId = new Map<string, NavItem>();
    for (const row of NAV_FLAT) byId.set(row.id, row);
    for (const row of customForms) byId.set(row.id, row);
    const visible = (it: NavItem) => {
      if (it.mep) return !navHidden.includes(it.id);
      return !navHidden.includes(it.id) && canOpenPage(session, it.id as Page);
    };

    const result: { id: string; label: string; items: NavItem[] }[] = [];
    for (const group of NAV_GROUPS) {
      const orderedIds = [
        ...navOrder.filter((id) => group.items.some((it) => it.id === id)),
        ...group.items.map((it) => it.id).filter((id) => !navOrder.includes(id)),
      ];
      const items: NavItem[] = [];
      for (const id of orderedIds) {
        const row = byId.get(id);
        if (row && visible(row) && group.items.some((g) => g.id === id)) items.push(row);
      }
      if (items.length) result.push({ id: group.id, label: t(group.labelKey), items });
    }

    const customVisible = customForms.filter(visible);
    if (customVisible.length) {
      result.push({
        id: 'forms',
        label: t('navGroupForms'),
        items: [
          ...navOrder.filter((id) => customVisible.some((it) => it.id === id)).map((id) => byId.get(id)!),
          ...customVisible.filter((it) => !navOrder.includes(it.id)),
        ],
      });
    }

    const mepVisible = mepItems.filter(visible);
    if (mepVisible.length) {
      result.push({
        id: 'processings',
        label: t('navGroupProcessings'),
        items: mepVisible,
      });
    }
    return result;
  }, [navOrder, navHidden, session, customForms, mepItems, t]);

  const openGroup = groups.find((g) => g.id === openGroupId) || null;

  function itemLabel(it: NavItem) {
    return it.label || customLabels[it.id] || (it.labelKey ? t(it.labelKey) : it.id);
  }

  function openSection(groupId: string) {
    const group = groups.find((g) => g.id === groupId);
    if (!group) return;
    // Processings always open the flyout (even with one item), like other multi-section groups.
    if (groupId === 'processings' || group.items.length > 1) {
      setOpenGroupId((current) => (current === groupId ? null : groupId));
      return;
    }
    void pickItem(group.items[0]);
  }

  async function pickItem(it: NavItem) {
    // MEP: open as a normal workspace tab (docked). Separate window is available from the tab toolbar.
    onChange(it.id as Page, { title: itemLabel(it) });
    setOpenGroupId(null);
    onClose?.();
  }

  const flyout = openGroup ? createPortal(
    <>
      <div className="nav-flyout-backdrop" onClick={() => setOpenGroupId(null)} aria-hidden />
      <div className="nav-flyout" role="dialog" aria-label={openGroup.label}>
        <h2 className="nav-flyout-title">{openGroup.label}</h2>
        <p className="nav-flyout-hint">{tr('Подразделы', 'Subsections')}</p>
        <div className="nav-flyout-list">
          {openGroup.items.map((it) => (
            <button
              key={it.id}
              type="button"
              className={`nav-flyout-item ${page === it.id ? 'is-active' : ''}`}
              onClick={() => pickItem(it)}
            >
              {itemLabel(it)}
            </button>
          ))}
        </div>
      </div>
    </>,
    document.body,
  ) : null;

  return (
    <>
      {open && <div className="sidebar-backdrop" onClick={onClose} aria-hidden />}
      <aside className={`sidebar ${open ? 'is-open' : ''} ${collapsed ? 'is-collapsed' : ''}`}>
        <div className="logo">
          <div className="logo-mark" aria-hidden="true"><img src={new URL('../assets/metrika-mark.png', import.meta.url).href} alt="" width={36} height={36} /></div>
          <div className="logo-text-wrap">
            <div className="logo-text">{t('appNameShort')}</div>
          </div>
          {onClose && (
            <button type="button" className="sidebar-close btn btn-text" onClick={onClose} aria-label={tr('Закрыть меню', 'Close menu')}>✕</button>
          )}
        </div>

        <nav className="sidebar-nav" aria-label={tr('Разделы', 'Sections')}>
          {groups.map((group) => {
            const active = group.items.some((it) => it.id === page);
            const isOpen = openGroupId === group.id;
            const short =
              group.id === 'processings' ? tr('Обработки', 'Processings')
                : group.id === 'system' ? tr('Система', 'System')
                : group.id === 'forms' ? tr('Формы', 'Forms')
                : group.label;
            const label = collapsed ? short : group.label;
            return (
              <button
                key={group.id}
                type="button"
                className={`nav-section-btn ${isOpen ? 'is-open' : ''} ${active ? 'has-active' : ''}`}
                title={group.label}
                onClick={() => openSection(group.id)}
              >
                <span>{label}</span>
                {(group.items.length > 1 || group.id === 'processings') && !collapsed && (
                  <span className="nav-section-chevron" aria-hidden>{isOpen ? '▾' : '▸'}</span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="sidebar-footer">
          <div>{t('warehouseAccounting')}</div>
        </div>
      </aside>
      {flyout}
    </>
  );
}
