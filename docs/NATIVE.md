# Native core (Rust / napi-rs)

## Layout

| Path | Role |
| --- | --- |
| `crates/metrika-core` | Pure Rust: qty, stock, lots FIFO/FEFO, ledger, transfer (`rusqlite`) |
| `crates/metrika-napi` | napi-rs `cdylib` + JS loader |
| `src/main/nativeCore.ts` | Load addon; `METRIKA_CORE_ENGINE` / `core.engine`; Rust stock bridges |
| `src/main/stock.ts` | Prefers Rust when engine=rust, else TypeScript |
| `fixtures/golden/normalize_qty.json` | Qty golden cases |
| `scripts/native-golden-selftest.mjs` | TS vs Rust `normalizeQty` |
| `scripts/stock-rust-selftest.mjs` | Stock engine smoke via napi |

## License

Metrika is **GPL-3.0-only**. Linked deps: `napi*` / `rusqlite` / `thiserror` — MIT/Apache-2.0 (GPL-compatible).

## Connection / threading

- Electron **main** runs stock IPC synchronously on one JS thread.
- Rust keeps an **owned** `rusqlite` connection for the current org DB path (`open_org_db` / `close_org_db`), reusing it across calls under a process-wide `Mutex`.
- Path change (switch org) closes and reopens the owned connection. TS `initDatabase` / `closeDatabase` / `openDatabaseAt` call these hooks.
- Multi-step writes should use `metrika_core::with_transaction`.
- Do not hold a `better-sqlite3` write transaction open across a Rust stock call (and the reverse).
- WAL + `foreign_keys=ON` + busy_timeout on the Rust connection.
- Default engine is **Rust** when the napi addon loads; override with `METRIKA_CORE_ENGINE=ts` or `core.engine=ts`.

## Prerequisites (Windows)

- Rust (`x86_64-pc-windows-msvc`), MSVC Build Tools, Node 22+, Electron 31 (Node-API)
- If local `cargo`/`napi` hits **Application Control (4551)**, build on CI or unlock `target/` build-script EXEs

## Build

```powershell
npm run build:native
npm run build:native:release
```

## Runtime

- Default: **Rust** when `metrika-napi` `.node` is present
- Force TS: `METRIKA_CORE_ENGINE=ts` or setting `core.engine=ts`
- Missing addon → warn + TS fallback
- IPC `core:status`; Settings shows active engine; stock helpers use Rust when selected

## Tests

```powershell
cargo test -p metrika-core --lib
npm run test:native-golden
npm run test:stock-rust
npm run test:stock
npm run test:all
```

CI `Native core (Rust)` job builds the addon and requires golden + stock-rust.

## Phase 2 (default Rust; force TS via `core.engine=ts`)

- Reserves: `get_reserved_qty`, `purge_stale_reservations`, `auto_release_hung_reserves`
- Kit: `kit_component_demand_qty` (scrap% × factor)
- Serials: receive / issue / transfer (error strings match TS)

## Phase 2b (opt-in)

- `apply_count_delta` + `find_or_create_lot` (stocktake foundation; serials via Rust helpers)

## Phase 2c

- Multi-line `post_transfer_document` (capacity + reserve checks, document + lines, ledger moves)
- TS `postTransferDocument` keeps ACL/audit and falls back when addon path is unavailable

## Phase 2d

- `resolve_kit_bom_lines` (scrap%, alternatives, auto-alt by location)
- Project `reserve_project` / `release_project` / `consume_project` (stock + reservations; TS keeps ACL/doc sync)

## Phase 2e

- Ledger heal: `compute_ledger_balances`, drift list, `rebuild_inventory_from_ledger`, `heal_ledger_drift_to_inventory`
- Dashboard hot aggregate: `month_movement_totals` (in/out since start of month)

## Phase 2f (analytics)

- `abc_by_days` — ABC ranking for a rolling day window (IPC `analytics:abc` days path; date-range stays TS)
- `replenishment_suggestions` — min-stock / usage / PO open-qty suggestions (IPC `analytics:replenishment`)
- Bench notes: [bench-month-movement.md](./bench-month-movement.md), [bench-abc-replenishment.md](./bench-abc-replenishment.md)

## Electron 31

Node-API stable ABI; rebuild only if Electron drops N-API for the target.
