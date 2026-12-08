import fs from 'fs';
import os from 'os';
import path from 'path';
import { pathToFileURL } from 'url';
import { app, dialog, net } from 'electron';
import extractZip from 'extract-zip';
import * as eventBus from './eventBus';
import { getDb } from './db';
import * as registry from './registry';
import { openMepUiWindow } from './pluginWindow';

export type PluginUiContribution = {
  id: string;
  title: string;
  /** Optional localized titles, e.g. `{ "ru": "Чат - Агент", "en": "Chat-Agent" }`. */
  title_i18n?: Record<string, string>;
  entry: string;
};

export type PluginManifest = {
  id: string;
  name: string;
  /** Optional localized product name for nav / settings. */
  name_i18n?: Record<string, string>;
  version?: string;
  description?: string;
  author?: string;
  /** GitHub repo URL or `owner/repo` — README and release updates. */
  repository?: string;
  minAppVersion?: string;
  enabled?: boolean;
  permissions?: string[];
  contributes?: {
    commands?: Array<{ id: string; label: string; event?: string }>;
    reports?: Array<{ id: string; label: string }>;
    automations?: Array<{ id: string; label: string; trigger?: string }>;
    ui?: PluginUiContribution[];
    placement?: string[];
  };
};

function hostLocale(): 'ru' | 'en' {
  try {
    const db = getDb();
    const raw = String(
      (db.prepare('SELECT value FROM schema_meta WHERE key = ?').get('setting:ui.locale') as any)?.value
      ?? (db.prepare('SELECT value FROM schema_meta WHERE key = ?').get('setting:locale') as any)?.value
      ?? 'ru',
    );
    return raw.toLowerCase().startsWith('en') ? 'en' : 'ru';
  } catch {
    return 'ru';
  }
}

function pickI18n(map: Record<string, string> | undefined, fallback: string, locale = hostLocale()) {
  if (map && typeof map === 'object') {
    const hit = map[locale] || map.en || map.ru;
    if (hit != null && String(hit).trim()) return String(hit).trim();
  }
  return fallback;
}

export type LoadedPlugin = {
  manifest: PluginManifest;
  dir: string;
  enabled: boolean;
  source: 'builtin' | 'folder' | 'mep';
  hasUi: boolean;
};

const loaded: LoadedPlugin[] = [];
const commandHandlers = new Map<string, () => any>();

