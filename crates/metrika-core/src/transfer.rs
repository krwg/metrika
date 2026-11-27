use rusqlite::Connection;

use crate::error::{CoreError, Result};
use crate::ledger::{insert_ledger, LedgerEntry};
use crate::lots::allocate_lots_for_issue;
use crate::stock::{add_stock_at_location, get_reserved_qty, normalize_qty_for_item};

pub fn transfer_stock(
  conn: &Connection,
  item_id: i64,
  from_location_id: i64,
  to_location_id: i64,
  quantity: f64,
  comment: Option<&str>,
  document_ref: Option<&str>,
) -> Result<()> {
  if from_location_id == to_location_id {
    return Err(CoreError::msg("Ячейки отправления и назначения совпадают"));
  }
  let qty = normalize_qty_for_item(conn, item_id, quantity)?;
  if qty <= 0.0 {
    return Err(CoreError::msg("Количество должно быть больше 0"));
  }

  let reserved = get_reserved_qty(conn, item_id, Some(from_location_id))?;
  let on_hand = crate::stock::get_stock_at_location(conn, item_id, from_location_id, None)?;
  if on_hand - reserved < qty {
    return Err(CoreError::msg(format!(
      "Недостаточно свободного остатка (on_hand={on_hand}, reserved={reserved}, need={qty})"
    )));
  }

  let slices = allocate_lots_for_issue(conn, item_id, from_location_id, qty)?;
  let tx = conn.unchecked_transaction()?;
  for slice in &slices {
    add_stock_at_location(
      &tx,
      item_id,
      from_location_id,
      -slice.quantity,
      Some(slice.lot_id),
    )?;
    add_stock_at_location(
      &tx,
      item_id,
      to_location_id,
      slice.quantity,
      Some(slice.lot_id),
    )?;
    insert_ledger(
      &tx,
      &LedgerEntry {
        item_id,
        location_id: Some(to_location_id),
        entry_type: "move".into(),
        quantity: slice.quantity,
        comment: comment.map(|s| s.to_string()),
        reason: Some("TRANSFER".into()),
        source: Some("RUST".into()),
        from_location_id: Some(from_location_id),
        to_location_id: Some(to_location_id),
        document_ref: document_ref.map(|s| s.to_string()),
        lot_id: if slice.lot_id > 0 {
          Some(slice.lot_id)
        } else {
          None
        },
        ..Default::default()
      },
    )?;
  }
  tx.commit()?;
  Ok(())
}
