export default function SettingsScannerSection(props: {
  autoConnect: any;
  baudRate: any;
  locale: any;
  onNotice: any;
  save: any;
  scannerDataBits: any;
  scannerDebounceMs: any;
  scannerDelimiter: any;
  scannerPort: any;
  scannerPrefixStrip: any;
  scannerProfileId: any;
  scannerProfiles: any;
  scannerSound: any;
  scannerSuffixStrip: any;
  setAutoConnect: any;
  setBaudRate: any;
  setScannerDataBits: any;
  setScannerDebounceMs: any;
  setScannerDelimiter: any;
  setScannerPrefixStrip: any;
  setScannerProfileId: any;
  setScannerSound: any;
  setScannerSuffixStrip: any;
  t: any;
}) {
  const { autoConnect, baudRate, locale, onNotice, save, scannerDataBits, scannerDebounceMs, scannerDelimiter, scannerPort, scannerPrefixStrip, scannerProfileId, scannerProfiles, scannerSound, scannerSuffixStrip, setAutoConnect, setBaudRate, setScannerDataBits, setScannerDebounceMs, setScannerDelimiter, setScannerPrefixStrip, setScannerProfileId, setScannerSound, setScannerSuffixStrip, t } = props;
  return (
    <section className="card settings-card">
            <p className="subtext" style={{ marginTop: 0 }}>
              {locale === 'ru'
                ? 'COM-профили задают разделитель строки, скорость и антидребезг. Клавиатурный «wedge» в поле ввода не затрагивается — работает как обычный ввод с Enter.'
                : 'COM profiles set line delimiter, baud and debounce. Keyboard-wedge into an input is unchanged (typed chars + Enter).'}
            </p>
            <div className="form-grid">
              <label>{locale === 'ru' ? 'Профиль устройства' : 'Device profile'}
                <select
                  value={scannerProfileId}
                  onChange={(event) => {
                    const id = event.target.value;
                    setScannerProfileId(id);
                    const builtin = scannerProfiles.find((p) => p.id === id);
                    if (builtin?.defaults) {
                      const d = builtin.defaults.delimiter === '\r\n' ? '\\r\\n' : builtin.defaults.delimiter === '\n' ? '\\n' : '\\r';
                      setScannerDelimiter(d);
                      setBaudRate(String(builtin.defaults.baudRate || 9600));
                      setScannerDebounceMs(String(builtin.defaults.debounceMs ?? 300));
                      setScannerDataBits(String(builtin.defaults.dataBits || 8));
                    }
                    if (id === 'custom') setScannerProfileId('custom');
                  }}
                >
                  {(scannerProfiles.length ? scannerProfiles : [
                    { id: 'generic-cr', label: 'Generic CR', labelRu: 'Обычный CR' },
                    { id: 'generic-lf', label: 'Generic LF', labelRu: 'Обычный LF' },
                    { id: 'generic-crlf', label: 'Generic CRLF', labelRu: 'Обычный CRLF' },
                  ]).map((p: any) => (
                    <option key={p.id} value={p.id}>{locale === 'ru' ? (p.labelRu || p.label) : p.label}</option>
                  ))}
                  <option value="custom">{locale === 'ru' ? 'Свой' : 'Custom'}</option>
                </select>
              </label>
              <label>{t('baudRate')}
                <select value={baudRate} onChange={(event) => { setBaudRate(event.target.value); setScannerProfileId('custom'); }}>
                  <option value="9600">9600</option>
                  <option value="19200">19200</option>
                  <option value="38400">38400</option>
                  <option value="115200">115200</option>
                </select>
              </label>
              <label>{locale === 'ru' ? 'Разделитель' : 'Delimiter'}
                <select value={scannerDelimiter} onChange={(event) => { setScannerDelimiter(event.target.value); setScannerProfileId('custom'); }}>
                  <option value="\\r">CR (\\r)</option>
                  <option value="\\n">LF (\\n)</option>
                  <option value="\\r\\n">CRLF (\\r\\n)</option>
                </select>
              </label>
              <label>{locale === 'ru' ? 'Биты данных' : 'Data bits'}
                <select value={scannerDataBits} onChange={(event) => { setScannerDataBits(event.target.value); setScannerProfileId('custom'); }}>
                  <option value="7">7</option>
                  <option value="8">8</option>
                </select>
              </label>
              <label>{locale === 'ru' ? 'Антидребезг, мс' : 'Debounce, ms'}
                <input
                  type="number"
                  min={0}
                  max={5000}
                  value={scannerDebounceMs}
                  onChange={(event) => { setScannerDebounceMs(event.target.value); setScannerProfileId('custom'); }}
                />
              </label>
              <label>{locale === 'ru' ? 'Срезать префикс' : 'Strip prefix'}
                <input value={scannerPrefixStrip} onChange={(event) => { setScannerPrefixStrip(event.target.value); setScannerProfileId('custom'); }} placeholder="]" />
              </label>
              <label>{locale === 'ru' ? 'Срезать суффикс' : 'Strip suffix'}
                <input value={scannerSuffixStrip} onChange={(event) => { setScannerSuffixStrip(event.target.value); setScannerProfileId('custom'); }} />
              </label>
              <label>{locale === 'ru' ? 'Звук подтверждения' : 'Confirmation sound'}
                <select value={scannerSound} onChange={(event) => { setScannerSound(event.target.value); save('scannerSound', event.target.value, locale === 'ru' ? 'Звук сканера сохранён' : 'Scanner sound saved'); }}>
                  <option value="on">{locale === 'ru' ? 'Включён' : 'On'}</option>
                  <option value="off">{locale === 'ru' ? 'Выключен' : 'Off'}</option>
                </select>
              </label>
              <label>{locale === 'ru' ? 'Автоподключение к последнему порту' : 'Auto-connect last port'}
                <select value={autoConnect} onChange={(event) => { setAutoConnect(event.target.value); save('scannerAutoConnect', event.target.value, locale === 'ru' ? 'Автоподключение сохранено' : 'Auto-connect saved'); }}>
                  <option value="on">{locale === 'ru' ? 'Включено' : 'On'}</option>
                  <option value="off">{locale === 'ru' ? 'Выключено' : 'Off'}</option>
                </select>
              </label>
            </div>
            <p className="subtext">
              {locale === 'ru'
                ? 'Повторное подключение при отсутствии устройства: пауза от 2.5 с с удвоением до 30 с (без плотного цикла).'
                : 'Reconnect backoff on missing device: 2.5s doubling up to 30s (no tight loop).'}
            </p>
            <button
              className="btn btn-primary"
              onClick={async () => {
                const delim = scannerDelimiter === '\\r\\n' ? '\r\n' : scannerDelimiter === '\\n' ? '\n' : '\r';
                const profile = {
                  profileId: scannerProfileId,
                  baudRate: Number(baudRate) || 9600,
                  delimiter: delim,
                  debounceMs: Math.max(0, Number(scannerDebounceMs) || 0),
                  dataBits: Number(scannerDataBits) || 8,
                  prefixStrip: scannerPrefixStrip,
                  suffixStrip: scannerSuffixStrip,
                };
                const api = (window as any).api;
                await api.setSetting('baudRate', baudRate);
                await api.setSetting('scannerProfileId', scannerProfileId);
                await api.setSetting('scannerDelimiter', delim);
                await api.setSetting('scannerDebounceMs', String(profile.debounceMs));
                await api.setSetting('scannerDataBits', String(profile.dataBits));
                await api.setSetting('scannerPrefixStrip', scannerPrefixStrip);
                await api.setSetting('scannerSuffixStrip', scannerSuffixStrip);
                if (scannerPort) {
                  try {
                    const raw = await api.getSetting('scannerPortProfiles', '{}');
                    const map = JSON.parse(raw || '{}') || {};
                    map[scannerPort] = profile;
                    await api.setSetting('scannerPortProfiles', JSON.stringify(map));
                  } catch { /* ignore */ }
                }
                onNotice(locale === 'ru' ? 'Профиль сканера сохранён' : 'Scanner profile saved');
              }}
            >
              {t('save')}
            </button>
          </section>
  
  );
}