function pluginsRoot() {
  try {
    const session = registry.getSession();
    const orgId = session?.organization?.id;
    if (orgId) {
      const dir = path.join(app.getPath('userData'), 'plugins', `org-${orgId}`);
      fs.mkdirSync(dir, { recursive: true });
      return dir;
    }
  } catch { /* ignore */ }
  const dir = path.join(app.getPath('userData'), 'plugins', 'global');
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

function readMeta(key: string, fallback = '') {
  try {
    return String((getDb().prepare('SELECT value FROM schema_meta WHERE key = ?').get(key) as any)?.value ?? fallback);
  } catch {
    return fallback;
  }
}

function writeMeta(key: string, value: string) {
  getDb().prepare(`
    INSERT INTO schema_meta (key, value) VALUES (?, ?)
    ON CONFLICT(key) DO UPDATE SET value = excluded.value
  `).run(key, value);
}

function disabledSet(): Set<string> {
  try {
    const raw = readMeta('setting:plugins.disabled', '[]');
    const arr = JSON.parse(raw);
    return new Set(Array.isArray(arr) ? arr.map(String) : []);
  } catch {
    return new Set();
  }
}

function appVersion() {
  try {
    return String(require('../../package.json').version || '0.0.0');
  } catch {
    return '0.0.0';
  }
}

function cmpSemver(a: string, b: string) {
  const pa = String(a || '0').split('.').map((x) => Number(x) || 0);
  const pb = String(b || '0').split('.').map((x) => Number(x) || 0);
  const n = Math.max(pa.length, pb.length);
  for (let i = 0; i < n; i += 1) {
    const da = pa[i] || 0;
    const db = pb[i] || 0;
    if (da > db) return 1;
    if (da < db) return -1;
  }
  return 0;
}

function sanitizePluginId(id: string) {
  const s = String(id || '').trim();
  if (!/^[a-z][a-z0-9._-]{1,63}$/i.test(s)) {
    throw new Error('Некорректный id обработки');
  }
  return s;
}

function normalizeManifest(raw: any): PluginManifest {
  if (!raw || typeof raw !== 'object') throw new Error('Пустой plugin.json');
  const id = sanitizePluginId(raw.id);
  const name = String(raw.name || '').trim();
  if (!name) throw new Error('В plugin.json нет name');
  const nameI18n = normalizeI18nMap(raw.name_i18n || raw.nameI18n);
  const ui = Array.isArray(raw.contributes?.ui)
    ? raw.contributes.ui
      .map((u: any) => ({
        id: String(u?.id || 'main').trim() || 'main',
        title: String(u?.title || name).trim() || name,
        title_i18n: normalizeI18nMap(u?.title_i18n || u?.titleI18n),
        entry: String(u?.entry || 'ui/index.html').replace(/\\/g, '/'),
      }))
      .filter((u: PluginUiContribution) => u.entry && !u.entry.includes('..'))
    : undefined;
  const repository = normalizeRepository(raw.repository);
  return {
    id,
    name,
    name_i18n: nameI18n,
    version: raw.version ? String(raw.version) : undefined,
    description: raw.description ? String(raw.description) : undefined,
    author: raw.author ? String(raw.author) : undefined,
    repository: repository || undefined,
    minAppVersion: raw.minAppVersion ? String(raw.minAppVersion) : undefined,
    permissions: Array.isArray(raw.permissions) ? raw.permissions.map(String) : [],
    contributes: {
      commands: Array.isArray(raw.contributes?.commands) ? raw.contributes.commands : undefined,
      reports: Array.isArray(raw.contributes?.reports) ? raw.contributes.reports : undefined,
      automations: Array.isArray(raw.contributes?.automations) ? raw.contributes.automations : undefined,
      ui,
      placement: Array.isArray(raw.contributes?.placement)
        ? raw.contributes.placement.map(String)
        : undefined,
    },
  };
}

function normalizeRepository(raw: unknown): string {
  if (!raw) return '';
  if (typeof raw === 'string') return raw.trim();
  if (typeof raw === 'object' && raw && 'url' in (raw as any)) {
    return String((raw as any).url || '').trim();
  }
  return '';
}

function normalizeI18nMap(raw: unknown): Record<string, string> | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    const key = String(k || '').trim().toLowerCase();
    const val = String(v ?? '').trim();
    if (key && val) out[key] = val;
  }
  return Object.keys(out).length ? out : undefined;
}

