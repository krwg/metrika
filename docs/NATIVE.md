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

## Connection / threading (phase 1)

- Electron **main** runs stock IPC synchronously on one JS thread.
- Rust opens a **short-lived** `rusqlite` connection to `getDatabasePath()` per call, under a process-wide `Mutex`.
- Do not hold a `better-sqlite3` write transaction open across a Rust stock call.
- WAL + `foreign_keys=ON` on the Rust connection. Default engine remains **TypeScript** until a later PR flips the default.

## Prerequisites (Windows)

- Rust (`x86_64-pc-windows-msvc`), MSVC Build Tools, Node 22+, Electron 31 (Node-API)
- If local `cargo`/`napi` hits **Application Control (4551)**, build on CI or unlock `target/` build-script EXEs

## Build

```powershell
npm run build:native
npm run build:native:release
```

## Runtime

- Default: **TypeScript**
- Opt-in: `METRIKA_CORE_ENGINE=rust` or setting `core.engine=rust`
- Missing addon → warn + TS fallback
- IPC `core:status`; stock helpers route through `nativeCore` when Rust is selected

## Tests

```powershell
cargo test -p metrika-core --lib
npm run test:native-golden
npm run test:stock-rust
npm run test:stock
npm run test:all
```

CI `Native core (Rust)` job builds the addon and requires golden + stock-rust.

## Deferred (still TypeScript)

- `apply_count_delta` / stocktake surplus lots + serials (phase 2 / stocktake)
- Full document transfer (`postTransferDocument`) — uses TS; Rust covers single-item `transfer_stock`

## Electron 31

Node-API stable ABI; rebuild only if Electron drops N-API for the target.
