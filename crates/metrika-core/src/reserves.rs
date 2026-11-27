use rusqlite::{params, Connection};

use crate::error::Result;

pub const ACTIVE_RESERVE_STATUSES: &str = "'reserved','picking','picked','assembly'";

pub fn purge_stale_reservations(conn: &Connection) -> Result<i64> {
  let n = conn.execute(
    &format!(
      "DELETE FROM project_reservations
       WHERE project_id IN (
         SELECT id FROM projects
         WHERE status NOT IN ({ACTIVE_RESERVE_STATUSES})
       )"
    ),
    [],
  )?;
  Ok(n as i64)
}

pub fn list_hung_reserve_ids(conn: &Connection, stale_days: i64) -> Result<Vec<i64>> {
  let days = stale_days.clamp(1, 365);
  let mut stmt = conn.prepare(&format!(
    "SELECT p.id
     FROM projects p
     WHERE p.status IN ({ACTIVE_RESERVE_STATUSES})
       AND p.reserved_at IS NOT NULL
       AND datetime(p.reserved_at) < datetime('now', '-' || ? || ' days')
     ORDER BY p.reserved_at ASC
     LIMIT 80"
  ))?;
  let rows = stmt.query_map(params![days], |row| row.get(0))?;
  let mut out = Vec::new();
  for row in rows {
    out.push(row?);
  }
  Ok(out)
}

pub fn auto_release_hung_reserves(conn: &Connection, stale_days: i64) -> Result<i64> {
  let hung = list_hung_reserve_ids(conn, stale_days)?;
  if hung.is_empty() {
    return Ok(0);
  }
  let tx = conn.unchecked_transaction()?;
  let mut n = 0i64;
  for id in hung {
    tx.execute("DELETE FROM project_reservations WHERE project_id = ?", params![id])?;
    tx.execute(
      "UPDATE projects SET status = 'draft', reserved_at = NULL WHERE id = ?",
      params![id],
    )?;
    n += 1;
  }
  tx.commit()?;
  Ok(n)
}
