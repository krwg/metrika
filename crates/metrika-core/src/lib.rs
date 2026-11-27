pub mod count_delta;
pub mod dbutil;
pub mod error;
pub mod kit;
pub mod ledger;
pub mod lot_mgmt;
pub mod lots;
pub mod qty;
pub mod reserves;
pub mod serials;
pub mod stock;
pub mod transfer;

pub use count_delta::{apply_count_delta_at_location, CountDeltaInput, CountDeltaResult};
pub use dbutil::{configure_connection, with_transaction};
pub use error::{CoreError, Result};
pub use kit::kit_component_demand_qty;
pub use ledger::{insert_ledger, LedgerEntry};
pub use lot_mgmt::{find_or_create_lot, LotRow};
pub use lots::{allocate_lots_for_issue, LotSlice};
pub use qty::{normalize_lot_id, normalize_qty};
pub use reserves::{auto_release_hung_reserves, list_hung_reserve_ids, purge_stale_reservations};
pub use serials::{issue_serials, receive_serials, transfer_serials};
pub use stock::{
  add_stock_at_location, decimal_places_for_item, get_reserved_qty, get_stock_at_location,
  normalize_qty_for_item, set_stock_at_location,
};
pub use transfer::transfer_stock;

pub fn ping() -> &'static str {
  "pong"
}

#[cfg(test)]
mod tests {
  use super::*;
  use rusqlite::Connection;

  fn open_mem() -> Connection {
    let conn = Connection::open_in_memory().unwrap();
    conn.execute_batch(
      r#"
      PRAGMA foreign_keys = ON;
      CREATE TABLE units (id INTEGER PRIMARY KEY, decimal_places INTEGER NOT NULL DEFAULT 0);
      CREATE TABLE items (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        unit_id INTEGER,
        track_lots INTEGER NOT NULL DEFAULT 0,
        lot_policy TEXT NOT NULL DEFAULT 'fifo',
        track_serials INTEGER NOT NULL DEFAULT 0,
        item_type TEXT NOT NULL DEFAULT 'product'
      );
      CREATE TABLE locations (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL);
      CREATE TABLE lots (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        item_id INTEGER NOT NULL,
        lot_no TEXT NOT NULL,
        expiry_date TEXT,
        unit_cost REAL,
        note TEXT,
        received_at TEXT DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(item_id, lot_no)
      );
      CREATE TABLE serial_numbers (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        item_id INTEGER NOT NULL,
        serial_no TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'in_stock',
        location_id INTEGER,
        lot_id INTEGER,
        document_ref_in TEXT,
        document_ref_out TEXT,
        note TEXT,
        received_at TEXT DEFAULT CURRENT_TIMESTAMP,
        issued_at TEXT,
        UNIQUE(item_id, serial_no)
      );
      CREATE TABLE inventory (
        item_id INTEGER NOT NULL,
        location_id INTEGER NOT NULL,
        lot_id INTEGER NOT NULL DEFAULT 0,
        quantity REAL NOT NULL DEFAULT 0,
        PRIMARY KEY (item_id, location_id, lot_id)
      );
      CREATE TABLE projects (id INTEGER PRIMARY KEY AUTOINCREMENT, status TEXT NOT NULL DEFAULT 'draft');
      CREATE TABLE project_reservations (
        project_id INTEGER NOT NULL,
        item_id INTEGER NOT NULL,
        location_id INTEGER NOT NULL,
        quantity REAL NOT NULL,
        PRIMARY KEY (project_id, item_id, location_id)
      );
      CREATE TABLE transactions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        item_id INTEGER,
        location_id INTEGER,
        type TEXT,
        quantity REAL,
        comment TEXT,
        reason TEXT,
        source TEXT,
        from_location_id INTEGER,
        to_location_id INTEGER,
        document_ref TEXT,
        project_id INTEGER,
        user_name TEXT,
        lot_id INTEGER,
        timestamp TEXT DEFAULT CURRENT_TIMESTAMP
      );
      "#,
    )
    .unwrap();
    conn
  }

  #[test]
  fn ping_ok() {
    assert_eq!(ping(), "pong");
  }

  #[test]
  fn stock_add_reject_negative() {
    let conn = open_mem();
    conn.execute("INSERT INTO items (name) VALUES ('A')", []).unwrap();
    conn.execute("INSERT INTO locations (name) VALUES ('L1')", []).unwrap();
    add_stock_at_location(&conn, 1, 1, 5.0, Some(0)).unwrap();
    assert_eq!(get_stock_at_location(&conn, 1, 1, None).unwrap(), 5.0);
    let err = add_stock_at_location(&conn, 1, 1, -6.0, Some(0)).unwrap_err();
    assert!(err.to_string().contains("Отрицательный"));
  }

  #[test]
  fn fifo_allocate_and_transfer() {
    let conn = open_mem();
    conn.execute(
      "INSERT INTO items (name, track_lots, lot_policy) VALUES ('LotItem', 1, 'fifo')",
      [],
    )
    .unwrap();
    conn.execute("INSERT INTO locations (name) VALUES ('A')", []).unwrap();
    conn.execute("INSERT INTO locations (name) VALUES ('B')", []).unwrap();
    conn.execute(
      "INSERT INTO lots (id, item_id, lot_no, received_at) VALUES (1, 1, 'L1', '2024-01-01')",
      [],
    )
    .unwrap();
    conn.execute(
      "INSERT INTO lots (id, item_id, lot_no, received_at) VALUES (2, 1, 'L2', '2024-02-01')",
      [],
    )
    .unwrap();
    set_stock_at_location(&conn, 1, 1, 3.0, Some(1)).unwrap();
    set_stock_at_location(&conn, 1, 1, 5.0, Some(2)).unwrap();

    let slices = allocate_lots_for_issue(&conn, 1, 1, 4.0).unwrap();
    assert_eq!(slices[0].lot_id, 1);
    assert_eq!(slices[0].quantity, 3.0);
    assert_eq!(slices[1].lot_id, 2);
    assert_eq!(slices[1].quantity, 1.0);

    transfer_stock(&conn, 1, 1, 2, 4.0, Some("move"), None).unwrap();
    assert_eq!(get_stock_at_location(&conn, 1, 1, None).unwrap(), 4.0);
    assert_eq!(get_stock_at_location(&conn, 1, 2, None).unwrap(), 4.0);
    apply_count_delta_at_location(
      &conn,
      &CountDeltaInput {
        item_id: 1,
        location_id: 2,
        target_quantity: 6.0,
        comment: "rev".into(),
        reason: "stocktake".into(),
        source: "TEST".into(),
        skip_serials: true,
        auto_surplus_lot_no: Some("REV-1".into()),
        ..Default::default()
      },
    )
    .unwrap();
    assert_eq!(get_stock_at_location(&conn, 1, 2, None).unwrap(), 6.0);

    let moves: i64 = conn
      .query_row(
        "SELECT COUNT(*) FROM transactions WHERE type = 'move'",
        [],
        |r| r.get(0),
      )
      .unwrap();
    assert_eq!(moves, 2);
  }
}
