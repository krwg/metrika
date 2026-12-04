export type CategoryNode = {
  id: number;
  name: string;
  parent_id?: number | null;
  archived?: number | null;
  sku_prefix?: string | null;
  color?: string;
};

export function parentKey(parentId: number | null | undefined): number | null {
  const n = Number(parentId);
  return Number.isFinite(n) && n > 0 ? n : null;
}

export function buildCategoryTree<T extends CategoryNode>(categories: T[]): Map<number | null, T[]> {
  const byParent = new Map<number | null, T[]>();
  for (const cat of categories) {
    if (cat.archived) continue;
    const key = parentKey(cat.parent_id);
    const list = byParent.get(key) || [];
    list.push(cat);
    byParent.set(key, list);
  }
  for (const list of byParent.values()) list.sort((a, b) => a.name.localeCompare(b.name, 'ru'));
  return byParent;
}

export function categoryPathOf(cat: CategoryNode, byId: Map<number, CategoryNode>): string {
  const parts = [cat.name];
  let cursor = parentKey(cat.parent_id);
  const seen = new Set<number>();
  while (cursor && !seen.has(cursor)) {
    seen.add(cursor);
    const parent = byId.get(cursor);
    if (!parent) break;
    parts.unshift(parent.name);
    cursor = parentKey(parent.parent_id);
  }
  return parts.join(' / ');
}

export function categoriesWithPaths<T extends CategoryNode>(categories: T[]): Array<T & { path: string }> {
  const byId = new Map(categories.map((category) => [category.id, category]));
  return categories
    .map((category) => ({ ...category, path: categoryPathOf(category, byId) }))
    .sort((a, b) => a.path.localeCompare(b.path, 'ru'));
}
