import { useI18n } from '../i18n';
import { askConfirm, askPrompt } from '../confirm';
import { useEffect, useState } from 'react';

type Issue = {
  type: string;
  code: string;
  title: string;
  hint?: string;
  count: number;
  items: any[];
};

const FACTOR_TO_ISSUE: Record<string, string> = {
  drift: 'ledger_drift',
  negative: 'negative',
  over_reserved: 'over_reserved',
  hung_reserves: 'hung_reserves',
  overdue_projects: 'overdue_projects',
  overdue_po: 'overdue_po',
  expired_lots: 'expired_lots',
  expiring_lots: 'expiring_lots',
};

type Props = {
  refreshToken: number;
  onOpenItem: (ref: string | { id?: number; barcode?: string }) => void;
  onChanged: () => void;
  onNotice?: (message: string) => void;
};

const TYPE_LABEL: Record<string, string> = {
  item: 'Товары',
  barcode: 'Штрихкоды',
  inventory: 'Остатки',
  category: 'Категории',
  ops: 'Операции',
  lots: 'Партии / сроки',
};

type Health = {
  score: number;
  grade: string;
  factors: Array<{ key: string; label: string; penalty: number; count: number }>;
  hung_reserves?: any[];
  overdue_projects?: any[];
  overdue_pos?: any[];
  reserve_stale_days?: number;
  diagnose?: {
    ledger_drift?: number;
    ledger_drift_rows?: any[];
  };
};

function mapDriftRows(rows: any[]): any[] {
  return (rows || []).map((row: any) => ({
    id: row.item_id,
    item_id: row.item_id,
    location_id: row.location_id,
    lot_id: row.lot_id,
    name: row.item_name || row.name,
    barcode: row.barcode || '',
    detail: `${row.location_name || 'ячейка'} · партия ${row.lot_no || '—'}`,
    location_name: row.location_name,
    lot_no: row.lot_no,
    inventory_qty: row.inventory_qty,
    ledger_qty: row.ledger_qty,
    delta: row.delta,
  }));
}

function ensureDriftIssue(data: { total: number; issues: Issue[]; health?: Health }) {
  const issues = [...(data.issues || [])];
  let drift = issues.find((i) => i.code === 'ledger_drift');
  const factorDrift = (data.health?.factors || []).find((f) => f.key === 'drift');
  const diagnoseRows = data.health?.diagnose?.ledger_drift_rows || [];
  if (!drift && (factorDrift || diagnoseRows.length)) {
    const items = mapDriftRows(diagnoseRows);
    drift = {
      type: 'inventory',
      code: 'ledger_drift',
      title: 'Расхождение остатков и журнала (ledger)',
      hint: 'На полке одно количество, в журнале — другое.',
      count: items.length || Number(factorDrift?.count || data.health?.diagnose?.ledger_drift || 0),
      items,
    };
    issues.unshift(drift);
  } else if (drift && (!drift.items || !drift.items.length) && diagnoseRows.length) {
    drift = { ...drift, items: mapDriftRows(diagnoseRows), count: diagnoseRows.length };
    const idx = issues.findIndex((i) => i.code === 'ledger_drift');
    if (idx >= 0) issues[idx] = drift;
  }
  const total = issues.reduce((sum, i) => sum + (Number(i.count) || 0), 0);
  return { ...data, issues, total };
}

