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
  status: { connected: false, message: '' } as any,
  lastScan: '',
  selectedPort: '',
  manualMode: 'pair' as ScanMode,
  expanded: false,
  baudRate: '9600',
  soundEnabled: true,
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

  }
}

export default function ScannerPanel({ onScan, pairStatus = '', page, forcedMode = null, activeHint = '', visible = true }: Props) {
  const { tr, t } = useI18n();
  const autoLabel = useMemo(() => ({
    audit: tr('Ревизия ячейки', 'Bin stocktake'),
    tsd: tr('Задание терминала', 'Terminal task'),
    stocktake: tr('Быстрая инвентаризация', 'Quick count'),
    pair: tr('Товар + ячейка', 'Item + bin'),
    item: tr('Поиск товара', 'Find item'),
    location: tr('Поиск ячейки', 'Find bin'),
    receipt: tr('Оприходование', 'Receipt'),
    batch: tr('Пакетный расход', 'Batch issue'),
  }), [tr]);

  if (!scannerStore.status.message) {
    scannerStore.status.message = tr('Выберите COM-порт', 'Select a COM port');
  }

  const [status, setStatus] = useState(scannerStore.status);
  const [lastScan, setLastScan] = useState(scannerStore.lastScan);
  const [ports, setPorts] = useState<any[]>([]);
  const [selectedPort, setSelectedPort] = useState(scannerStore.selectedPort);
  const [manualMode, setManualMode] = useState<ScanMode>(scannerStore.manualMode);
  const [baudRate, setBaudRate] = useState(scannerStore.baudRate);
  const [soundEnabled, setSoundEnabled] = useState(scannerStore.soundEnabled);
  const [expanded, setExpanded] = useState(scannerStore.expanded);

  const onScanRef = useRef(onScan);
  const modeRef = useRef<ScanMode>(forcedMode || manualMode);
  const soundRef = useRef(soundEnabled);

  useEffect(() => { onScanRef.current = onScan; }, [onScan]);
  useEffect(() => { soundRef.current = soundEnabled; scannerStore.soundEnabled = soundEnabled; }, [soundEnabled]);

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
      const next = saved && result?.some((port: any) => port.path === saved) ? saved : (selectedPort || result?.[0]?.path || '');
      if (next) {
        setSelectedPort(next);
        scannerStore.selectedPort = next;
      }
    } catch {

    }
  }

  useEffect(() => {
    const removeStatus = (window as any).api.onStatus((value: any) => {
      scannerStore.status = value;
      setStatus(value);
    });
    const removeBarcode = (window as any).api.onBarcode((code: string) => {
      scannerStore.lastScan = code;
      setLastScan(code);
      playScanTone(soundRef.current);
      onScanRef.current(code, modeRef.current);
    });
    loadPorts();
    (window as any).api.getSetting('baudRate', '9600').then((value: string) => {
      const next = value || '9600';
      setBaudRate(next);
      scannerStore.baudRate = next;
    });
    (window as any).api.getSetting('scannerSound', 'on').then((value: string) => {
      const next = value !== 'off';
      setSoundEnabled(next);
      scannerStore.soundEnabled = next;
    });

    (window as any).api.listScannerPorts?.();
    return () => { removeStatus?.(); removeBarcode?.(); };
  }, []);

  useEffect(() => {
    if (!selectedPort || status.connected) return;
    scannerStore.selectedPort = selectedPort;
    (window as any).api.setSetting('scannerPort', selectedPort);
  }, [selectedPort, status.connected]);

  const waitBarcode = tr('Ожидание штрихкода', 'Waiting for barcode');

  const hint = useMemo(() => {
    if (activeHint) return activeHint;
    if (mode === 'pair') return pairStatus || tr('Сканируйте товар и ячейку в любом порядке: +1 шт.', 'Scan item and bin in any order: +1 pc.');
    if (mode === 'location') return tr('Скан откроет карточку ячейки', 'Scan opens the bin card');
    if (mode === 'receipt') return tr('Скан откроет оприходование товара', 'Scan opens item receipt');
    if (mode === 'batch') return tr('Сканируйте товары в корзину расхода', 'Scan items into the issue batch');
    if (mode === 'audit') return tr('Сканируйте товары активной ревизии', 'Scan items for the active stocktake');
    if (mode === 'tsd') return tr('Сканируйте компоненты выбранного задания терминала', 'Scan components for the selected terminal task');
    if (mode === 'stocktake') return tr('Свободное сканирование: затем назначьте всё в ячейку', 'Free scanning: then assign everything to a bin');
    return tr('Скан откроет карточку товара', 'Scan opens the item card');
  }, [activeHint, mode, pairStatus, tr]);

  async function connect() {
    if (!selectedPort) return;
    await (window as any).api.setSetting('scannerPort', selectedPort);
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
      if (map && typeof map === 'object' && map[selectedPort]) portOverrides = map[selectedPort];
    } catch { /* ignore */ }
    await (window as any).api.reconnectToPort(selectedPort, {
      profileId: portOverrides.profileId || profileId,
      baudRate: Number(portOverrides.baudRate || baudRate) || 9600,
      delimiter: portOverrides.delimiter || delimiter,
      debounceMs: Number(portOverrides.debounceMs ?? debounceMs) || 0,
      dataBits: Number(portOverrides.dataBits || dataBits) || 8,
      prefixStrip: portOverrides.prefixStrip ?? prefixStrip,
      suffixStrip: portOverrides.suffixStrip ?? suffixStrip,
    });
  }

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

  return (
    <section
      className={`scanner-panel card ${expanded ? 'scanner-expanded' : 'scanner-compact'}${visible ? '' : ' scanner-hidden'}`}
      aria-hidden={!visible}
    >
      <div className="scanner-heading">
        <div>
          <div className="section-label">{t('scannerSection')} · {modeLabel}</div>
          <h2>{locked ? (autoLabel[mode] || tr('Авторежим', 'Auto mode')) : tr('Штрихкоды', 'Barcodes')}</h2>
        </div>
        <div className="scanner-body">
          <div className={`last-scan ${!lastScan ? 'empty' : ''}`} title={lastScan || waitBarcode}>
            {lastScan || waitBarcode}
          </div>
          <div className="scanner-hint">{hint}</div>
        </div>
        <div className="scanner-heading-actions">
          <div className={`connection-state ${status.connected ? 'connected' : ''}`}>{status.connected ? tr('Подключен', 'Connected') : tr('Не подключен', 'Disconnected')}</div>
          <button type="button" className="btn btn-text" onClick={toggleExpanded}>{expanded ? tr('Свернуть', 'Collapse') : tr('Настройки', 'Settings')}</button>
        </div>
      </div>

      {expanded && (
        <div className="scanner-controls">
          {MANUAL_PAGES.has(page) && !locked ? (
            <label>{tr('Режим', 'Mode')}
              <select value={manualMode} onChange={(event) => changeMode(event.target.value as ScanMode)}>
                <option value="pair">{tr('Товар + ячейка (+1)', 'Item + bin (+1)')}</option>
                <option value="item">{tr('Поиск товара', 'Find item')}</option>
                <option value="location">{tr('Поиск ячейки', 'Find bin')}</option>
                <option value="receipt">{tr('Оприходование', 'Receipt')}</option>
                <option value="batch">{tr('Пакетный расход', 'Batch issue')}</option>
                <option value="stocktake">{tr('Быстрая инвентаризация', 'Quick count')}</option>
              </select>
            </label>
          ) : page === 'inventory' && !locked ? (
            <div className="scanner-auto-mode">
              <span className="section-label">{tr('Режим', 'Mode')}</span>
              <strong>{tr('Быстрая инвентаризация', 'Quick count')}</strong>
              <span className="subtext">{tr('Откройте акт ревизии — режим переключится сам', 'Open a stocktake session — mode switches automatically')}</span>
            </div>
          ) : (
            <div className="scanner-auto-mode">
              <span className="section-label">{tr('Режим', 'Mode')}</span>
              <strong>{modeLabel}</strong>
              <span className="subtext">{tr('Включён автоматически для этого раздела', 'Enabled automatically for this section')}</span>
            </div>
          )}
          <label>{t('comPort')}
            <select value={selectedPort} onChange={(event) => { setSelectedPort(event.target.value); scannerStore.selectedPort = event.target.value; }}>
              <option value="">{tr('Выберите порт', 'Select port')}</option>
              {ports.map((port) => <option key={port.path} value={port.path}>{port.path}{port.manufacturer ? `, ${port.manufacturer}` : ''}</option>)}
            </select>
          </label>
          <button className="btn btn-primary" onClick={connect} disabled={!selectedPort}>{status.connected ? tr('Переподключить', 'Reconnect') : tr('Подключить', 'Connect')}</button>
          <button className="btn btn-text" onClick={loadPorts}>{t('menuRefreshPorts')}</button>
          <div className="scanner-message">{status.connected ? status.port : (status.message || tr('Выберите COM-порт', 'Select a COM port'))}</div>
        </div>
      )}
    </section>
  );
}