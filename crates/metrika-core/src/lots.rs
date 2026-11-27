use rusqlite::{params, Connection};

use crate::error::{CoreError, Result};
use crate::qty::normalize_lot_id;
use crate::stock::{get_stock_at_location, normalize_qty_for_item};

#[derive(Debug, Clone, PartialEq)]
pub struct LotSlice {
  pub lot_id: i64,
  pub quantity: f64,
}

pub fn allocate_lots_for_issue(
  conn: &Connection,
  item_id: i64,
  location_id: i64,
  need: f64,
) -> Result<Vec<LotSlice>> {
  let qty_need = normalize_qty_for_item(conn, item_id, need)?.max(0.0);
  if qty_need == 0.0 {
    return Ok(vec![]);
  }

  let (track_lots, lot_policy): (i64, String) = conn
    .query_row(
      "SELECT COALESCE(track_lots, 0), COALESCE(lot_policy, 'fifo') FROM items WHERE id = ?",
      params![item_id],
      |row| Ok((row.get(0)?, row.get(1)?)),
    )
    .unwrap_or((0, "fifo".into()));

  let total = get_stock_at_location(conn, item_id, location_id, None)?;
  if total < qty_need {
    return Err(CoreError::msg(format!(
      "Недостаточно товара #{item_id} в ячейке (есть {total}, нужно {qty_need})"
    )));
  }

  if track_lots == 0 {
    let zero_qty = get_stock_at_location(conn, item_id, location_id, Some(0))?;
    if zero_qty >= qty_need {
      return Ok(vec![LotSlice {
        lot_id: 0,
        quantity: qty_need,
      }]);
    }
  }

  let order_sql = if lot_policy == "fefo" {
    "CASE WHEN inv.lot_id = 0 THEN 1 ELSE 0 END,
     CASE WHEN lots.expiry_date IS NULL OR lots.expiry_date = '' THEN 1 ELSE 0 END,
     lots.expiry_date ASC, lots.received_at ASC, inv.lot_id ASC"
  } else {
    "CASE WHEN inv.lot_id = 0 THEN 1 ELSE 0 END,
     lots.received_at ASC, inv.lot_id ASC"
  };

  let sql = format!(
    "SELECT inv.lot_id, inv.quantity
     FROM inventory inv
     LEFT JOIN lots ON lots.id = inv.lot_id
     WHERE inv.item_id = ? AND inv.location_id = ? AND inv.quantity > 0
     ORDER BY {order_sql}"
  );

  let mut stmt = conn.prepare(&sql)?;
  let rows = stmt.query_map(params![item_id, location_id], |row| {
    Ok((row.get::<_, i64>(0)?, row.get::<_, f64>(1)?))
  })?;

  let mut slices = Vec::new();
  let mut left = qty_need;
  for row in rows {
    let (lot_id, quantity) = row?;
    if left <= 0.0 {
      break;
    }
    let take = left.min(quantity.max(0.0));
    if take <= 0.0 {
      continue;
    }
    slices.push(LotSlice {
      lot_id: normalize_lot_id(Some(lot_id)),
      quantity: take,
    });
    left -= take;
  }
  if left > 0.0 {
    return Err(CoreError::msg(format!(
      "Недостаточно товара #{item_id} в ячейке (не хватает {left})"
    )));
  }
  Ok(slices)
}
