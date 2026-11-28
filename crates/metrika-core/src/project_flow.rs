use rusqlite::{params, Connection, OptionalExtension};

use crate::error::{CoreError, Result};
use crate::ledger::{insert_ledger, LedgerEntry};
use crate::lots::allocate_lots_for_issue;
use crate::stock::{
  add_stock_at_location, get_reserved_qty, get_stock_at_location, normalize_qty_for_item,
};

const ACTIVE: &[&str] = &["reserved", "picking", "picked", "assembly"];

fn is_active_status(status: &str) -> bool {
  ACTIVE.iter().any(|s| *s == status)
}

#[derive(Debug, Clone, PartialEq)]
pub struct ReserveProjectResult {
  pub project_id: i64,
  pub already: bool,
}

fn free_qty_for_item(conn: &Connection, item_id: i64) -> Result<(f64, String)> {
  let name: String = conn
    .query_row(
      "SELECT name FROM items WHERE id = ?",
      params![item_id],
      |r| r.get(0),
    )
    .optional()?
    .unwrap_or_else(|| item_id.to_string());
  let on_hand: f64 = conn.query_row(
    "SELECT COALESCE(SUM(quantity), 0) FROM inventory WHERE item_id = ?",
    params![item_id],
    |r| r.get(0),
  )?;
  let reserved_others = get_reserved_qty(conn, item_id, None)?;
  let cond_sum: f64 = conn
    .query_row(
      "SELECT COALESCE(SUM(quantity), 0) FROM item_conditions WHERE item_id = ?",
      params![item_id],
      |r| r.get(0),
    )
    .unwrap_or(0.0);
  let blocked: f64 = conn
    .query_row(
      "SELECT COALESCE(SUM(quantity), 0) FROM item_conditions WHERE item_id = ? AND condition != 'ok'",
      params![item_id],
      |r| r.get(0),
    )
    .unwrap_or(0.0);
  let serviceable = if cond_sum > 0.0 {
    (on_hand - blocked).max(0.0)
  } else {
    on_hand
  };
  let free = (on_hand - reserved_others)
    .min(serviceable - reserved_others)
    .max(0.0);
  Ok((free, name))
}

