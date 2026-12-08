

import { BrowserWindow, ipcMain, shell } from 'electron';
import fs from 'fs';
import {
  openDetachedPageWindow,
  listAppWindows,
} from './configWindow';
import * as registry from './registry';
import * as companyHub from './companyHub';
import * as automation from './automation';
import * as assetsHub from './assets';
import * as partiesHub from './parties';
import * as edoCatalog from './edoCatalog';
import * as eventBus from './eventBus';
import * as plugins from './plugins';
import * as pluginHostApi from './pluginHostApi';
import * as edoLegal from './edoLegal';
import * as devices from './devices';
import * as exchange from './exchange';
import * as workflow from './workflow';
import { flushTsdOutbox, getTsdOutboxStatus, enqueueStockCount } from './tsdOutbox';
import {
  addProjectOperation,
  applyTechOpsToProject,
  assignProject,
  attachmentAbsPath,
  autoReleaseHungReserves,
  getDb,
  getDocWorkflowExtras,
  listHungReserves,
  listProjectOperations,
  refreshProjectCostFields,
  removeProjectOperation,
  setDocumentWorkflowStatus,
  setProjectOperationDone,
  summarizeOrgWip,
} from './db';

function requirePerm(key: string) {
  registry.requirePerm(key);
}

function requireEdoAccess() {
  if (registry.hasPerm('edo') || registry.hasPerm('company')) return;
  requirePerm('edo');
}

function requireEmployeesRead() {
  if (registry.hasPerm('employees') || registry.hasPerm('company') || registry.hasPerm('edo')) return;
  requirePerm('employees');
}

function audit(action: string, entity?: string, entityId?: string | number | null, detail?: string) {
  registry.logAudit(action, { entity, entityId, detail });
}

export function ensureCounterpartyForSupplier(supplierId: number) {
  const db = getDb();
  const sid = Number(supplierId);
  const supplier = db.prepare('SELECT * FROM suppliers WHERE id = ?').get(sid) as any;
  if (!supplier) return null;
  const existing = db.prepare('SELECT * FROM counterparties WHERE supplier_id = ?').get(sid) as any;
  if (existing) {
    db.prepare(`
      UPDATE counterparties SET
        name = ?, phone = COALESCE(?, phone), email = COALESCE(?, email),
        inn = COALESCE(?, inn), address = COALESCE(?, address),
        contact_person = COALESCE(?, contact_person), notes = COALESCE(?, notes),
        kind = CASE WHEN kind = 'customer' THEN 'supplier' ELSE kind END,
        is_active = COALESCE(?, is_active),
        updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `).run(
      supplier.name,
      supplier.phone || null,
      supplier.email || null,
      supplier.inn || null,
      supplier.address || null,
      supplier.contact || null,
      supplier.note || null,
      supplier.is_active == null ? 1 : Number(supplier.is_active) ? 1 : 0,
      existing.id,
    );
    return db.prepare('SELECT * FROM counterparties WHERE id = ?').get(existing.id);
  }
  const result = db.prepare(`
    INSERT INTO counterparties (
      name, kind, inn, phone, email, address, contact_person, notes, supplier_id, is_active
    ) VALUES (?, 'supplier', ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    supplier.name,
    supplier.inn || null,
    supplier.phone || null,
    supplier.email || null,
    supplier.address || null,
    supplier.contact || null,
    supplier.note || null,
    sid,
    supplier.is_active == null ? 1 : Number(supplier.is_active) ? 1 : 0,
  );
  return db.prepare('SELECT * FROM counterparties WHERE id = ?').get(result.lastInsertRowid);
}

export function ensureSupplierForCounterparty(counterpartyId: number) {
  const db = getDb();
  const cp = db.prepare('SELECT * FROM counterparties WHERE id = ?').get(Number(counterpartyId)) as any;
  if (!cp) return null;
  if (cp.supplier_id) {
    db.prepare(`
      UPDATE suppliers SET
        name = ?, contact = COALESCE(?, contact), email = COALESCE(?, email),
        phone = COALESCE(?, phone), inn = COALESCE(?, inn), address = COALESCE(?, address),
        note = COALESCE(?, note), is_active = COALESCE(?, is_active)
      WHERE id = ?
    `).run(
      cp.name, cp.contact_person, cp.email, cp.phone, cp.inn, cp.address, cp.notes,
      cp.is_active == null ? 1 : Number(cp.is_active) ? 1 : 0,
      Number(cp.supplier_id),
    );
    return db.prepare('SELECT * FROM suppliers WHERE id = ?').get(Number(cp.supplier_id));
  }
  if (cp.kind !== 'supplier' && cp.kind !== 'partner') return null;
  const result = db.prepare(`
    INSERT INTO suppliers (name, contact, email, phone, inn, address, note, is_active)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    cp.name, cp.contact_person || null, cp.email || null, cp.phone || null,
    cp.inn || null, cp.address || null, cp.notes || null,
    cp.is_active == null ? 1 : Number(cp.is_active) ? 1 : 0,
  );
  const sid = Number(result.lastInsertRowid);
  db.prepare('UPDATE counterparties SET supplier_id = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?')
    .run(sid, Number(cp.id));
  return db.prepare('SELECT * FROM suppliers WHERE id = ?').get(sid);
}

export function backfillSupplierCounterpartyLinks() {
  const db = getDb();
  const orphans = db.prepare(`
    SELECT s.id FROM suppliers s
    WHERE NOT EXISTS (SELECT 1 FROM counterparties c WHERE c.supplier_id = s.id)
  `).all() as Array<{ id: number }>;
  let n = 0;
  for (const row of orphans) {
    ensureCounterpartyForSupplier(row.id);
    n += 1;
  }
  const cps = db.prepare(`
    SELECT id FROM counterparties
    WHERE kind IN ('supplier', 'partner') AND (supplier_id IS NULL OR supplier_id = 0)
  `).all() as Array<{ id: number }>;
  for (const row of cps) {
    ensureSupplierForCounterparty(row.id);
    n += 1;
  }
  return n;
}

