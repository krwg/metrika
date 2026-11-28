use std::sync::Mutex;

use napi::bindgen_prelude::*;
use napi_derive::napi;
use rusqlite::Connection;

struct OwnedDb {
  path: String,
  conn: Connection,
}

static OWNED: Mutex<Option<OwnedDb>> = Mutex::new(None);

fn lock_owned() -> std::sync::MutexGuard<'static, Option<OwnedDb>> {
  OWNED
    .lock()
    .unwrap_or_else(|e| e.into_inner())
}

fn ensure_owned(db_path: &str) -> Result<()> {
  let mut guard = lock_owned();
  if let Some(cur) = guard.as_ref() {
    if cur.path == db_path {
      return Ok(());
    }
  }
  *guard = None;
  let conn = Connection::open(db_path).map_err(|e| Error::from_reason(e.to_string()))?;
  metrika_core::configure_connection(&conn).map_err(|e| Error::from_reason(e.to_string()))?;
  *guard = Some(OwnedDb {
    path: db_path.to_string(),
    conn,
  });
  Ok(())
}

fn with_db<T>(db_path: String, f: impl FnOnce(&Connection) -> metrika_core::Result<T>) -> Result<T> {
  ensure_owned(&db_path)?;
  let guard = lock_owned();
  let owned = guard
    .as_ref()
    .ok_or_else(|| Error::from_reason("native database not open"))?;
  f(&owned.conn).map_err(|e| Error::from_reason(e.to_string()))
}

#[napi]
pub fn ping() -> String {
  metrika_core::ping().to_string()
}

#[napi]
pub fn engine_id() -> String {
  "rust".to_string()
}

#[napi]
pub fn normalize_qty(value: f64, decimal_places: Option<i32>) -> f64 {
  metrika_core::normalize_qty(value, decimal_places.unwrap_or(0))
}

#[napi]
pub fn open_org_db(db_path: String) -> Result<()> {
  ensure_owned(&db_path)
}

#[napi]
pub fn close_org_db() -> Result<()> {
  let mut guard = lock_owned();
  *guard = None;
  Ok(())
}

#[napi]
pub fn org_db_path() -> Option<String> {
  lock_owned().as_ref().map(|d| d.path.clone())
}

#[napi(object)]
pub struct LotSliceJs {
  #[napi(js_name = "lot_id")]
  pub lot_id: i64,
  pub quantity: f64,
}

#[napi]
pub fn get_stock_at_location(
  db_path: String,
  item_id: i64,
  location_id: i64,
  lot_id: Option<i64>,
) -> Result<f64> {
  with_db(db_path, |conn| {
    metrika_core::get_stock_at_location(conn, item_id, location_id, lot_id)
  })
}

#[napi]
pub fn set_stock_at_location(
  db_path: String,
  item_id: i64,
  location_id: i64,
  quantity: f64,
  lot_id: Option<i64>,
) -> Result<f64> {
  with_db(db_path, |conn| {
    metrika_core::set_stock_at_location(conn, item_id, location_id, quantity, lot_id)
  })
}

#[napi]
pub fn add_stock_at_location(
  db_path: String,
  item_id: i64,
  location_id: i64,
  delta: f64,
  lot_id: Option<i64>,
) -> Result<f64> {
  with_db(db_path, |conn| {
    metrika_core::add_stock_at_location(conn, item_id, location_id, delta, lot_id)
  })
}

#[napi]
pub fn allocate_lots_for_issue(
  db_path: String,
  item_id: i64,
  location_id: i64,
  need: f64,
) -> Result<Vec<LotSliceJs>> {
  with_db(db_path, |conn| {
    let slices = metrika_core::allocate_lots_for_issue(conn, item_id, location_id, need)?;
    Ok(
      slices
        .into_iter()
        .map(|s| LotSliceJs {
          lot_id: s.lot_id,
          quantity: s.quantity,
        })
        .collect(),
    )
  })
}