pub fn reserve_project(
  conn: &Connection,
  project_id: i64,
  user_name: Option<&str>,
) -> Result<ReserveProjectResult> {
  let project: Option<(String, Option<String>, String)> = conn
    .query_row(
      "SELECT status, order_no, COALESCE(description, '') FROM projects WHERE id = ?",
      params![project_id],
      |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?)),
    )
    .optional()?;
  let Some((status, order_no, _desc)) = project else {
    return Err(CoreError::msg("Заказ-наряд не найден"));
  };
  let holding = is_active_status(&status);
  let existing_qty: f64 = conn.query_row(
    "SELECT COALESCE(SUM(quantity), 0) FROM project_reservations WHERE project_id = ?",
    params![project_id],
    |r| r.get(0),
  )?;
  if holding && existing_qty > 0.0 {
    return Ok(ReserveProjectResult {
      project_id,
      already: true,
    });
  }
  if !holding && status != "draft" {
    return Err(CoreError::msg("Зарезервировать можно только черновик"));
  }

  let actor = user_name.unwrap_or("Локальный оператор");
  let doc_ref = order_no
    .filter(|s| !s.is_empty())
    .unwrap_or_else(|| format!("WO-{project_id}"));

  let tx = conn.unchecked_transaction()?;
  tx.execute(
    "DELETE FROM project_reservations WHERE project_id = ?",
    params![project_id],
  )?;

  let mut req_stmt = tx.prepare(
    "SELECT pi.item_id, pi.quantity * p.build_quantity AS required, i.name
     FROM project_items pi
     JOIN projects p ON p.id = pi.project_id
     JOIN items i ON i.id = pi.item_id
     WHERE p.id = ?",
  )?;
  let req_rows: Vec<(i64, f64, String)> = req_stmt
    .query_map(params![project_id], |r| {
      Ok((r.get(0)?, r.get(1)?, r.get(2)?))
    })?
    .collect::<std::result::Result<Vec<_>, _>>()?;
  drop(req_stmt);
  if req_rows.is_empty() {
    return Err(CoreError::msg("Добавьте компоненты перед резервированием"));
  }

  for (item_id, required, item_name) in &req_rows {
    let required = *required;
    let (free, _) = free_qty_for_item(&tx, *item_id)?;
    if free < required {
      return Err(CoreError::msg(format!(
        "Недостаточно свободного остатка для «{item_name}»: нужно {required}, доступно {free}"
      )));
    }
    let mut remaining = required;
    let mut alloc_stmt = tx.prepare(
      "SELECT inv.location_id,
         inv.quantity - COALESCE((
           SELECT SUM(pr.quantity) FROM project_reservations pr
           JOIN projects rp ON rp.id = pr.project_id
           WHERE pr.item_id = inv.item_id AND pr.location_id = inv.location_id
             AND rp.status IN ('reserved','picking','picked','assembly')
         ), 0) AS available
       FROM inventory inv
       WHERE inv.item_id = ? AND inv.quantity > 0
       ORDER BY available DESC",
    )?;
    let locations: Vec<(i64, f64)> = alloc_stmt
      .query_map(params![item_id], |r| Ok((r.get(0)?, r.get(1)?)))?
      .collect::<std::result::Result<Vec<_>, _>>()?;
    drop(alloc_stmt);
    for (location_id, available) in locations {
      let quantity = remaining.min(available.max(0.0));
      if quantity > 0.0 {
        tx.execute(
          "INSERT INTO project_reservations (project_id, item_id, location_id, quantity)
           VALUES (?, ?, ?, ?)",
          params![project_id, item_id, location_id, quantity],
        )?;
      }
      remaining -= quantity;
      if remaining <= 0.0 {
        break;
      }
    }
    if remaining > 0.0 {
      return Err(CoreError::msg(format!(
        "Не удалось распределить резерв для «{item_name}»: не хватает {remaining} в ячейках"
      )));
    }
  }

  tx.execute(
    "UPDATE projects SET status = 'reserved', reserved_at = CURRENT_TIMESTAMP WHERE id = ?",
    params![project_id],
  )?;
  for (item_id, required, _) in &req_rows {
    insert_ledger(
      &tx,
      &LedgerEntry {
        item_id: *item_id,
        entry_type: "reserve".into(),
        quantity: *required,
        comment: Some(format!("Резерв {doc_ref}")),
        reason: Some("PROJECT".into()),
        source: Some("PROJECT".into()),
        project_id: Some(project_id),
        document_ref: Some(doc_ref.clone()),
        user_name: Some(actor.to_string()),
        ..Default::default()
      },
    )?;
  }
  tx.commit()?;
  Ok(ReserveProjectResult {
    project_id,
    already: false,
  })
}

pub fn release_project(conn: &Connection, project_id: i64, user_name: Option<&str>) -> Result<()> {
  let project: Option<(String, Option<String>)> = conn
    .query_row(
      "SELECT status, order_no FROM projects WHERE id = ?",
      params![project_id],
      |r| Ok((r.get(0)?, r.get(1)?)),
    )
    .optional()?;
  let Some((status, order_no)) = project else {
    return Err(CoreError::msg("Снять резерв можно только у активного заказа"));
  };
  if !is_active_status(&status) {
    return Err(CoreError::msg("Снять резерв можно только у активного заказа"));
  }
  let actor = user_name.unwrap_or("Локальный оператор");
  let doc_ref = order_no
    .filter(|s| !s.is_empty())
    .unwrap_or_else(|| format!("WO-{project_id}"));

  let tx = conn.unchecked_transaction()?;
  let mut stmt = tx.prepare(
    "SELECT item_id, quantity FROM project_reservations WHERE project_id = ?",
  )?;
  let allocations: Vec<(i64, f64)> = stmt
    .query_map(params![project_id], |r| Ok((r.get(0)?, r.get(1)?)))?
    .collect::<std::result::Result<Vec<_>, _>>()?;
  drop(stmt);
  tx.execute(
    "UPDATE projects SET status = 'draft', reserved_at = NULL WHERE id = ?",
    params![project_id],
  )?;
  tx.execute(
    "DELETE FROM project_reservations WHERE project_id = ?",
    params![project_id],
  )?;
  let _ = tx.execute(
    "DELETE FROM work_order_scans WHERE project_id = ?",
    params![project_id],
  );
  for (item_id, quantity) in allocations {
    insert_ledger(
      &tx,
      &LedgerEntry {
        item_id,
        entry_type: "release".into(),
        quantity,
        comment: Some(format!("Снятие резерва {doc_ref}")),
        reason: Some("PROJECT".into()),
        source: Some("PROJECT".into()),
        project_id: Some(project_id),
        document_ref: Some(doc_ref.clone()),
        user_name: Some(actor.to_string()),
        ..Default::default()
      },
    )?;
  }
  tx.commit()?;
  Ok(())
}

