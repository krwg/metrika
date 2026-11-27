# Native core (Rust / napi-rs)

Phase 0 of the partial Rust core: prove Electron can load a Node-API addon and match TypeScript `normalizeQty`.

## Layout

| Path | Role |
| --- | --- |
| `crates/metrika-core` | Pure Rust library (`ping`, `normalize_qty`) |
| `crates/metrika-napi` | napi-rs `cdylib` + JS loader |
| `src/main/nativeCore.ts` | Load addon with TS fallback; `METRIKA_CORE_ENGINE` / `core.engine` |
| `fixtures/golden/normalize_qty.json` | Shared golden cases |
| `scripts/native-golden-selftest.mjs` | TS vs Rust comparison |

## License

Metrika is **GPL-3.0-only**. Linked crate deps for phase 0 are **MIT / Apache-2.0** (`napi`, `napi-derive`, `napi-build`, `serde`) — GPL-compatible. Prefer permissive or GPL-compatible crates for later phases; avoid GPL-incompatible proprietary licenses.

## Prerequisites (Windows)

- Rust toolchain (`rustup`) with `x86_64-pc-windows-msvc`
- MSVC Build Tools (same as `better-sqlite3` / `serialport`)
- Node.js 22+ (self-tests use `node:sqlite`)
- Electron **31** (Node-API; no ABI rebuild required for this addon)

If `cargo`/`napi` fail with **Application Control policy (os error 4551)** (WDAC/AppLocker blocking build-script EXEs under `target/`), allow those paths or build on CI / a less locked-down machine. Unit tests for `metrika-core` (`cargo test -p metrika-core --lib`) often still run.

## Build

```powershell
npm run build:native
# or release:
npm run build:native:release
```

Outputs under `crates/metrika-napi/`:

- `index.js` / `index.d.ts` — napi platform loader
- `metrika-napi.win32-x64-msvc.node` — native binary

`electron-rebuild` is **not** required for this Node-API addon. Keep using `npm run rebuild` only for `serialport` / `better-sqlite3`.

Packaged builds include the napi package via `build.files` and unpack `*.node` with `asarUnpack`.

## Runtime

- Default engine: **TypeScript**
- Opt into Rust: env `METRIKA_CORE_ENGINE=rust` or org setting `core.engine=rust`
- If the addon is missing or fails to load, Metrika logs a clear warning and stays on TS
- Startup: `logNativeCoreStatus()` in main
- IPC: `core:status` → `{ engine, available, load_error, ping }`

## Tests

```powershell
cargo test -p metrika-core
npm run test:native-golden   # TS always; Rust if built
npm run test:all             # includes golden
```

## Electron 31 note

napi-rs targets **Node-API** (stable ABI). Build with the host Node toolchain; load inside Electron main. If a future Electron drops N-API support for your target, rebuild against Electron headers — that is out of scope for phase 0.
