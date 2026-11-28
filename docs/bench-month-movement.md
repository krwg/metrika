# Bench note: month movement totals (#50)

Query: sum of `in` / `out` quantities from `transactions` since `datetime('now', 'start of month')`, excluding reversed rows.

| Engine | Notes |
|--------|--------|
| TS | Embedded in dashboard summary SQL (same predicates) |
| Rust (`core.engine=rust`) | `month_movement_totals` via owned rusqlite connection |

Measure locally with a large `transactions` table: compare dashboard IPC latency before/after flipping `core.engine`. CI selftest only checks the Rust path returns finite totals.
