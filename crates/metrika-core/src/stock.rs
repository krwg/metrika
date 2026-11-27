use rusqlite::{params, Connection, OptionalExtension};

use crate::error::{CoreError, Result};
use crate::qty::{normalize_lot_id, normalize_qty};

pub fn decimal_places_for_item(conn: &Connection, item_id: i64) -> Result<i32> {
  let dp: i32 = conn
    .query_row(
      "SELECT COALESCE(u.decimal_places, 0) AS dp
       FROM items i LEFT JOIN units u ON u.id = i.unit_id
       WHERE i.id = ?",
      params![item_id],
      |row| row.get(0),
    )
    .optional()?
    .unwrap_or(0);
  Ok(dp.clamp(0, 6))
}

pub fn normalize_qty_for_item(conn: &Connection, item_id: i64, value: f64) -> Result<f64> {
  Ok(normalize_qty(value, decimal_places_for_item(conn, item_id)?))
}

pub fn get_stock_at_location(
  conn: &Connection,
  item_id: i64,
  location_id: i64,
  lot_id: Option<i64>,
) -> Result<f64> {
  if lot_id.is_none() {
    let q: f64 = conn.query_row(
      "SELECT COALESCE(SUM(quantity), 0) AS q FROM inventory WHERE item_id = ? AND location_id = ?",
      params![item_id, location_id],
      |row| row.get(0),
    )?;
    return Ok(q);
  }
  let lid = normalize_lot_id(lot_id);
  let q: f64 = conn
    .query_row(
      "SELECT COALESCE(quantity, 0) AS q FROM inventory WHERE item_id = ? AND location_id = ? AND lot_id = ?",
      params![item_id, location_id, lid],
      |row| row.get(0),
    )
    .optional()?
    .unwrap_or(0.0);
  Ok(q)
}

pub fn set_stock_at_location(
  conn: &Connection,
  item_id: i64,
  location_id: i64,
  quantity: f64,
  lot_id: Option<i64>,
) -> Result<f64> {
  let lid = normalize_lot_id(lot_id);
  let qty = normalize_qty_for_item(conn, item_id, quantity)?;
  if qty <= 0.0 {
    conn.execute(
      "DELETE FROM inventory WHERE item_id = ? AND location_id = ? AND lot_id = ?",
      params![item_id, location_id, lid],
    )?;
    return Ok(0.0);
  }
  conn.execute(
    "INSERT INTO inventory (item_id, location_id, lot_id, quantity) VALUES (?, ?, ?, ?)
     ON CONFLICT(item_id, location_id, lot_id) DO UPDATE SET quantity = excluded.quantity",
    params![item_id, location_id, lid, qty],
  )?;
  Ok(qty)
}

pub fn add_stock_at_location(
  conn: &Connection,
  item_id: i64,
  location_id: i64,
  delta: f64,
  lot_id: Option<i64>,
) -> Result<f64> {
  let lid = normalize_lot_id(lot_id);
  let current = get_stock_at_location(conn, item_id, location_id, Some(lid))?;
  let next = normalize_qty_for_item(conn, item_id, current + delta)?;
  if next < 0.0 {
    return Err(CoreError::msg(format!(
      "Отрицательный остаток по товару #{item_id}"
    )));
  }
  set_stock_at_location(conn, item_id, location_id, next, Some(lid))
}

pub fn get_reserved_qty(conn: &Connection, item_id: i64, location_id: Option<i64>) -> Result<f64> {
  if let Some(loc) = location_id.filter(|v| *v > 0) {
    let q: f64 = conn.query_row(
      "SELECT COALESCE(SUM(pr.quantity), 0) AS q
       FROM project_reservations pr
       JOIN projects p ON p.id = pr.project_id
       WHERE pr.item_id = ? AND pr.location_id = ?
         AND p.status IN ('reserved','picking','picked','assembly')",
      params![item_id, loc],
      |row| row.get(0),
    )?;
    return Ok(q);
  }
  let q: f64 = conn.query_row(
    "SELECT COALESCE(SUM(pr.quantity), 0) AS q
     FROM project_reservations pr
     JOIN projects p ON p.id = pr.project_id
     WHERE pr.item_id = ?
       AND p.status IN ('reserved','picking','picked','assembly')",
    params![item_id],
    |row| row.get(0),
  )?;
  Ok(q)
}
