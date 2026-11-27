use rusqlite::{params, Connection};

use crate::error::Result;
use crate::qty::normalize_lot_id;

#[derive(Debug, Clone, Default)]
pub struct LedgerEntry {
  pub item_id: i64,
  pub location_id: Option<i64>,
  pub entry_type: String,
  pub quantity: f64,
  pub comment: Option<String>,
  pub reason: Option<String>,
  pub source: Option<String>,
  pub from_location_id: Option<i64>,
  pub to_location_id: Option<i64>,
  pub document_ref: Option<String>,
  pub project_id: Option<i64>,
  pub user_name: Option<String>,
  pub lot_id: Option<i64>,
}

pub fn insert_ledger(conn: &Connection, entry: &LedgerEntry) -> Result<i64> {
  let location_id = entry
    .location_id
    .or(entry.to_location_id)
    .or(entry.from_location_id);
  let lot_id = match entry.lot_id {
    Some(n) if n > 0 => Some(n),
    _ => None,
  };
  let qty = entry.quantity.abs();
  conn.execute(
    "INSERT INTO transactions (
      item_id, location_id, type, quantity, comment, reason, source,
      from_location_id, to_location_id, document_ref, project_id, user_name, lot_id
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
    params![
      entry.item_id,
      location_id,
      entry.entry_type,
      qty,
      entry.comment,
      entry.reason,
      entry.source.clone().unwrap_or_else(|| "MANUAL".into()),
      entry.from_location_id,
      entry.to_location_id,
      entry.document_ref,
      entry.project_id,
      entry
        .user_name
        .clone()
        .unwrap_or_else(|| "Локальный оператор".into()),
      lot_id,
    ],
  )?;
  Ok(conn.last_insert_rowid())
}

pub fn normalize_lot_id_pub(lot_id: Option<i64>) -> i64 {
  normalize_lot_id(lot_id)
}
