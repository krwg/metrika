use rusqlite::{params, Connection, OptionalExtension};

use crate::dbutil::with_transaction;
use crate::error::{CoreError, Result};

fn parse_serials(raw: &[String]) -> Vec<String> {
  let mut out = Vec::new();
  for s in raw {
    let t = s.trim();
    if t.is_empty() {
      continue;
    }
    if !out.iter().any(|x: &String| x == t) {
      out.push(t.to_string());
    }
  }
  out
}

fn require_serial_item(conn: &Connection, item_id: i64) -> Result<String> {
  let row: Option<(String, i64)> = conn
    .query_row(
      "SELECT name, COALESCE(track_serials, 0) FROM items WHERE id = ?",
      params![item_id],
      |r| Ok((r.get(0)?, r.get(1)?)),
    )
    .optional()?;
  let Some((name, track)) = row else {
    return Err(CoreError::msg("Товар не найден"));
  };
  if track == 0 {
    return Err(CoreError::msg(format!("«{name}» не ведётся по серийным номерам")));
  }
  Ok(name)
}

pub fn receive_serials(
  conn: &Connection,
  item_id: i64,
  location_id: i64,
  serials: &[String],
  lot_id: Option<i64>,
  document_ref: Option<&str>,
  note: Option<&str>,
) -> Result<Vec<String>> {
  if item_id <= 0 || location_id <= 0 {
    return Err(CoreError::msg("Товар и ячейка обязательны для серий"));
  }
  let list = parse_serials(serials);
  if list.is_empty() {
    return Err(CoreError::msg("Укажите серийные номера"));
  }
  let _name = require_serial_item(conn, item_id)?;
  let lot = lot_id.filter(|v| *v > 0);
  with_transaction(conn, |tx| {
    for serial in &list {
      if serial.len() > 128 {
        return Err(CoreError::msg(format!("Серийный номер слишком длинный: {serial}")));
      }
      let existing: Option<(i64, String)> = tx
        .query_row(
          "SELECT id, status FROM serial_numbers WHERE item_id = ? AND serial_no = ?",
          params![item_id, serial],
          |r| Ok((r.get(0)?, r.get(1)?)),
        )
        .optional()?;
      if let Some((id, status)) = existing {
        if status == "in_stock" {
          return Err(CoreError::msg(format!("Серия «{serial}» уже на остатке")));
        }
        tx.execute(
          "UPDATE serial_numbers SET
            status = 'in_stock', location_id = ?, lot_id = ?, document_ref_in = ?, document_ref_out = NULL,
            issued_at = NULL, received_at = CURRENT_TIMESTAMP, note = COALESCE(?, note)
           WHERE id = ?",
          params![location_id, lot, document_ref, note, id],
        )?;
      } else {
        tx.execute(
          "INSERT INTO serial_numbers (item_id, serial_no, status, location_id, lot_id, document_ref_in, note)
           VALUES (?, ?, 'in_stock', ?, ?, ?, ?)",
          params![item_id, serial, location_id, lot, document_ref, note],
        )?;
      }
    }
    Ok(list.clone())
  })
}

pub fn issue_serials(
  conn: &Connection,
  item_id: i64,
  location_id: i64,
  serials: &[String],
  document_ref: Option<&str>,
) -> Result<Vec<String>> {
  if item_id <= 0 || location_id <= 0 {
    return Err(CoreError::msg("Товар и ячейка обязательны для серий"));
  }
  let list = parse_serials(serials);
  if list.is_empty() {
    return Err(CoreError::msg("Укажите серийные номера к выдаче"));
  }
  let name = require_serial_item(conn, item_id)?;
  let tx = conn.unchecked_transaction()?;
  for serial in &list {
    let row: Option<(i64, String, Option<i64>)> = tx
      .query_row(
        "SELECT id, status, location_id FROM serial_numbers WHERE item_id = ? AND serial_no = ?",
        params![item_id, serial],
        |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?)),
      )
      .optional()?;
    let Some((id, status, loc)) = row else {
      return Err(CoreError::msg(format!("Серия «{serial}» не найдена для «{name}»")));
    };
    if status != "in_stock" {
      return Err(CoreError::msg(format!("Серия «{serial}» уже не на остатке ({status})")));
    }
    if loc.unwrap_or(0) != location_id {
      return Err(CoreError::msg(format!("Серия «{serial}» лежит в другой ячейке")));
    }
    tx.execute(
      "UPDATE serial_numbers SET
        status = 'issued', location_id = NULL, document_ref_out = ?, issued_at = CURRENT_TIMESTAMP
       WHERE id = ?",
      params![document_ref, id],
    )?;
  }
  tx.commit()?;
  Ok(list)
}

pub fn transfer_serials(
  conn: &Connection,
  item_id: i64,
  from_location_id: i64,
  to_location_id: i64,
  serials: &[String],
) -> Result<Vec<String>> {
  if item_id <= 0 || from_location_id <= 0 || to_location_id <= 0 {
    return Err(CoreError::msg("Товар и ячейки обязательны для серий"));
  }
  if from_location_id == to_location_id {
    return Err(CoreError::msg("Ячейки перемещения должны отличаться"));
  }
  let list = parse_serials(serials);
  if list.is_empty() {
    return Err(CoreError::msg("Укажите серийные номера к перемещению"));
  }
  let name = require_serial_item(conn, item_id)?;
  let tx = conn.unchecked_transaction()?;
  for serial in &list {
    let row: Option<(i64, String, Option<i64>)> = tx
      .query_row(
        "SELECT id, status, location_id FROM serial_numbers WHERE item_id = ? AND serial_no = ?",
        params![item_id, serial],
        |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?)),
      )
      .optional()?;
    let Some((id, status, loc)) = row else {
      return Err(CoreError::msg(format!("Серия «{serial}» не найдена для «{name}»")));
    };
    if status != "in_stock" {
      return Err(CoreError::msg(format!("Серия «{serial}» не на остатке ({status})")));
    }
    if loc.unwrap_or(0) != from_location_id {
      return Err(CoreError::msg(format!("Серия «{serial}» лежит в другой ячейке")));
    }
    tx.execute(
      "UPDATE serial_numbers SET location_id = ? WHERE id = ?",
      params![to_location_id, id],
    )?;
  }
  tx.commit()?;
  Ok(list)
}
