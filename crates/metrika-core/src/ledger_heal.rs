use std::collections::HashMap;

use rusqlite::{params, Connection, OptionalExtension};

use crate::error::Result;
use crate::ledger::{insert_ledger, LedgerEntry};
use crate::qty::normalize_lot_id;

#[derive(Debug, Clone, PartialEq)]
pub struct LedgerBalance {
  pub item_id: i64,
  pub location_id: i64,
  pub lot_id: i64,
  pub quantity: f64,
}

#[derive(Debug, Clone, PartialEq)]
pub struct DriftRow {
  pub item_id: i64,
  pub location_id: i64,
  pub lot_id: i64,
  pub inventory_qty: f64,
  pub ledger_qty: f64,
  pub delta: f64,
  pub item_name: String,
  pub location_name: String,
  pub lot_no: String,
}

#[derive(Debug, Clone, PartialEq)]
pub struct RebuildResult {
  pub rewritten: i64,
  pub before_drift: i64,
  pub after_drift: i64,
  pub ok: bool,
}

#[derive(Debug, Clone, PartialEq)]
pub struct HealResult {
  pub adjusted: i64,
  pub before_drift: i64,
  pub after_drift: i64,
  pub ok: bool,
}

#[derive(Debug, Clone, PartialEq)]
pub struct MonthMovementTotals {
  pub month_received: f64,
  pub month_issued: f64,
}

fn key(item_id: i64, location_id: i64, lot_id: i64) -> (i64, i64, i64) {
  (item_id, location_id, lot_id)
}

pub fn compute_ledger_balances(conn: &Connection) -> Result<Vec<LedgerBalance>> {
  let mut map: HashMap<(i64, i64, i64), f64> = HashMap::new();
  let mut add = |item_id: i64, location_id: Option<i64>, lot_id: i64, delta: f64| {
    let loc = location_id.unwrap_or(0);
    if item_id <= 0 || loc <= 0 || !delta.is_finite() || delta == 0.0 {
      return;
    }
    let lot = normalize_lot_id(Some(lot_id));
    *map.entry(key(item_id, loc, lot)).or_insert(0.0) += delta;
  };

  let mut stmt = conn.prepare(
    "SELECT item_id, location_id, type, quantity, from_location_id, to_location_id,
            COALESCE(lot_id, 0) AS lot_id, comment
     FROM transactions
     WHERE reversed_at IS NULL
       AND type IN ('in', 'out', 'move', 'adjustment')",
  )?;
  let rows = stmt.query_map([], |r| {
    Ok((
      r.get::<_, i64>(0)?,
      r.get::<_, Option<i64>>(1)?,
      r.get::<_, String>(2)?,
      r.get::<_, f64>(3)?,
      r.get::<_, Option<i64>>(4)?,
      r.get::<_, Option<i64>>(5)?,
      r.get::<_, i64>(6)?,
      r.get::<_, Option<String>>(7)?,
    ))
  })?;

  for row in rows {
    let (item_id, location_id, typ, qty, from_location_id, to_location_id, lot_id, comment) = row?;
    let qty = if qty.is_finite() { qty } else { 0.0 };
    match typ.as_str() {
      "in" => add(item_id, location_id, lot_id, qty),
      "out" => add(item_id, location_id, lot_id, -qty),
      "adjustment" => add(item_id, location_id, lot_id, qty),
      "move" => {
        let mut from_id = from_location_id.unwrap_or(0);
        let mut to_id = to_location_id.unwrap_or(0);
        if from_id <= 0 && to_id <= 0 {
          if let Some(loc) = location_id {
            if let Some(c) = comment.as_deref() {
              if let Some(digits) = extract_from_cell_id(c) {
                from_id = digits;
                to_id = loc;
              }
            }
          }
        }
        if from_id > 0 {
          add(item_id, Some(from_id), lot_id, -qty);
        }
        if to_id > 0 {
          add(item_id, Some(to_id), lot_id, qty);
        }
      }
      _ => {}
    }
  }

  Ok(
    map
      .into_iter()
      .filter(|(_, q)| *q != 0.0)
      .map(|((item_id, location_id, lot_id), quantity)| LedgerBalance {
        item_id,
        location_id,
        lot_id,
        quantity,
      })
      .collect(),
  )
}

fn extract_from_cell_id(comment: &str) -> Option<i64> {
  let lower = comment.to_lowercase();
  let marker = "из ячейки";
  let idx = lower.find(marker)?;
  let tail = &comment[idx + marker.len()..];
  let digits: String = tail
    .chars()
    .skip_while(|c| !c.is_ascii_digit())
    .take_while(|c| c.is_ascii_digit())
    .collect();
  if digits.is_empty() {
    None
  } else {
    digits.parse().ok()
  }
}

