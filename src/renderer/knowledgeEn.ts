import type { KbArticle } from './knowledgeTypes';
import { KB_ADMIN_FAQ } from './kb/en/adminFaq';
import { KB_PROCEDURES } from './kb/en/procedures';
import { KB_START_ROLES } from './kb/en/startRoles';
import { KB_WAREHOUSE_OPS } from './kb/en/warehouseOps';

export const KNOWLEDGE_EN: KbArticle[] = [
  ...KB_START_ROLES,
  ...KB_PROCEDURES,
  ...KB_WAREHOUSE_OPS,
  ...KB_ADMIN_FAQ,
];