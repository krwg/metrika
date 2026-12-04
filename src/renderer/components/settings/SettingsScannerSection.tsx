import { useI18n } from '../../i18n';
import ThemedSelect from '../ThemedSelect';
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
  const { tr } = useI18n();
  const { autoConnect, baudRate, locale, onNotice, save, scannerDataBits, scannerDebounceMs, scannerDelimiter, scannerPort, scannerPrefixStrip, scannerProfileId, scannerProfiles, scannerSound, scannerSuffixStrip, setAutoConnect, setBaudRate, setScannerDataBits, setScannerDebounceMs, setScannerDelimiter, setScannerPrefixStrip, setScannerProfileId, setScannerSound, setScannerSuffixStrip, t } = props;
  const profileList = scannerProfiles.length ? scannerProfiles : [
    { id: 'generic-cr', label: 'Generic CR', labelRu: 'Обычный CR' },
    { id: 'generic-lf', label: 'Generic LF', labelRu: 'Обычный LF' },
    { id: 'generic-crlf', label: 'Generic CRLF', labelRu: 'Обычный CRLF' },
  ];
  const profileOptions = [
    ...profileList.map((p: any) => ({ value: p.id, label: tr(p.labelRu || p.label, p.label) })),
    { value: 'custom', label: tr('Свой', 'Custom') },
  ];
  return (
    <section className="card settings-card">
            <p className="subtext" style={{ marginTop: 0 }}>
              {tr('COM-профили задают разделитель строки, скорость и антидребезг. Клавиатурный «wedge» в поле ввода не затрагивается — работает как обычный ввод с Enter.', 'COM profiles set line delimiter, baud and debounce. Keyboard-wedge into an input is unchanged (typed chars + Enter).')}
            </p>
            <div className="form-grid">
              <label>{tr('Профиль устройства', 'Device profile')}
                <ThemedSelect
                  aria-label={tr('Профиль устройства', 'Device profile')}
                  value={scannerProfileId}
                  onChange={(id) => {
                    setScannerProfileId(id);
                    const builtin = scannerProfiles.find((p: any) => p.id === id);
                    if (builtin?.defaults) {
                      const d = builtin.defaults.delimiter === '\r\n' ? '\\r\\n' : builtin.defaults.delimiter === '\n' ? '\\n' : '\\r';
                      setScannerDelimiter(d);
                      setBaudRate(String(builtin.defaults.baudRate || 9600));
                      setScannerDebounceMs(String(builtin.defaults.debounceMs ?? 300));
                      setScannerDataBits(String(builtin.defaults.dataBits || 8));
                    }
                    if (id === 'custom') setScannerProfileId('custom');
                  }}
                  options={profileOptions}
                />
              </label>
              <label>{t('baudRate')}
                <ThemedSelect
                  aria-label={t('baudRate')}
                  value={baudRate}
                  onChange={(v) => { setBaudRate(v); setScannerProfileId('custom'); }}
                  options={[
                    { value: '9600', label: '9600' },
                    { value: '19200', label: '19200' },
                    { value: '38400', label: '38400' },
                    { value: '115200', label: '115200' },
                  ]}
                />
              </label>
              <label>{tr('Разделитель', 'Delimiter')}
                <ThemedSelect
                  aria-label={tr('Разделитель', 'Delimiter')}
                  value={scannerDelimiter}
                  onChange={(v) => { setScannerDelimiter(v); setScannerProfileId('custom'); }}
                  options={[
                    { value: '\\r', label: 'CR (\\r)' },
                    { value: '\\n', label: 'LF (\\n)' },
                    { value: '\\r\\n', label: 'CRLF (\\r\\n)' },
                  ]}
                />
              </label>
              <label>{tr('Биты данных', 'Data bits')}
                <ThemedSelect
                  aria-label={tr('Биты данных', 'Data bits')}
                  value={scannerDataBits}
                  onChange={(v) => { setScannerDataBits(v); setScannerProfileId('custom'); }}
                  options={[
                    { value: '7', label: '7' },
                    { value: '8', label: '8' },
                  ]}
                />
              </label>
              <label>{tr('Антидребезг, мс', 'Debounce, ms')}
                <input
                  type="number"
                  min={0}
                  max={5000}
                  value={scannerDebounceMs}
                  onChange={(event) => { setScannerDebounceMs(event.target.value); setScannerProfileId('custom'); }}
                />
              </label>
              <label>{tr('Срезать префикс', 'Strip prefix')}
                <input value={scannerPrefixStrip} onChange={(event) => { setScannerPrefixStrip(event.target.value); setScannerProfileId('custom'); }} placeholder="]" />
              </label>
              <label>{tr('Срезать суффикс', 'Strip suffix')}
                <input value={scannerSuffixStrip} onChange={(event) => { setScannerSuffixStrip(event.target.value); setScannerProfileId('custom'); }} />
              </label>
              <label>{tr('Звук подтверждения', 'Confirmation sound')}
                <ThemedSelect
                  aria-label={tr('Звук подтверждения', 'Confirmation sound')}
                  value={scannerSound}
                  onChange={(v) => { setScannerSound(v); save('scannerSound', v, tr('Звук сканера сохранён', 'Scanner sound saved')); }}
                  options={[
                    { value: 'on', label: tr('Включён', 'On') },
                    { value: 'off', label: tr('Выключен', 'Off') },
                  ]}
                />
              </label>
              <label>{tr('Автоподключение к последнему порту', 'Auto-connect last port')}
                <ThemedSelect
                  aria-label={tr('Автоподключение к последнему порту', 'Auto-connect last port')}
                  value={autoConnect}
                  onChange={(v) => { setAutoConnect(v); save('scannerAutoConnect', v, tr('Автоподключение сохранено', 'Auto-connect saved')); }}
                  options={[
                    { value: 'on', label: tr('Включено', 'On') },
                    { value: 'off', label: tr('Выключено', 'Off') },
                  ]}
                />
              </label>
            </div>
            <p className="subtext">
              {tr('Повторное подключение при отсутствии устройства: пауза от 2.5 с с удвоением до 30 с (без плотного цикла).', 'Reconnect backoff on missing device: 2.5s doubling up to 30s (no tight loop).')}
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
                onNotice(tr('Профиль сканера сохранён', 'Scanner profile saved'));
              }}
            >
              {t('save')}
            </button>
          </section>
  
  );
}