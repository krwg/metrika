use rusqlite::{params, Connection};

use crate::error::Result;

#[derive(Debug, Clone, PartialEq)]
pub struct ItemLite {
  pub id: i64,
  pub name: String,
  pub sku: Option<String>,
  pub barcode: Option<String>,
  pub total_qty: f64,
}

/// Minimal catalog listing for shell spikes (Tauri / napi) without full TS itemsList.
pub fn list_items_lite(conn: &Connection, search: Option<&str>, limit: i64) -> Result<Vec<ItemLite>> {
  let lim = if limit <= 0 { 100 } else { limit.min(500) };
  let q = search.map(|s| s.trim().to_lowercase()).filter(|s| !s.is_empty());
  let mut out = Vec::new();
  if let Some(q) = q {
    let pattern = format!("%{q}%");
    let mut stmt = conn.prepare(
      "SELECT i.id, i.name, i.sku, i.barcode,
              COALESCE((SELECT SUM(quantity) FROM inventory WHERE item_id = i.id), 0) AS total_qty
       FROM items i
       WHERE lower(i.name) LIKE ?1 OR lower(COALESCE(i.sku,'')) LIKE ?1
          OR lower(COALESCE(i.barcode,'')) LIKE ?1
       ORDER BY i.name
       LIMIT ?2",
    )?;
    let rows = stmt.query_map(params![pattern, lim], |r| {
      Ok(ItemLite {
        id: r.get(0)?,
        name: r.get(1)?,
        sku: r.get(2)?,
        barcode: r.get(3)?,
        total_qty: r.get(4)?,
      })
    })?;
    for row in rows {
      out.push(row?);
    }
  } else {
    let mut stmt = conn.prepare(
      "SELECT i.id, i.name, i.sku, i.barcode,
              COALESCE((SELECT SUM(quantity) FROM inventory WHERE item_id = i.id), 0) AS total_qty
       FROM items i
       ORDER BY i.name
       LIMIT ?1",
    )?;
    let rows = stmt.query_map(params![lim], |r| {
      Ok(ItemLite {
        id: r.get(0)?,
        name: r.get(1)?,
        sku: r.get(2)?,
        barcode: r.get(3)?,
        total_qty: r.get(4)?,
      })
    })?;
    for row in rows {
      out.push(row?);
    }
  }
  Ok(out)
}
