import { useEffect, useState } from 'react';
import { useI18n } from '../i18n';
import { notifyCurrencyChanged } from '../currency';
import PrintFormBuilder from './PrintFormBuilder';
import SettingsAppearanceSection from './settings/SettingsAppearanceSection';
import SettingsScannerSection from './settings/SettingsScannerSection';
import SettingsPrintSection from './settings/SettingsPrintSection';
import SettingsDocSeriesSection from './settings/SettingsDocSeriesSection';
import SettingsSkuSection from './settings/SettingsSkuSection';
import SettingsCustomFieldsSection from './settings/SettingsCustomFieldsSection';
import SettingsWorkspaceSection from './settings/SettingsWorkspaceSection';
import SettingsCurrencySection from './settings/SettingsCurrencySection';
import SettingsAutomationSection from './settings/SettingsAutomationSection';
import SettingsIntegrationsSection from './settings/SettingsIntegrationsSection';
import SettingsBackupSection from './settings/SettingsBackupSection';
import SettingsUpdatesSection from './settings/SettingsUpdatesSection';

type Props = { theme: string; onTheme: (theme: string) => void; onNotice: (message: string) => void; onReload: () => void };

const THEMES: { id: string; labelKey: string; groupKey: string }[] = [
  { id: 'light', labelKey: 'themeLight', groupKey: 'themeGroupBase' },
  { id: 'dark', labelKey: 'themeDark', groupKey: 'themeGroupBase' },
  { id: 'oled', labelKey: 'themeOled', groupKey: 'themeGroupExtra' },
  { id: 'aurora', labelKey: 'themeAurora', groupKey: 'themeGroupExtra' },
  { id: '1c-light', labelKey: 'theme1cLight', groupKey: 'themeGroup1c' },
  { id: '1c-dark', labelKey: 'theme1cDark', groupKey: 'themeGroup1c' },
];

const ALLOWED_THEMES = new Set(THEMES.map((t) => t.id));

const DEFAULT_PRINT = {
  barcodeType: 'code128',
  labelWidthMm: 60,
  labelHeightMm: 40,
  showName: true,
  showSku: true,
  showUnit: true,
  showPrice: true,
  copies: 1,
  docsAct: true,
  docsWaybill: true,
  docsReceipt: true,
  docsWorkOrder: true,
};

type PrintSettings = typeof DEFAULT_PRINT;

const SECTIONS = [
  { id: 'appearance', labelKey: 'appearance', hintRu: 'Тема и язык', hintEn: 'Theme and language' },
  { id: 'scanner', labelKey: 'scannerSection', hintRu: 'Порт и поведение', hintEn: 'Port and behavior' },
  { id: 'print', labelKey: 'printForms', hintRu: 'Этикетки и документы', hintEn: 'Labels and documents' },
  { id: 'printBuilder', labelKey: 'printBuilder', hintRu: 'ГОСТ и свои шаблоны', hintEn: 'GOST and custom templates' },
  { id: 'docSeries', labelKey: 'docSeries', hintRu: 'Серии, сброс, подписи статусов', hintEn: 'Series, reset, status labels' },
  { id: 'sku', labelKey: 'skuRules', hintRu: 'Правила генерации', hintEn: 'Generation rules' },
  { id: 'customFields', labelKey: 'customFields', hintRu: 'Доп. поля объектов ERP', hintEn: 'ERP object custom fields' },
  { id: 'workspace', labelKey: 'workspace', hintRu: 'Списки и фильтры', hintEn: 'Lists and filters' },
  { id: 'currency', labelKey: 'currencyStock', hintRu: 'Валюта, макс. остатки, сроки', hintEn: 'Currency, caps, expiry' },
  { id: 'automation', labelKey: 'automation', hintRu: 'Правила если → то', hintEn: 'If → then rules' },
  { id: 'integrations', labelKey: 'integrations', hintRu: 'MIAPI REST и входящие webhooks', hintEn: 'MIAPI REST and inbound webhooks' },
  { id: 'backup', labelKey: 'backup', hintRu: 'Экспорт и импорт БД', hintEn: 'Export and import DB' },
  { id: 'updates', labelKey: 'updates', hintRu: 'Версия и GitHub Releases', hintEn: 'Version and GitHub Releases' },
];

