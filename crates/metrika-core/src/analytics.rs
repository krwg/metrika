use rusqlite::{params, Connection};

use crate::error::Result;

#[derive(Debug, Clone, PartialEq)]
pub struct AbcRow {
  pub id: i64,
  pub name: String,
  pub barcode: Option<String>,
  pub category: Option<String>,
  pub used_qty: f64,
  pub total_stock: f64,
  pub last_out: Option<String>,
  pub running: f64,
  pub average_daily: f64,
  pub coverage_days: Option<f64>,
  pub cumulative_share: f64,
  pub abc_class: String,
}

#[derive(Debug, Clone, PartialEq)]
pub struct ReplenishmentRow {
  pub id: i64,
  pub name: String,
  pub sku: Option<String>,
  pub category: Option<String>,
  pub min_stock: f64,
  pub package_qty: Option<f64>,
  pub moq: Option<f64>,
  pub pack_multiple: Option<f64>,
  pub lead_time_days: Option<f64>,
  pub on_hand: f64,
  pub reserved: f64,
  pub blocked_qty: f64,
  pub ok_qty: f64,
  pub cost_price: f64,
  pub used_90d: f64,
  pub used_30d: f64,
  pub used_prev_30d: f64,
  pub average_daily: f64,
  pub recent_daily: f64,
  pub trend_pct: f64,
  pub seasonal_factor: f64,
  pub available: f64,
  pub already_ordered: f64,
  pub target_stock: f64,
  pub suggested_quantity: f64,
  pub estimated_cost: f64,
  pub coverage_days: Option<f64>,
  pub lead_days_used: f64,
}

pub fn abc_by_days(conn: &Connection, days: i64) -> Result<Vec<AbcRow>> {
  let days = days.clamp(1, 365);
  let day_param = format!("-{days} days");
  let divisor = days as f64;
  let mut stmt = conn.prepare(
    "WITH usage AS (
       SELECT i.id, i.name, i.barcode, i.category,
         COALESCE((SELECT SUM(t.quantity) FROM transactions t
           WHERE t.item_id = i.id AND t.type = 'out' AND t.reversed_at IS NULL
             AND t.timestamp >= datetime('now', ?1)), 0) AS used_qty,
         COALESCE((SELECT SUM(inv.quantity) FROM inventory inv WHERE inv.item_id = i.id), 0) AS total_stock,
         (SELECT MAX(t.timestamp) FROM transactions t
           WHERE t.item_id = i.id AND t.type = 'out' AND t.reversed_at IS NULL) AS last_out
       FROM items i
     ),
     totals AS (SELECT SUM(used_qty) AS total FROM usage),
     ranked AS (
       SELECT usage.*,
         SUM(used_qty) OVER (ORDER BY used_qty DESC, name ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW) AS running
       FROM usage
     )
     SELECT ranked.id, ranked.name, ranked.barcode, ranked.category, ranked.used_qty, ranked.total_stock,
            ranked.last_out, ranked.running,
            ROUND(used_qty * 1.0 / ?2, 2) AS average_daily,
            CASE WHEN used_qty > 0 THEN ROUND(total_stock * ?2 * 1.0 / used_qty, 1) ELSE NULL END AS coverage_days,
            CASE WHEN COALESCE(totals.total, 0) = 0 THEN 0 ELSE ROUND(running * 100.0 / totals.total, 1) END AS cumulative_share,
            CASE
              WHEN COALESCE(totals.total, 0) = 0 THEN 'C'
              WHEN running * 1.0 / totals.total <= 0.8 THEN 'A'
              WHEN running * 1.0 / totals.total <= 0.95 THEN 'B'
              ELSE 'C'
            END AS abc_class
     FROM ranked, totals
     ORDER BY used_qty DESC, name",
  )?;
  let rows = stmt.query_map(params![day_param, divisor], |r| {
    Ok(AbcRow {
      id: r.get(0)?,
      name: r.get(1)?,
      barcode: r.get(2)?,
      category: r.get(3)?,
      used_qty: r.get(4)?,
      total_stock: r.get(5)?,
      last_out: r.get(6)?,
      running: r.get(7)?,
      average_daily: r.get(8)?,
      coverage_days: r.get(9)?,
      cumulative_share: r.get(10)?,
      abc_class: r.get(11)?,
    })
  })?;
  let mut out = Vec::new();
  for row in rows {
    out.push(row?);
  }
  Ok(out)
}