#[napi(object)]
pub struct LedgerEntryJs {
  #[napi(js_name = "item_id")]
  pub item_id: i64,
  #[napi(js_name = "location_id")]
  pub location_id: Option<i64>,
  #[napi(js_name = "entry_type")]
  pub entry_type: String,
  pub quantity: f64,
  pub comment: Option<String>,
  pub reason: Option<String>,
  pub source: Option<String>,
  #[napi(js_name = "from_location_id")]
  pub from_location_id: Option<i64>,
  #[napi(js_name = "to_location_id")]
  pub to_location_id: Option<i64>,
  #[napi(js_name = "document_ref")]
  pub document_ref: Option<String>,
  #[napi(js_name = "project_id")]
  pub project_id: Option<i64>,
  #[napi(js_name = "user_name")]
  pub user_name: Option<String>,
  #[napi(js_name = "lot_id")]
  pub lot_id: Option<i64>,
}

#[napi]
pub fn insert_ledger(db_path: String, entry: LedgerEntryJs) -> Result<i64> {
  with_db(db_path, |conn| {
    metrika_core::insert_ledger(
      conn,
      &metrika_core::LedgerEntry {
        item_id: entry.item_id,
        location_id: entry.location_id,
        entry_type: entry.entry_type,
        quantity: entry.quantity,
        comment: entry.comment,
        reason: entry.reason,
        source: entry.source,
        from_location_id: entry.from_location_id,
        to_location_id: entry.to_location_id,
        document_ref: entry.document_ref,
        project_id: entry.project_id,
        user_name: entry.user_name,
        lot_id: entry.lot_id,
      },
    )
  })
}

#[napi]
pub fn transfer_stock(
  db_path: String,
  item_id: i64,
  from_location_id: i64,
  to_location_id: i64,
  quantity: f64,
  comment: Option<String>,
  document_ref: Option<String>,
) -> Result<()> {
  with_db(db_path, |conn| {
    metrika_core::transfer_stock(
      conn,
      item_id,
      from_location_id,
      to_location_id,
      quantity,
      comment.as_deref(),
      document_ref.as_deref(),
    )
  })
}

#[napi]
pub fn get_reserved_qty(db_path: String, item_id: i64, location_id: Option<i64>) -> Result<f64> {
  with_db(db_path, |conn| metrika_core::get_reserved_qty(conn, item_id, location_id))
}

#[napi]
pub fn purge_stale_reservations(db_path: String) -> Result<i64> {
  with_db(db_path, metrika_core::purge_stale_reservations)
}

#[napi]
pub fn auto_release_hung_reserves(db_path: String, stale_days: i64) -> Result<i64> {
  with_db(db_path, |conn| metrika_core::auto_release_hung_reserves(conn, stale_days))
}

#[napi]
pub fn kit_component_demand_qty(quantity: f64, scrap_pct: Option<f64>, factor: Option<f64>) -> f64 {
  metrika_core::kit_component_demand_qty(quantity, scrap_pct.unwrap_or(0.0), factor.unwrap_or(1.0))
}

#[napi]
pub fn receive_serials(
  db_path: String,
  item_id: i64,
  location_id: i64,
  serials: Vec<String>,
  lot_id: Option<i64>,
  document_ref: Option<String>,
  note: Option<String>,
) -> Result<Vec<String>> {
  with_db(db_path, |conn| {
    metrika_core::receive_serials(
      conn,
      item_id,
      location_id,
      &serials,
      lot_id,
      document_ref.as_deref(),
      note.as_deref(),
    )
  })
}

#[napi]
pub fn issue_serials(
  db_path: String,
  item_id: i64,
  location_id: i64,
  serials: Vec<String>,
  document_ref: Option<String>,
) -> Result<Vec<String>> {
  with_db(db_path, |conn| {
    metrika_core::issue_serials(conn, item_id, location_id, &serials, document_ref.as_deref())
  })
}

#[napi]
pub fn transfer_serials(
  db_path: String,
  item_id: i64,
  from_location_id: i64,
  to_location_id: i64,
  serials: Vec<String>,
) -> Result<Vec<String>> {
  with_db(db_path, |conn| {
    metrika_core::transfer_serials(conn, item_id, from_location_id, to_location_id, &serials)
  })
}

#[napi(object)]
pub struct CountDeltaInputJs {
  #[napi(js_name = "item_id")]
  pub item_id: i64,
  #[napi(js_name = "location_id")]
  pub location_id: i64,
  #[napi(js_name = "target_quantity")]
  pub target_quantity: f64,
  pub comment: String,
  pub reason: String,
  pub source: String,
  #[napi(js_name = "document_ref")]
  pub document_ref: Option<String>,
  pub serials: Option<Vec<String>>,
  #[napi(js_name = "surplus_lot_id")]
  pub surplus_lot_id: Option<i64>,
  #[napi(js_name = "auto_surplus_lot_no")]
  pub auto_surplus_lot_no: Option<String>,
  #[napi(js_name = "skip_serials")]
  pub skip_serials: Option<bool>,
}

