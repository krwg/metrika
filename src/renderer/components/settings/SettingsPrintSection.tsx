import { useI18n } from '../../i18n';
import ThemedSelect from '../ThemedSelect';
export default function SettingsPrintSection(props: {
  locale: any;
  print: any;
  savePrint: any;
  t: any;
}) {
  const { tr } = useI18n();
  const { locale, print, savePrint, t } = props;
  const yesNo = [
    { value: 'on', label: tr('Да', 'Yes') },
    { value: 'off', label: tr('Нет', 'No') },
  ];
  return (
    <section className="card settings-card">
            <div className="form-grid">
              <label>{tr('Тип штрихкода на этикетке', 'Label barcode type')}
                <ThemedSelect
                  aria-label={tr('Тип штрихкода на этикетке', 'Label barcode type')}
                  value={print.barcodeType}
                  onChange={(v) => savePrint({ ...print, barcodeType: v })}
                  options={[
                    { value: 'code128', label: 'Code 128' },
                    { value: 'qrcode', label: 'QR Code' },
                    { value: 'datamatrix', label: 'Data Matrix' },
                    { value: 'ean13', label: 'EAN-13' },
                    { value: 'code39', label: 'Code 39' },
                  ]}
                />
              </label>
              <label>{tr('Ширина этикетки, мм', 'Label width, mm')}
                <input type="number" min="20" max="120" value={print.labelWidthMm} onChange={(event) => savePrint({ ...print, labelWidthMm: Number(event.target.value) || 60 })} />
              </label>
              <label>{tr('Высота этикетки, мм', 'Label height, mm')}
                <input type="number" min="15" max="100" value={print.labelHeightMm} onChange={(event) => savePrint({ ...print, labelHeightMm: Number(event.target.value) || 40 })} />
              </label>
              <label>{tr('Копий на штрихкод', 'Copies per barcode')}
                <input type="number" min="1" max="20" value={print.copies} onChange={(event) => savePrint({ ...print, copies: Math.max(1, Number(event.target.value) || 1) })} />
              </label>
              <label>{tr('Показывать название', 'Show name')}
                <ThemedSelect
                  aria-label={tr('Показывать название', 'Show name')}
                  value={print.showName ? 'on' : 'off'}
                  onChange={(v) => savePrint({ ...print, showName: v === 'on' })}
                  options={yesNo}
                />
              </label>
              <label>{t('showSku')}
                <ThemedSelect
                  aria-label={t('showSku')}
                  value={print.showSku ? 'on' : 'off'}
                  onChange={(v) => savePrint({ ...print, showSku: v === 'on' })}
                  options={yesNo}
                />
              </label>
              <label>{tr('Показывать цену', 'Show price')}
                <ThemedSelect
                  aria-label={tr('Показывать цену', 'Show price')}
                  value={print.showPrice !== false ? 'on' : 'off'}
                  onChange={(v) => savePrint({ ...print, showPrice: v === 'on' })}
                  options={yesNo}
                />
              </label>
            </div>
            <div className="section-label" style={{ marginTop: 18 }}>{tr('Документы склада (какие формы предлагать)', 'Warehouse documents (available forms)')}</div>
            <div className="settings-check-grid">
              {[
                ['docsAct', tr('Акт (МХ / М-11) и опись ИНВ-3', 'Act (MH / M-11) and INV-3')],
                ['docsWaybill', tr('Накладная (М-15)', 'Waybill (M-15)')],
                ['docsReceipt', tr('Чек / квитанция', 'Receipt')],
                ['docsWorkOrder', tr('Заказ / заказ-наряд', 'Order / work order')],
              ].map(([key, label]) => (
                <label key={key} className="settings-check">
                  <input type="checkbox" checked={Boolean((print as any)[key])} onChange={(event) => savePrint({ ...print, [key]: event.target.checked })} />
                  {label}
                </label>
              ))}
            </div>
          </section>
  
  );
}