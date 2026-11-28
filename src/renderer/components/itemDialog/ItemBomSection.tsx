import { isBomType } from './itemDialogShared';
import { useI18n } from '../../i18n';

function bomSectionTitleI18n(t: string, tr: (ru: string, en: string) => string) {
  if (t === 'pack') return tr('Состав упаковки', 'Pack contents');
  if (t === 'set') return tr('Состав набора', 'Set contents');
  return tr('Состав комплекта', 'Kit contents');
}

function itemTypeLabelI18n(type: string | undefined, tr: (ru: string, en: string) => string) {
  const map: Record<string, [string, string]> = {
    product: ['Товар', 'Product'],
    service: ['Услуга', 'Service'],
    pack: ['Упаковка', 'Pack'],
    set: ['Набор', 'Set'],
    kit: ['Комплект', 'Kit'],
  };
  const pair = map[String(type || '')];
  return pair ? tr(pair[0], pair[1]) : tr('единицу', 'unit');
}

export type ItemBomSectionProps = {
  item: any;
  form: any;
  canEdit: boolean;
  kitParts: any[];
  bomVersions: any[];
  bomVersionId: number | '';
  setBomVersionId: (v: number | '') => void;
  setKitParts: (v: any[]) => void;
  setTechOps: (v: any[]) => void;
  setBomVersions: (v: any[]) => void;
  techOps: any[];
  techTitle: string;
  setTechTitle: (v: string) => void;
  techMinutes: number;
  setTechMinutes: (v: number) => void;
  catalog: any[];
  kitPick: string;
  setKitPick: (v: string) => void;
  kitQty: number;
  setKitQty: (v: number) => void;
  unpackLocId: string;
  setUnpackLocId: (v: string) => void;
  unpackQty: number;
  setUnpackQty: (v: number) => void;
  unpackContentQty: string;
  setUnpackContentQty: (v: string) => void;
  unpackBusy: boolean;
  setUnpackBusy: (v: boolean) => void;
  onHand: number;
  symbol: string;
  setError: (v: string) => void;
  onNotice: (msg: string) => void;
  reloadItem: (id: number) => Promise<void>;
  onChanged: () => void;
};

