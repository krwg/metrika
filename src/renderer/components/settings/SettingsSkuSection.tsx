import { useI18n } from '../../i18n';
import ThemedSelect from '../ThemedSelect';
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
  const { tr } = useI18n();
  const { locale, save, setSkuPad, setSkuSeparator, setSkuUseCategory, skuPad, skuSeparator, skuUseCategory } = props;
  return (
    <section className="card settings-card">
            <div className="form-grid">
              <label>{tr('Разрядность номера', 'Number padding')}
                <ThemedSelect
                  aria-label={tr('Разрядность номера', 'Number padding')}
                  value={skuPad}
                  onChange={(v) => { setSkuPad(v); save('sku.pad', v, tr('Разрядность сохранена', 'Padding saved')); }}
                  options={[
                    { value: '3', label: '3 (001)' },
                    { value: '4', label: '4 (0001)' },
                    { value: '5', label: '5 (00001)' },
                    { value: '6', label: '6 (000001)' },
                  ]}
                />
              </label>
              <label>{tr('Разделитель', 'Separator')}
                <ThemedSelect
                  aria-label={tr('Разделитель', 'Separator')}
                  value={skuSeparator}
                  onChange={(v) => { setSkuSeparator(v); save('sku.separator', v, tr('Разделитель сохранён', 'Separator saved')); }}
                  options={[
                    { value: '-', label: `${tr('Дефис', 'Hyphen')} (MCU-0001)` },
                    { value: '_', label: `${tr('Подчёркивание', 'Underscore')} (MCU_0001)` },
                    { value: '', label: `${tr('Без разделителя', 'None')} (MCU0001)` },
                  ]}
                />
              </label>
              <label>{tr('Приоритет префикса категории', 'Category prefix priority')}
                <ThemedSelect
                  aria-label={tr('Приоритет префикса категории', 'Category prefix priority')}
                  value={skuUseCategory}
                  onChange={(v) => { setSkuUseCategory(v); save('sku.useCategoryPrefix', v, tr('Правило префикса сохранено', 'Prefix rule saved')); }}
                  options={[
                    { value: 'on', label: tr('Сначала префикс категории', 'Category prefix first') },
                    { value: 'off', label: tr('Только по названию', 'Name heuristic only') },
                  ]}
                />
              </label>
            </div>
          </section>
  
  );
}