export function parseGithubRepo(repository?: string): { owner: string; repo: string; url: string } | null {
  const raw = normalizeRepository(repository);
  if (!raw) return null;
  const fromUrl = raw.match(/github\.com[/:]([^/\s]+)\/([^/\s#?]+)/i);
  const fromShort = !fromUrl && raw.match(/^([^/\s]+)\/([^/\s#?]+)$/);
  const m = fromUrl || fromShort;
  if (!m) return null;
  const owner = m[1];
  const repo = m[2].replace(/\.git$/i, '');
  if (!owner || !repo) return null;
  return { owner, repo, url: `https://github.com/${owner}/${repo}` };
}

async function githubFetch(url: string, accept?: string) {
  const res = await net.fetch(url, {
    method: 'GET',
    headers: {
      Accept: accept || 'application/vnd.github+json',
      'User-Agent': 'Metrika-MEP',
      'X-GitHub-Api-Version': '2022-11-28',
    },
  });
  return res;
}

function detectSource(dir: string, manifest: PluginManifest): 'folder' | 'mep' {
  if (manifest.contributes?.ui?.length) return 'mep';
  if (fs.existsSync(path.join(dir, '.mep-origin'))) return 'mep';
  return 'folder';
}

function rmrf(target: string) {
  fs.rmSync(target, { recursive: true, force: true });
}

function copyDir(src: string, dest: string) {
  fs.mkdirSync(dest, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const from = path.join(src, entry.name);
    const to = path.join(dest, entry.name);
    if (entry.isDirectory()) copyDir(from, to);
    else fs.copyFileSync(from, to);
  }
}

export function listPlugins(): LoadedPlugin[] {
  return loaded.map((p) => ({
    ...p,
    manifest: {
      ...p.manifest,
      contributes: p.manifest.contributes ? { ...p.manifest.contributes } : undefined,
      permissions: p.manifest.permissions ? [...p.manifest.permissions] : undefined,
    },
  }));
}

export function listPluginCommands() {
  return loaded
    .filter((p) => p.enabled)
    .flatMap((p) => (p.manifest.contributes?.commands || []).map((c) => ({
      ...c,
      plugin_id: p.manifest.id,
      plugin_name: p.manifest.name,
    })));
}

export function listPluginUiEntries() {
  const locale = hostLocale();
  return loaded
    .filter((p) => p.enabled && p.hasUi)
    .flatMap((p) => (p.manifest.contributes?.ui || []).map((u) => {
      const fallbackTitle = u.title || p.manifest.name;
      return {
        plugin_id: p.manifest.id,
        plugin_name: pickI18n(p.manifest.name_i18n, p.manifest.name, locale),
        plugin_name_i18n: p.manifest.name_i18n || null,
        ui_id: u.id,
        title: pickI18n(u.title_i18n || p.manifest.name_i18n, fallbackTitle, locale),
        title_i18n: u.title_i18n || p.manifest.name_i18n || null,
        placement: p.manifest.contributes?.placement || [],
        permissions: p.manifest.permissions || [],
      };
    }));
}

export function getLoadedPlugin(pluginId: string) {
  return loaded.find((p) => p.manifest.id === String(pluginId)) || null;
}

export function reloadPlugins() {
  loaded.length = 0;
  commandHandlers.clear();
  const root = pluginsRoot();
  const disabled = disabledSet();
  let entries: string[] = [];
  try {
    entries = fs.readdirSync(root, { withFileTypes: true })
      .filter((d) => d.isDirectory())
      .map((d) => d.name);
  } catch {
    entries = [];
  }

  const builtin: PluginManifest = {
    id: 'metrika.builtin.sample',
    name: 'Встроенный пример шины',
    version: appVersion(),
    permissions: [],
    contributes: {
      commands: [
        { id: 'builtin.ping', label: 'Шина: ping', event: 'plugin.ping' },
        { id: 'builtin.stock.summary', label: 'Сводка остатков (событие)', event: 'plugin.stock.summary' },
      ],
      reports: [{ id: 'builtin.recent_events', label: 'Недавние события шины' }],
    },
  };
  loaded.push({
    manifest: builtin,
    dir: root,
    enabled: !disabled.has(builtin.id),
    source: 'builtin',
    hasUi: false,
  });
  commandHandlers.set('builtin.ping', () => {
    void eventBus.emit('plugin.ping', { at: new Date().toISOString() });
    return { ok: true, event: 'plugin.ping' };
  });
  commandHandlers.set('builtin.stock.summary', () => {
    const db = getDb();
    const row = db.prepare(`
      SELECT COUNT(DISTINCT item_id) AS items, COALESCE(SUM(quantity), 0) AS qty
      FROM inventory WHERE quantity != 0
    `).get() as any;
    void eventBus.emit('plugin.stock.summary', row);
    return { ok: true, ...row };
  });

  for (const name of entries) {
    const dir = path.join(root, name);
    const manifestPath = path.join(dir, 'plugin.json');
    if (!fs.existsSync(manifestPath)) continue;
    try {
      const manifest = normalizeManifest(JSON.parse(fs.readFileSync(manifestPath, 'utf8')));
      const enabled = !disabled.has(manifest.id);
      const source = detectSource(dir, manifest);
      const hasUi = Boolean(manifest.contributes?.ui?.length);
      loaded.push({ manifest, dir, enabled, source, hasUi });
      for (const cmd of manifest.contributes?.commands || []) {
        if (!cmd.id) continue;
        commandHandlers.set(cmd.id, () => {
          if (cmd.event) void eventBus.emit(cmd.event, { plugin_id: manifest.id, command: cmd.id });
          if (source === 'folder') {
            const mainJs = path.join(dir, 'main.js');
            if (fs.existsSync(mainJs)) {
              try {
                // Legacy folder plugins only
                // eslint-disable-next-line @typescript-eslint/no-var-requires
                const mod = require(mainJs);
                if (typeof mod?.runCommand === 'function') return mod.runCommand(cmd.id, { eventBus, getDb });
              } catch (e) {
                console.warn('[Metrika] plugin main.js failed:', e);
              }
            }
          }
          return { ok: true, plugin_id: manifest.id, command: cmd.id };
        });
      }
    } catch (e) {
      console.warn('[Metrika] bad plugin manifest', name, e);
    }
  }

  writeMeta('setting:plugins.root', root);
  void eventBus.emit('plugins.reloaded', { count: loaded.length, root });
  return listPlugins();
}

export function setPluginEnabled(pluginId: string, enabled: boolean) {
  const id = String(pluginId || '');
  const set = disabledSet();
  if (enabled) set.delete(id);
  else set.add(id);
  writeMeta('setting:plugins.disabled', JSON.stringify([...set]));
  return reloadPlugins();
}

export function runPluginCommand(commandId: string) {
  const fn = commandHandlers.get(String(commandId || ''));
  if (!fn) throw new Error('Команда плагина не найдена');
  return fn();
}

export function getPluginsRoot() {
  return pluginsRoot();
}

export function ensurePluginsLoaded() {
  if (!loaded.length) reloadPlugins();
  return listPlugins();
}

export async function installFromFile(filePath?: string) {
  registry.requireSession();
  registry.requirePerm('settings');

  let selected = String(filePath || '').trim();
  if (!selected) {
    const pick = await dialog.showOpenDialog({
      properties: ['openFile'],
      filters: [{ name: 'Metrika external processing', extensions: ['mep', 'zip'] }],
    });
    if (pick.canceled || !pick.filePaths?.[0]) return { ok: false, canceled: true };
    selected = pick.filePaths[0];
  }
  if (!fs.existsSync(selected)) throw new Error('Файл не найден');

  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'metrika-mep-'));
  try {
    await extractZip(selected, { dir: tmp });
    const manifestPath = path.join(tmp, 'plugin.json');
    if (!fs.existsSync(manifestPath)) {
      const nested = fs.readdirSync(tmp, { withFileTypes: true }).find((d) => d.isDirectory());
      if (nested) {
        const nestedManifest = path.join(tmp, nested.name, 'plugin.json');
        if (fs.existsSync(nestedManifest)) {
          const nestedDir = path.join(tmp, nested.name);
          const staging = path.join(tmp, '__flat__');
          copyDir(nestedDir, staging);
          for (const name of fs.readdirSync(tmp)) {
            if (name === '__flat__') continue;
            rmrf(path.join(tmp, name));
          }
          for (const name of fs.readdirSync(staging)) {
            fs.renameSync(path.join(staging, name), path.join(tmp, name));
          }
          rmrf(staging);
        }
      }
    }
    if (!fs.existsSync(path.join(tmp, 'plugin.json'))) {
      throw new Error('В архиве нет plugin.json');
    }

    const manifest = normalizeManifest(JSON.parse(fs.readFileSync(path.join(tmp, 'plugin.json'), 'utf8')));
    if (manifest.minAppVersion && cmpSemver(appVersion(), manifest.minAppVersion) < 0) {
      throw new Error(`Нужна Metrika ${manifest.minAppVersion}+ (сейчас ${appVersion()})`);
    }
    const ui = manifest.contributes?.ui || [];
    if (!ui.length) throw new Error('Обработка .mep должна содержать contributes.ui');
    for (const u of ui) {
      const entryAbs = path.join(tmp, u.entry);
      if (!fs.existsSync(entryAbs)) throw new Error(`Нет файла формы: ${u.entry}`);
    }

    const root = pluginsRoot();
    const dest = path.join(root, manifest.id);
    if (fs.existsSync(dest)) rmrf(dest);
    copyDir(tmp, dest);
    fs.writeFileSync(path.join(dest, '.mep-origin'), JSON.stringify({
      installed_at: new Date().toISOString(),
      from: path.basename(selected),
    }, null, 2), 'utf8');

    reloadPlugins();
    registry.logAudit('mep.install', {
      entity: 'plugin',
      entityId: manifest.id,
      detail: `${manifest.name} ${manifest.version || ''} ← ${path.basename(selected)}`.trim(),
    });
    return { ok: true, plugin: getLoadedPlugin(manifest.id) };
  } finally {
    try { rmrf(tmp); } catch { /* ignore */ }
  }
}

export function uninstallPlugin(pluginId: string) {
  registry.requireSession();
  registry.requirePerm('settings');
  const id = sanitizePluginId(pluginId);
  if (id === 'metrika.builtin.sample') throw new Error('Встроенный пример нельзя удалить');
  const root = pluginsRoot();
  const dest = path.join(root, id);
  if (!fs.existsSync(dest)) throw new Error('Обработка не установлена');
  rmrf(dest);
  const set = disabledSet();
  set.delete(id);
  writeMeta('setting:plugins.disabled', JSON.stringify([...set]));
  reloadPlugins();
  registry.logAudit('mep.uninstall', { entity: 'plugin', entityId: id });
  return { ok: true };
}

export function resolvePluginUi(pluginId: string, uiId?: string) {
  ensurePluginsLoaded();
  const plugin = getLoadedPlugin(String(pluginId));
  if (!plugin) throw new Error('Обработка не найдена');
  if (!plugin.enabled) throw new Error('Обработка отключена');
  const uiList = plugin.manifest.contributes?.ui || [];
  if (!uiList.length) throw new Error('У обработки нет UI-формы');
  const ui = uiList.find((u) => u.id === String(uiId || uiList[0].id)) || uiList[0];
  const entryHtml = path.join(plugin.dir, ui.entry);
  if (!fs.existsSync(entryHtml)) throw new Error(`Не найден UI формы: ${ui.entry}`);
  return { plugin, ui, entryHtml };
}

export function getPluginUiEntry(pluginId: string, uiId?: string) {
  registry.requireSession();
  const { plugin, ui, entryHtml } = resolvePluginUi(pluginId, uiId);
  const preloadPath = path.join(__dirname, 'pluginPreload.js');
  const base = pathToFileURL(entryHtml).href;
  const hash = `plugin=${encodeURIComponent(plugin.manifest.id)}&ui=${encodeURIComponent(ui.id)}&presentation=tab`;
  const locale = hostLocale();
  return {
    plugin_id: plugin.manifest.id,
    ui_id: ui.id,
    title: pickI18n(ui.title_i18n, ui.title || plugin.manifest.name, locale),
    entry: ui.entry,
    fileUrl: `${base}#${hash}`,
    preloadPath,
  };
}

export function openPluginUi(pluginId: string, uiId?: string) {
  registry.requireSession();
  const { plugin, ui, entryHtml } = resolvePluginUi(pluginId, uiId);
  const ver = plugin.manifest.version ? ` ${plugin.manifest.version}` : '';
  const locale = hostLocale();
  const baseTitle = pickI18n(ui.title_i18n, ui.title || plugin.manifest.name || pluginId, locale);
  return openMepUiWindow({
    pluginId: plugin.manifest.id,
    uiId: ui.id,
    title: `${baseTitle}${ver}`,
    entryHtml,
    pluginDir: plugin.dir,
  });
}

export async function fetchPluginReadme(pluginId: string, locale?: string) {
  registry.requireSession();
  registry.requirePerm('settings');
  ensurePluginsLoaded();
  const plugin = getLoadedPlugin(String(pluginId));
  if (!plugin) throw new Error('Обработка не найдена');
  const gh = parseGithubRepo(plugin.manifest.repository);
  if (!gh) throw new Error('В plugin.json нет repository (GitHub)');

  const preferRu = String(locale || '').toLowerCase().startsWith('ru');
  const candidates = preferRu
    ? ['README.ru.md', 'README.md', 'Readme.md']
    : ['README.md', 'README.ru.md', 'Readme.md'];

  let lastStatus = 0;
  for (const file of candidates) {
    const rawUrl = `https://raw.githubusercontent.com/${gh.owner}/${gh.repo}/HEAD/${file}`;
    const res = await githubFetch(rawUrl, 'text/plain');
    lastStatus = res.status;
    if (!res.ok) continue;
    const markdown = await res.text();
    if (!String(markdown || '').trim()) continue;
    return {
      ok: true,
      plugin_id: plugin.manifest.id,
      name: plugin.manifest.name,
      repository: gh.url,
      file,
      markdown,
    };
  }
  throw new Error(lastStatus === 404
    ? 'README.md в репозитории не найден'
    : `Не удалось загрузить README (${lastStatus || 'сеть'})`);
}

export async function checkPluginUpdate(pluginId: string) {
  registry.requireSession();
  registry.requirePerm('settings');
  ensurePluginsLoaded();
  const plugin = getLoadedPlugin(String(pluginId));
  if (!plugin) throw new Error('Обработка не найдена');
  const gh = parseGithubRepo(plugin.manifest.repository);
  if (!gh) throw new Error('В plugin.json нет repository (GitHub)');

  const apiUrl = `https://api.github.com/repos/${gh.owner}/${gh.repo}/releases/latest`;
  const res = await githubFetch(apiUrl);
  if (res.status === 404) {
    return {
      ok: true,
      plugin_id: plugin.manifest.id,
      currentVersion: plugin.manifest.version || '0.0.0',
      phase: 'not-available' as const,
      repository: gh.url,
      message: 'Релизов пока нет',
    };
  }
  if (!res.ok) {
    throw new Error(`GitHub Releases: HTTP ${res.status}`);
  }
  const data = await res.json() as any;
  const tag = String(data?.tag_name || data?.name || '').trim();
  const remoteVersion = tag.replace(/^v/i, '');
  const assets = Array.isArray(data?.assets) ? data.assets : [];
  const mepAsset = assets.find((a: any) => /\.mep$/i.test(String(a?.name || '')))
    || assets.find((a: any) => /\.zip$/i.test(String(a?.name || '')));
  const current = plugin.manifest.version || '0.0.0';
  const newer = remoteVersion && cmpSemver(remoteVersion, current) > 0;
  return {
    ok: true,
    plugin_id: plugin.manifest.id,
    name: plugin.manifest.name,
    repository: gh.url,
    currentVersion: current,
    remoteVersion: remoteVersion || null,
    releaseUrl: data?.html_url ? String(data.html_url) : `${gh.url}/releases`,
    releaseNotes: data?.body != null ? String(data.body) : '',
    assetName: mepAsset?.name ? String(mepAsset.name) : null,
    assetUrl: mepAsset?.browser_download_url ? String(mepAsset.browser_download_url) : null,
    phase: newer ? 'available' as const : 'not-available' as const,
    checkedAt: new Date().toISOString(),
  };
}

export async function installPluginUpdate(pluginId: string) {
  registry.requireSession();
  registry.requirePerm('settings');
  const status = await checkPluginUpdate(pluginId);
  if (status.phase !== 'available' || !status.assetUrl) {
    throw new Error(status.assetUrl
      ? 'Обновление не требуется'
      : 'В релизе нет файла .mep');
  }
  const tmp = path.join(os.tmpdir(), `metrika-mep-update-${pluginId}-${Date.now()}.mep`);
  try {
    const res = await githubFetch(status.assetUrl, 'application/octet-stream');
    if (!res.ok) throw new Error(`Скачивание: HTTP ${res.status}`);
    const buf = Buffer.from(await res.arrayBuffer());
    fs.writeFileSync(tmp, buf);
    const result = await installFromFile(tmp);
    return {
      ...result,
      update: {
        from: status.currentVersion,
        to: status.remoteVersion,
        assetName: status.assetName,
      },
    };
  } finally {
    try { fs.unlinkSync(tmp); } catch { /* ignore */ }
  }
}