export default function ItemBomSection(props: ItemBomSectionProps) {
  const { tr, locale } = useI18n();
  const numberLocale = locale === 'en' ? 'en-US' : 'ru-RU';
  const {
    item, form, canEdit, kitParts, bomVersions, bomVersionId, setBomVersionId, setKitParts, setTechOps, setBomVersions,
    techOps, techTitle, setTechTitle, techMinutes, setTechMinutes, catalog, kitPick, setKitPick, kitQty, setKitQty,
    unpackLocId, setUnpackLocId, unpackQty, setUnpackQty, unpackContentQty, setUnpackContentQty, unpackBusy, setUnpackBusy,
    onHand, symbol, setError, onNotice, reloadItem, onChanged,
  } = props;
  if (!(isBomType(String(item.item_type || form.item_type)) || kitParts.length > 0)) return null;
  return (
              <div className="wizard-stock" style={{ marginTop: 12 }}>
                <div className="section-label">{bomSectionTitleI18n(String(item.item_type || 'kit'), tr)}</div>
                <p className="subtext">
                  {tr(
                    `Цена этой карточки — за 1 ${itemTypeLabelI18n(item.item_type, tr)} (закупаемую упаковку). При приёмке PO упаковка по умолчанию разбирается на штуки компонента; себестоимость шт = цена уп. ÷ кол-во в уп.`,
                    `This card price is per 1 ${itemTypeLabelI18n(item.item_type, tr)} (purchased pack). On PO receipt the pack unpacks to component pieces by default; unit cost = pack price ÷ qty per pack.`,
                  )}
                </p>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', marginBottom: 10 }}>
                  <label className="subtext" style={{ display: 'inline-flex', gap: 6, alignItems: 'center' }}>
                    {tr('Версия BOM', 'BOM version')}
                    <select
                      value={bomVersionId}
                      onChange={async (e) => {
                        const vid = e.target.value ? Number(e.target.value) : '';
                        setBomVersionId(vid);
                        if (!vid || !item.id) return;
                        try {
                          setKitParts(await (window as any).api.listKitComponents(item.id, vid) || []);
                          setTechOps(await (window as any).api.listTechOperations(item.id, vid) || []);
                        } catch (err: any) {
                          setError(err?.message || tr('Не удалось загрузить версию', 'Failed to load version'));
                        }
                      }}
                    >
                      {bomVersions.map((v) => (
                        <option key={v.id} value={v.id}>
                          {v.code}{v.name ? ` · ${v.name}` : ''}{v.is_default ? ' ★' : ''} · {v.component_count || 0} {tr('поз.', 'lines')}
                        </option>
                      ))}
                    </select>
                  </label>
                  {canEdit && bomVersionId && (
                    <>
                      <button
                        type="button"
                        className="btn btn-secondary"
                        onClick={async () => {
                          try {
                            const created = await (window as any).api.copyBomVersion(item.id, bomVersionId);
                            const versions = await (window as any).api.listBomVersions(item.id);
                            setBomVersions(versions || []);
                            if (created?.id) {
                              setBomVersionId(Number(created.id));
                              setKitParts(await (window as any).api.listKitComponents(item.id, created.id) || []);
                              setTechOps(await (window as any).api.listTechOperations(item.id, created.id) || []);
                            }
                            onNotice(tr('Версия скопирована', 'Version copied'));
                          } catch (err: any) {
                            setError(err?.message || tr('Не удалось скопировать версию', 'Failed to copy version'));
                          }
                        }}
                      >
                        {tr('Копия версии', 'Copy version')}
                      </button>
                      <button
                        type="button"
                        className="btn btn-secondary"
                        onClick={async () => {
                          try {
                            setBomVersions(await (window as any).api.setDefaultBomVersion(item.id, bomVersionId));
                            onNotice(tr('Версия по умолчанию обновлена', 'Default version updated'));
                          } catch (err: any) {
                            setError(err?.message || tr('Не удалось назначить', 'Failed to set default'));
                          }
                        }}
                      >
                        {tr('Сделать основной', 'Set as default')}
                      </button>
                    </>
                  )}
                </div>
                {kitParts.length === 0 && <p className="subtext">{tr('Компоненты не заданы — добавьте товары в состав.', 'No components yet — add items to the BOM.')}</p>}
                {kitParts.map((row) => (
                  <div key={row.id} style={{ borderBottom: '1px solid var(--border)', paddingBottom: 8, marginBottom: 8 }}>
                    <div className="wizard-stock-row">
                      <span>
                        <button type="button" className="btn btn-text" style={{ padding: 0 }} onClick={() => void reloadItem(row.id)}>
                          {row.name}
                        </button>
                        <small className="subtext">
                          {row.sku || row.barcode || '—'} · {tr('на складе', 'on hand')} {row.on_hand}
                          {Number(row.scrap_pct) > 0 ? ` · ${tr('отход', 'scrap')} ${row.scrap_pct}% → ${tr('норма', 'net')} ${row.demand_qty ?? row.quantity}` : ''}
                        </small>
                      </span>
                      <strong>×{row.quantity}</strong>
                      {canEdit && (
                        <button
                          type="button"
                          className="btn btn-text"
                          onClick={async () => {
                            try {
                              setKitParts(await (window as any).api.removeKitComponent(item.id, row.id, bomVersionId || undefined));
                              onNotice(tr('Компонент убран', 'Component removed'));
                            } catch (e: any) {
                              setError(e?.message || tr('Не удалось убрать', 'Failed to remove'));
                            }
                          }}
                        >
                          {tr('Убрать', 'Remove')}
                        </button>
                      )}
                    </div>
                    {canEdit && (
                      <div style={{ display: 'flex', gap: 8, marginTop: 6, flexWrap: 'wrap', alignItems: 'center' }}>
                        <label className="subtext" style={{ display: 'inline-flex', gap: 4, alignItems: 'center' }}>
                          {tr('Отход %', 'Scrap %')}
                          <input
                            type="number"
                            min={0}
                            max={100}
                            step={0.1}
                            defaultValue={Number(row.scrap_pct) || 0}
                            style={{ width: 64 }}
                            onBlur={async (e) => {
                              const scrap = Math.max(0, Math.min(100, Number(e.target.value) || 0));
                              try {
                                setKitParts(await (window as any).api.upsertKitComponent(item.id, row.id, row.quantity, { scrap_pct: scrap, bom_version_id: bomVersionId || undefined }));
                              } catch (err: any) {
                                setError(err?.message || tr('Не удалось сохранить отход', 'Failed to save scrap'));
                              }
                            }}
                          />
                        </label>
                        <select
                          defaultValue=""
                          style={{ flex: '1 1 160px' }}
                          onChange={async (e) => {
                            const altId = Number(e.target.value);
                            e.target.value = '';
                            if (!altId) return;
                            try {
                              setKitParts(await (window as any).api.upsertKitAlternative(item.id, row.id, altId, { priority: 1, quantity_factor: 1, bom_version_id: bomVersionId || undefined }));
                              onNotice(tr('Альтернатива добавлена', 'Alternate added'));
                            } catch (err: any) {
                              setError(err?.message || tr('Не удалось добавить альтернативу', 'Failed to add alternate'));
                            }
                          }}
                        >
                          <option value="">{tr('+ заменитель…', '+ substitute…')}</option>
                          {catalog
                            .filter((c) => c.id !== item.id && c.id !== row.id && c.item_type !== 'service' && !isBomType(c.item_type)
                              && !(row.alternatives || []).some((a: any) => a.id === c.id))
                            .slice(0, 300)
                            .map((c) => (
                              <option key={c.id} value={c.id}>{c.name}</option>
                            ))}
                        </select>
                      </div>
                    )}
                    {(row.alternatives || []).length > 0 && (
                      <div style={{ marginTop: 6, paddingLeft: 8 }}>
                        <div className="subtext">{tr('Альтернативы (при сборке, если нет основного):', 'Alternates (used in assembly if primary is short):')}</div>
                        {(row.alternatives || []).map((alt: any) => (
                          <div key={alt.id} className="wizard-stock-row" style={{ marginTop: 2 }}>
                            <span>
                              <button type="button" className="btn btn-text" style={{ padding: 0 }} onClick={() => void reloadItem(alt.id)}>
                                {alt.name}
                              </button>
                              <small className="subtext">×{alt.quantity_factor || 1} · {tr('склад', 'stock')} {alt.on_hand}</small>
                            </span>
                            {canEdit && (
                              <button
                                type="button"
                                className="btn btn-text"
                                onClick={async () => {
                                  try {
                                    setKitParts(await (window as any).api.removeKitAlternative(item.id, row.id, alt.id, bomVersionId || undefined));
                                  } catch (err: any) {
                                    setError(err?.message || tr('Не удалось убрать', 'Failed to remove'));
                                  }
                                }}
                              >
                                ×
                              </button>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
                {canEdit && (
                  <div style={{ display: 'flex', gap: 8, marginTop: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                    <select value={kitPick} onChange={(e) => setKitPick(e.target.value)} style={{ flex: '1 1 180px' }}>
                      <option value="">{tr('Добавить компонент…', 'Add component…')}</option>
                      {catalog
                        .filter((row) => row.id !== item.id && row.item_type !== 'service' && !isBomType(row.item_type) && !kitParts.some((p) => p.id === row.id))
                        .slice(0, 400)
                        .map((row) => (
                          <option key={row.id} value={row.id}>{row.name}{row.sku ? ` · ${row.sku}` : ''}</option>
                        ))}
                    </select>
                    <input
                      type="number"
                      min={1}
                      value={kitQty}
                      onChange={(e) => setKitQty(Math.max(1, Number(e.target.value) || 1))}
                      style={{ width: 72 }}
                      title={tr('Количество на 1 упаковку/набор/комплект', 'Qty per pack/set/kit')}
                    />
                    <button
                      type="button"
                      className="btn btn-secondary"
                      disabled={!kitPick}
                      onClick={async () => {
                        try {
                          setKitParts(await (window as any).api.upsertKitComponent(item.id, Number(kitPick), kitQty, { scrap_pct: 0, bom_version_id: bomVersionId || undefined }));
                          setKitPick('');
                          setKitQty(1);
                          onNotice(tr('Компонент добавлен', 'Component added'));
                          if (bomVersionId) setBomVersions(await (window as any).api.listBomVersions(item.id) || bomVersions);
                        } catch (e: any) {
                          setError(e?.message || tr('Не удалось добавить', 'Failed to add'));
                        }
                      }}
                    >
                      {tr('Добавить', 'Add')}
                    </button>
                  </div>
                )}
                <div style={{ marginTop: 14, paddingTop: 12, borderTop: '1px solid var(--border)' }}>
                  <div className="section-label">{tr('Техоперации · нормы времени', 'Routing · time standards')}</div>
                  <p className="subtext">
                    {tr('Маршрут изготовления для версии BOM. Нормы (мин) подтягиваются в заказ-наряд кнопкой «Из спецификации».', 'Manufacturing route for this BOM version. Time standards (min) sync to work orders via From BOM.')}
                    {techOps.length > 0
                      ? ` ${tr('Сумма норм:', 'Total standards:')} ${techOps.reduce((s, o) => s + (Number(o.norm_minutes) || 0), 0)} ${tr('мин.', 'min')}`
                      : ''}
                  </p>
                  {techOps.map((op) => (
                    <div key={op.id} className="wizard-stock-row" style={{ marginTop: 4 }}>
                      <span>
                        {op.title}
                        <small className="subtext">
                          {Number(op.norm_minutes) || 0} {tr('мин', 'min')}
                          {op.workplace ? ` · ${op.workplace}` : ''}
                        </small>
                      </span>
                      {canEdit && (
                        <button
                          type="button"
                          className="btn btn-text"
                          onClick={async () => {
                            try {
                              setTechOps(await (window as any).api.deleteTechOperation(op.id) || []);
                            } catch (err: any) {
                              setError(err?.message || tr('Не удалось удалить', 'Failed to delete'));
                            }
                          }}
                        >
                          {tr('Убрать', 'Remove')}
                        </button>
                      )}
                    </div>
                  ))}
                  {canEdit && (
                    <div style={{ display: 'flex', gap: 8, marginTop: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                      <input
                        placeholder={tr('Операция (пайка, сборка, ОТК…)', 'Operation (solder, assembly, QC…)')}
                        value={techTitle}
                        onChange={(e) => setTechTitle(e.target.value)}
                        style={{ flex: '1 1 180px' }}
                      />
                      <input
                        type="number"
                        min={0}
                        step={1}
                        value={techMinutes}
                        onChange={(e) => setTechMinutes(Math.max(0, Number(e.target.value) || 0))}
                        style={{ width: 72 }}
                        title={tr('Норма, мин', 'Standard, min')}
                      />
                      <button
                        type="button"
                        className="btn btn-secondary"
                        disabled={!techTitle.trim() || !bomVersionId}
                        onClick={async () => {
                          try {
                            await (window as any).api.saveTechOperation({
                              kit_item_id: item.id,
                              bom_version_id: bomVersionId || undefined,
                              title: techTitle.trim(),
                              norm_minutes: techMinutes,
                            });
                            setTechOps(await (window as any).api.listTechOperations(item.id, bomVersionId || undefined) || []);
                            setTechTitle('');
                            onNotice(tr('Техоперация добавлена', 'Routing step added'));
                          } catch (err: any) {
                            setError(err?.message || tr('Не удалось сохранить', 'Failed to save'));
                          }
                        }}
                      >
                        {tr('+ операция', '+ step')}
                      </button>
                    </div>
                  )}
                </div>

                {kitParts.length > 0 && onHand > 0 && (
                  <div style={{ marginTop: 12, paddingTop: 10, borderTop: '1px solid var(--border)' }}>
                    <div className="section-label">{tr('Разобрать на остатке', 'Unpack on hand')}</div>
                    <p className="subtext">
                      {tr('Списать упаковки с ячейки и оприходовать штуки. Цена карточки упаковки не меняется.', 'Issue packs from bin and receive pieces. Pack card price is unchanged.')}
                      {item.cost_price != null && Number(unpackContentQty || kitParts.reduce((s, p) => s + Number(p.quantity), 0)) > 0
                        ? ` ${tr('Себестоимость шт ≈', 'Unit cost ≈')} ${(Number(item.cost_price) / Number(unpackContentQty || kitParts.reduce((s, p) => s + Number(p.quantity), 0))).toLocaleString(numberLocale, { maximumFractionDigits: 4 })} ${symbol}`
                        : ''}
                    </p>
                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                      <select
                        value={unpackLocId}
                        onChange={(e) => setUnpackLocId(e.target.value)}
                        style={{ minWidth: 160 }}
                      >
                        <option value="">{tr('Ячейка…', 'Bin…')}</option>
                        {(item.stock || [])
                          .filter((s: any) => Number(s.on_hand ?? s.quantity ?? 0) > 0)
                          .map((s: any) => (
                            <option key={s.id} value={s.id}>
                              {s.name} ({s.on_hand ?? s.quantity})
                            </option>
                          ))}
                      </select>
                      <input
                        type="number"
                        min={1}
                        style={{ width: 72 }}
                        value={unpackQty}
                        onChange={(e) => setUnpackQty(Math.max(1, Number(e.target.value) || 1))}
                        title={tr('Сколько упаковок разобрать', 'How many packs to unpack')}
                      />
                      <input
                        type="number"
                        min={1}
                        style={{ width: 88 }}
                        value={unpackContentQty}
                        onChange={(e) => setUnpackContentQty(e.target.value)}
                        placeholder={tr(`шт в уп. (${kitParts.reduce((s, p) => s + Number(p.quantity), 0) || '…'})`, `pcs/pack (${kitParts.reduce((s, p) => s + Number(p.quantity), 0) || '…'})`)}
                        title={tr('Фактическое кол-во штук в одной упаковке', 'Actual pieces per pack')}
                      />
                      <button
                        type="button"
                        className="btn btn-secondary"
                        disabled={unpackBusy || !unpackLocId || !(unpackQty > 0)}
                        onClick={async () => {
                          setUnpackBusy(true);
                          try {
                            const result = await (window as any).api.unpackPackStock({
                              item_id: item.id,
                              location_id: Number(unpackLocId),
                              quantity: unpackQty,
                              content_qty: unpackContentQty === '' ? undefined : Number(unpackContentQty),
                            });
                            onNotice(tr(
                              `Разобрано ${result.pack_qty} уп. → ${result.pieces} шт${result.piece_cost != null ? ` · ${Number(result.piece_cost).toLocaleString(numberLocale, { maximumFractionDigits: 4 })} ${symbol}/шт` : ''}`,
                              `Unpacked ${result.pack_qty} pack(s) → ${result.pieces} pc${result.piece_cost != null ? ` · ${Number(result.piece_cost).toLocaleString(numberLocale, { maximumFractionDigits: 4 })} ${symbol}/pc` : ''}`,
                            ));
                            await reloadItem(item.id);
                            onChanged();
                            setError('');
                          } catch (e: any) {
                            setError(e?.message || tr('Не удалось разобрать', 'Failed to unpack'));
                          } finally {
                            setUnpackBusy(false);
                          }
                        }}
                      >
                        {tr('Разобрать', 'Unpack')}
                      </button>
                    </div>
                  </div>
                )}
              </div>
  );
}
