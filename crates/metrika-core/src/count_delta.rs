use rusqlite::{params, Connection, OptionalExtension};

use crate::dbutil::with_transaction;
use crate::error::{CoreError, Result};
use crate::ledger::{insert_ledger, LedgerEntry};
use crate::lot_mgmt::find_or_create_lot;
use crate::lots::allocate_lots_for_issue;
use crate::qty::normalize_lot_id;
use crate::serials::{issue_serials, receive_serials};
use crate::stock::{
  add_stock_at_location, get_reserved_qty, get_stock_at_location, normalize_qty_for_item,
};

#[derive(Debug, Clone, Default)]
pub struct CountDeltaInput {
  pub item_id: i64,
  pub location_id: i64,
  pub target_quantity: f64,
  pub comment: String,
  pub reason: String,
  pub source: String,
  pub document_ref: Option<String>,
  pub serials: Vec<String>,
  pub surplus_lot_id: Option<i64>,
  pub auto_surplus_lot_no: Option<String>,
  pub skip_serials: bool,
}

#[derive(Debug, Clone, PartialEq)]
pub struct CountDeltaResult {
  pub delta: f64,
  pub previous: f64,
  pub target: f64,
}

fn list_serials_at_location(conn: &Connection, item_id: i64, location_id: i64) -> Result<Vec<String>> {
  let mut stmt = conn.prepare(
    "SELECT serial_no FROM serial_numbers
     WHERE item_id = ? AND location_id = ? AND status = 'in_stock'
     ORDER BY received_at ASC, id ASC",
  )?;
  let rows = stmt.query_map(params![item_id, location_id], |r| r.get::<_, String>(0))?;
  let mut out = Vec::new();
  for row in rows {
    out.push(row?);
  }
  Ok(out)
}

pub fn apply_count_delta_at_location(
  conn: &Connection,
  input: &CountDeltaInput,
) -> Result<CountDeltaResult> {
  let item_id = input.item_id;
  let location_id = input.location_id;
  let row: Option<(String, i64, i64, String)> = conn
    .query_row(
      "SELECT name, COALESCE(track_serials, 0), COALESCE(track_lots, 0), COALESCE(item_type, 'product')
       FROM items WHERE id = ?",
      params![item_id],
      |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?, r.get(3)?)),
    )
    .optional()?;
  let Some((name, track_serials, track_lots, item_type)) = row else {
    return Err(CoreError::msg("Товар не найден"));
  };
  if item_type == "service" {
    return Err(CoreError::msg(format!(
      "«{name}» — услуга, складской остаток не ведётся"
    )));
  }

  let target = normalize_qty_for_item(conn, item_id, input.target_quantity)?.max(0.0);
  let previous = get_stock_at_location(conn, item_id, location_id, None)?;
  let delta_raw = target - previous;
  let delta = if delta_raw == 0.0 {
    0.0
  } else if delta_raw > 0.0 {
    normalize_qty_for_item(conn, item_id, delta_raw)?
  } else {
    -normalize_qty_for_item(conn, item_id, delta_raw.abs())?
  };

  let reserved = get_reserved_qty(conn, item_id, Some(location_id))?;
  if target < reserved {
    return Err(CoreError::msg(format!(
      "Нельзя установить остаток «{name}» ниже резерва ({reserved})"
    )));
  }
  if delta == 0.0 {
    return Ok(CountDeltaResult {
      delta: 0.0,
      previous,
      target,
    });
  }

  let mut serials = input.serials.clone();
  serials.retain(|s| !s.trim().is_empty());
  let mut unique = Vec::new();
  for s in serials {
    let t = s.trim().to_string();
    if !unique.iter().any(|x: &String| x == &t) {
      unique.push(t);
    }
  }
  serials = unique;

  if track_serials != 0 && !input.skip_serials {
    let need = delta.abs();
    let need_n = need.round() as usize;
    if (need - need_n as f64).abs() > 1e-9 {
      return Err(CoreError::msg(format!(
        "«{name}»: серийный учёт требует целого количества"
      )));
    }
    if delta > 0.0 {
      if serials.len() != need_n {
        return Err(CoreError::msg(format!(
          "«{name}»: для излишка укажите ровно {need_n} серийных номеров (сейчас {})",
          serials.len()
        )));
      }
    } else if !serials.is_empty() {
      if serials.len() != need_n {
        return Err(CoreError::msg(format!(
          "«{name}»: для недостачи укажите ровно {need_n} серий или оставьте пусто — спишем старейшие"
        )));
      }
    } else {
      let at_loc = list_serials_at_location(conn, item_id, location_id)?;
      if at_loc.len() < need_n {
        return Err(CoreError::msg(format!(
          "«{name}»: на ячейке {} серий, нужно списать {need_n}",
          at_loc.len()
        )));
      }
      serials = at_loc.into_iter().take(need_n).collect();
    }
  } else if input.skip_serials {
    serials.clear();
  }

  with_transaction(conn, |tx| {
    if delta < 0.0 {
      if track_serials != 0 && !serials.is_empty() {
        issue_serials(
          tx,
          item_id,
          location_id,
          &serials,
          input.document_ref.as_deref(),
        )?;
      }
      for slice in allocate_lots_for_issue(tx, item_id, location_id, delta.abs())? {
        add_stock_at_location(tx, item_id, location_id, -slice.quantity, Some(slice.lot_id))?;
        insert_ledger(
          tx,
          &LedgerEntry {
            item_id,
            location_id: Some(location_id),
            entry_type: "out".into(),
            quantity: slice.quantity,
            comment: Some(input.comment.clone()),
            reason: Some(input.reason.clone()),
            source: Some(input.source.clone()),
            document_ref: input.document_ref.clone(),
            lot_id: if slice.lot_id > 0 {
              Some(slice.lot_id)
            } else {
              None
            },
            ..Default::default()
          },
        )?;
      }
    } else {
      let mut lot_id = normalize_lot_id(input.surplus_lot_id);
      if lot_id == 0 && track_lots != 0 {
        if let Some(ref auto) = input.auto_surplus_lot_no {
          let auto = auto.trim();
          if !auto.is_empty() {
            let lot = find_or_create_lot(
              tx,
              item_id,
              auto,
              None,
              None,
              Some(if input.comment.trim().is_empty() {
                "Излишек ревизии"
              } else {
                input.comment.as_str()
              }),
            )?;
            lot_id = normalize_lot_id(Some(lot.id));
          }
        }
      }
      add_stock_at_location(tx, item_id, location_id, delta, Some(lot_id))?;
      if track_serials != 0 && !serials.is_empty() {
        receive_serials(
          tx,
          item_id,
          location_id,
          &serials,
          if lot_id > 0 { Some(lot_id) } else { None },
          input.document_ref.as_deref(),
          Some(input.comment.as_str()),
        )?;
      }
      insert_ledger(
        tx,
        &LedgerEntry {
          item_id,
          location_id: Some(location_id),
          entry_type: "in".into(),
          quantity: delta,
          comment: Some(input.comment.clone()),
          reason: Some(input.reason.clone()),
          source: Some(input.source.clone()),
          document_ref: input.document_ref.clone(),
          lot_id: if lot_id > 0 { Some(lot_id) } else { None },
          ..Default::default()
        },
      )?;
    }
    Ok(CountDeltaResult {
      delta,
      previous,
      target,
    })
  })
}