#[napi(object)]
pub struct CountDeltaResultJs {
  pub delta: f64,
  pub previous: f64,
  pub target: f64,
}

#[napi]
pub fn apply_count_delta_at_location(db_path: String, input: CountDeltaInputJs) -> Result<CountDeltaResultJs> {
  with_db(db_path, |conn| {
    let out = metrika_core::apply_count_delta_at_location(
      conn,
      &metrika_core::CountDeltaInput {
        item_id: input.item_id,
        location_id: input.location_id,
        target_quantity: input.target_quantity,
        comment: input.comment,
        reason: input.reason,
        source: input.source,
        document_ref: input.document_ref,
        serials: input.serials.unwrap_or_default(),
        surplus_lot_id: input.surplus_lot_id,
        auto_surplus_lot_no: input.auto_surplus_lot_no,
        skip_serials: input.skip_serials.unwrap_or(false),
      },
    )?;
    Ok(CountDeltaResultJs {
      delta: out.delta,
      previous: out.previous,
      target: out.target,
    })
  })
}

#[napi]
pub fn find_or_create_lot(
  db_path: String,
  item_id: i64,
  lot_no: String,
  expiry_date: Option<String>,
  unit_cost: Option<f64>,
  note: Option<String>,
) -> Result<i64> {
  with_db(db_path, |conn| {
    let lot = metrika_core::find_or_create_lot(
      conn,
      item_id,
      &lot_no,
      expiry_date.as_deref(),
      unit_cost,
      note.as_deref(),
    )?;
    Ok(lot.id)
  })
}

#[napi(object)]
pub struct TransferLineJs {
  #[napi(js_name = "item_id")]
  pub item_id: i64,
  pub quantity: f64,
}

#[napi(object)]
pub struct TransferDocInputJs {
  #[napi(js_name = "from_location_id")]
  pub from_location_id: i64,
  #[napi(js_name = "to_location_id")]
  pub to_location_id: i64,
  pub note: Option<String>,
  pub reason: Option<String>,
  pub source: Option<String>,
  #[napi(js_name = "user_name")]
  pub user_name: Option<String>,
  pub lines: Vec<TransferLineJs>,
}

#[napi(object)]
pub struct TransferDocResultJs {
  #[napi(js_name = "document_id")]
  pub document_id: i64,
  #[napi(js_name = "doc_no")]
  pub doc_no: String,
  pub lines: i64,
  pub quantity: f64,
}

#[napi]
pub fn post_transfer_document(db_path: String, input: TransferDocInputJs) -> Result<TransferDocResultJs> {
  with_db(db_path, |conn| {
    let out = metrika_core::post_transfer_document(
      conn,
      &metrika_core::TransferDocInput {
        from_location_id: input.from_location_id,
        to_location_id: input.to_location_id,
        note: input.note,
        reason: input.reason,
        source: input.source,
        user_name: input.user_name,
        lines: input
          .lines
          .into_iter()
          .map(|l| metrika_core::TransferLine {
            item_id: l.item_id,
            quantity: l.quantity,
          })
          .collect(),
      },
    )?;
    Ok(TransferDocResultJs {
      document_id: out.document_id,
      doc_no: out.doc_no,
      lines: out.lines,
      quantity: out.quantity,
    })
  })
}

#[napi(object)]
pub struct BomOverrideJs {
  #[napi(js_name = "primary_id")]
  pub primary_id: i64,
  #[napi(js_name = "alt_id")]
  pub alt_id: i64,
}

#[napi(object)]
pub struct ResolveKitBomInputJs {
  #[napi(js_name = "kit_item_id")]
  pub kit_item_id: i64,
  #[napi(js_name = "kit_qty")]
  pub kit_qty: f64,
  #[napi(js_name = "auto_alt")]
  pub auto_alt: Option<bool>,
  #[napi(js_name = "location_id")]
  pub location_id: Option<i64>,
  #[napi(js_name = "bom_version_id")]
  pub bom_version_id: Option<i64>,
  pub overrides: Option<Vec<BomOverrideJs>>,
}

