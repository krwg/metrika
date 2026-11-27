use rusqlite::Connection;

use crate::error::Result;

pub fn with_transaction<T>(
  conn: &Connection,
  f: impl FnOnce(&Connection) -> Result<T>,
) -> Result<T> {
  let tx = conn.unchecked_transaction()?;
  let out = f(&tx)?;
  tx.commit()?;
  Ok(out)
}

pub fn configure_connection(conn: &Connection) -> Result<()> {
  conn.pragma_update(None, "foreign_keys", "ON")?;
  let _ = conn.pragma_update(None, "journal_mode", "WAL");
  conn.busy_timeout(std::time::Duration::from_millis(5_000))?;
  Ok(())
}