type SeriesRow = {
  doc_type: string;
  label: string;
  prefix: string;
  pad: number;
  period: string;
  include_period: number | boolean;
  last_seq?: number;
  preview?: string;
};

export default function SettingsPage({ theme, onTheme, onNotice, onReload }: Props) {
  const { locale, setLocale, t } = useI18n();
  const [section, setSection] = useState('appearance');
  const [baudRate, setBaudRate] = useState('9600');
  const [scannerSound, setScannerSound] = useState('on');
  const [autoConnect, setAutoConnect] = useState('on');
  const [scannerProfileId, setScannerProfileId] = useState('generic-cr');
  const [scannerDelimiter, setScannerDelimiter] = useState('\\r');
  const [scannerDebounceMs, setScannerDebounceMs] = useState('300');
  const [scannerDataBits, setScannerDataBits] = useState('8');
  const [scannerPrefixStrip, setScannerPrefixStrip] = useState('');
  const [scannerSuffixStrip, setScannerSuffixStrip] = useState('');
  const [scannerProfiles, setScannerProfiles] = useState<any[]>([]);
  const [scannerPort, setScannerPort] = useState('');
  const [skuPad, setSkuPad] = useState('4');
  const [skuSeparator, setSkuSeparator] = useState('-');
  const [skuUseCategory, setSkuUseCategory] = useState('on');
  const [pageSize, setPageSize] = useState('50');
  const [compactFilters, setCompactFilters] = useState('on');
  const [print, setPrint] = useState<PrintSettings>(DEFAULT_PRINT);
  const [backupKeep, setBackupKeep] = useState('30');
  const [backupInterval, setBackupInterval] = useState('6');
  const [autoBackups, setAutoBackups] = useState<{ dir: string; items: any[] }>({ dir: '', items: [] });
  const [diagnose, setDiagnose] = useState<any | null>(null);
  const [diagnoseBusy, setDiagnoseBusy] = useState(false);
  const [updateStatus, setUpdateStatus] = useState<any | null>(null);
  const [updateBusy, setUpdateBusy] = useState(false);
  const [updateAutoCheck, setUpdateAutoCheck] = useState('on');
  const [series, setSeries] = useState<SeriesRow[]>([]);
  const [seriesBusy, setSeriesBusy] = useState(false);
  const [currencyCode, setCurrencyCode] = useState('RUB');
  const [currencySymbol, setCurrencySymbol] = useState('₽');
  const [warnOverMax, setWarnOverMax] = useState('on');
  const [expiryWarnDays, setExpiryWarnDays] = useState('30');
  const [reserveStaleDays, setReserveStaleDays] = useState('7');
  const [reserveAutoRelease, setReserveAutoRelease] = useState('off');
  const [statusDraft, setStatusDraft] = useState('Черновик');
  const [statusPosted, setStatusPosted] = useState('Проведён');
  const [statusCancelled, setStatusCancelled] = useState('Отменён');
  const [statusBusy, setStatusBusy] = useState(false);
  const [workflowExtras, setWorkflowExtras] = useState<Array<{ code: string; label: string; maps_to: string }>>([]);
  const [wfDraft, setWfDraft] = useState({ code: '', label: '', maps_to: 'draft' });
  const [customFields, setCustomFields] = useState<any[]>([]);
  const [cfEntity, setCfEntity] = useState<'item' | 'counterparty' | 'employee' | 'document'>('item');
  const [cfBusy, setCfBusy] = useState(false);
  const emptyCfForm = {
    id: 0,
    label: '',
    field_key: '',
    field_type: 'text',
    required: false,
    options_text: '',
    formula: '',
    sort_order: '0',
  };
  const [cfForm, setCfForm] = useState({ ...emptyCfForm });
  const [autoRules, setAutoRules] = useState<any[]>([]);
  const [autoLog, setAutoLog] = useState<any[]>([]);
  const [autoMeta, setAutoMeta] = useState<{ triggers: any[]; actions: any[] }>({ triggers: [], actions: [] });
  const [autoScheduler, setAutoScheduler] = useState<{
    running?: boolean; interval_minutes?: number; last_run_at?: string | null; last_fired?: number;
  }>({});
  const emptyAutoForm = {
    id: 0, name: '', trigger_type: 'stock_below_min', action_type: 'notify',
    enabled: true, cooldown_minutes: 120, message: '', webhook_url: '', webhook_secret: '',
  };
  const [autoForm, setAutoForm] = useState({ ...emptyAutoForm });
  const [autoIntervalDraft, setAutoIntervalDraft] = useState(15);
  const [miapiStatus, setMiapiStatus] = useState<any>(null);
  const [miapiPort, setMiapiPortDraft] = useState('47832');
  const [miapiSecret, setMiapiSecret] = useState('');
  const [miapiTokens, setMiapiTokens] = useState<any[]>([]);
  const [miapiTokenLabel, setMiapiTokenLabel] = useState('');
  const [miapiIssued, setMiapiIssued] = useState<string | null>(null);
  const [miapiBusy, setMiapiBusy] = useState(false);

  async function loadAutomation() {
    try {
      const [meta, rules, log, sched] = await Promise.all([
        (window as any).api.automationMeta(),
        (window as any).api.listAutomationRules(),
        (window as any).api.listAutomationLog(40),
        (window as any).api.automationSchedulerStatus?.() ?? Promise.resolve(null),
      ]);
      setAutoMeta(meta || { triggers: [], actions: [] });
      setAutoRules(rules || []);
      setAutoLog(log || []);
      if (sched) {
        setAutoScheduler(sched);
        setAutoIntervalDraft(Number(sched.interval_minutes) || 15);
      }
    } catch (e: any) {
      onNotice(e?.message || (locale === 'ru' ? 'Не удалось загрузить правила' : 'Could not load rules'));
    }
  }

  async function refreshAutoBackups() {
    try {
      const list = await (window as any).api.listAutoBackups();
      setAutoBackups({ dir: list?.dir || '', items: list?.items || [] });
    } catch {
      setAutoBackups({ dir: '', items: [] });
    }
  }

  async function loadSeries() {
    try {
      const rows = await (window as any).api.listDocumentSeries();
      setSeries(Array.isArray(rows) ? rows : []);
    } catch (e: any) {
      onNotice(e?.message || (locale === 'ru' ? 'Не удалось загрузить серии' : 'Could not load series'));
      setSeries([]);
    }
  }

  async function loadCustomFields(entity = cfEntity) {
    try {
      setCustomFields((await (window as any).api.listCustomFields?.({ includeArchived: false, entity })) || []);
    } catch (e: any) {
      onNotice(e?.message || (locale === 'ru' ? 'Не удалось загрузить доп. поля' : 'Could not load custom fields'));
      setCustomFields([]);
    }
  }

  async function loadMiapi() {
    try {
      const [st, tokens] = await Promise.all([
        (window as any).api.miapiStatus?.(),
        (window as any).api.miapiListTokens?.(),
      ]);
      setMiapiStatus(st);
      if (st?.port) setMiapiPortDraft(String(st.port));
      setMiapiTokens(tokens || []);
    } catch (e: any) {
      onNotice(e?.message || (locale === 'ru' ? 'Не удалось загрузить MIAPI' : 'Could not load MIAPI'));
    }
  }

  useEffect(() => {
    try {
      const want = sessionStorage.getItem('metrika.settings.section');
      if (want && SECTIONS.some((s) => s.id === want)) {
        setSection(want);
        sessionStorage.removeItem('metrika.settings.section');
      }
    } catch {  }
  }, []);

  useEffect(() => {
    if (section === 'docSeries') void loadSeries();
    if (section === 'customFields') void loadCustomFields(cfEntity);
    if (section === 'automation') void loadAutomation();
    if (section === 'integrations') void loadMiapi();
    if (section === 'updates') void loadUpdates();
  }, [section, cfEntity]);

  function updateSeriesRow(docType: string, patch: Partial<SeriesRow>) {
    setSeries((prev) => prev.map((row) => (row.doc_type === docType ? { ...row, ...patch, preview: undefined } : row)));
  }

  function livePreview(row: SeriesRow) {
    const pad = Math.min(8, Math.max(2, Number(row.pad) || 4));
    const prefix = String(row.prefix || 'DOC').toUpperCase().replace(/[^A-Z0-9\-]/g, '').slice(0, 12) || 'DOC';
    const seq = String((Number(row.last_seq) || 0) + 1).padStart(pad, '0');
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const key = row.period === 'year' ? String(y) : row.period === 'month' ? `${y}${m}` : '';
    if (row.include_period && key) return `${prefix}-${key}-${seq}`;
    return `${prefix}-${seq}`;
  }

  async function saveSeries() {
    setSeriesBusy(true);
    try {
      const saved = await (window as any).api.saveDocumentSeries(series.map((row) => ({
        doc_type: row.doc_type,
        label: row.label,
        prefix: row.prefix,
        pad: row.pad,
        period: row.period,
        include_period: Boolean(row.include_period),
      })));
      setSeries(Array.isArray(saved) ? saved : series);
      onNotice(locale === 'ru' ? 'Серии нумерации сохранены' : 'Document series saved');
    } catch (e: any) {
      onNotice(e?.message || (locale === 'ru' ? 'Не удалось сохранить серии' : 'Could not save series'));
    } finally {
      setSeriesBusy(false);
    }
  }

  async function resetSeries(docType: string) {
    const label = series.find((r) => r.doc_type === docType)?.label || docType;
    if (!window.confirm(locale === 'ru'
      ? `Сбросить счётчик серии «${label}»? Следующий номер начнётся с 1.`
      : `Reset counter for “${label}”? Next number will start from 1.`)) return;
    setSeriesBusy(true);
    try {
      const result = await (window as any).api.resetDocumentSeries(docType);
      await loadSeries();
      onNotice(locale === 'ru'
        ? `Счётчик сброшен. Следующий: ${result?.preview || '—'}`
        : `Counter reset. Next: ${result?.preview || '—'}`);
    } catch (e: any) {
      onNotice(e?.message || (locale === 'ru' ? 'Не удалось сбросить' : 'Could not reset'));
    } finally {
      setSeriesBusy(false);
    }
  }

  async function loadUpdates() {
    try {
      const status = await (window as any).api.getUpdateStatus();
      setUpdateStatus(status);
      if (status?.autoCheck != null) setUpdateAutoCheck(status.autoCheck ? 'on' : 'off');
    } catch (e: any) {
      onNotice(e?.message || (locale === 'ru' ? 'Не удалось получить статус обновлений' : 'Could not read update status'));
    }
  }

  useEffect(() => {
    const off = (window as any).api.onUpdateStatus?.((status: any) => setUpdateStatus(status));
    return () => { try { off?.(); } catch { /* ignore */ } };
  }, []);

  useEffect(() => {
    (async () => {
      setBaudRate((await (window as any).api.getSetting('baudRate', '9600')) || '9600');
      setScannerSound((await (window as any).api.getSetting('scannerSound', 'on')) || 'on');
      setAutoConnect((await (window as any).api.getSetting('scannerAutoConnect', 'on')) || 'on');
      setScannerProfileId((await (window as any).api.getSetting('scannerProfileId', 'generic-cr')) || 'generic-cr');
      const delim = (await (window as any).api.getSetting('scannerDelimiter', '\r')) || '\r';
      setScannerDelimiter(delim === '\r\n' ? '\\r\\n' : delim === '\n' ? '\\n' : '\\r');
      setScannerDebounceMs((await (window as any).api.getSetting('scannerDebounceMs', '300')) || '300');
      setScannerDataBits((await (window as any).api.getSetting('scannerDataBits', '8')) || '8');
      setScannerPrefixStrip((await (window as any).api.getSetting('scannerPrefixStrip', '')) || '');
      setScannerSuffixStrip((await (window as any).api.getSetting('scannerSuffixStrip', '')) || '');
      setScannerPort((await (window as any).api.getSetting('scannerPort', '')) || '');
      try {
        setScannerProfiles((await (window as any).api.listScannerProfiles?.()) || []);
      } catch {
        setScannerProfiles([]);
      }
      setSkuPad((await (window as any).api.getSetting('sku.pad', '4')) || '4');
      setSkuSeparator((await (window as any).api.getSetting('sku.separator', '-')) || '-');
      setSkuUseCategory((await (window as any).api.getSetting('sku.useCategoryPrefix', 'on')) || 'on');
      setPageSize((await (window as any).api.getSetting('ui.pageSize', '50')) || '50');
      setCompactFilters((await (window as any).api.getSetting('ui.compactFilters', 'on')) || 'on');
      setBackupKeep((await (window as any).api.getSetting('backup.keep', '30')) || '30');
      setBackupInterval((await (window as any).api.getSetting('backup.intervalHours', '6')) || '6');
      setCurrencyCode((await (window as any).api.getSetting('currency.code', 'RUB')) || 'RUB');
      setCurrencySymbol((await (window as any).api.getSetting('currency.symbol', '₽')) || '₽');
      setWarnOverMax((await (window as any).api.getSetting('stock.warn_over_max', 'on')) || 'on');
      setExpiryWarnDays((await (window as any).api.getSetting('stock.expiry_warn_days', '30')) || '30');
      setReserveStaleDays((await (window as any).api.getSetting('stock.reserve_stale_days', '7')) || '7');
      setReserveAutoRelease((await (window as any).api.getSetting('stock.reserve_auto_release', 'off')) || 'off');
      setUpdateAutoCheck((await (window as any).api.getSetting('update.autoCheck', 'on')) || 'on');
      try {
        const raw = await (window as any).api.getSetting('docs.status_labels', '');
        const parsed = raw ? JSON.parse(raw) : {};
        if (parsed.draft) setStatusDraft(String(parsed.draft));
        if (parsed.posted) setStatusPosted(String(parsed.posted));
        if (parsed.cancelled) setStatusCancelled(String(parsed.cancelled));
      } catch {  }
      try {
        const extras = await (window as any).api.listDocumentWorkflowExtras?.();
        if (Array.isArray(extras)) setWorkflowExtras(extras);
        else {
          const raw = await (window as any).api.getSetting('docs.workflow_extras', '[]');
          setWorkflowExtras(raw ? JSON.parse(raw) : []);
        }
      } catch { setWorkflowExtras([]); }
      try {
        const raw = await (window as any).api.getSetting('print.forms', JSON.stringify(DEFAULT_PRINT));
        setPrint({ ...DEFAULT_PRINT, ...JSON.parse(raw || '{}') });
      } catch {
        setPrint(DEFAULT_PRINT);
      }
      const savedTheme = await (window as any).api.getSetting('theme', 'light');
      if (savedTheme && !ALLOWED_THEMES.has(savedTheme)) {
        onTheme('1c-light');
        await (window as any).api.setSetting('theme', '1c-light');
      }
      await refreshAutoBackups();
    })();
  }, []);

  async function save(key: string, value: string, message: string) {
    await (window as any).api.setSetting(key, value);
    onNotice(message);
  }

  async function saveTheme(value: string) {
    onTheme(value);
    await (window as any).api.setSetting('theme', value);
    onNotice(locale === 'ru' ? 'Тема сохранена' : 'Theme saved');
  }

  async function savePrint(next: PrintSettings) {
    setPrint(next);
    await (window as any).api.setSetting('print.forms', JSON.stringify(next));
    onNotice(locale === 'ru' ? 'Настройки печати сохранены' : 'Print settings saved');
  }

  async function backup() {
    const file = await (window as any).api.createBackup();
    if (file) onNotice(locale === 'ru' ? `Резервная копия создана: ${file}` : `Backup created: ${file}`);
  }

  async function restore() {
    try {
      const safetyCopy = await (window as any).api.restoreBackup();
      if (safetyCopy) { onNotice(locale === 'ru' ? `База восстановлена. Текущая копия: ${safetyCopy}` : `Database restored. Safety copy: ${safetyCopy}`); onReload(); }
    } catch (restoreError: any) {
      onNotice(restoreError?.message || (locale === 'ru' ? 'Не удалось восстановить базу данных' : 'Could not restore database'));
    }
  }

  const groups = [...new Set(THEMES.map((entry) => entry.groupKey))];
  const currentSection = SECTIONS.find((entry) => entry.id === section);

  return <>
    <div className="page-header">
      <div>
        <div className="section-label">{t('settings')}</div>
        <h1>{t('settings')}</h1>
        <p>{t('settingsIntro')}</p>
      </div>
    </div>

    <div className="settings-layout settings-1c">
      <nav className="settings-nav card">
        <div className="settings-nav-title">{locale === 'ru' ? 'Разделы' : 'Sections'}</div>
        {SECTIONS.map((entry) => (
          <button key={entry.id} type="button" className={`settings-nav-item ${section === entry.id ? 'active' : ''}`} onClick={() => setSection(entry.id)}>
            <span className="settings-nav-label">{t(entry.labelKey)}</span>
            <span className="settings-nav-hint">{locale === 'ru' ? entry.hintRu : entry.hintEn}</span>
          </button>
        ))}
      </nav>

      <div className="settings-content">
        <div className="settings-panel-header card">
          <div>
            <div className="section-label">{locale === 'ru' ? 'Раздел' : 'Section'}</div>
            <h2>{currentSection ? t(currentSection.labelKey) : ''}</h2>
          </div>
          <span className="settings-panel-meta">{currentSection ? (locale === 'ru' ? currentSection.hintRu : currentSection.hintEn) : ''}</span>
        </div>

        {section === 'appearance' && (
          <SettingsAppearanceSection
          THEMES={THEMES}
          groups={groups}
          locale={locale}
          onNotice={onNotice}
          saveTheme={saveTheme}
          setLocale={setLocale}
          t={t}
          theme={theme}
          />
        )}

        {section === 'scanner' && (
          <SettingsScannerSection
          autoConnect={autoConnect}
          baudRate={baudRate}
          locale={locale}
          onNotice={onNotice}
          save={save}
          scannerDataBits={scannerDataBits}
          scannerDebounceMs={scannerDebounceMs}
          scannerDelimiter={scannerDelimiter}
          scannerPort={scannerPort}
          scannerPrefixStrip={scannerPrefixStrip}
          scannerProfileId={scannerProfileId}
          scannerProfiles={scannerProfiles}
          scannerSound={scannerSound}
          scannerSuffixStrip={scannerSuffixStrip}
          setAutoConnect={setAutoConnect}
          setBaudRate={setBaudRate}
          setScannerDataBits={setScannerDataBits}
          setScannerDebounceMs={setScannerDebounceMs}
          setScannerDelimiter={setScannerDelimiter}
          setScannerPrefixStrip={setScannerPrefixStrip}
          setScannerProfileId={setScannerProfileId}
          setScannerSound={setScannerSound}
          setScannerSuffixStrip={setScannerSuffixStrip}
          t={t}
          />
        )}

        {section === 'print' && (
          <SettingsPrintSection
          locale={locale}
          print={print}
          savePrint={savePrint}
          t={t}
          />
        )}

        {section === 'printBuilder' && (
          <section className="card settings-card" style={{ padding: 16 }}>
            <PrintFormBuilder onNotice={onNotice} />
          </section>
        )}

        {section === 'docSeries' && (
          <SettingsDocSeriesSection
          livePreview={livePreview}
          loadSeries={loadSeries}
          locale={locale}
          onNotice={onNotice}
          resetSeries={resetSeries}
          saveSeries={saveSeries}
          series={series}
          seriesBusy={seriesBusy}
          setStatusBusy={setStatusBusy}
          setStatusCancelled={setStatusCancelled}
          setStatusDraft={setStatusDraft}
          setStatusPosted={setStatusPosted}
          setWfDraft={setWfDraft}
          setWorkflowExtras={setWorkflowExtras}
          statusBusy={statusBusy}
          statusCancelled={statusCancelled}
          statusDraft={statusDraft}
          statusPosted={statusPosted}
          updateSeriesRow={updateSeriesRow}
          wfDraft={wfDraft}
          workflowExtras={workflowExtras}
          />
        )}

        {section === 'sku' && (
          <SettingsSkuSection
          locale={locale}
          save={save}
          setSkuPad={setSkuPad}
          setSkuSeparator={setSkuSeparator}
          setSkuUseCategory={setSkuUseCategory}
          skuPad={skuPad}
          skuSeparator={skuSeparator}
          skuUseCategory={skuUseCategory}
          />
        )}

        {section === 'customFields' && (
          <SettingsCustomFieldsSection
          cfBusy={cfBusy}
          cfEntity={cfEntity}
          cfForm={cfForm}
          customFields={customFields}
          emptyCfForm={emptyCfForm}
          loadCustomFields={loadCustomFields}
          locale={locale}
          onNotice={onNotice}
          setCfBusy={setCfBusy}
          setCfEntity={setCfEntity}
          setCfForm={setCfForm}
          />
        )}

        {section === 'workspace' && (
          <SettingsWorkspaceSection
          compactFilters={compactFilters}
          locale={locale}
          pageSize={pageSize}
          save={save}
          setCompactFilters={setCompactFilters}
          setPageSize={setPageSize}
          />
        )}

        {section === 'currency' && (
          <SettingsCurrencySection
          currencyCode={currencyCode}
          currencySymbol={currencySymbol}
          expiryWarnDays={expiryWarnDays}
          locale={locale}
          notifyCurrencyChanged={notifyCurrencyChanged}
          reserveAutoRelease={reserveAutoRelease}
          reserveStaleDays={reserveStaleDays}
          save={save}
          setCurrencyCode={setCurrencyCode}
          setCurrencySymbol={setCurrencySymbol}
          setExpiryWarnDays={setExpiryWarnDays}
          setReserveAutoRelease={setReserveAutoRelease}
          setReserveStaleDays={setReserveStaleDays}
          setWarnOverMax={setWarnOverMax}
          t={t}
          warnOverMax={warnOverMax}
          />
        )}

        {section === 'automation' && (
          <SettingsAutomationSection
          autoForm={autoForm}
          autoIntervalDraft={autoIntervalDraft}
          autoLog={autoLog}
          autoMeta={autoMeta}
          autoRules={autoRules}
          autoScheduler={autoScheduler}
          emptyAutoForm={emptyAutoForm}
          loadAutomation={loadAutomation}
          locale={locale}
          onNotice={onNotice}
          onReload={onReload}
          setAutoForm={setAutoForm}
          setAutoIntervalDraft={setAutoIntervalDraft}
          setAutoScheduler={setAutoScheduler}
          />
        )}

        {section === 'integrations' && (
          <SettingsIntegrationsSection
          loadMiapi={loadMiapi}
          locale={locale}
          miapiBusy={miapiBusy}
          miapiIssued={miapiIssued}
          miapiPort={miapiPort}
          miapiSecret={miapiSecret}
          miapiStatus={miapiStatus}
          miapiTokenLabel={miapiTokenLabel}
          miapiTokens={miapiTokens}
          onNotice={onNotice}
          setMiapiBusy={setMiapiBusy}
          setMiapiIssued={setMiapiIssued}
          setMiapiPortDraft={setMiapiPortDraft}
          setMiapiSecret={setMiapiSecret}
          setMiapiStatus={setMiapiStatus}
          setMiapiTokenLabel={setMiapiTokenLabel}
          />
        )}

        {section === 'backup' && (
          <SettingsBackupSection
          autoBackups={autoBackups}
          backup={backup}
          backupInterval={backupInterval}
          backupKeep={backupKeep}
          diagnose={diagnose}
          diagnoseBusy={diagnoseBusy}
          locale={locale}
          onNotice={onNotice}
          onReload={onReload}
          refreshAutoBackups={refreshAutoBackups}
          restore={restore}
          save={save}
          setBackupInterval={setBackupInterval}
          setBackupKeep={setBackupKeep}
          setDiagnose={setDiagnose}
          setDiagnoseBusy={setDiagnoseBusy}
          />
        )}

        {section === 'updates' && (
          <SettingsUpdatesSection
          locale={locale}
          onNotice={onNotice}
          save={save}
          setUpdateAutoCheck={setUpdateAutoCheck}
          setUpdateBusy={setUpdateBusy}
          setUpdateStatus={setUpdateStatus}
          t={t}
          updateAutoCheck={updateAutoCheck}
          updateBusy={updateBusy}
          updateStatus={updateStatus}
          />
        )}
      </div>
    </div>
  </>;
}
