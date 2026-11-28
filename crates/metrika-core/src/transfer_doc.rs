use std::collections::BTreeMap;

use rusqlite::{params, Connection, OptionalExtension};

use crate::error::{CoreError, Result};
use crate::ledger::{insert_ledger, LedgerEntry};
use crate::lots::allocate_lots_for_issue;
use crate::stock::{
  add_stock_at_location, get_reserved_qty, get_stock_at_location, normalize_qty_for_item,
};

#[derive(Debug, Clone)]
pub struct TransferLine {
  pub item_id: i64,
  pub quantity: f64,
}

#[derive(Debug, Clone)]
pub struct TransferDocInput {
  pub from_location_id: i64,
  pub to_location_id: i64,
  pub note: Option<String>,
  pub reason: Option<String>,
  pub source: Option<String>,
  pub user_name: Option<String>,
  pub lines: Vec<TransferLine>,
}

#[derive(Debug, Clone, PartialEq)]
pub struct TransferDocResult {
  pub document_id: i64,
  pub doc_no: String,
  pub lines: i64,
  pub quantity: f64,
}

fn location_name(conn: &Connection, location_id: i64) -> Result<String> {
  let name: Option<String> = conn
    .query_row(
      "SELECT name FROM locations WHERE id = ?",
      params![location_id],
      |r| r.get(0),
    )
    .optional()?;
  Ok(name.unwrap_or_else(|| location_id.to_string()))
}

fn assert_stockable_item(conn: &Connection, item_id: i64) -> Result<()> {
  let row: Option<(String, String)> = conn
    .query_row(
      "SELECT name, COALESCE(item_type, 'product') FROM items WHERE id = ?",
      params![item_id],
      |r| Ok((r.get(0)?, r.get(1)?)),
    )
    .optional()?;
  let Some((name, item_type)) = row else {
    return Err(CoreError::msg("Товар не найден"));
  };
  if item_type == "service" {
    return Err(CoreError::msg(format!(
      "«{name}» — услуга, складской остаток не ведётся"
    )));
  }
  Ok(())
}

fn assert_location_capacity(conn: &Connection, location_id: i64, additional_qty: f64) -> Result<()> {
  if !(additional_qty > 0.0) {
    return Ok(());
  }
  let row: Option<(String, Option<f64>)> = conn
    .query_row(
      "SELECT name, capacity_qty FROM locations WHERE id = ?",
      params![location_id],
      |r| Ok((r.get(0)?, r.get(1)?)),
    )
    .optional()?;
  let Some((name, capacity_qty)) = row else {
    return Ok(());
  };
  let Some(capacity) = capacity_qty.filter(|c| c.is_finite() && *c >= 0.0) else {
    return Ok(());
  };
  let current: f64 = conn.query_row(
    "SELECT COALESCE(SUM(quantity), 0) FROM inventory WHERE location_id = ?",
    params![location_id],
    |r| r.get(0),
  )?;
  if current > capacity {
    return Ok(());
  }
  if current + additional_qty > capacity {
    return Err(CoreError::msg(format!(
      "Превышена вместимость «{name}»: {current} + {additional_qty} > {capacity}"
    )));
  }
  Ok(())
}

