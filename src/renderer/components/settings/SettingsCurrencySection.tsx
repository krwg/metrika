import { useI18n } from '../../i18n';
import ThemedSelect from '../ThemedSelect';
export default function SettingsCurrencySection(props: {
  currencyCode: any;
  currencySymbol: any;
  expiryWarnDays: any;
  locale: any;
  notifyCurrencyChanged: any;
  reserveAutoRelease: any;
  reserveStaleDays: any;
  save: any;
  setCurrencyCode: any;
  setCurrencySymbol: any;
  setExpiryWarnDays: any;
  setReserveAutoRelease: any;
  setReserveStaleDays: any;
  setWarnOverMax: any;
  t: any;
  warnOverMax: any;
}) {
  const { tr } = useI18n();
  const { currencyCode, currencySymbol, expiryWarnDays, locale, notifyCurrencyChanged, reserveAutoRelease, reserveStaleDays, save, setCurrencyCode, setCurrencySymbol, setExpiryWarnDays, setReserveAutoRelease, setReserveStaleDays, setWarnOverMax, t, warnOverMax } = props;
  return (
    <section className="card settings-card">
            <p className="subtext">{tr('Валюта учёта, максимальные остатки, срок годности партий и политика зависших резервов. Максимум задаётся в карточке товара; пополнение не предлагает сверх лимита.', 'Organization currency, max-stock, lot expiry and hung-reserve policy. Cap is set on the item card; replenishment will not suggest above the limit.')}</p>
            <div className="form-grid">
              <label>{tr('Код валюты', 'Currency code')}
                <ThemedSelect
                  aria-label={tr('Код валюты', 'Currency code')}
                  value={currencyCode}
                  onChange={(code) => {
                    setCurrencyCode(code);
                    const preset = ({ RUB: '₽', USD: '$', EUR: '€', KZT: '₸', BYN: 'Br' } as Record<string, string>)[code];
                    if (preset) setCurrencySymbol(preset);
                  }}
                  options={[
                    { value: 'RUB', label: 'RUB — рубль' },
                    { value: 'USD', label: 'USD — доллар' },
                    { value: 'EUR', label: 'EUR — евро' },
                    { value: 'KZT', label: 'KZT — тенге' },
                    { value: 'BYN', label: 'BYN — бел. рубль' },
                    { value: 'OTHER', label: tr('Другая', 'Other') },
                  ]}
                />
              </label>
              <label>{tr('Символ в интерфейсе', 'Display symbol')}
                <input value={currencySymbol} onChange={(event) => setCurrencySymbol(event.target.value)} maxLength={4} placeholder="₽" />
              </label>
              <label>{tr('Подсветка сверх максимума', 'Highlight over max')}
                <ThemedSelect
                  aria-label={tr('Подсветка сверх максимума', 'Highlight over max')}
                  value={warnOverMax}
                  onChange={setWarnOverMax}
                  options={[
                    { value: 'on', label: tr('Включена', 'On') },
                    { value: 'off', label: tr('Выключена', 'Off') },
                  ]}
                />
              </label>
              <label>{tr('Предупреждать о сроке, дн.', 'Expiry warn window, days')}
                <input
                  type="number"
                  min={1}
                  max={365}
                  value={expiryWarnDays}
                  onChange={(event) => setExpiryWarnDays(event.target.value)}
                />
              </label>
              <label>{tr('Резерв «зависший» через, дн.', 'Reserve stale after, days')}
                <input
                  type="number"
                  min={1}
                  max={365}
                  value={reserveStaleDays}
                  onChange={(event) => setReserveStaleDays(event.target.value)}
                  title={tr('Если заказ-наряд без движения дольше этого срока — в Центре качества как зависший', 'Work orders idle longer than this appear as hung in Quality')}
                />
              </label>
              <label>{tr('Автоснятие зависших резервов', 'Auto-release hung reserves')}
                <ThemedSelect
                  aria-label={tr('Автоснятие зависших резервов', 'Auto-release hung reserves')}
                  value={reserveAutoRelease}
                  onChange={setReserveAutoRelease}
                  options={[
                    { value: 'off', label: tr('Выкл. (только вручную)', 'Off (manual only)') },
                    { value: 'on', label: tr('Вкл. при проверке качества', 'On (during health check)') },
                  ]}
                />
              </label>
            </div>
            <p className="subtext" style={{ marginTop: 8 }}>
              {tr('Автоснятие возвращает заказ-наряд в черновик и освобождает резерв. Включается осторожно — лучше сначала смотреть список в Центре качества.', 'Auto-release returns the work order to draft and frees stock. Prefer reviewing hung reserves in Quality first.')}
            </p>
            <button
              className="btn btn-primary"
              type="button"
              onClick={async () => {
                const days = String(Math.min(365, Math.max(1, Number(expiryWarnDays) || 30)));
                const stale = String(Math.min(365, Math.max(1, Number(reserveStaleDays) || 7)));
                setExpiryWarnDays(days);
                setReserveStaleDays(stale);
                await save('currency.code', currencyCode, '');
                await save('currency.symbol', currencySymbol.trim() || '₽', '');
                await save('stock.warn_over_max', warnOverMax, '');
                await save('stock.expiry_warn_days', days, '');
                await save('stock.reserve_stale_days', stale, '');
                await save('stock.reserve_auto_release', reserveAutoRelease === 'on' ? 'on' : 'off',
                  tr('Валюта, остатки и политика резервов сохранены', 'Currency, stock and reserve policies saved'));
                notifyCurrencyChanged();
              }}
            >{t('save')}</button>
          </section>
  
  );
}