use std::collections::HashMap;

use rusqlite::{params, Connection, OptionalExtension};

use crate::error::{CoreError, Result};
use crate::kit::kit_component_demand_qty;

#[derive(Debug, Clone, Default)]
pub struct BomAltResolved {
  pub id: i64,
  pub name: String,
  pub quantity_factor: f64,
}

#[derive(Debug, Clone)]
pub struct BomLineResolved {
  pub primary_id: i64,
  pub item_id: i64,
  pub name: String,
  pub quantity: f64,
  pub scrap_pct: f64,
  pub alt: Option<BomAltResolved>,
}

#[derive(Debug, Clone, Default)]
pub struct ResolveKitBomInput {
  pub kit_item_id: i64,
  pub kit_qty: f64,
  pub auto_alt: bool,
  pub location_id: Option<i64>,
  pub bom_version_id: Option<i64>,
  pub overrides: HashMap<i64, i64>,
}

fn ensure_default_bom_version(conn: &Connection, kit_id: i64) -> Result<i64> {
  if kit_id <= 0 {
    return Err(CoreError::msg("Комплект не указан"));
  }
  let existing: Option<i64> = conn
    .query_row(
      "SELECT id FROM item_bom_versions
       WHERE kit_item_id = ? AND is_default = 1 AND is_active = 1
       ORDER BY id LIMIT 1",
      params![kit_id],
      |r| r.get(0),
    )
    .optional()?;
  if let Some(id) = existing {
    return Ok(id);
  }
  let any: Option<i64> = conn
    .query_row(
      "SELECT id FROM item_bom_versions WHERE kit_item_id = ? AND is_active = 1 ORDER BY id LIMIT 1",
      params![kit_id],
      |r| r.get(0),
    )
    .optional()?;
  if let Some(id) = any {
    conn.execute(
      "UPDATE item_bom_versions SET is_default = CASE WHEN id = ? THEN 1 ELSE 0 END WHERE kit_item_id = ?",
      params![id, kit_id],
    )?;
    return Ok(id);
  }
  conn.execute(
    "INSERT INTO item_bom_versions (kit_item_id, code, name, is_default, is_active)
     VALUES (?, '1.0', 'Базовая', 1, 1)",
    params![kit_id],
  )?;
  Ok(conn.last_insert_rowid())
}

fn on_hand_at(conn: &Connection, item_id: i64, location_id: Option<i64>) -> Result<f64> {
  if let Some(loc) = location_id.filter(|v| *v > 0) {
    let q: f64 = conn.query_row(
      "SELECT COALESCE(SUM(quantity), 0) FROM inventory WHERE item_id = ? AND location_id = ?",
      params![item_id, loc],
      |r| r.get(0),
    )?;
    return Ok(q);
  }
  let q: f64 = conn.query_row(
    "SELECT COALESCE(SUM(quantity), 0) FROM inventory WHERE item_id = ?",
    params![item_id],
    |r| r.get(0),
  )?;
  Ok(q)
}

pub fn resolve_kit_bom_lines(conn: &Connection, input: &ResolveKitBomInput) -> Result<Vec<BomLineResolved>> {
  let kit_id = input.kit_item_id;
  let n = input.kit_qty.max(0.0);
  let version_id = match input.bom_version_id.filter(|v| *v > 0) {
    Some(v) => v,
    None => ensure_default_bom_version(conn, kit_id)?,
  };

  let mut stmt = conn.prepare(
    "SELECT k.component_item_id, k.quantity, COALESCE(k.scrap_pct, 0), i.name
     FROM item_kit_components k
     JOIN items i ON i.id = k.component_item_id
     WHERE k.kit_item_id = ? AND k.bom_version_id = ?
     ORDER BY i.name COLLATE NOCASE",
  )?;
  let rows = stmt.query_map(params![kit_id, version_id], |r| {
    Ok((
      r.get::<_, i64>(0)?,
      r.get::<_, f64>(1)?,
      r.get::<_, f64>(2)?,
      r.get::<_, String>(3)?,
    ))
  })?;

  let mut out = Vec::new();
  for row in rows {
    let (primary_id, base_qty, scrap, primary_name) = row?;
    let mut use_id = primary_id;
    let mut factor = 1.0;
    let mut used_alt: Option<BomAltResolved> = None;
    let mut used_name = primary_name.clone();

    if let Some(&forced) = input.overrides.get(&primary_id) {
      if forced != 0 && forced != primary_id {
        let alt: Option<(i64, String, f64)> = conn
          .query_row(
            "SELECT a.alt_item_id, i.name, a.quantity_factor
             FROM item_kit_alternatives a
             JOIN items i ON i.id = a.alt_item_id
             WHERE a.kit_item_id = ? AND a.bom_version_id = ?
               AND a.component_item_id = ? AND a.alt_item_id = ?",
            params![kit_id, version_id, primary_id, forced],
            |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?)),
          )
          .optional()?;
        let Some((alt_id, alt_name, alt_factor)) = alt else {
          return Err(CoreError::msg(format!(
            "Заменитель #{forced} не задан для компонента «{primary_name}»"
          )));
        };
        use_id = alt_id;
        factor = if alt_factor > 0.0001 { alt_factor } else { 1.0 };
        used_name = alt_name.clone();
        used_alt = Some(BomAltResolved {
          id: alt_id,
          name: alt_name,
          quantity_factor: factor,
        });
      }
    } else if input.auto_alt {
      if let Some(loc) = input.location_id.filter(|v| *v > 0) {
        let need = kit_component_demand_qty(base_qty * n, scrap, 1.0);
        let on_hand = on_hand_at(conn, primary_id, Some(loc))?;
        if on_hand + 1e-9 < need {
          let mut alt_stmt = conn.prepare(
            "SELECT a.alt_item_id, i.name, a.quantity_factor
             FROM item_kit_alternatives a
             JOIN items i ON i.id = a.alt_item_id
             WHERE a.kit_item_id = ? AND a.bom_version_id = ? AND a.component_item_id = ?
             ORDER BY a.priority, i.name COLLATE NOCASE",
          )?;
          let alts = alt_stmt.query_map(params![kit_id, version_id, primary_id], |r| {
            Ok((r.get::<_, i64>(0)?, r.get::<_, String>(1)?, r.get::<_, f64>(2)?))
          })?;
          for alt in alts {
            let (alt_id, alt_name, alt_factor_raw) = alt?;
            let alt_factor = if alt_factor_raw > 0.0001 {
              alt_factor_raw
            } else {
              1.0
            };
            let alt_need = kit_component_demand_qty(base_qty * n, scrap, alt_factor);
            let alt_hand = on_hand_at(conn, alt_id, Some(loc))?;
            if alt_hand + 1e-9 >= alt_need {
              use_id = alt_id;
              factor = alt_factor;
              used_name = alt_name.clone();
              used_alt = Some(BomAltResolved {
                id: alt_id,
                name: alt_name,
                quantity_factor: factor,
              });
              break;
            }
          }
        }
      }
    }

    let qty = kit_component_demand_qty(base_qty * n, scrap, factor);
    out.push(BomLineResolved {
      primary_id,
      item_id: use_id,
      name: used_name,
      quantity: qty,
      scrap_pct: scrap,
      alt: used_alt,
    });
  }
  Ok(out)
}