fn next_document_no(conn: &Connection, doc_type: &str, prefix_fallback: &str) -> Result<String> {
  let series: Option<(String, i64, i64, String, i64, Option<String>)> = conn
    .query_row(
      "SELECT prefix, pad, last_seq, period, include_period, last_period_key
       FROM document_series WHERE doc_type = ?",
      params![doc_type],
      |r| {
        Ok((
          r.get(0)?,
          r.get(1)?,
          r.get(2)?,
          r.get(3)?,
          r.get(4)?,
          r.get(5)?,
        ))
      },
    )
    .optional()
    .unwrap_or(None);

  if let Some((prefix_raw, pad_raw, last_seq, period, include_period, last_period_key)) = series {
    let period = match period.as_str() {
      "year" | "month" | "none" => period,
      _ => "none".into(),
    };
    let key = match period.as_str() {
      "year" => conn
        .query_row("SELECT strftime('%Y', 'now')", [], |r| r.get::<_, String>(0))
        .unwrap_or_default(),
      "month" => conn
        .query_row("SELECT strftime('%Y%m', 'now')", [], |r| r.get::<_, String>(0))
        .unwrap_or_default(),
      _ => String::new(),
    };
    let mut seq = last_seq;
    if period != "none" && last_period_key.as_deref().unwrap_or("") != key {
      seq = 0;
    }
    seq += 1;
    let pad = pad_raw.clamp(2, 8) as usize;
    let prefix = sanitize_prefix(&prefix_raw, prefix_fallback);
    let doc_no = if include_period == 1 && !key.is_empty() {
      format!("{prefix}-{key}-{:0width$}", seq, width = pad)
    } else {
      format!("{prefix}-{:0width$}", seq, width = pad)
    };
    let period_key: Option<&str> = if period == "none" { None } else { Some(&key) };
    conn.execute(
      "UPDATE document_series SET last_seq = ?, last_period_key = ? WHERE doc_type = ?",
      params![seq, period_key, doc_type],
    )?;
    return Ok(doc_no);
  }

  let prefix = sanitize_prefix(prefix_fallback, "DOC");
  let last: Option<String> = conn
    .query_row(
      "SELECT doc_no FROM documents WHERE doc_type = ? ORDER BY id DESC LIMIT 1",
      params![doc_type],
      |r| r.get(0),
    )
    .optional()?;
  let mut seq: i64 = 1;
  if let Some(doc_no) = last {
    if let Some(digits) = doc_no
      .chars()
      .rev()
      .take_while(|c| c.is_ascii_digit())
      .collect::<String>()
      .chars()
      .rev()
      .collect::<String>()
      .parse::<i64>()
      .ok()
    {
      seq = digits + 1;
    }
  }
  Ok(format!("{prefix}-{seq:04}"))
}

fn sanitize_prefix(raw: &str, fallback: &str) -> String {
  let cleaned: String = raw
    .chars()
    .filter(|c| c.is_ascii_alphanumeric() || *c == '-')
    .collect::<String>()
    .to_uppercase();
  let trimmed = cleaned.chars().take(12).collect::<String>();
  if trimmed.is_empty() {
    fallback
      .chars()
      .filter(|c| c.is_ascii_alphanumeric() || *c == '-')
      .collect::<String>()
      .to_uppercase()
      .chars()
      .take(12)
      .collect::<String>()
  } else {
    trimmed
  }
}

