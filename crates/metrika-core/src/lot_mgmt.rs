use rusqlite::{params, Connection, OptionalExtension};

use crate::error::{CoreError, Result};

#[derive(Debug, Clone)]
pub struct LotRow {
  pub id: i64,
  pub item_id: i64,
  pub lot_no: String,
  pub expiry_date: Option<String>,
  pub unit_cost: Option<f64>,
  pub note: Option<String>,
}

pub fn find_or_create_lot(
  conn: &Connection,
  item_id: i64,
  lot_no: &str,
  expiry_date: Option<&str>,
  unit_cost: Option<f64>,
  note: Option<&str>,
) -> Result<LotRow> {
  if item_id <= 0 {
    return Err(CoreError::msg("Товар не найден"));
  }
  let lot_no = lot_no.trim();
  if lot_no.is_empty() {
    return Err(CoreError::msg("Укажите номер партии"));
  }
  if lot_no.len() > 64 {
    return Err(CoreError::msg("Номер партии слишком длинный"));
  }
  let expiry = expiry_date
    .map(|s| s.trim())
    .filter(|s| !s.is_empty())
    .map(|s| s.chars().take(10).collect::<String>());

  let existing: Option<(i64, i64, String, Option<String>, Option<f64>, Option<String>)> = conn
    .query_row(
      "SELECT id, item_id, lot_no, expiry_date, unit_cost, note FROM lots WHERE item_id = ? AND lot_no = ?",
      params![item_id, lot_no],
      |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?, r.get(3)?, r.get(4)?, r.get(5)?)),
    )
    .optional()?;

  if let Some((id, item_id, lot_no, mut expiry_date, mut unit_cost_row, note_row)) = existing {
    if let Some(ref exp) = expiry {
      if expiry_date.as_ref().map(|s| s.is_empty()).unwrap_or(true) {
        conn.execute("UPDATE lots SET expiry_date = ? WHERE id = ?", params![exp, id])?;
        expiry_date = Some(exp.clone());
      }
    }
    if let Some(cost) = unit_cost {
      if unit_cost_row.is_none() && cost.is_finite() {
        conn.execute("UPDATE lots SET unit_cost = ? WHERE id = ?", params![cost, id])?;
        unit_cost_row = Some(cost);
      }
    }
    return Ok(LotRow {
      id,
      item_id,
      lot_no,
      expiry_date,
      unit_cost: unit_cost_row,
      note: note_row,
    });
  }

  let note_val = note.map(|s| s.trim()).filter(|s| !s.is_empty());
  let cost = unit_cost.filter(|c| c.is_finite());
  conn.execute(
    "INSERT INTO lots (item_id, lot_no, expiry_date, unit_cost, note) VALUES (?, ?, ?, ?, ?)",
    params![item_id, lot_no, expiry, cost, note_val],
  )?;
  let id = conn.last_insert_rowid();
  Ok(LotRow {
    id,
    item_id,
    lot_no: lot_no.to_string(),
    expiry_date: expiry,
    unit_cost: cost,
    note: note_val.map(|s| s.to_string()),
  })
}
