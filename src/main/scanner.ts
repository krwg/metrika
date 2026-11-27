import { SerialPort } from 'serialport';
import { ReadlineParser } from '@serialport/parser-readline';
import { EventEmitter } from 'events';

export type ScannerDelimiter = '\r' | '\n' | '\r\n';

export type ScannerProfileConfig = {
  profileId: string;
  baudRate: number;
  dataBits: 5 | 6 | 7 | 8;
  stopBits: 1 | 2;
  parity: 'none' | 'even' | 'odd';
  delimiter: ScannerDelimiter;
  prefixStrip: string;
  suffixStrip: string;
  debounceMs: number;
};

export type BuiltinScannerProfile = {
  id: string;
  label: string;
  labelRu: string;
  defaults: Omit<ScannerProfileConfig, 'profileId'>;
};

export const BUILTIN_SCANNER_PROFILES: BuiltinScannerProfile[] = [
  {
    id: 'generic-cr',
    label: 'Generic CR (\\r)',
    labelRu: 'Обычный CR (\\r)',
    defaults: {
      baudRate: 9600,
      dataBits: 8,
      stopBits: 1,
      parity: 'none',
      delimiter: '\r',
      prefixStrip: '',
      suffixStrip: '',
      debounceMs: 300,
    },
  },
  {
    id: 'generic-lf',
    label: 'Generic LF (\\n)',
    labelRu: 'Обычный LF (\\n)',
    defaults: {
      baudRate: 9600,
      dataBits: 8,
      stopBits: 1,
      parity: 'none',
      delimiter: '\n',
      prefixStrip: '',
      suffixStrip: '',
      debounceMs: 300,
    },
  },
  {
    id: 'generic-crlf',
    label: 'Generic CRLF',
    labelRu: 'Обычный CRLF',
    defaults: {
      baudRate: 9600,
      dataBits: 8,
      stopBits: 1,
      parity: 'none',
      delimiter: '\r\n',
      prefixStrip: '',
      suffixStrip: '',
      debounceMs: 300,
    },
  },
];

const RECONNECT_MIN_MS = 2500;
const RECONNECT_MAX_MS = 30000;

export function resolveScannerProfile(
  profileId: string | null | undefined,
  overrides?: Partial<ScannerProfileConfig>,
): ScannerProfileConfig {
  const builtin = BUILTIN_SCANNER_PROFILES.find((p) => p.id === profileId) || BUILTIN_SCANNER_PROFILES[0];
  const base: ScannerProfileConfig = {
    profileId: profileId === 'custom' ? 'custom' : builtin.id,
    ...builtin.defaults,
  };
  if (!overrides) return base;
  return {
    profileId: overrides.profileId || base.profileId,
    baudRate: Number(overrides.baudRate) || base.baudRate,
    dataBits: ([5, 6, 7, 8].includes(Number(overrides.dataBits)) ? Number(overrides.dataBits) : base.dataBits) as ScannerProfileConfig['dataBits'],
    stopBits: (Number(overrides.stopBits) === 2 ? 2 : 1),
    parity: (['none', 'even', 'odd'].includes(String(overrides.parity)) ? String(overrides.parity) : base.parity) as ScannerProfileConfig['parity'],
    delimiter: (['\r', '\n', '\r\n'].includes(String(overrides.delimiter)) ? String(overrides.delimiter) : base.delimiter) as ScannerDelimiter,
    prefixStrip: String(overrides.prefixStrip ?? base.prefixStrip),
    suffixStrip: String(overrides.suffixStrip ?? base.suffixStrip),
    debounceMs: Math.max(0, Math.min(5000, Number(overrides.debounceMs ?? base.debounceMs) || 0)),
  };
}

function stripAffixes(raw: string, prefix: string, suffix: string): string {
  let s = raw;
  if (prefix && s.startsWith(prefix)) s = s.slice(prefix.length);
  if (suffix && s.endsWith(suffix)) s = s.slice(0, s.length - suffix.length);
  return s;
}

export class ScannerManager extends EventEmitter {
  private port: SerialPort | null = null;
  private parser: ReadlineParser | null = null;
  private portPath: string;
  private profile: ScannerProfileConfig;
  private stopped = true;
  private reconnectTimer: NodeJS.Timeout | null = null;
  private reconnectDelayMs = RECONNECT_MIN_MS;
  private lastBarcode = '';
  private lastBarcodeAt = 0;