pub fn post_transfer_document(conn: &Connection, input: &TransferDocInput) -> Result<TransferDocResult> {
  let from_id = input.from_location_id;
  let to_id = input.to_location_id;
  if from_id <= 0 || to_id <= 0 || from_id == to_id {
    return Err(CoreError::msg(
      "Укажите разные ячейки «откуда» и «куда»",
    ));
  }

  let mut merged: BTreeMap<i64, f64> = BTreeMap::new();
  for row in &input.lines {
    if row.item_id <= 0 {
      continue;
    }
    let qty = normalize_qty_for_item(conn, row.item_id, row.quantity)?.max(0.0);
    if qty <= 0.0 {
      continue;
    }
    *merged.entry(row.item_id).or_insert(0.0) += qty;
  }
  let unique_lines: Vec<(i64, f64)> = merged
    .into_iter()
    .map(|(item_id, quantity)| {
      let qty = normalize_qty_for_item(conn, item_id, quantity).unwrap_or(quantity);
      (item_id, qty)
    })
    .filter(|(_, q)| *q > 0.0)
    .collect();
  if unique_lines.is_empty() {
    return Err(CoreError::msg("Добавьте хотя бы одну строку перемещения"));
  }

  let total_qty: f64 = unique_lines.iter().map(|(_, q)| *q).sum();
  assert_location_capacity(conn, to_id, total_qty)?;

  for &(item_id, quantity) in &unique_lines {
    assert_stockable_item(conn, item_id)?;
    let source_qty = get_stock_at_location(conn, item_id, from_id, None)?;
    if source_qty < quantity {
      let name = location_item_name(conn, item_id)?;
      return Err(CoreError::msg(format!(
        "Недостаточно «{name}» в исходной ячейке (есть {source_qty}, нужно {quantity})"
      )));
    }
    let reserved = get_reserved_qty(conn, item_id, Some(from_id))?;
    if source_qty - quantity < reserved {
      return Err(CoreError::msg(format!(
        "Нельзя переместить зарезервированный остаток товара #{item_id} ({reserved} шт.)"
      )));
    }
  }

  let from_name = location_name(conn, from_id)?;
  let to_name = location_name(conn, to_id)?;
  let actor = input
    .user_name
    .clone()
    .unwrap_or_else(|| "Локальный оператор".into());
  let note = input.note.clone().unwrap_or_else(|| {
    format!("Перемещение · {} поз.", unique_lines.len())
  });
  let reason = input
    .reason
    .clone()
    .unwrap_or_else(|| "TRANSFER".into());
  let source = input
    .source
    .clone()
    .unwrap_or_else(|| "STOCK_OP".into());
  let party = format!("{from_name} → {to_name}");
  let line_note = format!("→ {to_name}");
  let move_comment = input
    .note
    .clone()
    .unwrap_or_else(|| "Перемещение".into());

  let tx = conn.unchecked_transaction()?;
  let doc_no = next_document_no(&tx, "transfer", "TR")?;
  tx.execute(
    "INSERT INTO documents (
      doc_type, doc_no, status, doc_date, posted_at, posted_by, author, party, note, ref_table, ref_id
    ) VALUES (
      'transfer', ?, 'posted', date('now'), datetime('now'), ?, ?, ?, ?, 'locations', ?
    )",
    params![doc_no, actor, actor, party, note, to_id],
  )?;
  let doc_id = tx.last_insert_rowid();

  for &(item_id, quantity) in &unique_lines {
    tx.execute(
      "INSERT INTO document_lines
        (document_id, item_id, location_id, quantity, line_role, counterpart_item_id, note)
       VALUES (?, ?, ?, ?, 'main', NULL, ?)",
      params![doc_id, item_id, from_id, quantity, line_note],
    )?;
    let slices = allocate_lots_for_issue(&tx, item_id, from_id, quantity)?;
    for slice in &slices {
      add_stock_at_location(&tx, item_id, from_id, -slice.quantity, Some(slice.lot_id))?;
      add_stock_at_location(&tx, item_id, to_id, slice.quantity, Some(slice.lot_id))?;
      insert_ledger(
        &tx,
        &LedgerEntry {
          item_id,
          location_id: Some(to_id),
          entry_type: "move".into(),
          quantity: slice.quantity,
          comment: Some(move_comment.clone()),
          reason: Some(reason.clone()),
          source: Some(source.clone()),
          from_location_id: Some(from_id),
          to_location_id: Some(to_id),
          document_ref: Some(doc_no.clone()),
          user_name: Some(actor.clone()),
          lot_id: if slice.lot_id > 0 {
            Some(slice.lot_id)
          } else {
            None
          },
          ..Default::default()
        },
      )?;
    }
  }
  tx.commit()?;

  Ok(TransferDocResult {
    document_id: doc_id,
    doc_no,
    lines: unique_lines.len() as i64,
    quantity: total_qty,
  })
}

fn location_item_name(conn: &Connection, item_id: i64) -> Result<String> {
  let name: Option<String> = conn
    .query_row(
      "SELECT name FROM items WHERE id = ?",
      params![item_id],
      |r| r.get(0),
    )
    .optional()?;
  Ok(name.unwrap_or_else(|| item_id.to_string()))
}