pub fn list_inventory_ledger_drift(conn: &Connection, limit: i64) -> Result<Vec<DriftRow>> {
  let ledger = compute_ledger_balances(conn)?;
  let mut map: HashMap<(i64, i64, i64), (f64, f64)> = HashMap::new();

  let mut inv_stmt = conn.prepare("SELECT item_id, location_id, lot_id, quantity FROM inventory")?;
  let inv_rows = inv_stmt.query_map([], |r| {
    Ok((
      r.get::<_, i64>(0)?,
      r.get::<_, i64>(1)?,
      r.get::<_, i64>(2)?,
      r.get::<_, f64>(3)?,
    ))
  })?;
  for row in inv_rows {
    let (item_id, location_id, lot_id, quantity) = row?;
    let lot = normalize_lot_id(Some(lot_id));
    map.insert(key(item_id, location_id, lot), (quantity, 0.0));
  }
  for row in ledger {
    let lot = normalize_lot_id(Some(row.lot_id));
    let k = key(row.item_id, row.location_id, lot);
    let entry = map.entry(k).or_insert((0.0, 0.0));
    entry.1 = row.quantity;
  }

  let mut item_names: HashMap<i64, String> = HashMap::new();
  let mut loc_names: HashMap<i64, String> = HashMap::new();
  let mut lot_nos: HashMap<i64, String> = HashMap::new();
  {
    let mut s = conn.prepare("SELECT id, name FROM items")?;
    for row in s.query_map([], |r| Ok((r.get::<_, i64>(0)?, r.get::<_, String>(1)?)))? {
      let (id, name) = row?;
      item_names.insert(id, name);
    }
  }
  {
    let mut s = conn.prepare("SELECT id, name FROM locations")?;
    for row in s.query_map([], |r| Ok((r.get::<_, i64>(0)?, r.get::<_, String>(1)?)))? {
      let (id, name) = row?;
      loc_names.insert(id, name);
    }
  }
  {
    let mut s = conn.prepare("SELECT id, lot_no FROM lots")?;
    for row in s.query_map([], |r| Ok((r.get::<_, i64>(0)?, r.get::<_, String>(1)?)))? {
      let (id, no) = row?;
      lot_nos.insert(id, no);
    }
  }

  let mut drifts: Vec<DriftRow> = map
    .into_iter()
    .filter(|(_, (inv, led))| inv != led)
    .map(|((item_id, location_id, lot_id), (inventory_qty, ledger_qty))| {
      let delta = ledger_qty - inventory_qty;
      DriftRow {
        item_id,
        location_id,
        lot_id,
        inventory_qty,
        ledger_qty,
        delta,
        item_name: item_names
          .get(&item_id)
          .cloned()
          .unwrap_or_else(|| format!("#{item_id}")),
        location_name: loc_names
          .get(&location_id)
          .cloned()
          .unwrap_or_else(|| format!("#{location_id}")),
        lot_no: if lot_id > 0 {
          lot_nos
            .get(&lot_id)
            .cloned()
            .unwrap_or_else(|| format!("#{lot_id}"))
        } else {
          "—".into()
        },
      }
    })
    .collect();
  drifts.sort_by(|a, b| {
    b.delta
      .abs()
      .partial_cmp(&a.delta.abs())
      .unwrap_or(std::cmp::Ordering::Equal)
  });
  let lim = if limit > 0 { limit as usize } else { 200 };
  drifts.truncate(lim);
  Ok(drifts)
}

pub fn rebuild_inventory_from_ledger(conn: &Connection) -> Result<RebuildResult> {
  let before_drift = list_inventory_ledger_drift(conn, 5000)?.len() as i64;
  let balances = compute_ledger_balances(conn)?;
  let tx = conn.unchecked_transaction()?;
  tx.execute("DELETE FROM inventory", [])?;
  let mut written = 0i64;
  for row in balances {
    let qty = row.quantity;
    if !(qty > 0.0) {
      continue;
    }
    let item_ok: Option<i64> = tx
      .query_row("SELECT id FROM items WHERE id = ?", params![row.item_id], |r| r.get(0))
      .optional()?;
    let loc_ok: Option<i64> = tx
      .query_row(
        "SELECT id FROM locations WHERE id = ?",
        params![row.location_id],
        |r| r.get(0),
      )
      .optional()?;
    if item_ok.is_none() || loc_ok.is_none() {
      continue;
    }
    let lot_id = normalize_lot_id(Some(row.lot_id));
    if lot_id > 0 {
      let lot_ok: Option<i64> = tx
        .query_row(
          "SELECT id FROM lots WHERE id = ? AND item_id = ?",
          params![lot_id, row.item_id],
          |r| r.get(0),
        )
        .optional()?;
      if lot_ok.is_none() {
        continue;
      }
    }
    tx.execute(
      "INSERT INTO inventory (item_id, location_id, lot_id, quantity) VALUES (?, ?, ?, ?)",
      params![row.item_id, row.location_id, lot_id, qty],
    )?;
    written += 1;
  }
  tx.commit()?;
  let after_drift = list_inventory_ledger_drift(conn, 5000)?.len() as i64;
  Ok(RebuildResult {
    rewritten: written,
    before_drift,
    after_drift,
    ok: after_drift == 0,
  })
}

