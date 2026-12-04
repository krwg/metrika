import { KNOWLEDGE_EN } from './knowledgeEn';
import { KNOWLEDGE_RU } from './knowledgeRu';
import type { KbArticle, KbRole, KbSection } from './knowledgeTypes';

export type { KbArticle, KbRole, KbSection } from './knowledgeTypes';
export { parseKbBody } from './kbBody';
export type { KbBodyBlock } from './kbBody';

export function kbSectionLabel(section: KbSection, locale: 'ru' | 'en'): string {
  const ru: Record<KbSection, string> = {
    start: 'Старт',
    roles: 'Роли и права',
    procedures: 'Процедуры',
    warehouse: 'Склад и каталог',
    ops: 'Снабжение и документы',
    admin: 'Администрирование',
    faq: 'FAQ',
  };
  const en: Record<KbSection, string> = {
    start: 'Getting started',
    roles: 'Roles and access',
    procedures: 'Procedures',
    warehouse: 'Warehouse and catalog',
    ops: 'Supply and documents',
    admin: 'Administration',
    faq: 'FAQ',
  };
  return (locale === 'en' ? en : ru)[section];
}

export function normalizeKbRole(role: any): KbRole {
  if (role === 'admin' || role === 'operator') return role;
  return 'user';
}

export function roleLabelRu(role: KbRole) {
  return ({ admin: 'Администратор', user: 'Пользователь', operator: 'Оператор' } as const)[role];
}

export function resolveKbSection(article: KbArticle): KbSection {
  if (article.section) return article.section;
  const id = article.id;
  if (id.startsWith('proc-') || id.startsWith('op-')) return 'procedures';
  if (id.startsWith('faq-')) return 'faq';
  if (
    id.startsWith('admin-')
    || ['doc-series', 'tray-close', 'audit-log', 'console', 'company-profile', 'quality-center', 'backup-schedule', 'theme-locale'].includes(id)
  ) {
    return 'admin';
  }
  if (
    [
      'catalog',
      'storage',
      'scanner',
      'labels',
      'packs',
      'stock-acts',
      'deep-catalog',
      'deep-stock',
      'units-guide',
      'serial-lots',
      'csv-import',
      'inventory-modes',
    ].includes(id)
  ) {
    return 'warehouse';
  }
  if (['supply', 'projects', 'documents', 'purchases', 'deep-docs', 'tsd-guide', 'abc-analytics'].includes(id)) return 'ops';
  if (['roles', 'user-home', 'admin-home', 'op-limits', 'op-screen', 'op-day', 'op-search', 'op-shift', 'deep-rights', 'role-switch'].includes(id)) {
    return 'roles';
  }
  return 'start';
}

const SECTION_ORDER: KbSection[] = ['start', 'roles', 'procedures', 'warehouse', 'ops', 'admin', 'faq'];

export function articlesForRole(role: KbRole, locale: string = 'ru'): KbArticle[] {
  const all = locale === 'en' ? KNOWLEDGE_EN : KNOWLEDGE_RU;
  return all.filter((a) => a.roles.includes(role));
}

export function groupArticlesBySection(articles: KbArticle[], locale: 'ru' | 'en') {
  const buckets = new Map<KbSection, KbArticle[]>();
  for (const article of articles) {
    const section = resolveKbSection(article);
    const list = buckets.get(section) || [];
    list.push(article);
    buckets.set(section, list);
  }
  return SECTION_ORDER
    .filter((section) => (buckets.get(section) || []).length > 0)
    .map((section) => ({
      section,
      label: kbSectionLabel(section, locale),
      articles: buckets.get(section) || [],
    }));
}