#[napi(object)]
pub struct BomAltJs {
  pub id: i64,
  pub name: String,
  #[napi(js_name = "quantity_factor")]
  pub quantity_factor: f64,
}

#[napi(object)]
pub struct BomLineJs {
  #[napi(js_name = "primary_id")]
  pub primary_id: i64,
  #[napi(js_name = "item_id")]
  pub item_id: i64,
  pub name: String,
  pub quantity: f64,
  #[napi(js_name = "scrap_pct")]
  pub scrap_pct: f64,
  pub alt: Option<BomAltJs>,
}

#[napi]
pub fn resolve_kit_bom_lines(db_path: String, input: ResolveKitBomInputJs) -> Result<Vec<BomLineJs>> {
  with_db(db_path, |conn| {
    let mut overrides = std::collections::HashMap::new();
    if let Some(rows) = input.overrides {
      for row in rows {
        overrides.insert(row.primary_id, row.alt_id);
      }
    }
    let lines = metrika_core::resolve_kit_bom_lines(
      conn,
      &metrika_core::ResolveKitBomInput {
        kit_item_id: input.kit_item_id,
        kit_qty: input.kit_qty,
        auto_alt: input.auto_alt.unwrap_or(false),
        location_id: input.location_id,
        bom_version_id: input.bom_version_id,
        overrides,
      },
    )?;
    Ok(
      lines
        .into_iter()
        .map(|l| BomLineJs {
          primary_id: l.primary_id,
          item_id: l.item_id,
          name: l.name,
          quantity: l.quantity,
          scrap_pct: l.scrap_pct,
          alt: l.alt.map(|a| BomAltJs {
            id: a.id,
            name: a.name,
            quantity_factor: a.quantity_factor,
          }),
        })
        .collect(),
    )
  })
}

#[napi(object)]
pub struct ReserveProjectResultJs {
  #[napi(js_name = "project_id")]
  pub project_id: i64,
  pub already: bool,
}

#[napi]
pub fn reserve_project(
  db_path: String,
  project_id: i64,
  user_name: Option<String>,
) -> Result<ReserveProjectResultJs> {
  with_db(db_path, |conn| {
    let out = metrika_core::reserve_project(conn, project_id, user_name.as_deref())?;
    Ok(ReserveProjectResultJs {
      project_id: out.project_id,
      already: out.already,
    })
  })
}

#[napi]
pub fn release_project(db_path: String, project_id: i64, user_name: Option<String>) -> Result<()> {
  with_db(db_path, |conn| {
    metrika_core::release_project(conn, project_id, user_name.as_deref())
  })
}

#[napi(object)]
pub struct ConsumeProjectResultJs {
  #[napi(js_name = "project_id")]
  pub project_id: i64,
  #[napi(js_name = "result_item_id")]
  pub result_item_id: Option<i64>,
  #[napi(js_name = "result_location_id")]
  pub result_location_id: Option<i64>,
  #[napi(js_name = "build_quantity")]
  pub build_quantity: f64,
}

#[napi]
pub fn consume_project(
  db_path: String,
  project_id: i64,
  user_name: Option<String>,
  skip_scan_check: Option<bool>,
) -> Result<ConsumeProjectResultJs> {
  with_db(db_path, |conn| {
    let out = metrika_core::consume_project(
      conn,
      project_id,
      user_name.as_deref(),
      skip_scan_check.unwrap_or(false),
    )?;
    Ok(ConsumeProjectResultJs {
      project_id: out.project_id,
      result_item_id: out.result_item_id,
      result_location_id: out.result_location_id,
      build_quantity: out.build_quantity,
    })
  })
}

#[napi(object)]
pub struct LedgerBalanceJs {
  #[napi(js_name = "item_id")]
  pub item_id: i64,
  #[napi(js_name = "location_id")]
  pub location_id: i64,
  #[napi(js_name = "lot_id")]
  pub lot_id: i64,
  pub quantity: f64,
}

#[napi]
pub fn compute_ledger_balances(db_path: String) -> Result<Vec<LedgerBalanceJs>> {
  with_db(db_path, |conn| {
    let rows = metrika_core::compute_ledger_balances(conn)?;
    Ok(
      rows
        .into_iter()
        .map(|r| LedgerBalanceJs {
          item_id: r.item_id,
          location_id: r.location_id,
          lot_id: r.lot_id,
          quantity: r.quantity,
        })
        .collect(),
    )
  })
}