pub fn heal_ledger_drift_to_inventory(
  conn: &Connection,
  filter_item_id: Option<i64>,
  filter_location_id: Option<i64>,
  filter_lot_id: Option<i64>,
) -> Result<HealResult> {
  let mut drifts = list_inventory_ledger_drift(conn, 5000)?;
  if let Some(item_id) = filter_item_id {
    drifts.retain(|row| {
      if row.item_id != item_id {
        return false;
      }
      if let Some(loc) = filter_location_id {
        if row.location_id != loc {
          return false;
        }
      }
      if let Some(lot) = filter_lot_id {
        if normalize_lot_id(Some(row.lot_id)) != normalize_lot_id(Some(lot)) {
          return false;
        }
      }
      true
    });
  }
  if drifts.is_empty() {
    let after = list_inventory_ledger_drift(conn, 5000)?.len() as i64;
    return Ok(HealResult {
      adjusted: 0,
      before_drift: 0,
      after_drift: after,
      ok: true,
    });
  }
  let before_all = list_inventory_ledger_drift(conn, 5000)?.len() as i64;
  let tx = conn.unchecked_transaction()?;
  let mut n = 0i64;
  for row in &drifts {
    let inv = row.inventory_qty;
    let led = row.ledger_qty;
    let delta = inv - led;
    if delta == 0.0 {
      continue;
    }
    let lot_id = normalize_lot_id(Some(row.lot_id));
    let comment = format!(
      "Выравнивание ledger→остаток ({led} → {inv}) · {}",
      row.location_name
    );
    if delta > 0.0 {
      insert_ledger(
        &tx,
        &LedgerEntry {
          item_id: row.item_id,
          location_id: Some(row.location_id),
          entry_type: "adjustment".into(),
          quantity: delta,
          comment: Some(comment),
          reason: Some("MANUAL".into()),
          source: Some("SYSTEM".into()),
          lot_id: if lot_id > 0 { Some(lot_id) } else { None },
          user_name: Some("Система · Центр качества".into()),
          ..Default::default()
        },
      )?;
    } else {
      insert_ledger(
        &tx,
        &LedgerEntry {
          item_id: row.item_id,
          location_id: Some(row.location_id),
          from_location_id: Some(row.location_id),
          entry_type: "out".into(),
          quantity: delta.abs(),
          comment: Some(comment),
          reason: Some("MANUAL".into()),
          source: Some("SYSTEM".into()),
          lot_id: if lot_id > 0 { Some(lot_id) } else { None },
          user_name: Some("Система · Центр качества".into()),
          ..Default::default()
        },
      )?;
    }
    n += 1;
  }
  tx.execute("DELETE FROM inventory WHERE quantity <= 0", [])?;
  tx.commit()?;
  let after = list_inventory_ledger_drift(conn, 5000)?.len() as i64;
  Ok(HealResult {
    adjusted: n,
    before_drift: before_all,
    after_drift: after,
    ok: after == 0,
  })
}

pub fn month_movement_totals(conn: &Connection) -> Result<MonthMovementTotals> {
  let month_received: f64 = conn.query_row(
    "SELECT COALESCE(SUM(CASE WHEN type = 'in' THEN quantity ELSE 0 END), 0)
     FROM transactions
     WHERE reversed_at IS NULL AND timestamp >= datetime('now', 'start of month')",
    [],
    |r| r.get(0),
  )?;
  let month_issued: f64 = conn.query_row(
    "SELECT COALESCE(SUM(CASE WHEN type = 'out' THEN quantity ELSE 0 END), 0)
     FROM transactions
     WHERE reversed_at IS NULL AND timestamp >= datetime('now', 'start of month')",
    [],
    |r| r.get(0),
  )?;
  Ok(MonthMovementTotals {
    month_received,
    month_issued,
  })
}
