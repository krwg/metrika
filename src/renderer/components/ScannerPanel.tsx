import { useEffect, useMemo, useRef, useState } from 'react';
import { useI18n } from '../i18n';

export type ScanMode = 'item' | 'location' | 'receipt' | 'batch' | 'audit' | 'tsd' | 'pair' | 'stocktake';

type Props = {
  onScan: (code: string, mode: ScanMode) => void;
  pairStatus?: string;
  page: string;
  forcedMode?: ScanMode | null;
  activeHint?: string;
  visible?: boolean;
};

const MANUAL_PAGES = new Set(['items', 'locations']);

const scannerStore = {
  status: { connected: false, message: '', port: '', reconnecting: false } as any,
  lastScan: '',
  selectedPort: '',
  manualMode: 'pair' as ScanMode,
  expanded: false,
  baudRate: '9600',
  soundEnabled: true,
  autoConnect: true,
};

let sharedAudio: AudioContext | null = null;

function playScanTone(enabled: boolean) {
  if (!enabled) return;
  try {
    const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioContextClass) return;
    if (!sharedAudio || sharedAudio.state === 'closed') sharedAudio = new AudioContextClass();
    if (sharedAudio.state === 'suspended') sharedAudio.resume().catch(() => {});
    const oscillator = sharedAudio.createOscillator();
    const gain = sharedAudio.createGain();
    oscillator.frequency.value = 880;
    gain.gain.value = 0.05;
    oscillator.connect(gain);
    gain.connect(sharedAudio.destination);
    oscillator.start();
    oscillator.stop(sharedAudio.currentTime + 0.08);
  } catch {
    /* ignore */
  }
}

