import { contextBridge, ipcRenderer } from 'electron';

contextBridge.exposeInMainWorld('api', {

  onBarcode: (cb: (code: string) => void) => {
    const listener = (_e: Electron.IpcRendererEvent, code: string) => cb(code);
    ipcRenderer.on('scanner:barcode', listener);
    return () => ipcRenderer.removeListener('scanner:barcode', listener);
  },
  onStatus: (cb: (status: any) => void) => {
    const listener = (_e: Electron.IpcRendererEvent, status: any) => cb(status);
    ipcRenderer.on('scanner:status', listener);
    return () => ipcRenderer.removeListener('scanner:status', listener);
  },
  onConsoleLog: (cb: (payload: { level: string; text: string }) => void) => {
    const listener = (_e: Electron.IpcRendererEvent, payload: { level: string; text: string }) => cb(payload);
    ipcRenderer.on('console:log', listener);
    return () => ipcRenderer.removeListener('console:log', listener);
  },
  reconnectScanner: () => ipcRenderer.invoke('scanner:reconnect'),
  listScannerPorts: () => ipcRenderer.invoke('scanner:ports'),
  listScannerProfiles: () => ipcRenderer.invoke('scanner:listProfiles'),
  getScannerStatus: () => ipcRenderer.invoke('scanner:status'),
  reconnectToPort: (
    port: string,
    baudOrOpts?: number | {
      profileId?: string;
      baudRate?: number;
      dataBits?: number;
      stopBits?: number;
      parity?: string;
      delimiter?: string;
      prefixStrip?: string;
      suffixStrip?: string;
      debounceMs?: number;
    },
  ) => ipcRenderer.invoke('scanner:reconnect', port, baudOrOpts),

  query: (sql: string, params?: any[]) => ipcRenderer.invoke('db:query', sql, params),
  run: (sql: string, params?: any[]) => ipcRenderer.invoke('db:run', sql, params),

  getItems: (search?: string | {
    search?: string | null;
    filter?: string | null;
    limit?: number | null;
    offset?: number | null;
    itemIds?: number[] | null;
    lite?: boolean | null;
  }) => ipcRenderer.invoke('items:list', search),
  getOnboardingStatus: () => ipcRenderer.invoke('onboarding:status'),
  bootstrapStarterLayout: () => ipcRenderer.invoke('onboarding:bootstrapLayout'),
  downloadSampleItemsCsv: () => ipcRenderer.invoke('onboarding:sampleCsv'),
  findItemByBarcode: (barcode: string) => ipcRenderer.invoke('items:findByBarcode', barcode),
  getItemById: (id: number) => ipcRenderer.invoke('items:getById', id),
  listItemAnalogs: (itemId: number) => ipcRenderer.invoke('items:listAnalogs', itemId),
  addItemAnalog: (itemId: number, analogItemId: number, note?: string) => ipcRenderer.invoke('items:addAnalog', itemId, analogItemId, note),
  removeItemAnalog: (itemId: number, analogItemId: number) => ipcRenderer.invoke('items:removeAnalog', itemId, analogItemId),
  listItemCharacteristics: (itemId: number) => ipcRenderer.invoke('items:listCharacteristics', itemId),
  upsertItemCharacteristic: (itemId: number, name: string, value: string) => ipcRenderer.invoke('items:upsertCharacteristic', itemId, name, value),
  removeItemCharacteristic: (itemId: number, characteristicId: number) => ipcRenderer.invoke('items:removeCharacteristic', itemId, characteristicId),
  listCharacteristicHints: () => ipcRenderer.invoke('items:characteristicHints'),
  listKitComponents: (kitItemId: number, bomVersionId?: number) =>
    ipcRenderer.invoke('items:listKitComponents', kitItemId, bomVersionId),
  listBomVersions: (kitItemId: number) => ipcRenderer.invoke('items:listBomVersions', kitItemId),
  saveBomVersion: (data: any) => ipcRenderer.invoke('items:saveBomVersion', data),
  setDefaultBomVersion: (kitItemId: number, versionId: number) =>
    ipcRenderer.invoke('items:setDefaultBomVersion', kitItemId, versionId),
  copyBomVersion: (kitItemId: number, fromVersionId: number, code?: string, name?: string) =>
    ipcRenderer.invoke('items:copyBomVersion', kitItemId, fromVersionId, code, name),
  deleteBomVersion: (kitItemId: number, versionId: number) =>
    ipcRenderer.invoke('items:deleteBomVersion', kitItemId, versionId),
  listTechOperations: (kitItemId: number, bomVersionId?: number) =>
    ipcRenderer.invoke('items:listTechOperations', kitItemId, bomVersionId),
  saveTechOperation: (data: any) => ipcRenderer.invoke('items:saveTechOperation', data),
  deleteTechOperation: (id: number) => ipcRenderer.invoke('items:deleteTechOperation', id),
  upsertKitComponent: (kitItemId: number, componentItemId: number, quantity: number, opts?: any) =>
    ipcRenderer.invoke('items:upsertKitComponent', kitItemId, componentItemId, quantity, opts || {}),
  upsertKitAlternative: (kitItemId: number, componentItemId: number, altItemId: number, opts?: any) =>
    ipcRenderer.invoke('items:upsertKitAlternative', kitItemId, componentItemId, altItemId, opts || {}),
  removeKitAlternative: (kitItemId: number, componentItemId: number, altItemId: number, bomVersionId?: number) =>
    ipcRenderer.invoke('items:removeKitAlternative', kitItemId, componentItemId, altItemId, bomVersionId),
  removeKitComponent: (kitItemId: number, componentItemId: number, bomVersionId?: number) =>
    ipcRenderer.invoke('items:removeKitComponent', kitItemId, componentItemId, bomVersionId),
  listItemParentKits: (itemId: number) => ipcRenderer.invoke('items:listParentKits', itemId),
  createPackFromItem: (componentId: number, data: any) => ipcRenderer.invoke('items:createPackFromItem', componentId, data),
  unpackPackStock: (data: any) => ipcRenderer.invoke('items:unpackStock', data),
  listItemLots: (itemId: number) => ipcRenderer.invoke('items:listLots', itemId),
  listLotsAtLocation: (itemId: number, locationId: number) => ipcRenderer.invoke('items:listLotsAtLocation', itemId, locationId),
  listExpiringLots: (withinDays?: number) => ipcRenderer.invoke('lots:expiring', withinDays),
  listItemSerials: (itemId: number, status?: string) => ipcRenderer.invoke('items:listSerials', itemId, status),
  listSerialsAtLocation: (itemId: number, locationId: number) => ipcRenderer.invoke('items:listSerialsAtLocation', itemId, locationId),
  listItemVariants: (itemId: number) => ipcRenderer.invoke('items:listVariants', itemId),
  createItemVariant: (parentId: number, data: any) => ipcRenderer.invoke('items:createVariant', parentId, data),
  nextCatalogCode: (source?: string) => ipcRenderer.invoke('catalog:nextCode', source),
  checkSku: (sku: string, itemId?: number) => ipcRenderer.invoke('items:checkSku', sku, itemId),
  createItem: (data: any) => ipcRenderer.invoke('items:create', data),
  updateItem: (id: number, data: any) => ipcRenderer.invoke('items:update', id, data),
  deleteItem: (id: number) => ipcRenderer.invoke('items:delete', id),
  bulkUpdateItems: (ids: number[], patch: any) => ipcRenderer.invoke('items:bulkUpdate', ids, patch),
  previewItemsCsv: () => ipcRenderer.invoke('items:importCsvPreview'),
  importItemsCsv: (rows: any[]) => ipcRenderer.invoke('items:importCsvApply', rows),
  printItemLabels: (itemId: number) => ipcRenderer.invoke('items:printLabels', itemId),
  printSerialLabels: (itemId: number, serials?: string[] | string) => ipcRenderer.invoke('items:printSerialLabels', itemId, serials),
  printStockReport: (itemIds?: any, opts?: any) => ipcRenderer.invoke('items:printStockReport', itemIds ?? 'all', opts),
  listPrinters: () => ipcRenderer.invoke('print:listPrinters'),
  getItemPhotos: (itemId: number) => ipcRenderer.invoke('items:photos', itemId),
  addItemPhoto: (itemId: number) => ipcRenderer.invoke('items:addPhoto', itemId),
  deleteItemPhoto: (photoId: number) => ipcRenderer.invoke('items:deletePhoto', photoId),
  listPrintTemplates: () => ipcRenderer.invoke('printTemplates:list'),
  savePrintTemplate: (template: any) => ipcRenderer.invoke('printTemplates:save', template),
  deletePrintTemplate: (id: string) => ipcRenderer.invoke('printTemplates:delete', id),
  clonePrintTemplate: (id: string) => ipcRenderer.invoke('printTemplates:clone', id),
  createPrintTemplate: () => ipcRenderer.invoke('printTemplates:createBlank'),
  getItemLedger: (itemId: number, filters?: any) => ipcRenderer.invoke('items:ledger', itemId, filters),

  getTemplates: () => ipcRenderer.invoke('templates:list'),
  createTemplate: (data: any) => ipcRenderer.invoke('templates:create', data),
  updateTemplate: (id: number, data: any) => ipcRenderer.invoke('templates:update', id, data),
  deleteTemplate: (id: number) => ipcRenderer.invoke('templates:delete', id),

  getCategories: () => ipcRenderer.invoke('categories:list'),
  createCategory: (data: any) => ipcRenderer.invoke('categories:create', data),
  updateCategory: (id: number, data: any) => ipcRenderer.invoke('categories:update', id, data),
  deleteCategory: (id: number) => ipcRenderer.invoke('categories:delete', id),
  archiveCategory: (id: number) => ipcRenderer.invoke('categories:archive', id),
  mergeCategories: (sourceId: number, targetId: number) => ipcRenderer.invoke('categories:merge', sourceId, targetId),
  reconcileCategories: () => ipcRenderer.invoke('categories:reconcile'),
  bootstrapModuleCategories: () => ipcRenderer.invoke('categories:bootstrapModules'),
  syncCategoryTaxonomy: () => ipcRenderer.invoke('categories:syncTaxonomy'),
  applyCategoryDefaults: (id: number, opts?: { mode?: 'empty' | 'all'; fields?: string[] }) => ipcRenderer.invoke('categories:applyDefaults', id, opts),

  listCustomFields: (opts?: { includeArchived?: boolean; entity?: string }) => ipcRenderer.invoke('customFields:list', opts),
  listCustomFieldEntities: () => ipcRenderer.invoke('customFields:entities'),
  saveCustomField: (data: any) => ipcRenderer.invoke('customFields:save', data),
  getCounterparty: (id: number) => ipcRenderer.invoke('counterparties:get', id),
  listCounterpartyCustomValues: (id: number) => ipcRenderer.invoke('counterparties:customValues', id),
  listEmployeeCustomValues: (id: number) => ipcRenderer.invoke('employees:customValues', id),
  listDocumentCustomValues: (id: number) => ipcRenderer.invoke('documents:customValues', id),
  saveDocumentCustomValues: (id: number, values: any) => ipcRenderer.invoke('documents:saveCustomValues', id, values),
  archiveCustomField: (id: number) => ipcRenderer.invoke('customFields:archive', id),
  evalCustomFieldFormula: (payload: { formula?: string; item?: any; custom_values?: Record<string, any> }) =>
    ipcRenderer.invoke('customFields:eval', payload),
  idsByCustomField: (filter: { fieldKey?: string; fieldId?: number; value?: string; mode?: 'eq' | 'contains' | 'filled' | 'empty' | 'gt' | 'lt' }) =>
    ipcRenderer.invoke('items:idsByCustomField', filter),

  getUnits: () => ipcRenderer.invoke('units:list'),
  createUnit: (data: any) => ipcRenderer.invoke('units:create', data),
  updateUnit: (id: number, data: any) => ipcRenderer.invoke('units:update', id, data),
  deleteUnit: (id: number) => ipcRenderer.invoke('units:delete', id),

  getAbcAnalysis: (daysOrFilter?: number | { days?: number; from?: string; to?: string }) => ipcRenderer.invoke('analytics:abc', daysOrFilter),
  getDashboardAnalytics: () => ipcRenderer.invoke('analytics:overview'),
  getReplenishmentPlan: (leadDays: number, safetyDays: number, supplierId?: number | null, opts?: { onlySuggested?: boolean; forecastDays?: number }) =>
    ipcRenderer.invoke('analytics:replenishment', leadDays, safetyDays, supplierId || null, opts),
  getItemDemand: (itemId: number, opts?: { days?: number; horizonDays?: number; leadDays?: number; safetyDays?: number }) =>
    ipcRenderer.invoke('analytics:itemDemand', itemId, opts),
  listItemPurchasePrices: (itemId: number) => ipcRenderer.invoke('items:purchasePrices', itemId),

  getLocations: () => ipcRenderer.invoke('locations:list'),
  findLocationByBarcode: (barcode: string) => ipcRenderer.invoke('locations:findByBarcode', barcode),
  getLocationContents: (locationId: number) => ipcRenderer.invoke('locations:contents', locationId),
  getZones: () => ipcRenderer.invoke('zones:list'),
  createZone: (data: any) => ipcRenderer.invoke('zones:create', data),
  updateZone: (id: number, data: any) => ipcRenderer.invoke('zones:update', id, data),
  deleteZone: (id: number) => ipcRenderer.invoke('zones:delete', id),
  createLocation: (data: any) => ipcRenderer.invoke('locations:create', data),
  updateLocation: (id: number, data: any) => ipcRenderer.invoke('locations:update', id, data),
  deleteLocation: (id: number) => ipcRenderer.invoke('locations:delete', id),

  setInventory: (data: any) => ipcRenderer.invoke('inventory:set', data),
  adjustInventory: (data: any) => ipcRenderer.invoke('inventory:adjust', data),
  batchAdjustInventory: (data: any) => ipcRenderer.invoke('inventory:batchAdjust', data),
  moveInventory: (data: any) => ipcRenderer.invoke('inventory:move', data),
  transferInventory: (data: any) => ipcRenderer.invoke('inventory:transfer', data),
  clearLocation: (locationId: number) => ipcRenderer.invoke('locations:clear', locationId),

  getTransactions: (limit?: number) => ipcRenderer.invoke('transactions:list', limit),
  undoLastTransaction: () => ipcRenderer.invoke('transactions:undoLast'),

  addSearch: (query: string) => ipcRenderer.invoke('search:add', query),
  getSearchHistory: () => ipcRenderer.invoke('search:list'),
  clearSearchHistory: () => ipcRenderer.invoke('search:clear'),

  getAppVersion: () => ipcRenderer.invoke('app:getVersion') as Promise<string>,
  getSetting: (key: string, fallback?: string) => ipcRenderer.invoke('settings:get', key, fallback),
  setSetting: (key: string, value: string) => ipcRenderer.invoke('settings:set', key, value),
  getCoreStatus: () => ipcRenderer.invoke('core:status'),
  getUpdateStatus: () => ipcRenderer.invoke('update:status'),
  checkForUpdates: () => ipcRenderer.invoke('update:check'),
  downloadUpdate: () => ipcRenderer.invoke('update:download'),
  installUpdate: () => ipcRenderer.invoke('update:install'),
  onUpdateStatus: (cb: (status: any) => void) => {
    const listener = (_e: Electron.IpcRendererEvent, status: any) => cb(status);
    ipcRenderer.on('update:status', listener);
    return () => ipcRenderer.removeListener('update:status', listener);
  },
  onUpdateAvailable: (cb: (info: any) => void) => {
    const listener = (_e: Electron.IpcRendererEvent, info: any) => cb(info);
    ipcRenderer.on('update:available', listener);
    return () => ipcRenderer.removeListener('update:available', listener);
  },
  onUpdateDownloaded: (cb: (info: any) => void) => {
    const listener = (_e: Electron.IpcRendererEvent, info: any) => cb(info);
    ipcRenderer.on('update:downloaded', listener);
    return () => ipcRenderer.removeListener('update:downloaded', listener);
  },

  startInventory: (locationId: number) => ipcRenderer.invoke('inventory:start', locationId),
  countInventory: (sessionId: number, itemId: number, quantity?: number) => ipcRenderer.invoke('inventory:count', sessionId, itemId, quantity),
  compareInventory: (sessionId: number) => ipcRenderer.invoke('inventory:compare', sessionId),
  acceptInventory: (sessionId: number, opts?: { serialsByItem?: Record<string, string[] | string> }) => ipcRenderer.invoke('inventory:accept', sessionId, opts || {}),
  assignStocktake: (locationId: number, counts: Array<{ item_id: number; quantity: number; serials?: string[] | string }>) => ipcRenderer.invoke('inventory:assignStocktake', locationId, counts),

  getProjects: () => ipcRenderer.invoke('projects:list'),
  getProjectDetails: (projectId: number) => ipcRenderer.invoke('projects:details', projectId),
  getProjectPickList: (projectId: number) => ipcRenderer.invoke('projects:pickList', projectId),
  getProjectCostSummary: () => ipcRenderer.invoke('projects:costSummary'),
  createProject: (data: any) => ipcRenderer.invoke('projects:create', data),
  copyProject: (projectId: number) => ipcRenderer.invoke('projects:copy', projectId),
  updateProject: (projectId: number, data: any) => ipcRenderer.invoke('projects:update', projectId, data),
  assignProject: (projectId: number, data: any) => ipcRenderer.invoke('projects:assign', projectId, data),
  deleteProject: (projectId: number) => ipcRenderer.invoke('projects:delete', projectId),
  reserveProject: (projectId: number) => ipcRenderer.invoke('projects:reserve', projectId),
  releaseProject: (projectId: number) => ipcRenderer.invoke('projects:release', projectId),
  setProjectStatus: (projectId: number, status: string) => ipcRenderer.invoke('projects:setStatus', projectId, status),
  addProjectItem: (projectId: number, itemId: number, quantity: number) => ipcRenderer.invoke('projects:addItem', projectId, itemId, quantity),
  removeProjectItem: (projectId: number, itemId: number) => ipcRenderer.invoke('projects:removeItem', projectId, itemId),
  consumeProject: (projectId: number) => ipcRenderer.invoke('projects:consume', projectId),
  printProject: (projectId: number) => ipcRenderer.invoke('projects:print', projectId),
  scanProject: (projectId: number, itemId: number) => ipcRenderer.invoke('projects:scan', projectId, itemId),
  tsdOutboxStatus: () => ipcRenderer.invoke('tsd:outboxStatus'),
  tsdOutboxEnqueue: (data: any) => ipcRenderer.invoke('tsd:outboxEnqueue', data),
  tsdOutboxFlush: (limit?: number) => ipcRenderer.invoke('tsd:outboxFlush', limit),
  tsdScanOrEnqueue: (projectId: number, itemId: number, opts?: any) => ipcRenderer.invoke('tsd:scanOrEnqueue', projectId, itemId, opts),
  tsdEnqueueStockCount: (data: any) => ipcRenderer.invoke('tsd:enqueueStockCount', data),
  tsdFlushNow: (limit?: number) => ipcRenderer.invoke('tsd:flushNow', limit),
  tsdStatus: () => ipcRenderer.invoke('tsd:status'),

  listPlugins: () => ipcRenderer.invoke('plugins:list'),
  reloadPlugins: () => ipcRenderer.invoke('plugins:reload'),
  setPluginEnabled: (id: string, enabled: boolean) => ipcRenderer.invoke('plugins:setEnabled', id, enabled),
  runPluginCommand: (commandId: string) => ipcRenderer.invoke('plugins:runCommand', commandId),
  listPluginCommands: () => ipcRenderer.invoke('plugins:commands'),
  listPluginUi: () => ipcRenderer.invoke('plugins:uiList'),
  pluginsRoot: () => ipcRenderer.invoke('plugins:root'),
  installPluginFromFile: (filePath?: string) => ipcRenderer.invoke('plugins:installFromFile', filePath),
  uninstallPlugin: (id: string) => ipcRenderer.invoke('plugins:uninstall', id),
  openPluginUi: (pluginId: string, uiId?: string) => ipcRenderer.invoke('plugins:openUi', pluginId, uiId),
  getPluginUiEntry: (pluginId: string, uiId?: string) => ipcRenderer.invoke('plugins:uiEntry', pluginId, uiId),
  fetchPluginReadme: (pluginId: string, locale?: string) => ipcRenderer.invoke('plugins:fetchReadme', pluginId, locale),
  checkPluginUpdate: (pluginId: string) => ipcRenderer.invoke('plugins:checkUpdate', pluginId),
  installPluginUpdate: (pluginId: string) => ipcRenderer.invoke('plugins:installUpdate', pluginId),
  listRecentEvents: (limit?: number) => ipcRenderer.invoke('events:recent', limit),

  edoLegalSettings: () => ipcRenderer.invoke('edoLegal:settings'),
  saveEdoLegalSettings: (data: any) => ipcRenderer.invoke('edoLegal:saveSettings', data),
  buildEdoLegalPackage: (edoDocumentId: number) => ipcRenderer.invoke('edoLegal:buildPackage', edoDocumentId),
  listEdoLegalPackages: (limit?: number) => ipcRenderer.invoke('edoLegal:listPackages', limit),

  deviceSettings: () => ipcRenderer.invoke('devices:settings'),
  saveDeviceSettings: (data: any) => ipcRenderer.invoke('devices:saveSettings', data),
  buildZplLabel: (item: any, opts?: any) => ipcRenderer.invoke('devices:buildZpl', item, opts),
  printZplLabel: (item: any, opts?: any) => ipcRenderer.invoke('devices:printZpl', item, opts),
  readScaleWeight: () => ipcRenderer.invoke('devices:readScale'),

  listExchangeChannels: () => ipcRenderer.invoke('exchange:listChannels'),
  saveExchangeChannel: (data: any) => ipcRenderer.invoke('exchange:saveChannel', data),
  deleteExchangeChannel: (id: number) => ipcRenderer.invoke('exchange:deleteChannel', id),
  exportCommerceMl: () => ipcRenderer.invoke('exchange:exportCommerceMl'),
  importMarketplaceOrders: (channelId?: number) => ipcRenderer.invoke('exchange:importMarketplace', channelId),
  listMarketplaceOrders: (limit?: number) => ipcRenderer.invoke('exchange:listOrders', limit),

  listWorkflowTransitions: () => ipcRenderer.invoke('workflow:listTransitions'),
  saveWorkflowTransitions: (rows: any[]) => ipcRenderer.invoke('workflow:saveTransitions', rows),
  workflowAllowed: (documentId: number) => ipcRenderer.invoke('workflow:allowed', documentId),
  workflowApply: (documentId: number, toStatus: string) => ipcRenderer.invoke('workflow:apply', documentId, toStatus),
  completeProjectTask: (projectId: number) => ipcRenderer.invoke('projects:completeTask', projectId),
  listProjectOperations: (projectId: number) => ipcRenderer.invoke('projects:listOperations', projectId),
  addProjectOperation: (projectId: number, title: string, opts?: any) =>
    ipcRenderer.invoke('projects:addOperation', projectId, title, opts || {}),
  applyTechOpsToProject: (projectId: number, kitItemId?: number, bomVersionId?: number) =>
    ipcRenderer.invoke('projects:applyTechOps', projectId, kitItemId, bomVersionId),
  setProjectOperationDone: (operationId: number, done: boolean) => ipcRenderer.invoke('projects:setOperationDone', operationId, done),
  removeProjectOperation: (operationId: number) => ipcRenderer.invoke('projects:removeOperation', operationId),
  getItemConditions: (itemId: number) => ipcRenderer.invoke('items:conditions', itemId),
  setItemConditions: (itemId: number, data: any) => ipcRenderer.invoke('items:setConditions', itemId, data),
  getSuppliers: () => ipcRenderer.invoke('suppliers:list'),
  getSupplier: (id: number) => ipcRenderer.invoke('suppliers:get', id),
  createSupplier: (data: any) => ipcRenderer.invoke('suppliers:create', data),
  updateSupplier: (id: number, data: any) => ipcRenderer.invoke('suppliers:update', id, data),
  deleteSupplier: (id: number) => ipcRenderer.invoke('suppliers:delete', id),
  getSupplierItems: (supplierId?: number) => ipcRenderer.invoke('supplierItems:list', supplierId),
  upsertSupplierItem: (data: any) => ipcRenderer.invoke('supplierItems:upsert', data),
  deleteSupplierItem: (id: number) => ipcRenderer.invoke('supplierItems:delete', id),
  getPurchaseOrders: () => ipcRenderer.invoke('purchases:list'),
  getPurchaseDetails: (id: number) => ipcRenderer.invoke('purchases:details', id),
  listPurchaseShipments: (poId: number) => ipcRenderer.invoke('purchases:listShipments', poId),
  addPurchaseShipment: (poId: number, data: any) => ipcRenderer.invoke('purchases:addShipment', poId, data),
  updatePurchaseShipment: (shipmentId: number, data: any) => ipcRenderer.invoke('purchases:updateShipment', shipmentId, data),
  deletePurchaseShipment: (shipmentId: number) => ipcRenderer.invoke('purchases:deleteShipment', shipmentId),
  createPurchaseOrder: (data: any) => ipcRenderer.invoke('purchases:create', data),
  updatePurchaseOrder: (poId: number, data: any) => ipcRenderer.invoke('purchases:update', poId, data),
  addPurchaseItem: (poId: number, itemId: number, quantity: number, unitPrice?: number) => ipcRenderer.invoke('purchases:addItem', poId, itemId, quantity, unitPrice),
  updatePurchaseItem: (poId: number, itemId: number, data: any) => ipcRenderer.invoke('purchases:updateItem', poId, itemId, data),
  removePurchaseItem: (poId: number, itemId: number) => ipcRenderer.invoke('purchases:removeItem', poId, itemId),
  deletePurchaseOrder: (poId: number) => ipcRenderer.invoke('purchases:delete', poId),
  setPurchaseStatus: (poId: number, status: string) => ipcRenderer.invoke('purchases:setStatus', poId, status),
  receivePurchaseOrder: (poId: number, data: any) => ipcRenderer.invoke('purchases:receive', poId, data),
  unreceivePurchaseOrder: (poId: number) => ipcRenderer.invoke('purchases:unreceive', poId),
  getMovementAnalytics: (filters?: any) => ipcRenderer.invoke('analytics:movements', filters),

  exportCsv: (rows: any[], name?: string) => ipcRenderer.invoke('export:csv', rows, name),
  exportPdf: () => ipcRenderer.invoke('export:pdf'),
  printTransactions: (from?: string, to?: string) => ipcRenderer.invoke('transactions:print', from, to),

  createBackup: () => ipcRenderer.invoke('backup:create'),
  restoreBackup: () => ipcRenderer.invoke('backup:restore'),
  autoBackupNow: () => ipcRenderer.invoke('backup:autoNow'),
  listAutoBackups: () => ipcRenderer.invoke('backup:listAuto'),
  openAutoBackupFolder: () => ipcRenderer.invoke('backup:openFolder'),
  exportOrganization: () => ipcRenderer.invoke('backup:exportOrg'),
  listEntityHistory: (filters?: any) => ipcRenderer.invoke('history:list', filters),

  quitApp: () => ipcRenderer.invoke('app:quit'),
  setTitleBarTheme: (theme: string) => ipcRenderer.invoke('ui:titlebar', theme),
  getAuthSession: () => ipcRenderer.invoke('auth:session'),
  openSession: (organizationId: number, userId: number, password?: string) => ipcRenderer.invoke('session:open', organizationId, userId, password),
  closeSession: () => ipcRenderer.invoke('session:close'),
  listOrganizations: () => ipcRenderer.invoke('orgs:list'),
  createOrganization: (data: any) => ipcRenderer.invoke('orgs:create', data),
  updateOrganization: (id: number, data: any) => ipcRenderer.invoke('orgs:update', id, data),
  deleteOrganization: (id: number) => ipcRenderer.invoke('orgs:delete', id),
  listUsers: (organizationId?: number) => ipcRenderer.invoke('users:list', organizationId),
  createUser: (data: any) => ipcRenderer.invoke('users:create', data),
  updateUser: (id: number, data: any) => ipcRenderer.invoke('users:update', id, data),
  deleteUser: (id: number) => ipcRenderer.invoke('users:delete', id),
  listUserGroups: (organizationId?: number) => ipcRenderer.invoke('groups:list', organizationId),
  createUserGroup: (data: any) => ipcRenderer.invoke('groups:create', data),
  updateUserGroup: (id: number, data: any) => ipcRenderer.invoke('groups:update', id, data),
  deleteUserGroup: (id: number) => ipcRenderer.invoke('groups:delete', id),
  logConsole: (level: string, source: string, message: string) => ipcRenderer.invoke('console:log', level, source, message),
  getConsoleLog: (limit?: number) => ipcRenderer.invoke('console:list', limit),
  exportExcel: (rows: any[], name?: string) => ipcRenderer.invoke('export:excel', rows, name),
  getStockValue: () => ipcRenderer.invoke('analytics:stockValue'),
  listSavedReports: () => ipcRenderer.invoke('reports:list'),
  saveReport: (data: any) => ipcRenderer.invoke('reports:save', data),
  deleteSavedReport: (id: number) => ipcRenderer.invoke('reports:delete', id),
  listSavedListViews: (listKey?: string) => ipcRenderer.invoke('listViews:list', listKey),
  saveListView: (data: any) => ipcRenderer.invoke('listViews:save', data),
  deleteSavedListView: (id: number) => ipcRenderer.invoke('listViews:delete', id),

  qualityReport: () => ipcRenderer.invoke('quality:report'),
  diagnoseDatabase: () => ipcRenderer.invoke('db:diagnose'),
  listLedgerDrift: () => ipcRenderer.invoke('db:ledgerDrift'),
  rebuildInventoryFromLedger: () => ipcRenderer.invoke('db:rebuildInventory'),
  healLedgerDrift: (filter?: any) => ipcRenderer.invoke('db:healLedgerDrift', filter),
  listStockReserves: (filters?: any) => ipcRenderer.invoke('reserves:list', filters),
  summarizeStockReserves: () => ipcRenderer.invoke('reserves:summary'),
  listHungReserves: (days?: number) => ipcRenderer.invoke('reserves:listHung', days),
  releaseHungReserves: (days?: number) => ipcRenderer.invoke('reserves:releaseHung', days),

  listDocuments: (filters?: any) => ipcRenderer.invoke('documents:list', filters),
  getDocument: (id: number) => ipcRenderer.invoke('documents:get', id),
  setDocumentWorkflow: (documentId: number, workflowCode: string | null) =>
    ipcRenderer.invoke('documents:setWorkflow', documentId, workflowCode),
  listDocumentWorkflowExtras: () => ipcRenderer.invoke('documents:workflowExtras'),
  listDocumentParents: () => ipcRenderer.invoke('documents:listParents'),
  listDocumentSeries: () => ipcRenderer.invoke('documents:listSeries'),
  saveDocumentSeries: (rows: any[]) => ipcRenderer.invoke('documents:saveSeries', rows),
  resetDocumentSeries: (docType: string) => ipcRenderer.invoke('documents:resetSeries', docType),
  listDocumentAttachments: (documentId: number) => ipcRenderer.invoke('documents:listAttachments', documentId),
  addDocumentAttachment: (documentId: number, note?: string) => ipcRenderer.invoke('documents:addAttachment', documentId, note),
  openDocumentAttachment: (attachmentId: number) => ipcRenderer.invoke('documents:openAttachment', attachmentId),
  saveDocumentAttachmentAs: (attachmentId: number) => ipcRenderer.invoke('documents:saveAttachmentAs', attachmentId),
  deleteDocumentAttachment: (attachmentId: number) => ipcRenderer.invoke('documents:deleteAttachment', attachmentId),
  printDocument: (kind: string, id: string, formId?: string, options?: { destination?: 'pdf' | 'printer'; deviceName?: string; copies?: number }) =>
    ipcRenderer.invoke('documents:print', kind, id, formId, options),
  listPrintForms: (kind: string) => ipcRenderer.invoke('documents:listPrintForms', kind),

  postStockOp: (data: any) => ipcRenderer.invoke('stockOps:post', data),
  cancelStockOp: (documentId: number, options?: { cascade?: boolean }) => ipcRenderer.invoke('stockOps:cancel', documentId, options),

  listAudit: (limit?: number) => ipcRenderer.invoke('audit:list', limit),
  logAudit: (action: string, detail?: string, entity?: string, entityId?: string | number | null) =>
    ipcRenderer.invoke('audit:log', action, detail, entity, entityId),
  logClientEvent: (payload: { level?: string; text?: string; detail?: string; entity?: string }) => ipcRenderer.invoke('audit:logClient', payload),
  openDetachedPage: (page: string, title?: string) => ipcRenderer.invoke('shell:openDetachedPage', page, title),
  openExternal: (url: string) => ipcRenderer.invoke('shell:openExternal', url),
  listAppWindows: () => ipcRenderer.invoke('shell:listAppWindows'),
  focusEntity: (payload: { type?: string; id?: number | string; page?: string }) => ipcRenderer.invoke('shell:focusEntity', payload),
  focusMainWindow: () => ipcRenderer.invoke('shell:focusMain'),
  onFocusEntity: (handler: (payload: any) => void) => {
    const listener = (_e: any, payload: any) => handler(payload);
    ipcRenderer.on('shell:focusEntity', listener);
    return () => ipcRenderer.removeListener('shell:focusEntity', listener);
  },
  onOpenPage: (handler: (page: string) => void) => {
    const listener = (_e: any, page: string) => handler(String(page || ''));
    ipcRenderer.on('shell:openPage', listener);
    return () => ipcRenderer.removeListener('shell:openPage', listener);
  },
  onSettingsChanged: (handler: (payload: { key: string; value: string }) => void) => {
    const listener = (_e: any, payload: { key: string; value: string }) => handler(payload);
    ipcRenderer.on('settings:changed', listener);
    return () => ipcRenderer.removeListener('settings:changed', listener);
  },
  onDataChanged: (handler: (payload: { scope?: string; at?: number }) => void) => {
    const listener = (_e: any, payload: { scope?: string; at?: number }) => handler(payload || {});
    ipcRenderer.on('data:changed', listener);
    return () => ipcRenderer.removeListener('data:changed', listener);
  },

  generateSku: (data: { categoryId?: number | null; itemName?: string; categoryName?: string; name?: string; category?: string }) => ipcRenderer.invoke('items:generateSku', data),

  updateSelfProfile: (data: any) => ipcRenderer.invoke('profile:updateSelf', data),
  getMyEsign: () => ipcRenderer.invoke('profile:getEsign'),
  generateMyEsign: () => ipcRenderer.invoke('profile:generateEsign'),
  listEsignKeys: (organizationId?: number) => ipcRenderer.invoke('profile:listEsignKeys', organizationId),
  listEmployees: (filters?: any) => ipcRenderer.invoke('employees:list', filters),
  getEmployee: (id: number) => ipcRenderer.invoke('employees:get', id),
  saveEmployee: (data: any) => ipcRenderer.invoke('employees:save', data),
  deleteEmployee: (id: number) => ipcRenderer.invoke('employees:delete', id),
  listEdoForms: () => ipcRenderer.invoke('edo:forms'),
  listEdoCatalog: (filters?: any) => ipcRenderer.invoke('edo:catalog', filters),
  getEdoCatalogItem: (code: string) => ipcRenderer.invoke('edo:catalogGet', code),
  applyEdoCatalog: (code: string, vars?: any) => ipcRenderer.invoke('edo:applyCatalog', code, vars),
  syncEdoCatalog: () => ipcRenderer.invoke('edo:syncCatalog'),
  ensureEdoEmployee: () => ipcRenderer.invoke('edo:ensureEmployee'),
  ensureEdoEmployeeForUser: (userId: number) => ipcRenderer.invoke('edo:ensureEmployeeForUser', userId),
  syncEdoEmployees: () => ipcRenderer.invoke('edo:syncEmployees'),
  listEdoTemplates: (filters?: any) => ipcRenderer.invoke('edo:listTemplates', filters),
  getEdoTemplate: (id: number) => ipcRenderer.invoke('edo:getTemplate', id),
  saveEdoTemplate: (data: any) => ipcRenderer.invoke('edo:saveTemplate', data),
  deleteEdoTemplate: (id: number) => ipcRenderer.invoke('edo:deleteTemplate', id),
  applyEdoTemplate: (id: number, vars?: any) => ipcRenderer.invoke('edo:applyTemplate', id, vars),
  listEdoDocuments: (filters?: any) => ipcRenderer.invoke('edo:list', filters),
  getEdoDocument: (id: number) => ipcRenderer.invoke('edo:get', id),
  saveEdoDocument: (data: any) => ipcRenderer.invoke('edo:save', data),
  sendEdoDocument: (id: number, toUserId?: number) => ipcRenderer.invoke('edo:send', id, toUserId),
  signEdoDocument: (id: number) => ipcRenderer.invoke('edo:sign', id),
  rejectEdoDocument: (id: number, reason?: string) => ipcRenderer.invoke('edo:reject', id, reason),
  cancelEdoDocument: (id: number) => ipcRenderer.invoke('edo:cancel', id),
  deleteEdoDocument: (id: number) => ipcRenderer.invoke('edo:delete', id),
  printEdoDocument: (id: number) => ipcRenderer.invoke('edo:print', id),
  previewEdoDocument: (id: number) => ipcRenderer.invoke('edo:preview', id),
  exportEdoPdf: (id: number) => ipcRenderer.invoke('edo:exportPdf', id),
  edoInboxCount: () => ipcRenderer.invoke('edo:inboxCount'),
  listCounterparties: (filters?: any) => ipcRenderer.invoke('counterparties:list', filters),
  saveCounterparty: (data: any) => ipcRenderer.invoke('counterparties:save', data),
  deleteCounterparty: (id: number, opts?: { hard?: boolean }) => ipcRenderer.invoke('counterparties:delete', id, opts),
  purgeCounterparty: (id: number) => ipcRenderer.invoke('counterparties:delete', id, { hard: true }),
  listActiveCustomForms: () => ipcRenderer.invoke('forms:listActive'),
  getCustomFormByCode: (code: string) => ipcRenderer.invoke('forms:getByCode', code),
  listDirections: (includeInactive?: boolean) => ipcRenderer.invoke('directions:list', includeInactive),
  saveDirection: (data: any) => ipcRenderer.invoke('directions:save', data),
  deleteDirection: (id: number) => ipcRenderer.invoke('directions:delete', id),
  listContracts: (filters?: any) => ipcRenderer.invoke('contracts:list', filters),
  saveContract: (data: any) => ipcRenderer.invoke('contracts:save', data),
  deleteContract: (id: number) => ipcRenderer.invoke('contracts:delete', id),
  listPriceTypes: () => ipcRenderer.invoke('priceTypes:list'),
  savePriceType: (data: any) => ipcRenderer.invoke('priceTypes:save', data),
  deletePriceType: (id: number) => ipcRenderer.invoke('priceTypes:delete', id),
  listItemPrices: (priceTypeId?: number) => ipcRenderer.invoke('itemPrices:list', priceTypeId),
  setItemPrice: (itemId: number, priceTypeId: number, price: number) => ipcRenderer.invoke('itemPrices:set', itemId, priceTypeId, price),
  listSalesOrders: (filters?: any) => ipcRenderer.invoke('sales:list', filters),
  getSalesOrder: (id: number) => ipcRenderer.invoke('sales:get', id),
  saveSalesOrder: (data: any) => ipcRenderer.invoke('sales:save', data),
  deleteSalesOrder: (id: number) => ipcRenderer.invoke('sales:delete', id),

  automationMeta: () => ipcRenderer.invoke('automation:meta'),
  listAutomationRules: () => ipcRenderer.invoke('automation:listRules'),
  saveAutomationRule: (data: any) => ipcRenderer.invoke('automation:saveRule', data),
  deleteAutomationRule: (id: number) => ipcRenderer.invoke('automation:deleteRule', id),
  listAutomationLog: (limit?: number) => ipcRenderer.invoke('automation:listLog', limit),
  runScheduledAutomations: () => ipcRenderer.invoke('automation:runScheduled'),
  automationSchedulerStatus: () => ipcRenderer.invoke('automation:schedulerStatus'),
  setAutomationInterval: (minutes: number) => ipcRenderer.invoke('automation:setInterval', minutes),
  listAppNotifications: (limit?: number) => ipcRenderer.invoke('automation:listNotifications', limit),
  markAppNotificationsRead: () => ipcRenderer.invoke('automation:markNotificationsRead'),
  clearAppNotificationsDb: () => ipcRenderer.invoke('automation:clearNotifications'),

  listParties: (filters?: any) => ipcRenderer.invoke('parties:list', filters),
  getParty: (id: number) => ipcRenderer.invoke('parties:get', id),
  saveParty: (data: any) => ipcRenderer.invoke('parties:save', data),
  deleteParty: (id: number) => ipcRenderer.invoke('parties:delete', id),
  seedParties: () => ipcRenderer.invoke('parties:seed'),

  listCustomForms: () => ipcRenderer.invoke('config:listCustomForms'),
  saveCustomForm: (data: any) => ipcRenderer.invoke('config:saveCustomForm', data),
  deleteCustomForm: (id: number) => ipcRenderer.invoke('config:deleteCustomForm', id),
  listCustomFormRows: (formId: number) => ipcRenderer.invoke('config:listCustomFormRows', formId),
  saveCustomFormRow: (data: any) => ipcRenderer.invoke('config:saveCustomFormRow', data),
  deleteCustomFormRow: (id: number) => ipcRenderer.invoke('config:deleteCustomFormRow', id),

  assetsMeta: () => ipcRenderer.invoke('assets:meta'),
  summarizeAssets: () => ipcRenderer.invoke('assets:summarize'),
  listAssets: (filters?: any) => ipcRenderer.invoke('assets:list', filters),
  getAsset: (id: number) => ipcRenderer.invoke('assets:get', id),
  saveAsset: (data: any) => ipcRenderer.invoke('assets:save', data),
  moveAsset: (id: number, data: any) => ipcRenderer.invoke('assets:move', id, data),
  deleteAsset: (id: number) => ipcRenderer.invoke('assets:delete', id),
  saveAssetMaintenance: (data: any) => ipcRenderer.invoke('assets:saveMaintenance', data),
  deleteAssetMaintenance: (id: number) => ipcRenderer.invoke('assets:deleteMaintenance', id),
});