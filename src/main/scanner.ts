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

export type ScannerStatus = {
  connected: boolean;
  port?: string;
  message?: string;
  profileId?: string;
  baudRate?: number;
  reconnectDelayMs?: number;
  reconnecting?: boolean;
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

/** Fast recovery after Prolific/USB blips that often follow a scan. */
const RECONNECT_MIN_MS = 400;
const RECONNECT_MAX_MS = 12000;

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
  /** Ignores close/error from a port that was already replaced. */
  private sessionId = 0;
  private lastStatus: ScannerStatus = { connected: false, message: 'Выберите COM-порт' };

  constructor(portPath = '', baudRate = 9600) {
    super();
    this.portPath = portPath;
    this.profile = resolveScannerProfile('generic-cr', { baudRate });
  }

  getProfile(): ScannerProfileConfig {
    return { ...this.profile };
  }

  getStatus(): ScannerStatus {
    return { ...this.lastStatus };
  }

  applyProfile(config: Partial<ScannerProfileConfig> & { profileId?: string }) {
    this.profile = resolveScannerProfile(config.profileId || this.profile.profileId, {
      ...this.profile,
      ...config,
    });
  }

  private pushStatus(status: ScannerStatus) {
    this.lastStatus = { ...status };
    this.emit('status', this.lastStatus);
  }

  connect() {
    if (!this.portPath) {
      this.pushStatus({ connected: false, message: 'Выберите COM-порт' });
      return;
    }

    this.stopped = false;
    this.clearReconnectTimer();
    this.closePort(false);

    const sessionId = ++this.sessionId;
    this.pushStatus({
      connected: false,
      message: `Подключение к ${this.portPath}…`,
      profileId: this.profile.profileId,
      reconnectDelayMs: this.reconnectDelayMs,
      reconnecting: this.reconnectDelayMs > RECONNECT_MIN_MS,
    });

    const port = new SerialPort({
      path: this.portPath,
      baudRate: this.profile.baudRate,
      dataBits: this.profile.dataBits,
      stopBits: this.profile.stopBits,
      parity: this.profile.parity,
      autoOpen: false,
      // Avoid DTR hangup that drops some Prolific adapters right after traffic.
      hupcl: false,
    } as ConstructorParameters<typeof SerialPort>[0]);

    this.port = port;
    this.parser = port.pipe(new ReadlineParser({ delimiter: this.profile.delimiter }));

    port.on('open', () => {
      if (sessionId !== this.sessionId) return;
      this.reconnectDelayMs = RECONNECT_MIN_MS;
      this.pushStatus({
        connected: true,
        port: this.portPath,
        profileId: this.profile.profileId,
        baudRate: this.profile.baudRate,
      });
      console.log('[Scanner] Connected to', this.portPath, this.profile.profileId, this.profile.baudRate);
    });

    port.on('error', (err) => {
      if (sessionId !== this.sessionId) return;
      this.pushStatus({ connected: false, message: 'Ошибка: ' + err.message, port: this.portPath });
      console.error('[Scanner] Error:', err.message);
      this.scheduleReconnect();
    });

    port.on('close', () => {
      if (sessionId !== this.sessionId) return;
      this.pushStatus({
        connected: false,
        message: this.stopped ? 'Порт закрыт' : 'Соединение потеряно',
        port: this.portPath,
        reconnecting: !this.stopped,
      });
      if (!this.stopped) this.scheduleReconnect();
    });

    this.parser.on('data', (data: string) => {
      if (sessionId !== this.sessionId) return;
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

    port.open((err) => {
      if (sessionId !== this.sessionId) return;
      if (err) {
        this.pushStatus({ connected: false, message: 'Не удалось открыть: ' + err.message, port: this.portPath });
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
      this.sessionId += 1;
    }
    this.closePort(stop);
    if (stop) {
      this.pushStatus({ connected: false, message: 'Порт закрыт', port: this.portPath || undefined });
    }
  }

  private closePort(stop: boolean) {
    const port = this.port;
    const parser = this.parser;
    this.port = null;
    this.parser = null;
    if (parser) {
      try { parser.removeAllListeners(); } catch { /* ignore */ }
    }
    if (!port) return;
    try { port.removeAllListeners(); } catch { /* ignore */ }
    if (port.isOpen) {
      try {
        port.close((err) => {
          if (err && !stop) console.warn('[Scanner] close:', err.message);
        });
      } catch { /* ignore */ }
    }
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
    this.pushStatus({
      connected: false,
      message: `Повтор через ${Math.round(delay / 100) / 10} с`,
      port: this.portPath,
      reconnectDelayMs: delay,
      reconnecting: true,
    });
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      this.reconnectDelayMs = Math.min(RECONNECT_MAX_MS, Math.max(RECONNECT_MIN_MS, Math.floor(delay * 1.8)));
      if (!this.stopped && this.portPath) this.connect();
    }, delay);
  }
}