export function registerModernIpcHandlers() {

  ipcMain.handle('shell:listAppWindows', () => listAppWindows());
  ipcMain.handle('shell:openDetachedPage', (_e, page: string, title?: string) => {
    registry.requireSession();
    return openDetachedPageWindow(String(page || ''), title);
  });
  ipcMain.handle('shell:openExternal', async (_e, url: string) => {
    const target = String(url || '').trim();
    if (!/^https?:\/\//i.test(target) && !/^mailto:/i.test(target)) {
      throw new Error('Разрешены только http(s) и mailto ссылки');
    }
    await shell.openExternal(target);
    return true;
  });
  ipcMain.handle('shell:focusMain', () => {
    const wins = BrowserWindow.getAllWindows();
    const main = wins.find((w) => {
      try {
        const u = w.webContents.getURL();
        return !u.includes('#crm') && !u.includes('#client') && !u.includes('#configurator');
      } catch { return false; }
    }) || wins[0];
    if (main && !main.isDestroyed()) {
      if (main.isMinimized()) main.restore();
      main.show();
      main.focus();
      return true;
    }
    return false;
  });
  ipcMain.handle('shell:focusEntity', (_e, payload: { type?: string; id?: number | string; page?: string }) => {
    registry.requireSession();
    const data = payload || {};
    for (const win of BrowserWindow.getAllWindows()) {
      if (win.isDestroyed()) continue;
      try { win.webContents.send('shell:focusEntity', data); } catch {  }
    }
    return true;
  });

  ipcMain.handle('profile:updateSelf', (_e, data: any) => {
    registry.requireSession();
    return companyHub.updateMyProfile(data);
  });
  ipcMain.handle('profile:getEsign', () => {
    registry.requireSession();
    return registry.getMyEsign();
  });
  ipcMain.handle('profile:generateEsign', () => {
    registry.requireSession();
    return registry.generateMyEsign();
  });
  ipcMain.handle('profile:listEsignKeys', (_e, organizationId?: number) => {
    registry.requireSession();
    return registry.listOrgEsignKeys(organizationId);
  });

  ipcMain.handle('employees:list', (_e, filters?: any) => {
    registry.requireSession();
    requireEmployeesRead();
    return companyHub.listEmployees(filters || {});
  });
  ipcMain.handle('employees:get', (_e, id: number) => {
    registry.requireSession();
    requireEmployeesRead();
    return companyHub.getEmployee(Number(id));
  });
  ipcMain.handle('employees:save', (_e, data: any) => {
    registry.requireSession();
    requirePerm('employees');
    const row = companyHub.saveEmployee(data);
    audit(data?.id ? 'employee.update' : 'employee.create', 'employee', row?.id, row?.full_name || row?.last_name);
    return row;
  });
  ipcMain.handle('employees:delete', (_e, id: number) => {
    registry.requireSession();
    requirePerm('employees');
    companyHub.deleteEmployee(Number(id));
    audit('employee.delete', 'employee', id);
    return true;
  });

  ipcMain.handle('edo:forms', () => companyHub.EDO_FORMS);
  ipcMain.handle('edo:catalog', (_e, filters?: any) => {
    registry.requireSession();
    requireEdoAccess();
    return edoCatalog.listEdoCatalog(filters || {});
  });
  ipcMain.handle('edo:catalogGet', (_e, code: string) => {
    registry.requireSession();
    requireEdoAccess();
    return edoCatalog.getEdoCatalogItem(String(code || ''));
  });
  ipcMain.handle('edo:applyCatalog', (_e, code: string, vars?: any) => {
    registry.requireSession();
    requireEdoAccess();
    return edoCatalog.applyCatalogTemplate(String(code || ''), vars || {});
  });
  ipcMain.handle('edo:syncCatalog', () => {
    registry.requireSession();

    requireEdoAccess();
    return companyHub.syncEdoCatalogTemplates();
  });
  ipcMain.handle('edo:ensureEmployee', () => {
    registry.requireSession();
    requireEdoAccess();
    return companyHub.ensureEmployeeForSessionUser();
  });
  ipcMain.handle('edo:ensureEmployeeForUser', (_e, userId: number) => {
    registry.requireSession();
    requireEdoAccess();
    return companyHub.ensureEmployeeForUser(Number(userId));
  });
  ipcMain.handle('edo:syncEmployees', () => {
    registry.requireSession();
    requireEdoAccess();
    return companyHub.syncEmployeesFromUsers();
  });
  ipcMain.handle('edo:listTemplates', (_e, filters?: any) => {
    registry.requireSession();
    requireEdoAccess();
    return companyHub.listEdoTemplates(filters || {});
  });
  ipcMain.handle('edo:getTemplate', (_e, id: number) => {
    registry.requireSession();
    requireEdoAccess();
    return companyHub.getEdoTemplate(Number(id));
  });
  ipcMain.handle('edo:saveTemplate', (_e, data: any) => {
    registry.requireSession();
    requirePerm('company');
    const row = companyHub.saveEdoTemplate(data);
    audit(data?.id ? 'edo.templateUpdate' : 'edo.templateCreate', 'edo_template', row?.id, row?.title);
    return row;
  });
  ipcMain.handle('edo:deleteTemplate', (_e, id: number) => {
    registry.requireSession();
    requirePerm('company');
    companyHub.deleteEdoTemplate(Number(id));
    audit('edo.templateDelete', 'edo_template', id);
    return true;
  });
  ipcMain.handle('edo:applyTemplate', (_e, id: number, vars?: any) => {
    registry.requireSession();
    requireEdoAccess();
    return companyHub.applyEdoTemplate(Number(id), vars || {});
  });
  ipcMain.handle('edo:list', (_e, filters?: any) => {
    registry.requireSession();
    requireEdoAccess();
    return companyHub.listEdoDocuments(filters || {});
  });
  ipcMain.handle('edo:get', (_e, id: number) => {
    registry.requireSession();
    requireEdoAccess();
    return companyHub.getEdoDocument(Number(id));
  });
  ipcMain.handle('edo:save', (_e, data: any) => {
    registry.requireSession();
    requireEdoAccess();
    const row = companyHub.saveEdoDocument(data);
    audit(data?.id ? 'edo.update' : 'edo.create', 'edo', row?.id, row?.title || row?.number);
    return row;
  });
  ipcMain.handle('edo:send', (_e, id: number, toUserId?: number) => {
    registry.requireSession();
    requireEdoAccess();
    const row = companyHub.sendEdoDocument(Number(id), toUserId);
    audit('edo.send', 'edo', id);
    return row;
  });
  ipcMain.handle('edo:sign', (_e, id: number) => {
    registry.requireSession();
    requireEdoAccess();
    const row = companyHub.signEdoDocument(Number(id));
    audit('edo.sign', 'edo', id);
    return row;
  });
  ipcMain.handle('edo:reject', (_e, id: number, reason?: string) => {
    registry.requireSession();
    requireEdoAccess();
    const row = companyHub.rejectEdoDocument(Number(id), reason);
    audit('edo.reject', 'edo', id, reason);
    return row;
  });
  ipcMain.handle('edo:cancel', (_e, id: number) => {
    registry.requireSession();
    requireEdoAccess();
    const row = companyHub.cancelEdoDocument(Number(id));
    audit('edo.cancel', 'edo', id);
    return row;
  });
  ipcMain.handle('edo:delete', (_e, id: number) => {
    registry.requireSession();
    requireEdoAccess();
    companyHub.deleteEdoDocument(Number(id));
    audit('edo.delete', 'edo', id);
    return true;
  });
  ipcMain.handle('edo:print', async (_e, id: number) => {
    registry.requireSession();
    requireEdoAccess();
    return companyHub.printEdoDocument(Number(id));
  });
  ipcMain.handle('edo:preview', (_e, id: number) => {
    registry.requireSession();
    requireEdoAccess();
    return companyHub.previewEdoDocument(Number(id));
  });
  ipcMain.handle('edo:exportPdf', async (_e, id: number) => {
    registry.requireSession();
    requireEdoAccess();
    return companyHub.exportEdoPdf(Number(id));
  });
  ipcMain.handle('edo:inboxCount', () => {
    registry.requireSession();
    requireEdoAccess();
    return companyHub.countEdoInbox();
  });

  ipcMain.handle('counterparties:list', (_e, filters?: any) => {
    registry.requireSession();
    requirePerm('company');
    return companyHub.listCounterparties(filters || {});
  });
  ipcMain.handle('counterparties:save', (_e, data: any) => {
    registry.requireSession();
    requirePerm('company');
    const row = companyHub.saveCounterparty(data);
    if (row?.id && (row.kind === 'supplier' || row.kind === 'partner' || data?.link_supplier)) {
      try { ensureSupplierForCounterparty(Number(row.id)); } catch {  }
    }
    audit(data?.id ? 'counterparty.update' : 'counterparty.create', 'counterparty', row?.id, row?.name);
    return companyHub.getCounterparty(Number(row.id));
  });
  ipcMain.handle('counterparties:delete', (_e, id: number, opts?: { hard?: boolean }) => {
    registry.requireSession();
    requirePerm('company');
    const hard = Boolean(opts?.hard);
    if (hard) {
      const result = companyHub.purgeCounterparty(Number(id));
      audit('counterparty.purge', 'counterparty', id, result?.name);
      return result;
    }
    const result = companyHub.deleteCounterparty(Number(id));
    audit('counterparty.hide', 'counterparty', id);
    return result;
  });

  ipcMain.handle('counterparties:purge', (_e, id: number) => {
    registry.requireSession();
    requirePerm('company');
    const result = companyHub.purgeCounterparty(Number(id));
    audit('counterparty.purge', 'counterparty', id, result?.name);
    return result;
  });
  ipcMain.handle('directions:list', (_e, includeInactive?: boolean) => {
    registry.requireSession();
    requirePerm('company');
    return companyHub.listDirections(Boolean(includeInactive));
  });
  ipcMain.handle('directions:save', (_e, data: any) => {
    registry.requireSession();
    requirePerm('company');
    return companyHub.saveDirection(data);
  });
  ipcMain.handle('directions:delete', (_e, id: number) => {
    registry.requireSession();
    requirePerm('company');
    companyHub.deleteDirection(Number(id));
    return true;
  });
  ipcMain.handle('contracts:list', (_e, filters?: any) => {
    registry.requireSession();
    requirePerm('company');
    return companyHub.listContracts(filters || {});
  });
  ipcMain.handle('contracts:save', (_e, data: any) => {
    registry.requireSession();
    requirePerm('company');
    return companyHub.saveContract(data);
  });
  ipcMain.handle('contracts:delete', (_e, id: number) => {
    registry.requireSession();
    requirePerm('company');
    companyHub.deleteContract(Number(id));
    return true;
  });
  ipcMain.handle('priceTypes:list', () => {
    registry.requireSession();
    requirePerm('company');
    return companyHub.listPriceTypes();
  });
  ipcMain.handle('priceTypes:save', (_e, data: any) => {
    registry.requireSession();
    requirePerm('company');
    return companyHub.savePriceType(data);
  });
  ipcMain.handle('priceTypes:delete', (_e, id: number) => {
    registry.requireSession();
    requirePerm('company');
    companyHub.deletePriceType(Number(id));
    return true;
  });
  ipcMain.handle('itemPrices:list', (_e, priceTypeId?: number) => {
    registry.requireSession();
    requirePerm('company');
    return companyHub.listItemPrices(priceTypeId);
  });
  ipcMain.handle('itemPrices:set', (_e, itemId: number, priceTypeId: number, price: number) => {
    registry.requireSession();
    requirePerm('company');
    return companyHub.setItemPrice(Number(itemId), Number(priceTypeId), Number(price));
  });
  ipcMain.handle('sales:list', (_e, filters?: any) => {
    registry.requireSession();
    requirePerm('company');
    return companyHub.listSalesOrders(filters || {});
  });
  ipcMain.handle('sales:get', (_e, id: number) => {
    registry.requireSession();
    requirePerm('company');
    return companyHub.getSalesOrder(Number(id));
  });
  ipcMain.handle('sales:save', (_e, data: any) => {
    registry.requireSession();
    requirePerm('company');
    const row = companyHub.saveSalesOrder(data);
    audit(data?.id ? 'sales.update' : 'sales.create', 'sales_order', row?.id, row?.number);
    return row;
  });
  ipcMain.handle('sales:delete', (_e, id: number) => {
    registry.requireSession();
    requirePerm('company');
    companyHub.deleteSalesOrder(Number(id));
    audit('sales.delete', 'sales_order', id);
    return true;
  });

  ipcMain.handle('automation:meta', () => ({
    triggers: automation.AUTOMATION_TRIGGERS.map((id) => ({ id, label: automation.TRIGGER_LABELS[id] })),
    actions: automation.AUTOMATION_ACTIONS.map((id) => ({ id, label: automation.ACTION_LABELS[id] })),
  }));
  ipcMain.handle('automation:listRules', () => {
    registry.requireSession();
    requirePerm('settings');
    return automation.listAutomationRules(true);
  });
  ipcMain.handle('automation:saveRule', (_e, data: any) => {
    registry.requireSession();
    requirePerm('settings');
    const row = automation.saveAutomationRule(data);
    audit(data?.id ? 'automation.update' : 'automation.create', 'automation', row?.id, row?.name);
    return row;
  });
  ipcMain.handle('automation:deleteRule', (_e, id: number) => {
    registry.requireSession();
    requirePerm('settings');
    const n = automation.deleteAutomationRule(Number(id));
    audit('automation.delete', 'automation', id);
    return n;
  });
  ipcMain.handle('automation:listLog', (_e, limit?: number) => {
    registry.requireSession();
    requirePerm('settings');
    return automation.listAutomationLog(limit);
  });
  ipcMain.handle('automation:runScheduled', () => {
    registry.requireSession();
    requirePerm('settings');
    return automation.runScheduledAutomations();
  });
  ipcMain.handle('automation:schedulerStatus', () => {
    registry.requireSession();
    requirePerm('settings');
    return automation.getAutomationSchedulerStatus();
  });
  ipcMain.handle('automation:setInterval', (_e, minutes: number) => {
    registry.requireSession();
    requirePerm('settings');
    const n = automation.setAutomationIntervalMinutes(Number(minutes));
    automation.startAutomationScheduler(n);
    audit('automation.scheduler', 'automation', null, `interval=${n}m`);
    return automation.getAutomationSchedulerStatus();
  });
  ipcMain.handle('automation:listNotifications', (_e, limit?: number) => {
    registry.requireSession();
    return automation.listAppNotifications(limit);
  });
  ipcMain.handle('automation:markNotificationsRead', () => {
    registry.requireSession();
    return automation.markAppNotificationsRead();
  });
  ipcMain.handle('automation:clearNotifications', () => {
    registry.requireSession();
    return automation.clearAppNotifications();
  });

  ipcMain.handle('parties:list', (_e, filters?: any) => {
    registry.requireSession();
    if (!registry.hasPerm('company') && !registry.hasPerm('employees') && !registry.hasPerm('org_edit')) {
      requirePerm('company');
    }
    return partiesHub.listParties(filters || {});
  });
  ipcMain.handle('parties:get', (_e, id: number) => {
    registry.requireSession();
    return partiesHub.getParty(Number(id));
  });
  ipcMain.handle('parties:save', () => {
    throw new Error('parties: запись отключена. Используйте контрагентов / сотрудников / поставщиков.');
  });
  ipcMain.handle('parties:delete', () => {
    throw new Error('parties: запись отключена.');
  });
  ipcMain.handle('parties:seed', () => {
    registry.requireSession();
    requirePerm('settings');
    return partiesHub.seedPartiesFromLegacy();
  });

  ipcMain.handle('assets:meta', () => ({
    statuses: assetsHub.ASSET_STATUSES.map((id) => ({ id, label: assetsHub.ASSET_STATUS_LABELS[id] })),
    move_kinds: assetsHub.ASSET_MOVE_KINDS.map((id) => ({ id, label: assetsHub.ASSET_MOVE_LABELS[id] })),
  }));
  ipcMain.handle('assets:summarize', () => {
    registry.requireSession();
    requirePerm('assets');
    return assetsHub.summarizeAssets();
  });
  ipcMain.handle('assets:list', (_e, filters?: any) => {
    registry.requireSession();
    requirePerm('assets');
    return assetsHub.listAssets(filters || {});
  });
  ipcMain.handle('assets:get', (_e, id: number) => {
    registry.requireSession();
    requirePerm('assets');
    return assetsHub.getAsset(Number(id));
  });
  ipcMain.handle('assets:save', (_e, data: any) => {
    registry.requireSession();
    requirePerm('assets');
    const row = assetsHub.saveAsset(data);
    audit(data?.id ? 'asset.update' : 'asset.create', 'asset', row?.id, row?.name);
    return row;
  });
  ipcMain.handle('assets:move', (_e, id: number, data: any) => {
    registry.requireSession();
    requirePerm('assets');
    return assetsHub.moveAsset(Number(id), data || {});
  });
  ipcMain.handle('assets:delete', (_e, id: number) => {
    registry.requireSession();
    requirePerm('assets');
    assetsHub.deleteAsset(Number(id));
    audit('asset.delete', 'asset', id);
    return true;
  });
  ipcMain.handle('assets:saveMaintenance', (_e, data: any) => {
    registry.requireSession();
    requirePerm('assets');
    return assetsHub.saveAssetMaintenance(data || {});
  });
  ipcMain.handle('assets:deleteMaintenance', (_e, id: number) => {
    registry.requireSession();
    requirePerm('assets');
    assetsHub.deleteAssetMaintenance(Number(id));
    return true;
  });

  ipcMain.handle('groups:list', (_e, organizationId?: number) => {
    const oid = organizationId != null ? Number(organizationId) : registry.getSession()?.organization?.id;
    if (!oid) throw new Error('Укажите организацию');
    return registry.listUserGroups(Number(oid));
  });
  ipcMain.handle('groups:create', (_e, data: any) => {
    const row = registry.createUserGroup(data);
    audit('group.create', 'user_group', row?.id, row?.name);
    return row;
  });
  ipcMain.handle('groups:update', (_e, id: number, data: any) => {
    const row = registry.updateUserGroup(Number(id), data);
    audit('group.update', 'user_group', id, row?.name);
    return row;
  });
  ipcMain.handle('groups:delete', (_e, id: number) => {
    registry.deleteUserGroup(Number(id));
    audit('group.delete', 'user_group', id);
    return true;
  });

  ipcMain.handle('documents:workflowExtras', () => {
    registry.requireSession();
    return getDocWorkflowExtras();
  });
  ipcMain.handle('documents:setWorkflow', (_e, documentId: number, workflowCode: string | null) => {
    registry.requireSession();
    requirePerm('documents');
    return setDocumentWorkflowStatus(Number(documentId), workflowCode);
  });

  ipcMain.handle('reserves:listHung', (_e, days?: number) => {
    registry.requireSession();
    requirePerm('inventory');
    return listHungReserves(days);
  });
  ipcMain.handle('reserves:releaseHung', (_e, days?: number) => {
    registry.requireSession();
    requirePerm('inventory');
    const n = autoReleaseHungReserves(days);
    audit('reserves.releaseHung', 'reserve', null, `released=${n}`);
    return { released: n };
  });

  ipcMain.handle('reports:list', () => {
    registry.requireSession();
    return getDb().prepare('SELECT * FROM saved_reports ORDER BY id DESC').all();
  });
  ipcMain.handle('reports:save', (_e, data: any) => {
    registry.requireSession();
    const name = String(data?.name || '').trim();
    if (!name) throw new Error('Укажите название отчёта');
    const id = data?.id ? Number(data.id) : 0;
    if (id) {
      getDb().prepare(`UPDATE saved_reports SET name=?, kind=?, params_json=?, updated_at=CURRENT_TIMESTAMP WHERE id=?`)
        .run(name, String(data.kind || 'custom'), JSON.stringify(data.params || {}), id);
      return getDb().prepare('SELECT * FROM saved_reports WHERE id=?').get(id);
    }
    const r = getDb().prepare(`INSERT INTO saved_reports (name, kind, params_json) VALUES (?, ?, ?)`)
      .run(name, String(data.kind || 'custom'), JSON.stringify(data.params || {}));
    return getDb().prepare('SELECT * FROM saved_reports WHERE id=?').get(r.lastInsertRowid);
  });
  ipcMain.handle('reports:delete', (_e, id: number) => {
    registry.requireSession();
    return getDb().prepare('DELETE FROM saved_reports WHERE id=?').run(Number(id)).changes;
  });
  ipcMain.handle('listViews:list', (_e, listKey?: string) => {
    registry.requireSession();
    if (listKey) {
      return getDb().prepare('SELECT * FROM saved_list_views WHERE list_key = ? ORDER BY id DESC').all(String(listKey));
    }
    return getDb().prepare('SELECT * FROM saved_list_views ORDER BY list_key, id DESC').all();
  });
  ipcMain.handle('listViews:save', (_e, data: any) => {
    registry.requireSession();
    const listKey = String(data?.list_key || '').trim();
    const name = String(data?.name || '').trim();
    if (!listKey || !name) throw new Error('Укажите list_key и название');
    const id = data?.id ? Number(data.id) : 0;
    if (id) {
      getDb().prepare(`UPDATE saved_list_views SET name=?, filters_json=?, updated_at=CURRENT_TIMESTAMP WHERE id=?`)
        .run(name, JSON.stringify(data.filters || {}), id);
      return getDb().prepare('SELECT * FROM saved_list_views WHERE id=?').get(id);
    }
    const r = getDb().prepare(`INSERT INTO saved_list_views (list_key, name, filters_json) VALUES (?, ?, ?)`)
      .run(listKey, name, JSON.stringify(data.filters || {}));
    return getDb().prepare('SELECT * FROM saved_list_views WHERE id=?').get(r.lastInsertRowid);
  });
  ipcMain.handle('listViews:delete', (_e, id: number) => {
    registry.requireSession();
    return getDb().prepare('DELETE FROM saved_list_views WHERE id=?').run(Number(id)).changes;
  });
  ipcMain.handle('audit:logClient', (_e, payload: { level?: string; text?: string; detail?: string; entity?: string }) => {
    registry.requireSession();
    const text = String(payload?.text || payload?.detail || '').trim();
    if (!text) return false;
    registry.logAudit(payload?.level === 'error' ? 'app.error' : payload?.level === 'warn' ? 'app.warn' : 'app.info', {
      detail: text,
      entity: payload?.entity ? String(payload.entity) : undefined,
    });
    return true;
  });
  ipcMain.handle('print:listPrinters', async () => {
    const win = BrowserWindow.getFocusedWindow() || BrowserWindow.getAllWindows()[0];
    if (!win) return [];
    try {
      return await win.webContents.getPrintersAsync();
    } catch {
      return [];
    }
  });

  ipcMain.handle('purchases:listShipments', (_e, poId: number) => {
    registry.requireSession();
    requirePerm('purchases');
    return getDb().prepare(`
      SELECT * FROM purchase_order_shipments WHERE purchase_order_id = ? ORDER BY id
    `).all(Number(poId));
  });
  ipcMain.handle('purchases:addShipment', (_e, poId: number, data: any) => {
    registry.requireSession();
    requirePerm('purchases');
    const r = getDb().prepare(`
      INSERT INTO purchase_order_shipments (
        purchase_order_id, carrier, tracking_no, status, planned_at, shipped_at, delivered_at, note
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      Number(poId),
      String(data?.carrier || '').trim() || null,
      String(data?.tracking_no || '').trim() || null,
      ['planned', 'in_transit', 'delivered', 'cancelled'].includes(data?.status) ? data.status : 'planned',
      data?.planned_at || null,
      data?.shipped_at || null,
      data?.delivered_at || null,
      String(data?.note || '').trim() || null,
    );
    return getDb().prepare('SELECT * FROM purchase_order_shipments WHERE id=?').get(r.lastInsertRowid);
  });
  ipcMain.handle('purchases:updateShipment', (_e, shipmentId: number, data: any) => {
    registry.requireSession();
    requirePerm('purchases');
    const before = getDb().prepare('SELECT * FROM purchase_order_shipments WHERE id=?').get(Number(shipmentId)) as any;
    if (!before) throw new Error('Отправление не найдено');
    getDb().prepare(`
      UPDATE purchase_order_shipments SET
        carrier=?, tracking_no=?, status=?, planned_at=?, shipped_at=?, delivered_at=?, note=?
      WHERE id=?
    `).run(
      data?.carrier !== undefined ? (String(data.carrier || '').trim() || null) : before.carrier,
      data?.tracking_no !== undefined ? (String(data.tracking_no || '').trim() || null) : before.tracking_no,
      data?.status && ['planned', 'in_transit', 'delivered', 'cancelled'].includes(data.status) ? data.status : before.status,
      data?.planned_at !== undefined ? data.planned_at : before.planned_at,
      data?.shipped_at !== undefined ? data.shipped_at : before.shipped_at,
      data?.delivered_at !== undefined ? data.delivered_at : before.delivered_at,
      data?.note !== undefined ? (String(data.note || '').trim() || null) : before.note,
      Number(shipmentId),
    );
    return getDb().prepare('SELECT * FROM purchase_order_shipments WHERE id=?').get(Number(shipmentId));
  });
  ipcMain.handle('purchases:deleteShipment', (_e, shipmentId: number) => {
    registry.requireSession();
    requirePerm('purchases');
    return getDb().prepare('DELETE FROM purchase_order_shipments WHERE id=?').run(Number(shipmentId)).changes;
  });

  ipcMain.handle('projects:assign', (_e, projectId: number, data: any) => {
    registry.requireSession();
    requirePerm('projects');
    return assignProject(Number(projectId), data || {});
  });
  ipcMain.handle('projects:applyTechOps', (_e, projectId: number, kitItemId?: number, bomVersionId?: number) => {
    registry.requireSession();
    requirePerm('projects');
    return applyTechOpsToProject(Number(projectId), kitItemId, bomVersionId);
  });
  ipcMain.handle('projects:listOperations', (_e, projectId: number) => {
    registry.requireSession();
    return listProjectOperations(Number(projectId));
  });
  ipcMain.handle('projects:addOperation', (_e, projectId: number, data: any) => {
    registry.requireSession();
    requirePerm('projects');
    const title = typeof data === 'string' ? data : String(data?.title || '');
    return addProjectOperation(Number(projectId), title, {
      norm_minutes: data?.norm_minutes,
      tech_op_id: data?.tech_op_id,
    });
  });
  ipcMain.handle('projects:setOperationDone', (_e, operationId: number, done: boolean) => {
    registry.requireSession();
    requirePerm('projects');
    return setProjectOperationDone(Number(operationId), Boolean(done));
  });
  ipcMain.handle('projects:removeOperation', (_e, operationId: number) => {
    registry.requireSession();
    requirePerm('projects');
    return removeProjectOperation(Number(operationId));
  });
  ipcMain.handle('projects:costSummary', (_e, projectId?: number) => {
    registry.requireSession();
    if (projectId) return refreshProjectCostFields(Number(projectId));
    return summarizeOrgWip();
  });

  ipcMain.handle('forms:listActive', () => {
    registry.requireSession();
    return getDb().prepare(`
      SELECT * FROM config_custom_forms WHERE is_active = 1 ORDER BY sort_order, id
    `).all();
  });
  ipcMain.handle('forms:getByCode', (_e, code: string) => {
    registry.requireSession();
    return getDb().prepare('SELECT * FROM config_custom_forms WHERE code = ?').get(String(code || ''));
  });
  ipcMain.handle('config:listCustomForms', () => {
    registry.requireSession();
    requirePerm('settings');
    return getDb().prepare('SELECT * FROM config_custom_forms ORDER BY sort_order, id').all();
  });
  ipcMain.handle('config:saveCustomForm', (_e, data: any) => {
    registry.requireSession();
    requirePerm('settings');
    const code = String(data?.code || '').trim().toLowerCase().replace(/[^a-z0-9_]/g, '_');
    const title = String(data?.title || '').trim();
    if (!code || !title) throw new Error('Укажите code и title формы');
    const fieldsJson = JSON.stringify(data?.fields || data?.fields_json || []);
    const id = data?.id ? Number(data.id) : 0;
    if (id) {
      getDb().prepare(`
        UPDATE config_custom_forms SET code=?, title=?, nav_label=?, description=?, fields_json=?,
          is_active=?, sort_order=?, updated_at=CURRENT_TIMESTAMP WHERE id=?
      `).run(
        code, title, String(data.nav_label || '').trim() || null, String(data.description || '').trim() || null,
        fieldsJson, data.is_active === 0 || data.is_active === false ? 0 : 1,
        Number(data.sort_order) || 0, id,
      );
      return getDb().prepare('SELECT * FROM config_custom_forms WHERE id=?').get(id);
    }
    const r = getDb().prepare(`
      INSERT INTO config_custom_forms (code, title, nav_label, description, fields_json, is_active, sort_order)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(
      code, title, String(data.nav_label || '').trim() || null, String(data.description || '').trim() || null,
      fieldsJson, data.is_active === 0 || data.is_active === false ? 0 : 1, Number(data.sort_order) || 0,
    );
    return getDb().prepare('SELECT * FROM config_custom_forms WHERE id=?').get(r.lastInsertRowid);
  });
  ipcMain.handle('config:deleteCustomForm', (_e, id: number) => {
    registry.requireSession();
    requirePerm('settings');
    getDb().prepare('DELETE FROM config_custom_form_rows WHERE form_id=?').run(Number(id));
    return getDb().prepare('DELETE FROM config_custom_forms WHERE id=?').run(Number(id)).changes;
  });
  ipcMain.handle('config:listCustomFormRows', (_e, formId: number) => {
    registry.requireSession();
    return getDb().prepare(`
      SELECT * FROM config_custom_form_rows WHERE form_id = ? ORDER BY id DESC
    `).all(Number(formId)).map((row: any) => ({
      ...row,
      data: (() => { try { return JSON.parse(row.data_json || '{}'); } catch { return {}; } })(),
    }));
  });
  ipcMain.handle('config:saveCustomFormRow', (_e, data: any) => {
    registry.requireSession();
    const formId = Number(data?.form_id);
    if (!formId) throw new Error('Укажите form_id');
    const dataJson = JSON.stringify(data?.data || data?.data_json || {});
    const id = data?.id ? Number(data.id) : 0;
    if (id) {
      getDb().prepare(`UPDATE config_custom_form_rows SET data_json=?, updated_at=CURRENT_TIMESTAMP WHERE id=?`)
        .run(dataJson, id);
      return getDb().prepare('SELECT * FROM config_custom_form_rows WHERE id=?').get(id);
    }
    const r = getDb().prepare(`INSERT INTO config_custom_form_rows (form_id, data_json) VALUES (?, ?)`)
      .run(formId, dataJson);
    return getDb().prepare('SELECT * FROM config_custom_form_rows WHERE id=?').get(r.lastInsertRowid);
  });
  ipcMain.handle('config:deleteCustomFormRow', (_e, id: number) => {
    registry.requireSession();
    return getDb().prepare('DELETE FROM config_custom_form_rows WHERE id=?').run(Number(id)).changes;
  });

  ipcMain.handle('plugins:list', () => {
    registry.requireSession();
    requirePerm('settings');
    return plugins.ensurePluginsLoaded();
  });
  ipcMain.handle('plugins:reload', () => {
    registry.requireSession();
    requirePerm('settings');
    return plugins.reloadPlugins();
  });
  ipcMain.handle('plugins:setEnabled', (_e, id: string, enabled: boolean) => {
    registry.requireSession();
    requirePerm('settings');
    return plugins.setPluginEnabled(String(id), Boolean(enabled));
  });
  ipcMain.handle('plugins:runCommand', (_e, commandId: string) => {
    registry.requireSession();
    requirePerm('settings');
    const result = plugins.runPluginCommand(String(commandId));
    audit('plugins.run', 'plugin_command', null, String(commandId));
    return result;
  });
  ipcMain.handle('plugins:commands', () => {
    registry.requireSession();
    return plugins.listPluginCommands();
  });
  ipcMain.handle('plugins:uiList', () => {
    registry.requireSession();
    plugins.ensurePluginsLoaded();
    return plugins.listPluginUiEntries();
  });
  ipcMain.handle('plugins:root', () => {
    registry.requireSession();
    requirePerm('settings');
    return { root: plugins.getPluginsRoot() };
  });
  ipcMain.handle('plugins:installFromFile', async (_e, filePath?: string) => {
    registry.requireSession();
    requirePerm('settings');
    return plugins.installFromFile(filePath);
  });
  ipcMain.handle('plugins:uninstall', (_e, id: string) => {
    registry.requireSession();
    requirePerm('settings');
    return plugins.uninstallPlugin(String(id));
  });
  ipcMain.handle('plugins:openUi', (_e, pluginId: string, uiId?: string) => {
    registry.requireSession();
    return plugins.openPluginUi(String(pluginId), uiId ? String(uiId) : undefined);
  });
  ipcMain.handle('plugins:uiEntry', (_e, pluginId: string, uiId?: string) => {
    registry.requireSession();
    return plugins.getPluginUiEntry(String(pluginId), uiId ? String(uiId) : undefined);
  });
  ipcMain.handle('plugins:fetchReadme', async (_e, pluginId: string, locale?: string) => {
    registry.requireSession();
    requirePerm('settings');
    return plugins.fetchPluginReadme(String(pluginId), locale ? String(locale) : undefined);
  });
  ipcMain.handle('plugins:checkUpdate', async (_e, pluginId: string) => {
    registry.requireSession();
    requirePerm('settings');
    return plugins.checkPluginUpdate(String(pluginId));
  });
  ipcMain.handle('plugins:installUpdate', async (_e, pluginId: string) => {
    registry.requireSession();
    requirePerm('settings');
    return plugins.installPluginUpdate(String(pluginId));
  });

  function mepPerms(pluginId: string) {
    plugins.ensurePluginsLoaded();
    const p = plugins.getLoadedPlugin(String(pluginId));
    if (!p || !p.enabled) throw new Error('Обработка недоступна');
    return p.manifest.permissions || [];
  }

  ipcMain.handle('pluginHost:catalogListItems', (_e, pluginId: string, query?: any) => {
    pluginHostApi.assertPluginPermission(mepPerms(pluginId), 'catalog.read');
    return pluginHostApi.catalogListItems(query);
  });
  ipcMain.handle('pluginHost:catalogGetItem', (_e, pluginId: string, id: number) => {
    pluginHostApi.assertPluginPermission(mepPerms(pluginId), 'catalog.read');
    return pluginHostApi.catalogGetItem(Number(id));
  });
  ipcMain.handle('pluginHost:catalogListCategories', (_e, pluginId: string) => {
    pluginHostApi.assertPluginPermission(mepPerms(pluginId), 'catalog.read');
    return pluginHostApi.catalogListCategories();
  });
  ipcMain.handle('pluginHost:catalogListLocations', (_e, pluginId: string) => {
    pluginHostApi.assertPluginPermission(mepPerms(pluginId), 'catalog.read');
    return pluginHostApi.catalogListLocations();
  });
  ipcMain.handle('pluginHost:catalogSearchItems', (_e, pluginId: string, query?: any) => {
    pluginHostApi.assertPluginPermission(mepPerms(pluginId), 'catalog.read');
    return pluginHostApi.catalogSearchItems(query);
  });
  ipcMain.handle('pluginHost:catalogListLowStock', (_e, pluginId: string, limit?: number) => {
    pluginHostApi.assertPluginPermission(mepPerms(pluginId), 'catalog.read');
    return pluginHostApi.catalogListLowStock(limit);
  });
  ipcMain.handle('pluginHost:catalogListMovements', (_e, pluginId: string, opts?: any) => {
    pluginHostApi.assertPluginPermission(mepPerms(pluginId), 'catalog.read');
    return pluginHostApi.catalogListMovements(opts || {});
  });
  ipcMain.handle('pluginHost:catalogAbc', (_e, pluginId: string, days?: number) => {
    pluginHostApi.assertPluginPermission(mepPerms(pluginId), 'catalog.read');
    return pluginHostApi.catalogAbc(days);
  });
  ipcMain.handle('pluginHost:catalogReplenishment', (_e, pluginId: string, opts?: any) => {
    pluginHostApi.assertPluginPermission(mepPerms(pluginId), 'catalog.read');
    return pluginHostApi.catalogReplenishment(opts || {});
  });
  ipcMain.handle('pluginHost:catalogValidateProposal', (_e, pluginId: string, proposal: any) => {
    pluginHostApi.assertPluginPermission(mepPerms(pluginId), 'catalog.propose');
    return pluginHostApi.validateProposal(proposal || {});
  });
  ipcMain.handle('pluginHost:catalogApplyProposal', (_e, pluginId: string, proposal: any, opts?: any) => {
    pluginHostApi.assertPluginPermission(mepPerms(pluginId), 'catalog.propose');
    return pluginHostApi.applyProposal(proposal || {}, {
      confirmed: Boolean(opts?.confirmed),
      confirmedStockWrites: Boolean(opts?.confirmedStockWrites),
    });
  });
  ipcMain.handle('pluginHost:proxyFetch', (_e, pluginId: string, url: string, init?: any) => {
    pluginHostApi.assertPluginPermission(mepPerms(pluginId), 'net.fetch');
    return pluginHostApi.proxyFetch(String(url), init || {});
  });
  ipcMain.handle('pluginHost:themeTokens', (_e, _pluginId: string) => pluginHostApi.getThemeTokens());
  ipcMain.handle('pluginHost:setTheme', (_e, _pluginId: string, theme: string) => pluginHostApi.setHostTheme(String(theme || '')));
  ipcMain.handle('pluginHost:getLocale', (_e, _pluginId: string) => pluginHostApi.getHostLocale());
  ipcMain.handle('pluginHost:setLocale', (_e, _pluginId: string, locale: string) => pluginHostApi.setHostLocale(String(locale || '')));
  ipcMain.handle('pluginHost:settingsGet', (_e, pluginId: string, key: string, fallback?: string) =>
    pluginHostApi.getPluginSetting(String(pluginId), String(key), fallback ?? ''));
  ipcMain.handle('pluginHost:settingsSet', (_e, pluginId: string, key: string, value: string) =>
    pluginHostApi.setPluginSetting(String(pluginId), String(key), String(value ?? '')));
  ipcMain.handle('pluginHost:dockToHost', (e, pluginId: string, uiId?: string) => {
    registry.requireSession();
    const { BrowserWindow } = require('electron') as typeof import('electron');
    const page = `mep_${String(pluginId)}_${String(uiId || 'main')}`;
    for (const win of BrowserWindow.getAllWindows()) {
      if (win.webContents.id === e.sender.id) continue;
      try {
        win.webContents.send('shell:openPage', page);
        if (!win.isDestroyed()) {
          win.show();
          win.focus();
        }
      } catch { /* ignore */ }
    }
    try {
      const mepWin = BrowserWindow.fromWebContents(e.sender);
      if (mepWin && !mepWin.isDestroyed()) mepWin.close();
    } catch { /* ignore */ }
    return { ok: true, page };
  });
  ipcMain.handle('events:recent', (_e, limit?: number) => {
    registry.requireSession();
    requirePerm('settings');
    return eventBus.listRecentEvents(limit);
  });

  ipcMain.handle('edoLegal:settings', () => {
    registry.requireSession();
    requirePerm('settings');
    return edoLegal.getEdoLegalSettings();
  });
  ipcMain.handle('edoLegal:saveSettings', (_e, data: any) => {
    registry.requireSession();
    requirePerm('settings');
    const st = edoLegal.saveEdoLegalSettings(data || {});
    audit('edo.legalSettings', 'edo_legal');
    return st;
  });
  ipcMain.handle('edoLegal:buildPackage', (_e, edoDocumentId: number) => {
    registry.requireSession();
    requirePerm('edo');
    const pkg = edoLegal.buildLegalPackage(Number(edoDocumentId));
    audit('edo.legalPackage', 'edo_legal_package', pkg.id, pkg.package_id);
    return pkg;
  });
  ipcMain.handle('edoLegal:listPackages', (_e, limit?: number) => {
    registry.requireSession();
    requirePerm('edo');
    return edoLegal.listLegalPackages(limit);
  });

  ipcMain.handle('devices:settings', () => {
    registry.requireSession();
    requirePerm('settings');
    return devices.getDeviceSettings();
  });
  ipcMain.handle('devices:saveSettings', (_e, data: any) => {
    registry.requireSession();
    requirePerm('settings');
    return devices.saveDeviceSettings(data || {});
  });
  ipcMain.handle('devices:buildZpl', (_e, item: any, opts?: any) => {
    registry.requireSession();
    return devices.buildZplLabel(item || {}, opts);
  });
  ipcMain.handle('devices:printZpl', async (_e, item: any, opts?: any) => {
    registry.requireSession();
    requirePerm('items');
    const zpl = devices.buildZplLabel(item || {}, opts);
    return devices.sendZplToPrinter(zpl);
  });
  ipcMain.handle('devices:readScale', async () => {
    registry.requireSession();
    requirePerm('items');
    return devices.readScaleWeight();
  });

  ipcMain.handle('exchange:listChannels', () => {
    registry.requireSession();
    requirePerm('settings');
    return exchange.listExchangeChannels();
  });
  ipcMain.handle('exchange:saveChannel', (_e, data: any) => {
    registry.requireSession();
    requirePerm('settings');
    const row = exchange.saveExchangeChannel(data);
    audit('exchange.channel', 'exchange_channel', row?.id, row?.name);
    return row;
  });
  ipcMain.handle('exchange:deleteChannel', (_e, id: number) => {
    registry.requireSession();
    requirePerm('settings');
    return exchange.deleteExchangeChannel(Number(id));
  });
  ipcMain.handle('exchange:exportCommerceMl', async () => {
    registry.requireSession();
    requirePerm('settings');
    return exchange.exportCommerceMl();
  });
  ipcMain.handle('exchange:importMarketplace', async (_e, channelId?: number) => {
    registry.requireSession();
    requirePerm('settings');
    return exchange.importMarketplaceOrders(channelId);
  });
  ipcMain.handle('exchange:listOrders', (_e, limit?: number) => {
    registry.requireSession();
    requirePerm('company');
    return exchange.listMarketplaceOrders(limit);
  });

  ipcMain.handle('workflow:listTransitions', () => {
    registry.requireSession();
    requirePerm('settings');
    return workflow.listWorkflowTransitions();
  });
  ipcMain.handle('workflow:saveTransitions', (_e, rows: any[]) => {
    registry.requireSession();
    requirePerm('settings');
    return workflow.saveWorkflowTransitions(rows || []);
  });
  ipcMain.handle('workflow:allowed', (_e, documentId: number) => {
    registry.requireSession();
    requirePerm('documents');
    return workflow.getAllowedTransitions(Number(documentId));
  });
  ipcMain.handle('workflow:apply', (_e, documentId: number, toStatus: string) => {
    registry.requireSession();
    requirePerm('documents');
    const result = workflow.applyWorkflowTransition(Number(documentId), String(toStatus));
    audit('documents.workflow', 'document', documentId, `${result.from}→${result.to}`);
    return result;
  });

  ipcMain.handle('tsd:enqueueStockCount', (_e, data: any) => {
    registry.requireSession();
    requirePerm('projects');
    return enqueueStockCount(data || {});
  });
  ipcMain.handle('tsd:flushNow', (_e, limit?: number) => {
    registry.requireSession();
    requirePerm('projects');
    return flushTsdOutbox(limit);
  });
  ipcMain.handle('tsd:status', () => {
    registry.requireSession();
    requirePerm('projects');
    return getTsdOutboxStatus();
  });
}