  constructor(portPath = '', baudRate = 9600) {
    super();
    this.portPath = portPath;
    this.profile = resolveScannerProfile('generic-cr', { baudRate });
  }

  getProfile(): ScannerProfileConfig {
    return { ...this.profile };
  }

  applyProfile(config: Partial<ScannerProfileConfig> & { profileId?: string }) {
    this.profile = resolveScannerProfile(config.profileId || this.profile.profileId, {
      ...this.profile,
      ...config,
    });
  }

  connect() {
    if (!this.portPath) {
      this.emit('status', { connected: false, message: 'Выберите COM-порт' });
      return;
    }

    this.stopped = false;
    this.clearReconnectTimer();
    this.disconnect(false);
    this.emit('status', {
      connected: false,
      message: `Подключение к ${this.portPath}...`,
      profileId: this.profile.profileId,
      reconnectDelayMs: this.reconnectDelayMs,
    });

    this.port = new SerialPort({
      path: this.portPath,
      baudRate: this.profile.baudRate,
      dataBits: this.profile.dataBits,
      stopBits: this.profile.stopBits,
      parity: this.profile.parity,
      autoOpen: false,
    });

    this.parser = this.port.pipe(new ReadlineParser({ delimiter: this.profile.delimiter }));

    this.port.on('open', () => {
      this.reconnectDelayMs = RECONNECT_MIN_MS;
      this.emit('status', {
        connected: true,
        port: this.portPath,
        profileId: this.profile.profileId,
        baudRate: this.profile.baudRate,
      });
      console.log('[Scanner] Connected to', this.portPath, this.profile.profileId, this.profile.baudRate);
    });

    this.port.on('error', (err) => {
      this.emit('status', { connected: false, message: 'Ошибка: ' + err.message });
      console.error('[Scanner] Error:', err.message);
      this.scheduleReconnect();
    });

    this.port.on('close', () => {
      this.emit('status', { connected: false, message: this.stopped ? 'Порт закрыт' : 'Соединение потеряно' });
      if (!this.stopped) this.scheduleReconnect();
    });

    this.parser.on('data', (data: string) => {
      let barcode = stripAffixes(String(data || '').trim(), this.profile.prefixStrip, this.profile.suffixStrip).trim();
      if (!barcode) return;
      const now = Date.now();
      if (
        this.profile.debounceMs > 0
        && barcode === this.lastBarcode
        && now - this.lastBarcodeAt < this.profile.debounceMs
      ) {
        return;
      }
      this.lastBarcode = barcode;
      this.lastBarcodeAt = now;
      console.log('[Scanner] Barcode:', barcode);
      this.emit('scan', barcode);
    });

    this.port.open((err) => {
      if (err) {
        this.emit('status', { connected: false, message: 'Не удалось открыть: ' + err.message });
        this.scheduleReconnect();
      }
    });
  }

  setPort(portPath: string) {
    this.portPath = portPath;
  }

  setBaudRate(baudRate: number) {
    this.profile = { ...this.profile, baudRate: Number(baudRate) || 9600 };
  }

  disconnect(stop = true) {
    this.stopped = stop;
    if (stop) {
      this.clearReconnectTimer();
      this.reconnectDelayMs = RECONNECT_MIN_MS;
    }
    if (this.port?.isOpen) {
      try { this.port.close(); } catch { /* ignore */ }
    }
    this.port = null;
    this.parser = null;
  }

  private clearReconnectTimer() {
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
  }

  private scheduleReconnect() {
    if (this.stopped || this.reconnectTimer) return;
    const delay = this.reconnectDelayMs;
    this.emit('status', {
      connected: false,
      message: `Повтор через ${Math.round(delay / 100) / 10} с`,
      reconnectDelayMs: delay,
    });
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      this.reconnectDelayMs = Math.min(RECONNECT_MAX_MS, Math.max(RECONNECT_MIN_MS, Math.floor(delay * 2)));
      if (!this.stopped && this.portPath) this.connect();
    }, delay);
  }
}