#[napi(object)]
pub struct DriftRowJs {
  #[napi(js_name = "item_id")]
  pub item_id: i64,
  #[napi(js_name = "location_id")]
  pub location_id: i64,
  #[napi(js_name = "lot_id")]
  pub lot_id: i64,
  #[napi(js_name = "inventory_qty")]
  pub inventory_qty: f64,
  #[napi(js_name = "ledger_qty")]
  pub ledger_qty: f64,
  pub delta: f64,
  #[napi(js_name = "item_name")]
  pub item_name: String,
  #[napi(js_name = "location_name")]
  pub location_name: String,
  #[napi(js_name = "lot_no")]
  pub lot_no: String,
}

#[napi]
pub fn list_inventory_ledger_drift(db_path: String, limit: Option<i64>) -> Result<Vec<DriftRowJs>> {
  with_db(db_path, |conn| {
    let rows = metrika_core::list_inventory_ledger_drift(conn, limit.unwrap_or(200))?;
    Ok(
      rows
        .into_iter()
        .map(|r| DriftRowJs {
          item_id: r.item_id,
          location_id: r.location_id,
          lot_id: r.lot_id,
          inventory_qty: r.inventory_qty,
          ledger_qty: r.ledger_qty,
          delta: r.delta,
          item_name: r.item_name,
          location_name: r.location_name,
          lot_no: r.lot_no,
        })
        .collect(),
    )
  })
}

#[napi(object)]
pub struct RebuildResultJs {
  pub rewritten: i64,
  #[napi(js_name = "before_drift")]
  pub before_drift: i64,
  #[napi(js_name = "after_drift")]
  pub after_drift: i64,
  pub ok: bool,
}

#[napi]
pub fn rebuild_inventory_from_ledger(db_path: String) -> Result<RebuildResultJs> {
  with_db(db_path, |conn| {
    let out = metrika_core::rebuild_inventory_from_ledger(conn)?;
    Ok(RebuildResultJs {
      rewritten: out.rewritten,
      before_drift: out.before_drift,
      after_drift: out.after_drift,
      ok: out.ok,
    })
  })
}

#[napi(object)]
pub struct HealResultJs {
  pub adjusted: i64,
  #[napi(js_name = "before_drift")]
  pub before_drift: i64,
  #[napi(js_name = "after_drift")]
  pub after_drift: i64,
  pub ok: bool,
}

#[napi]
pub fn heal_ledger_drift_to_inventory(
  db_path: String,
  item_id: Option<i64>,
  location_id: Option<i64>,
  lot_id: Option<i64>,
) -> Result<HealResultJs> {
  with_db(db_path, |conn| {
    let out = metrika_core::heal_ledger_drift_to_inventory(conn, item_id, location_id, lot_id)?;
    Ok(HealResultJs {
      adjusted: out.adjusted,
      before_drift: out.before_drift,
      after_drift: out.after_drift,
      ok: out.ok,
    })
  })
}

#[napi(object)]
pub struct MonthMovementTotalsJs {
  #[napi(js_name = "month_received")]
  pub month_received: f64,
  #[napi(js_name = "month_issued")]
  pub month_issued: f64,
}

#[napi]
pub fn month_movement_totals(db_path: String) -> Result<MonthMovementTotalsJs> {
  with_db(db_path, |conn| {
    let out = metrika_core::month_movement_totals(conn)?;
    Ok(MonthMovementTotalsJs {
      month_received: out.month_received,
      month_issued: out.month_issued,
    })
  })
}

#[napi(object)]
pub struct AbcRowJs {
  pub id: i64,
  pub name: String,
  pub barcode: Option<String>,
  pub category: Option<String>,
  #[napi(js_name = "used_qty")]
  pub used_qty: f64,
  #[napi(js_name = "total_stock")]
  pub total_stock: f64,
  #[napi(js_name = "last_out")]
  pub last_out: Option<String>,
  pub running: f64,
  #[napi(js_name = "average_daily")]
  pub average_daily: f64,
  #[napi(js_name = "coverage_days")]
  pub coverage_days: Option<f64>,
  #[napi(js_name = "cumulative_share")]
  pub cumulative_share: f64,
  #[napi(js_name = "abc_class")]
  pub abc_class: String,
}

