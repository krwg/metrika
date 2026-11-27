export default function SettingsPrintSection(props: {
  locale: any;
  print: any;
  savePrint: any;
  t: any;
}) {
  const { locale, print, savePrint, t } = props;
  return (
    <section className="card settings-card">
            <div className="form-grid">
              <label>{locale === 'ru' ? 'Тип штрихкода на этикетке' : 'Label barcode type'}
                <select value={print.barcodeType} onChange={(event) => savePrint({ ...print, barcodeType: event.target.value })}>
                  <option value="code128">Code 128</option>
                  <option value="qrcode">QR Code</option>
                  <option value="datamatrix">Data Matrix</option>
                  <option value="ean13">EAN-13</option>
                  <option value="code39">Code 39</option>
                </select>
              </label>
              <label>{locale === 'ru' ? 'Ширина этикетки, мм' : 'Label width, mm'}
                <input type="number" min="20" max="120" value={print.labelWidthMm} onChange={(event) => savePrint({ ...print, labelWidthMm: Number(event.target.value) || 60 })} />
              </label>
              <label>{locale === 'ru' ? 'Высота этикетки, мм' : 'Label height, mm'}
                <input type="number" min="15" max="100" value={print.labelHeightMm} onChange={(event) => savePrint({ ...print, labelHeightMm: Number(event.target.value) || 40 })} />
              </label>
              <label>{locale === 'ru' ? 'Копий на штрихкод' : 'Copies per barcode'}
                <input type="number" min="1" max="20" value={print.copies} onChange={(event) => savePrint({ ...print, copies: Math.max(1, Number(event.target.value) || 1) })} />
              </label>
              <label>{locale === 'ru' ? 'Показывать название' : 'Show name'}
                <select value={print.showName ? 'on' : 'off'} onChange={(event) => savePrint({ ...print, showName: event.target.value === 'on' })}>
                  <option value="on">{locale === 'ru' ? 'Да' : 'Yes'}</option>
                  <option value="off">{locale === 'ru' ? 'Нет' : 'No'}</option>
                </select>
              </label>
              <label>{t('showSku')}
                <select value={print.showSku ? 'on' : 'off'} onChange={(event) => savePrint({ ...print, showSku: event.target.value === 'on' })}>
                  <option value="on">{locale === 'ru' ? 'Да' : 'Yes'}</option>
                  <option value="off">{locale === 'ru' ? 'Нет' : 'No'}</option>
                </select>
              </label>
              <label>{locale === 'ru' ? 'Показывать цену' : 'Show price'}
                <select value={print.showPrice !== false ? 'on' : 'off'} onChange={(event) => savePrint({ ...print, showPrice: event.target.value === 'on' })}>
                  <option value="on">{locale === 'ru' ? 'Да' : 'Yes'}</option>
                  <option value="off">{locale === 'ru' ? 'Нет' : 'No'}</option>
                </select>
              </label>
            </div>
            <div className="section-label" style={{ marginTop: 18 }}>{locale === 'ru' ? 'Документы склада (какие формы предлагать)' : 'Warehouse documents (available forms)'}</div>
            <div className="settings-check-grid">
              {[
                ['docsAct', locale === 'ru' ? 'Акт (МХ / М-11) и опись ИНВ-3' : 'Act (MH / M-11) and INV-3'],
                ['docsWaybill', locale === 'ru' ? 'Накладная (М-15)' : 'Waybill (M-15)'],
                ['docsReceipt', locale === 'ru' ? 'Чек / квитанция' : 'Receipt'],
                ['docsWorkOrder', locale === 'ru' ? 'Заказ / заказ-наряд' : 'Order / work order'],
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
