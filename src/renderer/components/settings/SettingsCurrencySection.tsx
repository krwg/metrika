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
  const { currencyCode, currencySymbol, expiryWarnDays, locale, notifyCurrencyChanged, reserveAutoRelease, reserveStaleDays, save, setCurrencyCode, setCurrencySymbol, setExpiryWarnDays, setReserveAutoRelease, setReserveStaleDays, setWarnOverMax, t, warnOverMax } = props;
  return (
    <section className="card settings-card">
            <p className="subtext">{locale === 'ru'
              ? 'Валюта учёта, максимальные остатки, срок годности партий и политика зависших резервов. Максимум задаётся в карточке товара; пополнение не предлагает сверх лимита.'
              : 'Organization currency, max-stock, lot expiry and hung-reserve policy. Cap is set on the item card; replenishment will not suggest above the limit.'}</p>
            <div className="form-grid">
              <label>{locale === 'ru' ? 'Код валюты' : 'Currency code'}
                <select value={currencyCode} onChange={(event) => {
                  const code = event.target.value;
                  setCurrencyCode(code);
                  const preset = ({ RUB: '₽', USD: '$', EUR: '€', KZT: '₸', BYN: 'Br' } as Record<string, string>)[code];
                  if (preset) setCurrencySymbol(preset);
                }}>
                  <option value="RUB">RUB — рубль</option>
                  <option value="USD">USD — доллар</option>
                  <option value="EUR">EUR — евро</option>
                  <option value="KZT">KZT — тенге</option>
                  <option value="BYN">BYN — бел. рубль</option>
                  <option value="OTHER">{locale === 'ru' ? 'Другая' : 'Other'}</option>
                </select>
              </label>
              <label>{locale === 'ru' ? 'Символ в интерфейсе' : 'Display symbol'}
                <input value={currencySymbol} onChange={(event) => setCurrencySymbol(event.target.value)} maxLength={4} placeholder="₽" />
              </label>
              <label>{locale === 'ru' ? 'Подсветка сверх максимума' : 'Highlight over max'}
                <select value={warnOverMax} onChange={(event) => setWarnOverMax(event.target.value)}>
                  <option value="on">{locale === 'ru' ? 'Включена' : 'On'}</option>
                  <option value="off">{locale === 'ru' ? 'Выключена' : 'Off'}</option>
                </select>
              </label>
              <label>{locale === 'ru' ? 'Предупреждать о сроке, дн.' : 'Expiry warn window, days'}
                <input
                  type="number"
                  min={1}
                  max={365}
                  value={expiryWarnDays}
                  onChange={(event) => setExpiryWarnDays(event.target.value)}
                />
              </label>
              <label>{locale === 'ru' ? 'Резерв «зависший» через, дн.' : 'Reserve stale after, days'}
                <input
                  type="number"
                  min={1}
                  max={365}
                  value={reserveStaleDays}
                  onChange={(event) => setReserveStaleDays(event.target.value)}
                  title={locale === 'ru' ? 'Если заказ-наряд без движения дольше этого срока — в Центре качества как зависший' : 'Work orders idle longer than this appear as hung in Quality'}
                />
              </label>
              <label>{locale === 'ru' ? 'Автоснятие зависших резервов' : 'Auto-release hung reserves'}
                <select value={reserveAutoRelease} onChange={(event) => setReserveAutoRelease(event.target.value)}>
                  <option value="off">{locale === 'ru' ? 'Выкл. (только вручную)' : 'Off (manual only)'}</option>
                  <option value="on">{locale === 'ru' ? 'Вкл. при проверке качества' : 'On (during health check)'}</option>
                </select>
              </label>
            </div>
            <p className="subtext" style={{ marginTop: 8 }}>
              {locale === 'ru'
                ? 'Автоснятие возвращает заказ-наряд в черновик и освобождает резерв. Включается осторожно — лучше сначала смотреть список в Центре качества.'
                : 'Auto-release returns the work order to draft and frees stock. Prefer reviewing hung reserves in Quality first.'}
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
                  locale === 'ru' ? 'Валюта, остатки и политика резервов сохранены' : 'Currency, stock and reserve policies saved');
                notifyCurrencyChanged();
              }}
            >{t('save')}</button>
          </section>
  
  );
}