#[derive(Debug, Clone, PartialEq)]
pub struct ConsumeProjectResult {
  pub project_id: i64,
  pub result_item_id: Option<i64>,
  pub result_location_id: Option<i64>,
  pub build_quantity: f64,
}

pub fn consume_project(
  conn: &Connection,
  project_id: i64,
  user_name: Option<&str>,
  skip_scan_check: bool,
) -> Result<ConsumeProjectResult> {
  let project: Option<(String, Option<String>, Option<i64>, Option<i64>, f64)> = conn
    .query_row(
      "SELECT status, order_no, result_item_id, result_location_id, COALESCE(build_quantity, 1)
       FROM projects WHERE id = ?",
      params![project_id],
      |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?, r.get(3)?, r.get(4)?)),
    )
    .optional()?;
  let Some((status, order_no, result_item_id, result_location_id, build_quantity)) = project else {
    return Err(CoreError::msg("Сначала зарезервируйте компоненты"));
  };
  if !is_active_status(&status) {
    return Err(CoreError::msg("Сначала зарезервируйте компоненты"));
  }
  let actor = user_name.unwrap_or("Локальный оператор");
  let doc_ref = order_no
    .filter(|s| !s.is_empty())
    .unwrap_or_else(|| format!("WO-{project_id}"));
  let build_qty = build_quantity.max(1.0);

  let mut req_stmt = conn.prepare(
    "SELECT pi.item_id, pi.quantity * p.build_quantity AS quantity
     FROM project_items pi
     JOIN projects p ON p.id = pi.project_id
     WHERE pi.project_id = ?",
  )?;
  let required: Vec<(i64, f64)> = req_stmt
    .query_map(params![project_id], |r| Ok((r.get(0)?, r.get(1)?)))?
    .collect::<std::result::Result<Vec<_>, _>>()?;
  drop(req_stmt);
  if required.is_empty() {
    return Err(CoreError::msg("В спецификации нет компонентов"));
  }

  if !skip_scan_check && status != "picked" && status != "assembly" {
    let mut fully = true;
    for (item_id, need) in &required {
      let scanned: f64 = conn
        .query_row(
          "SELECT COALESCE(SUM(quantity), 0) FROM work_order_scans WHERE project_id = ? AND item_id = ?",
          params![project_id, item_id],
          |r| r.get(0),
        )
        .unwrap_or(0.0);
      if scanned < *need {
        fully = false;
        break;
      }
    }
    if !fully {
      return Err(CoreError::msg(
        "Отсканируйте полную комплектацию в ТСД или отметьте статус «Скомплектован»",
      ));
    }
  }

  let tx = conn.unchecked_transaction()?;
  let mut alloc_stmt = tx.prepare(
    "SELECT item_id, location_id, quantity FROM project_reservations WHERE project_id = ?",
  )?;
  let allocations: Vec<(i64, i64, f64)> = alloc_stmt
    .query_map(params![project_id], |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?)))?
    .collect::<std::result::Result<Vec<_>, _>>()?;
  drop(alloc_stmt);
  if allocations.is_empty() {
    return Err(CoreError::msg(
      "Резерв проекта не найден. Снимите и повторите резервирование.",
    ));
  }

  for (item_id, location_id, quantity) in &allocations {
    let stock = get_stock_at_location(&tx, *item_id, *location_id, None)?;
    if stock < *quantity {
      return Err(CoreError::msg(
        "Остаток изменился после резервирования. Снимите резерв и зарезервируйте снова.",
      ));
    }
    let slices = allocate_lots_for_issue(&tx, *item_id, *location_id, *quantity)?;
    for slice in &slices {
      add_stock_at_location(
        &tx,
        *item_id,
        *location_id,
        -slice.quantity,
        Some(slice.lot_id),
      )?;
      insert_ledger(
        &tx,
        &LedgerEntry {
          item_id: *item_id,
          location_id: Some(*location_id),
          entry_type: "out".into(),
          quantity: slice.quantity,
          comment: Some(format!("Сборка {doc_ref}")),
          reason: Some("PROJECT".into()),
          source: Some("PROJECT".into()),
          project_id: Some(project_id),
          document_ref: Some(doc_ref.clone()),
          from_location_id: Some(*location_id),
          user_name: Some(actor.to_string()),
          lot_id: if slice.lot_id > 0 {
            Some(slice.lot_id)
          } else {
            None
          },
          ..Default::default()
        },
      )?;
    }
    let _ = tx.execute(
      "UPDATE item_conditions SET quantity = CASE WHEN quantity > ? THEN quantity - ? ELSE 0 END
       WHERE item_id = ? AND condition = 'ok'",
      params![quantity, quantity, item_id],
    );
  }

  tx.execute(
    "DELETE FROM project_reservations WHERE project_id = ?",
    params![project_id],
  )?;

  let mut finish_loc = result_location_id.filter(|v| *v > 0);
  let result_id = result_item_id.filter(|v| *v > 0);
  if let Some(rid) = result_id {
    if finish_loc.is_none() {
      finish_loc = allocations.first().map(|a| a.1);
    }
    let Some(floc) = finish_loc else {
      return Err(CoreError::msg("Укажите ячейку прихода готовой продукции"));
    };
    let qty = normalize_qty_for_item(&tx, rid, build_qty)?;
    let capacity: Option<(String, Option<f64>)> = tx
      .query_row(
        "SELECT name, capacity_qty FROM locations WHERE id = ?",
        params![floc],
        |r| Ok((r.get(0)?, r.get(1)?)),
      )
      .optional()?;
    if let Some((name, Some(cap))) = capacity {
      if cap.is_finite() && cap >= 0.0 {
        let current: f64 = tx.query_row(
          "SELECT COALESCE(SUM(quantity), 0) FROM inventory WHERE location_id = ?",
          params![floc],
          |r| r.get(0),
        )?;
        if current <= cap && current + qty > cap {
          return Err(CoreError::msg(format!(
            "Превышена вместимость «{name}»: {current} + {qty} > {cap}"
          )));
        }
      }
    }
    add_stock_at_location(&tx, rid, floc, qty, Some(0))?;
    insert_ledger(
      &tx,
      &LedgerEntry {
        item_id: rid,
        location_id: Some(floc),
        entry_type: "in".into(),
        quantity: qty,
        comment: Some(format!("Приход ГП по {doc_ref}")),
        reason: Some("PROJECT".into()),
        source: Some("PROJECT".into()),
        project_id: Some(project_id),
        document_ref: Some(doc_ref.clone()),
        to_location_id: Some(floc),
        user_name: Some(actor.to_string()),
        ..Default::default()
      },
    )?;
  }

  tx.execute(
    "UPDATE projects SET status = 'consumed' WHERE id = ?",
    params![project_id],
  )?;
  let _ = tx.execute(
    "DELETE FROM work_order_scans WHERE project_id = ?",
    params![project_id],
  );
  tx.commit()?;

  Ok(ConsumeProjectResult {
    project_id,
    result_item_id: result_id,
    result_location_id: finish_loc,
    build_quantity: build_qty,
  })
}
