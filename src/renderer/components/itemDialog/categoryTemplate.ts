export const CATEGORY_TEMPLATE_KEYS = [
  'default_min_stock', 'default_max_stock', 'default_reorder_point', 'default_brand',
  'default_track_serials', 'default_track_lots', 'default_lot_policy',
  'default_price_basis', 'default_package_qty', 'default_unit_id', 'default_storage_note',
] as const;

export function resolveCategoryTemplateClient(selected: any, categories: any[]) {
  const byId = new Map(categories.map((entry) => [entry.id, entry]));
  const result: Record<string, any> = {};
  let current = selected;
  const seen = new Set<number>();
  while (current && !seen.has(current.id)) {
    seen.add(current.id);
    for (const key of CATEGORY_TEMPLATE_KEYS) {
      if (result[key] == null && current[key] != null && current[key] !== '') result[key] = current[key];
    }
    current = current.parent_id ? byId.get(current.parent_id) : null;
  }
  return result;
}

export function applyCategoryTemplateToForm(current: any, selected: any, categories: any[], overwriteOnCreate: boolean) {
  const tpl = resolveCategoryTemplateClient(selected, categories);
  const next = { ...current };
  const empty = (value: any, kind?: string) => {
    if (kind === 'min') return value == null || value === '' || Number(value) === 0;
    if (kind === 'bool') return !value;
    if (kind === 'basis') return !value || value === 'unit';
    if (kind === 'lot') return !value || value === 'fifo';
    return value == null || value === '';
  };
  const take = (formKey: string, defKey: string, map: (v: any) => any, kind?: string) => {
    if (tpl[defKey] == null || tpl[defKey] === '') return;
    if (!overwriteOnCreate && !empty(next[formKey], kind)) return;
    if (overwriteOnCreate && !empty(next[formKey], kind) && formKey !== 'min_stock' && formKey !== 'unit_id') {

      if (!empty(next[formKey], kind)) return;
    }
    next[formKey] = map(tpl[defKey]);
  };
  take('min_stock', 'default_min_stock', (v) => Number(v) || 0, 'min');
  take('max_stock', 'default_max_stock', (v) => String(v));
  take('reorder_point', 'default_reorder_point', (v) => String(v));
  take('brand', 'default_brand', (v) => String(v));
  take('track_serials', 'default_track_serials', (v) => Boolean(Number(v)), 'bool');
  take('track_lots', 'default_track_lots', (v) => Boolean(Number(v)), 'bool');
  take('lot_policy', 'default_lot_policy', (v) => String(v), 'lot');
  take('price_basis', 'default_price_basis', (v) => (v === 'package' ? 'package' : 'unit'), 'basis');
  take('package_qty', 'default_package_qty', (v) => String(v));
  take('unit_id', 'default_unit_id', (v) => String(v));
  take('storage_note', 'default_storage_note', (v) => String(v));
  return next;
}