import { isBomType, bomSectionTitle, ITEM_TYPE_RU } from './itemDialogShared';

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
  const {
    item, form, canEdit, kitParts, bomVersions, bomVersionId, setBomVersionId, setKitParts, setTechOps, setBomVersions,
    techOps, techTitle, setTechTitle, techMinutes, setTechMinutes, catalog, kitPick, setKitPick, kitQty, setKitQty,
    unpackLocId, setUnpackLocId, unpackQty, setUnpackQty, unpackContentQty, setUnpackContentQty, unpackBusy, setUnpackBusy,
    onHand, symbol, setError, onNotice, reloadItem, onChanged,
  } = props;
  if (!(isBomType(String(item.item_type || form.item_type)) || kitParts.length > 0)) return null;
  return (
              <div className="wizard-stock" style={{ marginTop: 12 }}>
                <div className="section-label">{bomSectionTitle(String(item.item_type || 'kit'))}</div>
                <p className="subtext">
                  Цена этой карточки — за 1 {ITEM_TYPE_RU[item.item_type] || 'единицу'} (закупаемую упаковку).
                  При приёмке PO упаковка по умолчанию разбирается на штуки компонента; себестоимость шт = цена уп. ÷ кол-во в уп.
                </p>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', marginBottom: 10 }}>
                  <label className="subtext" style={{ display: 'inline-flex', gap: 6, alignItems: 'center' }}>
                    Версия BOM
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
                          setError(err?.message || 'Не удалось загрузить версию');
                        }
                      }}
                    >
                      {bomVersions.map((v) => (
                        <option key={v.id} value={v.id}>
                          {v.code}{v.name ? ` · ${v.name}` : ''}{v.is_default ? ' ★' : ''} · {v.component_count || 0} поз.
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
                            onNotice('Версия скопирована');
                          } catch (err: any) {
                            setError(err?.message || 'Не удалось скопировать версию');
                          }
                        }}
                      >
                        Копия версии
                      </button>
                      <button
                        type="button"
                        className="btn btn-secondary"
                        onClick={async () => {
                          try {
                            setBomVersions(await (window as any).api.setDefaultBomVersion(item.id, bomVersionId));
                            onNotice('Версия по умолчанию обновлена');
                          } catch (err: any) {
                            setError(err?.message || 'Не удалось назначить');
                          }
                        }}
                      >
                        Сделать основной
                      </button>
                    </>
                  )}
                </div>
                {kitParts.length === 0 && <p className="subtext">Компоненты не заданы — добавьте товары в состав.</p>}
                {kitParts.map((row) => (
                  <div key={row.id} style={{ borderBottom: '1px solid var(--border)', paddingBottom: 8, marginBottom: 8 }}>
                    <div className="wizard-stock-row">
                      <span>
                        <button type="button" className="btn btn-text" style={{ padding: 0 }} onClick={() => void reloadItem(row.id)}>
                          {row.name}
                        </button>
                        <small className="subtext">
                          {row.sku || row.barcode || '—'} · на складе {row.on_hand}
                          {Number(row.scrap_pct) > 0 ? ` · отход ${row.scrap_pct}% → норма ${row.demand_qty ?? row.quantity}` : ''}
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
                              onNotice('Компонент убран');
                            } catch (e: any) {
                              setError(e?.message || 'Не удалось убрать');
                            }
                          }}
                        >
                          Убрать
                        </button>
                      )}
                    </div>
                    {canEdit && (
                      <div style={{ display: 'flex', gap: 8, marginTop: 6, flexWrap: 'wrap', alignItems: 'center' }}>
                        <label className="subtext" style={{ display: 'inline-flex', gap: 4, alignItems: 'center' }}>
                          Отход %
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
                                setError(err?.message || 'Не удалось сохранить отход');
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
                              onNotice('Альтернатива добавлена');
                            } catch (err: any) {
                              setError(err?.message || 'Не удалось добавить альтернативу');
                            }
                          }}
                        >
                          <option value="">+ заменитель…</option>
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
                        <div className="subtext">Альтернативы (при сборке, если нет основного):</div>
                        {(row.alternatives || []).map((alt: any) => (
                          <div key={alt.id} className="wizard-stock-row" style={{ marginTop: 2 }}>
                            <span>
                              <button type="button" className="btn btn-text" style={{ padding: 0 }} onClick={() => void reloadItem(alt.id)}>
                                {alt.name}
                              </button>
                              <small className="subtext">×{alt.quantity_factor || 1} · склад {alt.on_hand}</small>
                            </span>
                            {canEdit && (
                              <button
                                type="button"
                                className="btn btn-text"
                                onClick={async () => {
                                  try {
                                    setKitParts(await (window as any).api.removeKitAlternative(item.id, row.id, alt.id, bomVersionId || undefined));
                                  } catch (err: any) {
                                    setError(err?.message || 'Не удалось убрать');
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
                      <option value="">Добавить компонент…</option>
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
                      title="Количество на 1 упаковку/набор/комплект"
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
                          onNotice('Компонент добавлен');
                          if (bomVersionId) setBomVersions(await (window as any).api.listBomVersions(item.id) || bomVersions);
                        } catch (e: any) {
                          setError(e?.message || 'Не удалось добавить');
                        }
                      }}
                    >
                      Добавить
                    </button>
                  </div>
                )}
                <div style={{ marginTop: 14, paddingTop: 12, borderTop: '1px solid var(--border)' }}>
                  <div className="section-label">Техоперации · нормы времени</div>
                  <p className="subtext">
                    Маршрут изготовления для версии BOM. Нормы (мин) подтягиваются в заказ-наряд кнопкой «Из спецификации».
                    {techOps.length > 0
                      ? ` Сумма норм: ${techOps.reduce((s, o) => s + (Number(o.norm_minutes) || 0), 0)} мин.`
                      : ''}
                  </p>
                  {techOps.map((op) => (
                    <div key={op.id} className="wizard-stock-row" style={{ marginTop: 4 }}>
                      <span>
                        {op.title}
                        <small className="subtext">
                          {Number(op.norm_minutes) || 0} мин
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
                              setError(err?.message || 'Не удалось удалить');
                            }
                          }}
                        >
                          Убрать
                        </button>
                      )}
                    </div>
                  ))}
                  {canEdit && (
                    <div style={{ display: 'flex', gap: 8, marginTop: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                      <input
                        placeholder="Операция (пайка, сборка, ОТК…)"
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
                        title="Норма, мин"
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
                            onNotice('Техоперация добавлена');
                          } catch (err: any) {
                            setError(err?.message || 'Не удалось сохранить');
                          }
                        }}
                      >
                        + операция
                      </button>
                    </div>
                  )}
                </div>

                {kitParts.length > 0 && onHand > 0 && (
                  <div style={{ marginTop: 12, paddingTop: 10, borderTop: '1px solid var(--border)' }}>
                    <div className="section-label">Разобрать на остатке</div>
                    <p className="subtext">
                      Списать упаковки с ячейки и оприходовать штуки. Цена карточки упаковки не меняется.
                      {item.cost_price != null && Number(unpackContentQty || kitParts.reduce((s, p) => s + Number(p.quantity), 0)) > 0
                        ? ` Себестоимость шт ≈ ${(Number(item.cost_price) / Number(unpackContentQty || kitParts.reduce((s, p) => s + Number(p.quantity), 0))).toLocaleString('ru-RU', { maximumFractionDigits: 4 })} ${symbol}`
                        : ''}
                    </p>
                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                      <select
                        value={unpackLocId}
                        onChange={(e) => setUnpackLocId(e.target.value)}
                        style={{ minWidth: 160 }}
                      >
                        <option value="">Ячейка…</option>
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
                        title="Сколько упаковок разобрать"
                      />
                      <input
                        type="number"
                        min={1}
                        style={{ width: 88 }}
                        value={unpackContentQty}
                        onChange={(e) => setUnpackContentQty(e.target.value)}
                        placeholder={`шт в уп. (${kitParts.reduce((s, p) => s + Number(p.quantity), 0) || '…'})`}
                        title="Фактическое кол-во штук в одной упаковке"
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
                            onNotice(`Разобрано ${result.pack_qty} уп. → ${result.pieces} шт${result.piece_cost != null ? ` · ${Number(result.piece_cost).toLocaleString('ru-RU', { maximumFractionDigits: 4 })} ${symbol}/шт` : ''}`);
                            await reloadItem(item.id);
                            onChanged();
                            setError('');
                          } catch (e: any) {
                            setError(e?.message || 'Не удалось разобрать');
                          } finally {
                            setUnpackBusy(false);
                          }
                        }}
                      >
                        Разобрать
                      </button>
                    </div>
                  </div>
                )}
              </div>
  );
}
