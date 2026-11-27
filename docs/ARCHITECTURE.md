# Architecture — Metrika

## Overview

Metrika is an **Electron** app split into:

- **main** — Node/Electron: SQLite, IPC, COM scanner, print, background tasks;
- **renderer** — React UI (Vite);
- **preload** — narrow bridge API without giving the page full Node/`fs`.

Default data lives in local SQLite under `%APPDATA%\metrika\`.

```mermaid
flowchart LR
  subgraph Renderer
    React[React pages]
  end
  subgraph Preload
    Bridge[contextBridge API]
  end
  subgraph Main
    IPC[ipc handlers]
    Reg[registry ACL]
    DB[(better-sqlite3)]
    Devices[serialport / print]
    Ext[MIAPI / automation]
  end
  React --> Bridge --> IPC
  IPC --> Reg
  IPC --> DB
  IPC --> Devices
  IPC --> Ext
```

## Source layout

```
src/
  main/          Electron main, DB, IPC, devices
    database.ts       SQLite connection (open/close/getDb)
    migrations/       Versioned schema runner (v1→current)
    stock.ts          Qty / lots / serials / reserves / ledger heal
    bom.ts            BOM, kits, tech ops, project costing
    catalogExtras.ts  Analogs, characteristics, barcodes, variants
    customFields.ts   Custom field defs/values + formulas
    documentsDb.ts    Doc series, workflow, attachments
    db.ts             Thin facade: initDatabase + re-exports
    ipc.ts            Thin registrar → ipcHandlers + ipcModern
    ipcHandlers.ts    Legacy IPC channel bodies (further domain split TBD)
    nativeCore.ts     Optional Rust core loader (napi-rs; TS fallback)
    autoUpdate.ts     GitHub Releases updater (electron-updater)
  crates/
    metrika-core/     Pure Rust stock helpers
    metrika-napi/     Node-API bindings (see docs/NATIVE.md)
  renderer/      React UI, pages, i18n
  shared/        Shared types (growing)
scripts/         Headless e2e self-tests
docs/            Guides + architecture
.github/         Issue/PR templates, CI
```

| File | Role |
| --- | --- |
| `src/main/main.ts` | App lifecycle, tray, windows |
| `src/main/preload.ts` | API for renderer |
| `src/main/ipc.ts` | Thin IPC registrar |
| `src/main/ipcHandlers.ts` / `ipcModern.ts` | IPC handler bodies |
| `src/main/db.ts` | Facade: init + domain re-exports |
| `src/main/migrations/applyMigrations.ts` | Schema ladder (`schema_meta`) |
| `src/main/registry.ts` | Orgs, sessions, ACL |
| `src/main/scanner.ts` | COM scanner |
| `src/renderer/App.tsx` | Navigation / workplaces |

## Data

- Registry + per-organization warehouse databases under `%APPDATA%\metrika\`
- Migrations run at main startup via `applyMigrations` (`schema_meta` version ladder; hooks for v70 heal / post-migrate cleanup)
- Export/import is a full accounting snapshot; import writes a safety copy under `backups`

## IPC and security

- Renderer cannot run arbitrary Node/`fs`
- Mutations go through explicit preload methods
- Roles / permissions / **location scope**: [ACL.md](ACL.md)
- Raw SQL: admin `db:query` (read-only); `db:run` blocked for ledger tables unless documented escape hatch
- MIAPI: default listen `127.0.0.1`; LAN opt-in

## Devices and print

- **serialport** — COM scanners
- **bwip-js** — Code 128 labels
- Print forms/templates — `printForms.ts`, `printTemplates.ts`

## Tests

Headless (no Electron GUI):

```powershell
npm run test:crm
npm run test:miapi
npm run test:tsd
npm run test:stock
npm run test:sql-guard
npm run test:acl
npm run test:all
```

CI on GitHub Actions runs `test:all` and main `tsc` on Windows (see `.github/workflows/ci.yml`). Tag `v*` runs `.github/workflows/release.yml` (NSIS + GitHub Release for auto-update).

## Build

```powershell
npm run build       # tsc main + vite renderer → dist/
npm run dist:win    # electron-builder → release/ (gitignored)
```

`package.json → build` sets `appId`, assisted NSIS (license RU/EN, dir, shortcuts, run after finish), and pack `files`. See [PACKAGING.md](PACKAGING.md).
