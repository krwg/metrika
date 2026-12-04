import type { KbArticle } from './knowledgeTypes';
import { KB_ADMIN_FAQ } from './kb/ru/adminFaq';
import { KB_PROCEDURES } from './kb/ru/procedures';
import { KB_START_ROLES } from './kb/ru/startRoles';
import { KB_WAREHOUSE_OPS } from './kb/ru/warehouseOps';

/** Assembled Russian knowledge base. Articles live under `kb/ru/` for maintainable length. */
export const KNOWLEDGE_RU: KbArticle[] = [
  ...KB_START_ROLES,
  ...KB_PROCEDURES,
  ...KB_WAREHOUSE_OPS,
  ...KB_ADMIN_FAQ,
];