export default function ScannerPanel({ onScan, pairStatus = '', page, forcedMode = null, activeHint = '', visible = true }: Props) {
  const { tr, t } = useI18n();
  const autoLabel = useMemo(() => ({
    audit: tr('Ревизия ячейки', 'Bin stocktake'),
    tsd: tr('Задание ТСД', 'Handheld task'),
    stocktake: tr('Быстрый счёт', 'Quick count'),
    pair: tr('Товар + ячейка', 'Item + bin'),
    item: tr('Поиск товара', 'Find item'),
    location: tr('Поиск ячейки', 'Find bin'),
    receipt: tr('Оприходование', 'Receipt'),
    batch: tr('Пакетный расход', 'Batch issue'),
  }), [tr]);

  const [status, setStatus] = useState(scannerStore.status);
  const [lastScan, setLastScan] = useState(scannerStore.lastScan);
  const [ports, setPorts] = useState<any[]>([]);
  const [selectedPort, setSelectedPort] = useState(scannerStore.selectedPort);
  const [manualMode, setManualMode] = useState<ScanMode>(scannerStore.manualMode);
  const [baudRate, setBaudRate] = useState(scannerStore.baudRate);
  const [soundEnabled, setSoundEnabled] = useState(scannerStore.soundEnabled);
  const [expanded, setExpanded] = useState(scannerStore.expanded);
  const [busy, setBusy] = useState(false);

  const onScanRef = useRef(onScan);
  const modeRef = useRef<ScanMode>(forcedMode || manualMode);
  const soundRef = useRef(soundEnabled);
  const selectedPortRef = useRef(selectedPort);
  const connectRef = useRef<() => Promise<void>>(async () => {});

  useEffect(() => { onScanRef.current = onScan; }, [onScan]);
  useEffect(() => { soundRef.current = soundEnabled; scannerStore.soundEnabled = soundEnabled; }, [soundEnabled]);
  useEffect(() => { selectedPortRef.current = selectedPort; }, [selectedPort]);

  useEffect(() => {
    if (forcedMode) return;
    if (page === 'inventory') {
      setManualMode('stocktake');
      scannerStore.manualMode = 'stocktake';
    } else if (page === 'items' || page === 'locations') {
      setManualMode((current) => {
        const next = current === 'stocktake' || current === 'audit' || current === 'tsd' ? 'pair' : current;
        scannerStore.manualMode = next;
        return next;
      });
    }
  }, [page, forcedMode]);

  const mode = forcedMode || manualMode;
  const locked = Boolean(forcedMode);
  modeRef.current = mode;

  async function loadPorts() {
    try {
      const result = await (window as any).api.listScannerPorts();
      setPorts(result || []);
      const saved = await (window as any).api.getSetting('scannerPort', '');
      const next = saved && result?.some((port: any) => port.path === saved)
        ? saved
        : (selectedPortRef.current || result?.[0]?.path || '');
      if (next) {
        setSelectedPort(next);
        scannerStore.selectedPort = next;
        selectedPortRef.current = next;
      }
      return next as string;
    } catch {
      return selectedPortRef.current;
    }
  }

  async function connect(portOverride?: string) {
    const port = String(portOverride || selectedPortRef.current || '').trim();
    if (!port) return;
    setBusy(true);
    try {
      await (window as any).api.setSetting('scannerPort', port);
      const profileId = (await (window as any).api.getSetting('scannerProfileId', 'generic-cr')) || 'generic-cr';
      const delimiter = (await (window as any).api.getSetting('scannerDelimiter', '\r')) || '\r';
      const debounceMs = Number((await (window as any).api.getSetting('scannerDebounceMs', '300')) || 300);
      const dataBits = Number((await (window as any).api.getSetting('scannerDataBits', '8')) || 8);
      const prefixStrip = (await (window as any).api.getSetting('scannerPrefixStrip', '')) || '';
      const suffixStrip = (await (window as any).api.getSetting('scannerSuffixStrip', '')) || '';
      let portOverrides: any = {};
      try {
        const raw = await (window as any).api.getSetting('scannerPortProfiles', '{}');
        const map = JSON.parse(raw || '{}');
        if (map && typeof map === 'object' && map[port]) portOverrides = map[port];
      } catch { /* ignore */ }
      await (window as any).api.reconnectToPort(port, {
        profileId: portOverrides.profileId || profileId,
        baudRate: Number(portOverrides.baudRate || baudRate) || 9600,
        delimiter: portOverrides.delimiter || delimiter,
        debounceMs: Number(portOverrides.debounceMs ?? debounceMs) || 0,
        dataBits: Number(portOverrides.dataBits || dataBits) || 8,
        prefixStrip: portOverrides.prefixStrip ?? prefixStrip,
        suffixStrip: portOverrides.suffixStrip ?? suffixStrip,
      });
    } finally {
      setBusy(false);
    }
  }
  connectRef.current = connect;

  useEffect(() => {
    let alive = true;
    const removeStatus = (window as any).api.onStatus((value: any) => {
      if (!alive) return;
      scannerStore.status = value;
      setStatus(value);
    });
    const removeBarcode = (window as any).api.onBarcode((code: string) => {
      if (!alive) return;
      scannerStore.lastScan = code;
      setLastScan(code);
      playScanTone(soundRef.current);
      onScanRef.current(code, modeRef.current);
    });

    (async () => {
      try {
        const live = await (window as any).api.getScannerStatus?.();
        if (alive && live) {
          scannerStore.status = live;
          setStatus(live);
        }
      } catch { /* ignore */ }

      const port = await loadPorts();
      (window as any).api.getSetting('baudRate', '9600').then((value: string) => {
        if (!alive) return;
        const next = value || '9600';
        setBaudRate(next);
        scannerStore.baudRate = next;
      });
      (window as any).api.getSetting('scannerSound', 'on').then((value: string) => {
        if (!alive) return;
        const next = value !== 'off';
        setSoundEnabled(next);
        scannerStore.soundEnabled = next;
      });

      const auto = await (window as any).api.getSetting('scannerAutoConnect', 'on');
      scannerStore.autoConnect = auto !== 'off';
      if (!alive) return;
      const current = await (window as any).api.getScannerStatus?.();
      if (scannerStore.autoConnect && port && !current?.connected) {
        await connectRef.current(port);
      }
    })();

    return () => {
      alive = false;
      removeStatus?.();
      removeBarcode?.();
    };
  }, []);

  const waitBarcode = tr('Ожидание штрихкода', 'Waiting for barcode');

  const hint = useMemo(() => {
    if (activeHint) return activeHint;
    if (mode === 'pair') return pairStatus || tr('Товар и ячейка в любом порядке: +1 шт.', 'Item and bin in any order: +1 pc.');
    if (mode === 'location') return tr('Скан откроет карточку ячейки', 'Scan opens the bin card');
    if (mode === 'receipt') return tr('Скан откроет оприходование', 'Scan opens receipt');
    if (mode === 'batch') return tr('Скан — в корзину расхода', 'Scan into the issue cart');
    if (mode === 'audit') return tr('Скан в активную ревизию', 'Scan into the open stocktake');
    if (mode === 'tsd') return tr('Скан в выбранное задание ТСД', 'Scan into the selected handheld task');
    if (mode === 'stocktake') return tr('Свободный счёт: затем назначьте всё в ячейку', 'Free count: then assign all to a bin');
    return tr('Скан откроет карточку товара', 'Scan opens the item card');
  }, [activeHint, mode, pairStatus, tr]);

  function changeMode(next: ScanMode) {
    setManualMode(next);
    scannerStore.manualMode = next;
  }

  function toggleExpanded() {
    setExpanded((value) => {
      scannerStore.expanded = !value;
      return !value;
    });
  }

  const modeLabel = autoLabel[mode] || mode;
  const portLabel = status.port || selectedPort || '';
  const linked = Boolean(status.connected);
  const reconnecting = Boolean(status.reconnecting) && !linked;
  const statusText = linked
    ? tr('Подключен', 'Connected')
    : reconnecting
      ? (status.message || tr('Переподключение', 'Reconnecting'))
      : tr('Не подключен', 'Disconnected');

  return (
    <section
      className={`scanner-panel card ${expanded ? 'is-expanded' : 'is-compact'}${visible ? '' : ' scanner-hidden'}`}
      aria-hidden={!visible}
    >
      <div className="scanner-bar">
        <div className="scanner-id">
          <span className="scanner-kicker">{t('scannerSection')}</span>
          <strong className="scanner-title">{modeLabel}</strong>
        </div>

        <div className={`scanner-code ${lastScan ? '' : 'is-empty'}`} title={lastScan || waitBarcode}>
          {lastScan || waitBarcode}
        </div>

        <p className="scanner-hint">{hint}</p>

        <div className="scanner-meta">
          <span className={`scanner-link ${linked ? 'is-on' : reconnecting ? 'is-wait' : 'is-off'}`}>
            {portLabel ? `${portLabel} — ` : ''}{statusText}
          </span>
          <button type="button" className="btn btn-text scanner-toggle" onClick={toggleExpanded}>
            {expanded ? tr('Свернуть', 'Collapse') : tr('Настройки', 'Settings')}
          </button>
        </div>
      </div>

      {expanded && (
        <div className="scanner-setup">
          {MANUAL_PAGES.has(page) && !locked ? (
            <label className="scanner-field">
              <span>{tr('Режим', 'Mode')}</span>
              <select value={manualMode} onChange={(event) => changeMode(event.target.value as ScanMode)}>
                <option value="pair">{tr('Товар + ячейка (+1)', 'Item + bin (+1)')}</option>
                <option value="item">{tr('Поиск товара', 'Find item')}</option>
                <option value="location">{tr('Поиск ячейки', 'Find bin')}</option>
                <option value="receipt">{tr('Оприходование', 'Receipt')}</option>
                <option value="batch">{tr('Пакетный расход', 'Batch issue')}</option>
                <option value="stocktake">{tr('Быстрый счёт', 'Quick count')}</option>
              </select>
            </label>
          ) : (
            <div className="scanner-field scanner-field-static">
              <span>{tr('Режим', 'Mode')}</span>
              <strong>{modeLabel}</strong>
            </div>
          )}

          <label className="scanner-field">
            <span>{t('comPort')}</span>
            <select
              value={selectedPort}
              onChange={(event) => {
                const next = event.target.value;
                setSelectedPort(next);
                scannerStore.selectedPort = next;
                selectedPortRef.current = next;
              }}
            >
              <option value="">{tr('Выберите порт', 'Select port')}</option>
              {ports.map((port) => (
                <option key={port.path} value={port.path}>
                  {port.path}{port.manufacturer ? `, ${port.manufacturer}` : ''}
                </option>
              ))}
            </select>
          </label>

          <div className="scanner-setup-actions">
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => void connect()}
              disabled={!selectedPort || busy}
            >
              {linked ? tr('Переподключить', 'Reconnect') : tr('Подключить', 'Connect')}
            </button>
            <button type="button" className="btn btn-text" onClick={() => void loadPorts()}>
              {t('menuRefreshPorts')}
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