pub fn replenishment_suggestions(
  conn: &Connection,
  lead_time: i64,
  safety_days: i64,
) -> Result<Vec<ReplenishmentRow>> {
  let lead = lead_time.clamp(1, 90) as f64;
  let buffer = safety_days.clamp(0, 60) as f64;

  let mut ordered: std::collections::HashMap<i64, f64> = std::collections::HashMap::new();
  if let Ok(mut stmt) = conn.prepare(
    "SELECT poi.item_id, SUM(poi.quantity) AS ordered_qty
     FROM purchase_order_items poi
     JOIN purchase_orders po ON po.id = poi.purchase_order_id
     WHERE po.status IN ('ordered','partial')
     GROUP BY poi.item_id",
  ) {
    if let Ok(rows) = stmt.query_map([], |r| Ok((r.get::<_, i64>(0)?, r.get::<_, f64>(1)?))) {
      for row in rows.flatten() {
        ordered.insert(row.0, row.1);
      }
    }
  }

  let mut stmt = conn.prepare(
    "SELECT i.id, i.name, i.sku, i.category, i.min_stock, i.package_qty, i.moq, i.pack_multiple, i.lead_time_days,
       COALESCE((SELECT SUM(inv.quantity) FROM inventory inv WHERE inv.item_id = i.id), 0) AS on_hand,
       COALESCE((SELECT SUM(pr.quantity) FROM project_reservations pr
         JOIN projects p ON p.id = pr.project_id
         WHERE pr.item_id = i.id AND p.status IN ('reserved','picking','picked','assembly')), 0) AS reserved,
       COALESCE((SELECT SUM(ic.quantity) FROM item_conditions ic WHERE ic.item_id = i.id AND ic.condition != 'ok'), 0) AS blocked_qty,
       COALESCE((SELECT SUM(ic.quantity) FROM item_conditions ic WHERE ic.item_id = i.id AND ic.condition = 'ok'), 0) AS ok_qty,
       COALESCE(i.cost_price, 0) AS cost_price,
       COALESCE((SELECT SUM(t.quantity) FROM transactions t
         WHERE t.item_id = i.id AND t.type = 'out' AND t.reversed_at IS NULL
           AND t.timestamp >= datetime('now', '-90 days')), 0) AS used_90d,
       COALESCE((SELECT SUM(t.quantity) FROM transactions t
         WHERE t.item_id = i.id AND t.type = 'out' AND t.reversed_at IS NULL
           AND t.timestamp >= datetime('now', '-30 days')), 0) AS used_30d,
       COALESCE((SELECT SUM(t.quantity) FROM transactions t
         WHERE t.item_id = i.id AND t.type = 'out' AND t.reversed_at IS NULL
           AND t.timestamp >= datetime('now', '-60 days')
           AND t.timestamp < datetime('now', '-30 days')), 0) AS used_prev_30d
     FROM items i
     ORDER BY i.name",
  )?;
  let rows = stmt.query_map([], |r| {
    Ok((
      r.get::<_, i64>(0)?,
      r.get::<_, String>(1)?,
      r.get::<_, Option<String>>(2)?,
      r.get::<_, Option<String>>(3)?,
      r.get::<_, Option<f64>>(4)?.unwrap_or(0.0),
      r.get::<_, Option<f64>>(5)?,
      r.get::<_, Option<f64>>(6)?,
      r.get::<_, Option<f64>>(7)?,
      r.get::<_, Option<f64>>(8)?,
      r.get::<_, f64>(9)?,
      r.get::<_, f64>(10)?,
      r.get::<_, f64>(11)?,
      r.get::<_, f64>(12)?,
      r.get::<_, f64>(13)?,
      r.get::<_, f64>(14)?,
      r.get::<_, f64>(15)?,
      r.get::<_, f64>(16)?,
    ))
  })?;

  let mut out = Vec::new();
  for row in rows {
    let (
      id,
      name,
      sku,
      category,
      min_stock,
      package_qty,
      moq,
      pack_multiple,
      lead_time_days,
      on_hand,
      reserved,
      blocked_qty,
      ok_qty,
      cost_price,
      used_90d,
      used_30d,
      used_prev_30d,
    ) = row?;
    let item_lead = if lead_time_days.unwrap_or(0.0) > 0.0 {
      lead_time_days.unwrap_or(lead)
    } else {
      lead
    };
    let average_daily = used_90d / 90.0;
    let recent_daily = used_30d / 30.0;
    let prev_daily = used_prev_30d / 30.0;
    let trend = if prev_daily > 0.0 {
      (((recent_daily - prev_daily) / prev_daily) * 100.0).round()
    } else if recent_daily > 0.0 {
      100.0
    } else {
      0.0
    };
    let seasonal_factor = if average_daily > 0.0 {
      (recent_daily / average_daily).clamp(0.7, 1.5)
    } else {
      1.0
    };
    let has_conditions = ok_qty + blocked_qty > 0.0;
    let serviceable = if has_conditions {
      (on_hand - blocked_qty).max(0.0)
    } else {
      on_hand
    };
    let available = (on_hand - reserved)
      .min(serviceable - reserved)
      .max(0.0);
    let already_ordered = *ordered.get(&id).unwrap_or(&0.0);
    let raw_target = min_stock.max((average_daily * seasonal_factor * (item_lead + buffer)).ceil());
    let mut suggested = (raw_target - available - already_ordered).max(0.0);
    let moq_v = moq.unwrap_or(0.0).max(0.0);
    let pack = pack_multiple
      .or(package_qty)
      .unwrap_or(1.0)
      .max(1.0);
    if suggested > 0.0 && moq_v > 0.0 {
      suggested = suggested.max(moq_v);
    }
    if suggested > 0.0 && pack > 1.0 {
      suggested = (suggested / pack).ceil() * pack;
    }
    if !(suggested > 0.0) {
      continue;
    }
    out.push(ReplenishmentRow {
      id,
      name,
      sku,
      category,
      min_stock,
      package_qty,
      moq,
      pack_multiple,
      lead_time_days,
      on_hand,
      reserved,
      blocked_qty,
      ok_qty,
      cost_price,
      used_90d,
      used_30d,
      used_prev_30d,
      average_daily: (average_daily * 100.0).round() / 100.0,
      recent_daily: (recent_daily * 100.0).round() / 100.0,
      trend_pct: trend,
      seasonal_factor: (seasonal_factor * 100.0).round() / 100.0,
      available,
      already_ordered,
      target_stock: raw_target,
      suggested_quantity: suggested,
      estimated_cost: suggested * cost_price,
      coverage_days: if average_daily > 0.0 {
        Some((available / average_daily).floor())
      } else {
        None
      },
      lead_days_used: item_lead,
    });
  }
  out.sort_by(|a, b| {
    b.suggested_quantity
      .partial_cmp(&a.suggested_quantity)
      .unwrap_or(std::cmp::Ordering::Equal)
      .then_with(|| a.name.cmp(&b.name))
  });
  Ok(out)
}
