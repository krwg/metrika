export default function SettingsSkuSection(props: {
  locale: any;
  save: any;
  setSkuPad: any;
  setSkuSeparator: any;
  setSkuUseCategory: any;
  skuPad: any;
  skuSeparator: any;
  skuUseCategory: any;
}) {
  const { locale, save, setSkuPad, setSkuSeparator, setSkuUseCategory, skuPad, skuSeparator, skuUseCategory } = props;
  return (
    <section className="card settings-card">
            <div className="form-grid">
              <label>{locale === 'ru' ? 'Разрядность номера' : 'Number padding'}
                <select value={skuPad} onChange={(event) => { setSkuPad(event.target.value); save('sku.pad', event.target.value, locale === 'ru' ? 'Разрядность сохранена' : 'Padding saved'); }}>
                  <option value="3">3 (001)</option>
                  <option value="4">4 (0001)</option>
                  <option value="5">5 (00001)</option>
                  <option value="6">6 (000001)</option>
                </select>
              </label>
              <label>{locale === 'ru' ? 'Разделитель' : 'Separator'}
                <select value={skuSeparator} onChange={(event) => { setSkuSeparator(event.target.value); save('sku.separator', event.target.value, locale === 'ru' ? 'Разделитель сохранён' : 'Separator saved'); }}>
                  <option value="-">{locale === 'ru' ? 'Дефис' : 'Hyphen'} (MCU-0001)</option>
                  <option value="_">{locale === 'ru' ? 'Подчёркивание' : 'Underscore'} (MCU_0001)</option>
                  <option value="">{locale === 'ru' ? 'Без разделителя' : 'None'} (MCU0001)</option>
                </select>
              </label>
              <label>{locale === 'ru' ? 'Приоритет префикса категории' : 'Category prefix priority'}
                <select value={skuUseCategory} onChange={(event) => { setSkuUseCategory(event.target.value); save('sku.useCategoryPrefix', event.target.value, locale === 'ru' ? 'Правило префикса сохранено' : 'Prefix rule saved'); }}>
                  <option value="on">{locale === 'ru' ? 'Сначала префикс категории' : 'Category prefix first'}</option>
                  <option value="off">{locale === 'ru' ? 'Только по названию' : 'Name heuristic only'}</option>
                </select>
              </label>
            </div>
          </section>
  
  );
}