export default function QualityPage({ refreshToken, onOpenItem, onChanged, onNotice }: Props) {
  const { tr, t, locale } = useI18n();
  const [report, setReport] = useState<{ total: number; issues: Issue[]; health?: Health } | null>(null);
  const [expanded, setExpanded] = useState<string | null>('ledger_drift');
  const [loading, setLoading] = useState(false);
  const [busyKey, setBusyKey] = useState('');

  async function load() {
    setLoading(true);
    try {
      const raw = await (window as any).api.qualityReport();
      let data = ensureDriftIssue(raw || { total: 0, issues: [] });

      const driftIssue = data.issues.find((i) => i.code === 'ledger_drift');
      if (driftIssue && !(driftIssue.items || []).length) {
        try {
          const rows = await (window as any).api.listLedgerDrift?.();
          if (Array.isArray(rows) && rows.length) {
            data = ensureDriftIssue({
              ...data,
              health: {
                ...(data.health || { score: 100, grade: 'A', factors: [] }),
                diagnose: { ledger_drift: rows.length, ledger_drift_rows: rows },
              },
            });
          }
        } catch {  }
      }
      setReport(data);
      if (data.issues.some((i) => i.code === 'ledger_drift')) setExpanded('ledger_drift');
      else if (data.issues.length) setExpanded(data.issues[0].code);
      else if ((data.health?.factors || []).length) {
        setExpanded(FACTOR_TO_ISSUE[data.health!.factors[0].key] || data.health!.factors[0].key);
      }
    } catch (err: any) {
      onNotice?.(err?.message || tr('Не удалось загрузить отчёт', 'Could not загрузить отчёт'));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { void load(); }, [refreshToken]);

  function openFactor(factorKey: string) {
    const code = FACTOR_TO_ISSUE[factorKey] || factorKey;
    setExpanded((prev) => (prev === code ? null : code));
    requestAnimationFrame(() => {
      document.getElementById(`quality-factor-${code}`)?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    });
  }

  async function healDrift(row?: {
    item_id?: number;
    location_id?: number;
    lot_id?: number;
    name?: string;
    location_name?: string;
  }) {
    const one = row?.item_id != null;
    const where = one
      ? tr(`nnТовар: ${row?.name || '—'}nЯчейка: ${row?.location_name || '—'}`, `nnItem: ${row?.name || '—'}nBin: ${row?.location_name || '—'}`)
      : '';
    if (!(await askConfirm(
      (one
        ? tr('Подтянуть учёт к тому, что реально лежит в этой ячейке?', 'Toдтянуть учёт к тому, что реально лежит в этой ячейке?')
        : tr('Подтянуть учёт ко всем проблемным ячейкам?', 'Toдтянуть учёт ко всем проблемным ячейкам?'))
      + where
      + tr('nnКоличество на полке не изменится.n', 'nnКоличество на полке не изменится.n')
      + tr('В историю движений запишется служебная корректировка — оценка качества станет выше.', 'В историю движений запишется служебная корректировка — оценка качества станет выше.'),
    ))) return;
    const key = one ? `heal-${row!.item_id}-${row!.location_id}-${row!.lot_id ?? 0}` : 'heal-drift';
    setBusyKey(key);
    try {
      const result = await (window as any).api.healLedgerDrift(
        one
          ? { item_id: row!.item_id, location_id: row!.location_id, lot_id: row!.lot_id }
          : undefined,
      );
      const left = Number(result?.after_drift ?? 0);
      const fixed = Number(result?.adjusted ?? 0);
      if (result?.ok || left === 0) {
        onNotice?.(
          fixed === 1
            ? tr('Готово: учёт совпал с полкой по 1 ячейке. Оценка должна стать 100.', 'Готово: учёт совпал с полкой по 1 ячейке. Valuation должна стать 100.')
            : tr(`Готово: учёт совпал с полкой по ${fixed} ячейкам. Оценка должна стать 100.`, `Готово: учёт совпал с полкой по ${fixed} ячейкам. Valuation должна стать 100.`),
        );
      } else if (fixed > 0) {
        onNotice?.(
          tr(`Исправили ${fixed} ячеек, но ещё осталось расхождений: ${left}. `, `Исправили ${fixed} bins, но ещё qtyалось расхождений: ${left}. `)
          + tr('Нажмите «Обновить отчёт» и снова «Выровнять».', 'Нажмите «Refresh отчёт» и снова «Reconcile».'),
        );
      } else {
        onNotice?.(tr('Нечего выравнивать — расхождений уже нет. Обновите отчёт.', 'Нечего выравнивать — расхождений уже нет. Обновите отчёт.'));
      }
      onChanged();
      await load();
    } catch (e: any) {
      onNotice?.(e?.message || tr('Не удалось выровнять учёт. Если ошибка повторяется — откройте терминал (внизу) и вкладку «Ошибки».', 'Could not выровнять учёт. Если ошибка повторяется — откройте терминал (внизу) и вкладку «Errors».'));
    } finally {
      setBusyKey('');
    }
  }

  async function rebuildFromLedger() {
    if (!(await askConfirm(
      tr('Перезаписать остатки на полках по журналу движений?nn', 'Перезаписать qtyатки на полках по журналу движений?nn')
      + tr('Внимание: цифры в ячейках станут такими, как в истории приходов и расходов.n', 'Внимание: цифры в ячейках станут такими, как в истории приходов и расходов.n')
      + tr('Если в журнале ошибка (например, «минус»), полка по этой ячейке не обновится.nn', 'Если в журнале ошибка (например, «минус»), полка по этой ячейке не обновится.nn')
      + tr('Обычно нужнее кнопка «Выровнять» — она не трогает полку.n', 'Обычно нужнее кнопка «Reconcile» — она не трогает полку.n')
      + tr('Перед этим лучше сделать резервную копию в Настройках.', 'Перunit этим лучше сделать резервную копию в Настройках.'),
    ))) return;
    setBusyKey('rebuild-ledger');
    try {
      const result = await (window as any).api.rebuildInventoryFromLedger();
      const before = Number(result?.before_drift ?? 0);
      const after = Number(result?.after_drift ?? 0);
      const cells = Number(result?.rewritten ?? 0);
      if (after === 0) {
        onNotice?.(
          tr(`Остатки обновлены по журналу (${cells} ячеек). Расхождений больше нет.`, `Остатки обновлены по журналу (${cells} bins). Расхождений больше нет.`),
        );
      } else if (after >= before && before > 0) {
        onNotice?.(
          tr(`Обновили ${cells} ячеек, но расхождения остались (${after}). `, `Обновили ${cells} bins, но расхождения qtyались (${after}). `)
          + tr('Журнал, скорее всего, с ошибкой — нажмите «Выровнять» (полка не изменится).', 'Журнал, скорее всего, с ошибкой — нажмите «Reconcile» (полка не изменится).'),
        );
      } else {
        onNotice?.(
          tr(`Обновили ${cells} ячеек. Было расхождений: ${before}, осталось: ${after}. `, `Обновили ${cells} bins. Было расхождений: ${before}, qtyалось: ${after}. `)
          + (after > 0 ? tr('Дожмите кнопкой «Выровнять».', 'Дожмите кнопкой «Reconcile».') : ''),
        );
      }
      onChanged();
      await load();
    } catch (e: any) {
      onNotice?.(e?.message || tr('Не удалось пересчитать остатки', 'Could not пересчитать qtyатки'));
    } finally {
      setBusyKey('');
    }
  }

  async function generateSkuFor(item: any) {
    const key = `sku-${item.id}`;
    setBusyKey(key);
    try {
      const result = await (window as any).api.generateSku({
        itemName: item.name,
        categoryName: item.category || '',
        name: item.name,
        category: item.category || '',
      });
      const full = await (window as any).api.getItemById(item.id);
      if (!full) throw new Error(tr('Товар не найден', 'Item не найден'));
      await (window as any).api.updateItem(item.id, {
        ...full,
        barcode: full.barcode || '',
        barcodes: full.barcodes || [],
        sku: result.sku,
      });
      onNotice?.(tr(`Назначен артикул ${result.sku}`, `Назначен артикул ${result.sku}`));
      onChanged();
      await load();
    } catch (error: any) {
      onNotice?.(error?.message || tr('Не удалось назначить SKU', 'Could not назначить SKU'));
    } finally {
      setBusyKey('');
    }
  }

  async function assignDefaultUnit(item: any) {
    const key = `unit-${item.id}`;
    setBusyKey(key);
    try {
      const units = await (window as any).api.getUnits();
      const piece = (units || []).find((unit: any) => unit.symbol === tr('шт.', 'шт.'));
      if (!piece) throw new Error(tr('Базовая единица «шт.» не найдена', 'Базовая unitиница «шт.» не найдена'));
      const full = await (window as any).api.getItemById(item.id);
      if (!full) throw new Error(tr('Товар не найден', 'Item не найден'));
      await (window as any).api.updateItem(item.id, {
        ...full,
        barcode: full.barcode || '',
        barcodes: full.barcodes || [],
        unit_id: piece.id,
      });
      onNotice?.(tr(`Назначена единица «шт.»`, `Назначена unitиница «шт.»`));
      onChanged();
      await load();
    } catch (error: any) {
      onNotice?.(error?.message || tr('Не удалось назначить единицу', 'Could not назначить unitиницу'));
    } finally {
      setBusyKey('');
    }
  }

  if (loading && !report) {
    return <div className="empty" style={{ padding: 60 }}><p>{tr('Анализ базы данных', 'Анализ базы данных')}</p></div>;
  }

  if (!report) {
    return <div className="empty" style={{ padding: 60 }}><p>{tr('Отчёт недоступен', 'Отчёт нunitqtyупен')}</p></div>;
  }

  const factors = report.health?.factors || [];
  const driftIssue = report.issues.find((i) => i.code === 'ledger_drift');
  const factorIssueCodes = new Set(Object.values(FACTOR_TO_ISSUE));

  const otherIssues = report.issues.filter((i) => !factorIssueCodes.has(i.code));
  const hasIssues = report.issues.length > 0 || factors.length > 0;

  return (
    <div className="quality-page">
      <div className="page-header">
        <div>
          <div className="section-label">{tr('Здоровье данных', 'Здоровье данных')}</div>
          <h1>{tr('Центр качества базы', 'Центр качества базы')}</h1>
          <p>{tr('Проверка, всё ли сходится на складе. Нажмите штраф — увидите проблемные места и кнопку, как исправить.', 'Проверка, всё ли сходится на складе. Нажмите штраф — увидите проблемные места и кнопку, как исправить.')}</p>
        </div>
        <button className="btn btn-secondary" onClick={() => void load()} disabled={loading}>
          {loading ? tr('Обновление', 'Обновление') : tr('Обновить отчёт', 'Refresh отчёт')}
        </button>
      </div>

      <div className="dashboard-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', marginBottom: 16 }}>
        <div className={`stat-card ${(report.health?.score ?? 100) < 75 ? 'warning' : ''}`}>
          <div className="stat-label">Health score</div>
          <div className="stat-value">{report.health?.score ?? '—'}</div>
          <div className="stat-hint">
            класс {report.health?.grade || '—'}
            {(report.health?.grade === 'A' && tr(' · отлично', ' · отлично'))
              || (report.health?.grade === 'B' && tr(' · нормально', ' · нормально'))
              || (report.health?.grade === 'C' && tr(' · нужно внимание', ' · нужно внимание'))
              || ''}
          </div>
        </div>
        <div className={`stat-card ${report.total > 0 ? 'warning' : ''}`}>
          <div className="stat-label">{tr('Проблемных строк', 'Проблемных строк')}</div>
          <div className="stat-value">{report.total}</div>
          <div className="stat-hint">{report.issues.length} групп</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">{tr('Зависшие резервы', 'Зависшие резервы')}</div>
          <div className="stat-value">{report.health?.hung_reserves?.length ?? 0}</div>
          <div className="stat-hint">&gt; {report.health?.reserve_stale_days ?? 7} дн.</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">{tr('Просрочки', 'Просрочки')}</div>
          <div className="stat-value">
            {(report.health?.overdue_projects?.length || 0) + (report.health?.overdue_pos?.length || 0)}
          </div>
          <div className="stat-hint">{tr('заказы и поставки', 'заказы и пqtyавки')}</div>
        </div>
      </div>

      {factors.length > 0 && (
        <section className="card" style={{ padding: 16, marginBottom: 16 }}>
          <div className="section-label">{tr('Что снижает оценку', 'Что снижает оценку')}</div>
          <p className="subtext" style={{ marginTop: 6 }}>
            {tr('Оценка начинается со 100. Каждый риск снимает баллы. Нажмите строку — откроется список и что делать.', 'Valuation начинается со 100. Каждый риск снимает баллы. Нажмите строку — откроется список и что делать.')}
                      </p>
          <div style={{ display: 'grid', gap: 10, marginTop: 12 }}>
            {factors.map((f) => {
              const code = FACTOR_TO_ISSUE[f.key] || f.key;
              const issue = report.issues.find((i) => i.code === code) || null;
              const active = expanded === code;
              return (
                <div
                  key={f.key}
                  id={`quality-factor-${code}`}
                  className="card"
                  style={{
                    padding: 0,
                    overflow: 'hidden',
                    border: active ? '1px solid var(--primary)' : '1px solid var(--border)',
                    background: active ? 'color-mix(in srgb, var(--primary) 8%, var(--surface))' : 'var(--surface-muted)',
                  }}
                >
                  <button
                    type="button"
                    onClick={() => openFactor(f.key)}
                    style={{
                      width: '100%',
                      textAlign: 'left',
                      padding: '12px 14px',
                      cursor: 'pointer',
                      background: 'transparent',
                      border: 0,
                      color: 'inherit',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, alignItems: 'baseline' }}>
                      <strong>{f.label}</strong>
                      <span className="mono">−{f.penalty} · {f.count} {f.count === 1 ? tr('позиция', 'позиция') : tr('позиций', 'позиций')} · {active ? tr('свернуть', 'свернуть') : tr('открыть', 'открыть')}</span>
                    </div>
                    <div className="subtext" style={{ marginTop: 4 }}>
                      {f.key === 'drift' && tr('На полке одно количество, в истории движений — другое. Откройте и нажмите «Выровнять».', 'На полке одно количество, в истории движений — другое. Откройте и нажмите «Reconcile».')}
                      {f.key === 'negative' && tr('Остаток в ячейке меньше нуля.', 'Остаток в ячейке меньше нуля.')}
                      {f.key === 'over_reserved' && tr('Резерв больше доступного остатка.', 'Резерв больше дqtyупного qtyатка.')}
                      {f.key === 'hung_reserves' && tr('Резерв без движения дольше порога.', 'Резерв без движения дольше порога.')}
                      {f.key === 'overdue_projects' && tr('Заказ-наряд просрочен по сроку.', 'Work order просрочен по сроку.')}
                      {f.key === 'overdue_po' && tr('Поставка не закрыта после ожидаемой даты.', 'Пqtyавка не закрыта после ожидаемой даты.')}
                      {f.key === 'expired_lots' && tr('Срок партии истёк.', 'Fromрок партии истёк.')}
                      {f.key === 'expiring_lots' && tr('Срок партии скоро истекает.', 'Fromрок партии скоро истекает.')}
                      {f.key === 'integrity' && tr('SQLite integrity check не прошёл.', 'SQLite integrity check не прошёл.')}
                      {f.key === 'fk' && tr('Битые внешние ключи в базе.', 'Битые внешние ключи в базе.')}
                    </div>
                  </button>

                  {active && f.key === 'drift' && (
                    <div id="quality-issue-ledger_drift" style={{ borderTop: '1px solid var(--border)', background: 'var(--surface)' }}>
                      <div style={{ padding: '14px 16px', display: 'grid', gap: 8, lineHeight: 1.5 }}>
                        <div>
                          <strong>{tr('В чём дело:', 'В чём дело:')}</strong> программа сравнивает «сколько лежит в ячейке» и «сколько должно быть по истории приходов и расходов».
                          {driftIssue ? tr(` Сейчас не совпадает в ${driftIssue.count} местах.`, ` Fromейчас не совпадает в ${driftIssue.count} местах.`) : ''}
                        </div>
                        <div>
                          <strong>{tr('Что нажать:', 'Что нажать:')}</strong> «Выровнять» — оставить как на полке и поправить историю учёта.
                          {tr('Количество товара физически не меняется.', 'Количество товара физически не меняется.')}
                                                  </div>
                        <div className="subtext">
                          {tr('«Пересчитать с полки по истории» — наоборот, подставит в ячейки цифры из журнала. Нужно редко; если после него расхождения остались — снова жмите «Выровнять».', '«Пересчитать с полки по истории» — наоборот, подставит в ячейки цифры из журнала. Нужно рunitко; если после него расхождения qtyались — снова жмите «Reconcile».')}
                                                  </div>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 4 }}>
                          <button type="button" className="btn btn-primary" disabled={busyKey === 'heal-drift'} onClick={() => void healDrift()}>
                            Выровнять всё ({driftIssue?.count || f.count})
                          </button>
                          <button type="button" className="btn btn-secondary" disabled={busyKey === 'rebuild-ledger'} onClick={() => void rebuildFromLedger()}>
                            {tr('Пересчитать полку по истории', 'Пересчитать полку по истории')}
                                                      </button>
                        </div>
                      </div>
                      {(driftIssue?.items || []).length > 0 ? (
                        <div className="table-scroll" style={{ borderTop: '1px solid var(--border)' }}>
                          <table>
                            <thead>
                              <tr>
                                <th>{tr('Товар', 'Item')}</th>
                                <th>{tr('Ячейка', 'Bin')}</th>
                                <th>{tr('Партия', 'Партия')}</th>
                                <th>{tr('На полке', 'На полке')}</th>
                                <th>{tr('По истории', 'To истории')}</th>
                                <th>{tr('Разница', 'Разница')}</th>
                                <th>{tr('Пояснение', 'Toяснение')}</th>
                                <th style={{ width: 200 }}>{tr('Действие', 'Действие')}</th>
                              </tr>
                            </thead>
                            <tbody>
                              {driftIssue!.items.map((item: any, idx: number) => {
                                const inv = Number(item.inventory_qty ?? 0);
                                const led = Number(item.ledger_qty ?? 0);
                                const delta = Number(item.delta ?? led - inv);
                                const tip = led < 0 && inv === 0
                                  ? tr('На полке пусто, а в учёте «минус» — обычно старая ошибка. Безопасно выровнять.', 'На полке empty, а в учёте «минус» — обычно старая ошибка. Безопасно выровнять.')
                                  : led > inv
                                    ? tr('По истории товара больше, чем в ячейке.', 'To истории товара больше, чем в ячейке.')
                                    : tr('В ячейке больше, чем по истории движений.', 'В ячейке больше, чем по истории движений.');
                                const rowKey = `heal-${item.item_id}-${item.location_id}-${item.lot_id ?? 0}`;
                                return (
                                  <tr key={idx}>
                                    <td>
                                      <div className="strong">{item.name || `#${item.item_id}`}</div>
                                      <span className="mono subtext">{item.barcode || `#${item.item_id}`}</span>
                                    </td>
                                    <td>{item.location_name || '—'}</td>
                                    <td className="mono subtext">{item.lot_no || '—'}</td>
                                    <td className="mono">{inv}</td>
                                    <td className="mono">{led}</td>
                                    <td className="mono" style={{ color: delta === 0 ? undefined : 'var(--danger)' }}>
                                      {delta > 0 ? `+${delta}` : delta}
                                    </td>
                                    <td className="subtext">{tip}</td>
                                    <td>
                                      <div className="row-actions">
                                        <button
                                          type="button"
                                          className="btn btn-primary"
                                          disabled={busyKey === rowKey || busyKey === 'heal-drift'}
                                          onClick={() => void healDrift({
                                            item_id: item.item_id || item.id,
                                            location_id: item.location_id,
                                            lot_id: item.lot_id,
                                            name: item.name,
                                            location_name: item.location_name,
                                          })}
                                        >
                                          {tr('Выровнять', 'Reconcile')}
                                                                                  </button>
                                        <button
                                          type="button"
                                          className="btn btn-secondary"
                                          onClick={() => onOpenItem({ id: item.item_id || item.id, barcode: item.barcode })}
                                        >
                                          {tr('Товар', 'Item')}
                                                                                  </button>
                                      </div>
                                    </td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                      ) : (
                        <p className="subtext" style={{ padding: '0 16px 14px' }}>
                          {tr('Список ячеек не загрузился. Нажмите «Обновить отчёт» или «Выровнять всё».', 'Fromписок bins не загрузился. Нажмите «Refresh отчёт» или «Reconcile всё».')}
                                                  </p>
                      )}
                    </div>
                  )}

                  {active && f.key !== 'drift' && issue && (
                    <div id={`quality-issue-${code}`} style={{ borderTop: '1px solid var(--border)', background: 'var(--surface)' }}>
                      {issue.hint ? <p className="subtext" style={{ padding: '12px 16px 0', margin: 0 }}>{issue.hint}</p> : null}
                      <div className="table-scroll">
                        <table>
                          <thead>
                            <tr>
                              <th>{tr('Объект', 'Объект')}</th>
                              <th>{tr('Детали', 'Детали')}</th>
                              <th>{tr('Дополнительно', 'Дополнительно')}</th>
                              <th style={{ width: 160 }}>{tr('Действие', 'Действие')}</th>
                            </tr>
                          </thead>
                          <tbody>
                            {(issue.items || []).slice(0, 50).map((item: any, idx: number) => (
                              <tr key={idx}>
                                <td><div className="strong">{item.name || item.sku || item.barcode || `#${item.id || item.item_id}`}</div></td>
                                <td className="subtext">{item.detail || item.barcode || '—'}</td>
                                <td className="mono subtext">{item.order_no || item.lot_no || '—'}</td>
                                <td>
                                  {(item.id || item.item_id) ? (
                                    <button className="btn btn-secondary" onClick={() => onOpenItem({ id: item.id || item.item_id })}>{tr('Открыть', 'Open')}</button>
                                  ) : <span className="subtext">—</span>}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}

                  {active && f.key !== 'drift' && !issue && (
                    <p className="subtext" style={{ padding: '12px 16px', margin: 0, borderTop: '1px solid var(--border)' }}>
                      {tr('Детальный список для этого штрафа пока недоступен. Обновите отчёт.', 'Детальный список для этого штрафа пока нunitqtyупен. Обновите отчёт.')}
                                          </p>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {otherIssues.map((issue) => (
        <section
          id={`quality-issue-${issue.code}`}
          key={issue.code}
          className="card table-wrap"
          style={{ overflow: 'hidden', marginBottom: 16 }}
        >
          <div
            className="table-header"
            style={{
              width: '100%',
              padding: '16px 20px',
              background: expanded === issue.code ? 'var(--surface-muted)' : 'transparent',
              display: 'flex',
              justifyContent: 'space-between',
              gap: 12,
            }}
          >
            <button
              type="button"
              style={{
                flex: 1, cursor: 'pointer', background: 'transparent', border: 0,
                textAlign: 'left', padding: 0, color: 'inherit',
              }}
              onClick={() => setExpanded(expanded === issue.code ? null : issue.code)}
            >
              <div className="section-label">{TYPE_LABEL[issue.type] || issue.type}</div>
              <h2 style={{ fontSize: 16, fontWeight: 600, margin: 0 }}>{issue.title}</h2>
              <span className="subtext">Записей: {issue.count}</span>
              {issue.hint ? <div className="subtext" style={{ marginTop: 6 }}>{issue.hint}</div> : null}
            </button>
            <button type="button" className="btn btn-text" onClick={() => setExpanded(expanded === issue.code ? null : issue.code)}>
              {expanded === issue.code ? tr('Свернуть', 'Fromвернуть') : tr('Открыть', 'Open')}
            </button>
          </div>
          {expanded === issue.code && (
            <div className="table-scroll" style={{ borderTop: '1px solid var(--border)' }}>
              <table>
                <thead>
                  <tr>
                    <th>{tr('Объект', 'Объект')}</th>
                    <th>{tr('Детали', 'Детали')}</th>
                    <th>{tr('Дополнительно', 'Дополнительно')}</th>
                    <th style={{ width: 220 }}>{tr('Действие', 'Действие')}</th>
                  </tr>
                </thead>
                <tbody>
                  {issue.items.map((item: any, idx: number) => (
                    <tr key={idx}>
                      {issue.code === 'similar' ? (
                        <>
                          <td><div className="strong">{item.a.name}</div></td>
                          <td className="mono">и</td>
                          <td><div className="strong">{item.b.name}</div></td>
                          <td>
                            <button
                              className="btn btn-primary"
                              onClick={async () => {
                                if (!(await askConfirm(tr(`Объединить «${item.a.name}» в «${item.b.name}»?`, `Merge «${item.a.name}» в «${item.b.name}»?`)))) return;
                                try {
                                  await (window as any).api.mergeCategories(item.a.id, item.b.id);
                                  onNotice?.(tr('Категории объединены', 'Категории объunitинены'));
                                  onChanged();
                                  await load();
                                } catch (e: any) {
                                  onNotice?.(e?.message || tr('Ошибка', 'Error'));
                                }
                              }}
                            >
                              {tr('Объединить', 'Merge')}
                                                          </button>
                          </td>
                        </>
                      ) : issue.code === 'dup_sku' || issue.code === 'dup_barcode' ? (
                        <>
                          <td className="mono strong">{item.sku || item.barcode}</td>
                          <td>Повторов: {item.c}</td>
                          <td className="subtext">{(item.items || []).map((e: any) => e.name).join(', ')}</td>
                          <td>
                            {(item.items || []).slice(0, 2).map((entry: any) => (
                              <button key={entry.id} className="btn btn-secondary" style={{ marginRight: 6 }} onClick={() => onOpenItem({ id: entry.id })}>
                                #{entry.id}
                              </button>
                            ))}
                          </td>
                        </>
                      ) : issue.type === 'ops' || issue.type === 'lots' ? (
                        <>
                          <td><div className="strong">{item.name || `#${item.id}`}</div></td>
                          <td className="subtext">{item.detail || '—'}</td>
                          <td className="mono subtext">{item.order_no || item.barcode || '—'}</td>
                          <td>
                            {item.id || item.item_id ? (
                              <button className="btn btn-secondary" onClick={() => onOpenItem({ id: item.id || item.item_id })}>{tr('Открыть', 'Open')}</button>
                            ) : <span className="subtext">{tr('См. раздел', 'Fromм. section')}</span>}
                          </td>
                        </>
                      ) : (
                        <>
                          <td><div className="strong">{item.name || tr(`Товар #${item.id}`, `Item #${item.id}`)}</div></td>
                          <td className="mono">{item.barcode || item.detail || '—'}</td>
                          <td className="mono subtext">#{item.id}</td>
                          <td>
                            <div className="row-actions">
                              <button className="btn btn-secondary" onClick={() => onOpenItem({ id: item.id, barcode: item.barcode })}>{tr('Открыть', 'Open')}</button>
                              {issue.code === 'no_sku' && (
                                <button className="btn btn-primary" disabled={busyKey === `sku-${item.id}`} onClick={() => void generateSkuFor(item)}>SKU</button>
                              )}
                              {issue.code === 'no_unit' && (
                                <button className="btn btn-primary" disabled={busyKey === `unit-${item.id}`} onClick={() => void assignDefaultUnit(item)}>{tr('шт.', 'шт.')}</button>
                              )}
                            </div>
                          </td>
                        </>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      ))}

      {!hasIssues && (
        <section className="card" style={{ padding: 32 }}>
          <h2 style={{ margin: 0 }}>{tr('Расхождений нет', 'Расхождений нет')}</h2>
          <p className="subtext" style={{ marginTop: 8 }}>
            Остатки совпадают с журналом, критичных проблем каталога нет. Score {report.health?.score ?? 100}.
          </p>
        </section>
      )}
    </div>
  );
}