#[napi]
pub fn abc_by_days(db_path: String, days: i64) -> Result<Vec<AbcRowJs>> {
  with_db(db_path, |conn| {
    let rows = metrika_core::abc_by_days(conn, days)?;
    Ok(
      rows
        .into_iter()
        .map(|r| AbcRowJs {
          id: r.id,
          name: r.name,
          barcode: r.barcode,
          category: r.category,
          used_qty: r.used_qty,
          total_stock: r.total_stock,
          last_out: r.last_out,
          running: r.running,
          average_daily: r.average_daily,
          coverage_days: r.coverage_days,
          cumulative_share: r.cumulative_share,
          abc_class: r.abc_class,
        })
        .collect(),
    )
  })
}

#[napi(object)]
pub struct ReplenishmentRowJs {
  pub id: i64,
  pub name: String,
  pub sku: Option<String>,
  pub category: Option<String>,
  #[napi(js_name = "min_stock")]
  pub min_stock: f64,
  #[napi(js_name = "package_qty")]
  pub package_qty: Option<f64>,
  pub moq: Option<f64>,
  #[napi(js_name = "pack_multiple")]
  pub pack_multiple: Option<f64>,
  #[napi(js_name = "lead_time_days")]
  pub lead_time_days: Option<f64>,
  #[napi(js_name = "on_hand")]
  pub on_hand: f64,
  pub reserved: f64,
  #[napi(js_name = "blocked_qty")]
  pub blocked_qty: f64,
  #[napi(js_name = "ok_qty")]
  pub ok_qty: f64,
  #[napi(js_name = "cost_price")]
  pub cost_price: f64,
  #[napi(js_name = "used_90d")]
  pub used_90d: f64,
  #[napi(js_name = "used_30d")]
  pub used_30d: f64,
  #[napi(js_name = "used_prev_30d")]
  pub used_prev_30d: f64,
  #[napi(js_name = "average_daily")]
  pub average_daily: f64,
  #[napi(js_name = "recent_daily")]
  pub recent_daily: f64,
  #[napi(js_name = "trend_pct")]
  pub trend_pct: f64,
  #[napi(js_name = "seasonal_factor")]
  pub seasonal_factor: f64,
  pub available: f64,
  #[napi(js_name = "already_ordered")]
  pub already_ordered: f64,
  #[napi(js_name = "target_stock")]
  pub target_stock: f64,
  #[napi(js_name = "suggested_quantity")]
  pub suggested_quantity: f64,
  #[napi(js_name = "estimated_cost")]
  pub estimated_cost: f64,
  #[napi(js_name = "coverage_days")]
  pub coverage_days: Option<f64>,
  #[napi(js_name = "lead_days_used")]
  pub lead_days_used: f64,
}

#[napi]
pub fn replenishment_suggestions(
  db_path: String,
  lead_time: Option<i64>,
  safety_days: Option<i64>,
) -> Result<Vec<ReplenishmentRowJs>> {
  with_db(db_path, |conn| {
    let rows = metrika_core::replenishment_suggestions(
      conn,
      lead_time.unwrap_or(14),
      safety_days.unwrap_or(7),
    )?;
    Ok(
      rows
        .into_iter()
        .map(|r| ReplenishmentRowJs {
          id: r.id,
          name: r.name,
          sku: r.sku,
          category: r.category,
          min_stock: r.min_stock,
          package_qty: r.package_qty,
          moq: r.moq,
          pack_multiple: r.pack_multiple,
          lead_time_days: r.lead_time_days,
          on_hand: r.on_hand,
          reserved: r.reserved,
          blocked_qty: r.blocked_qty,
          ok_qty: r.ok_qty,
          cost_price: r.cost_price,
          used_90d: r.used_90d,
          used_30d: r.used_30d,
          used_prev_30d: r.used_prev_30d,
          average_daily: r.average_daily,
          recent_daily: r.recent_daily,
          trend_pct: r.trend_pct,
          seasonal_factor: r.seasonal_factor,
          available: r.available,
          already_ordered: r.already_ordered,
          target_stock: r.target_stock,
          suggested_quantity: r.suggested_quantity,
          estimated_cost: r.estimated_cost,
          coverage_days: r.coverage_days,
          lead_days_used: r.lead_days_used,
        })
        .collect(),
    )
  })
}
