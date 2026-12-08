<div align="center">

<img width="112" height="112" alt="Metrika" src="docs/assets/readme/logo.png" />

# Metrika

**Inventory management for Windows.**  
Catalog, storage, barcode scanning, stock operations and assembly in one desktop app. Your data lives in SQLite on your own PC: no account, no hosted backend.

Stock-critical math runs in a native **Rust** engine behind an Electron + React interface.

[![Release](https://img.shields.io/github/v/release/krwg/metrika?style=flat-square&labelColor=0B57D0&color=555)](https://github.com/krwg/metrika/releases/latest)
[![Downloads](https://img.shields.io/github/downloads/krwg/metrika/total?style=flat-square&labelColor=0B57D0&color=555)](https://github.com/krwg/metrika/releases)
[![License](https://img.shields.io/badge/license-GPL--3.0-555?style=flat-square&labelColor=2F6FED)](LICENSE)
![Windows 10/11](https://img.shields.io/badge/platform-Windows%2010%2F11-555?style=flat-square&labelColor=0078D6&logo=windows&logoColor=white)
![Rust](https://img.shields.io/badge/engine-Rust-555?style=flat-square&labelColor=DEA584&logo=rust&logoColor=black)
![Electron](https://img.shields.io/badge/Electron-31-555?style=flat-square&labelColor=47848F&logo=electron&logoColor=white)
![React](https://img.shields.io/badge/React-18-555?style=flat-square&labelColor=20232A&logo=react&logoColor=61DAFB)
![SQLite](https://img.shields.io/badge/SQLite-555?style=flat-square&labelColor=003B57&logo=sqlite&logoColor=white)

[Русский](README.ru.md) · [Releases](https://github.com/krwg/metrika/releases) · [Documentation](docs/USER_GUIDE.md)

<!-- Add a main-window screenshot here -->

</div>

## Why Metrika

Small warehouses, workshops, laboratories and component stores need real inventory control: bins, barcodes, movements, assembly, purchasing. They rarely need a SaaS platform or a multi-site ERP to get it.

Metrika is built for exactly that. Install it, create an organization, scan the first item into the first bin, and you have a working warehouse. Nothing to host, nothing to sign up for.

## What you get

- **A real catalog.** SKUs, several barcodes per item, nested categories, custom fields, variants and kits. CSV import with preview; existing barcodes are skipped.
- **Scanner-first workflow.** Serial COM scanners work out of the box. Scan the item and the bin in either order, and the item is placed with one quantity adjustment.
- **Storage that matches the shelves.** Warehouses, sub-locations, bin maps, zones and capacity limits.
- **Full stock lifecycle.** Receiving, issuing, transfers, batch acts and transaction history. Bin-by-bin stocktake with variance correction.
- **Assembly and production.** BOMs, configurable run sizes, cell-based reservations, TSD-based picking, component consumption and kit completion.
- **Purchasing and replenishment.** Supplier directory, purchase orders, partial receipts, shipment tracking, and replenishment calculated from 90-day usage, lead time and safety stock. Plans are exportable.
- **Analytics.** Low-stock monitoring, ABC / XYZ classification, stock coverage, saved reports.
- **Labels and forms.** Code 128 labels, printable forms, optional ZPL output.
- **Teams and permissions.** Multiple organizations, each with its own users, roles and location-scoped permissions. Documents follow a controlled lifecycle: `Draft → Posted → Cancelled`.
- **Fast search.** Prefix syntax for common warehouse queries (see below).
- **Extensible.** Optional integrations, automation and external processings (`.mep`) that add features without touching Metrika itself.
- **Safe backups.** Full database export and import, with a safety copy made before anything is replaced.

### Search prefixes

| Prefix | Searches |
|:--:|:--|
| `#` | Barcode |
| `@` | Item name |
| `!` | Category |
| `=` | Storage bin |
| `<` | Quantity below a value |

### Rust stock engine

Metrika 0.6 ships a native stock core written in **Rust** and exposed to Electron through **N-API** (`crates/metrika-core`, `crates/metrika-napi`). It owns SQLite access for stock mutations and ledger integrity, and handles count deltas, multi-line transfers, kit reserve / consume, lot-aware paths, plus ABC and replenishment analytics.

The engine is on by default (`core.engine=rust`). If the addon is unavailable, Metrika falls back to a TypeScript implementation automatically.

### External processings (`.mep`)

Install a single `.mep` file under **Settings → Additional processings**. Metrika ships with no processings preinstalled. Each processing opens its own form (window or docked tab) and reaches the catalog only through `window.mepHost`: read, validate a proposal, apply after explicit confirmation. No raw SQL. Prices may be proposed on the allowlist; item photo binaries stay in the Metrika UI (processings see metadata only).

If `plugin.json` declares `repository` (a GitHub URL or `owner/repo`), the same screen can open the processing's **README** in a floating markdown window, check GitHub Releases for a newer `.mep`, and download it into the current organization store.

Format and host API: [docs/plugins-mep.md](docs/plugins-mep.md). Reference processing: [Chat Agent](https://github.com/krwg/chat-agent).

> Metrika is designed around warehouse inventory operations. It is not a replacement for every business system: no mandatory cloud, no multi-site ERP without a dedicated server, no certified EDO / qualified e-signature (УКЭП) operator services. The internal EDO journal and operator packages cover internal document workflows only.

---

## Install

1. Download the Windows installer from [Releases](https://github.com/krwg/metrika/releases/latest) and run it.
2. Launch Metrika from the Start Menu or the desktop shortcut.
3. Select **Add…**, enter an organization name and create the administrator account.
4. Set up a warehouse, storage locations and bins.
5. Add inventory manually or import it from CSV.

Requirements: Windows 10 or 11. The packaged app needs no separate runtime.

A fresh installation starts with an empty organization list. No demo organization, pre-seeded users or default administrator credentials are created.

### Suggested setup order

1. **Storage.** Create a warehouse, sub-locations and bins. Assign address barcodes where possible.
2. **Categories.** Organize inventory and assign colors used in the catalog and warehouse map.
3. **Items.** Create entries manually or import a CSV file.
4. **Scanner.** Set the COM port and baud rate in Settings. Keyboard-wedge scanners work through the application input field.

## What it does on your machine

Metrika separates the interface, privileged desktop operations and database access.

```mermaid
flowchart TB
    subgraph Renderer["Renderer · React + Vite"]
        UI["Workspace pages"]
    end

    subgraph Preload["Preload"]
        Bridge["contextBridge API"]
    end

    subgraph Main["Electron main process"]
        IPC["IPC handlers"]
        Registry[("Registry DB")]
        DB[("Organization warehouse DB")]
        Rust["metrika-napi · Rust stock engine"]
        Scanner["serialport"]
        Printing["bwip-js / print forms"]
    end

    UI --> Bridge
    Bridge --> IPC
    IPC --> Registry
    IPC --> DB
    IPC --> Rust
    Rust --> DB
    IPC --> Scanner
    IPC --> Printing
```

**Data location.** Everything is stored under `%APPDATA%\metrika\`: the application registry and a separate warehouse database per organization. Installed `.mep` processings are copied per organization to `%APPDATA%\metrika\plugins\org-{organizationId}\{pluginId}\`.

**Single source of truth.** One PC acts as the primary host for application data.

**Network.** Daily operation needs no account and no hosted backend. Optional API ports and integrations stay under the control of the host machine.

**Processing bridge.** MEP forms load in an Electron `webview` with a dedicated preload and see only `window.mepHost`: catalog read, proposal validate / apply, scoped settings, theme and locale sync, and optional `ai.proxyFetch`. Anything that touches SQLite or the Rust engine stays in the main process behind session and permission checks.

**Encryption.** Disk encryption is handled at the operating-system level. See [SECURITY.md](SECURITY.md).

## Known rough edges

- Windows 10/11 only.
- One PC is the primary host. There is no multi-site sync.
- The installer does not remove or replace `%APPDATA%\metrika\`. If an older installation leaves organizations visible after reinstalling, back up what you need and clear that folder manually.
- If the Rust addon fails to load, Metrika runs on the TypeScript fallback.
- The internal EDO journal does not replace an external certified EDO or УКЭП operator.

## Build from source

Prerequisites: Windows 10/11, [Node.js 20+](https://nodejs.org/) (LTS), npm. Optional: a USB COM barcode scanner.

```powershell
git clone https://github.com/krwg/metrika.git
cd metrika

npm install
npm run rebuild        # recompile Electron native modules (better-sqlite3, serialport)
npm run build:native   # build the Rust stock engine (metrika-napi)
npm run dev
```

`npm run dev:prepare` combines the preparation steps.

**Installer and portable build**

```powershell
npm run build
npm run dist:win       # release/Metrika-Setup-<version>.exe
npm run package:win    # unpacked package, no NSIS
```

**Self-tests** (headless SQLite, access control and stock operations, in `scripts/`):

```powershell
npm run test:all
```

### Repository structure

```text
metrika/
├── .github/           Issue and PR templates, CI, Dependabot
├── src/
│   ├── main/          Electron main process, DB, IPC, devices
│   └── renderer/      React UI, pages, i18n, themes
├── crates/            Rust stock engine and N-API addon
├── scripts/           Headless self-tests
├── docs/              Setup documentation and user guide
├── build/             Application icons and licenses
├── package.json       Scripts and Electron Builder configuration
└── index.html         Vite entry point
```

## Docs

| | |
|--|--|
| [Getting Started](docs/GETTING_STARTED.md) | First setup |
| [User Guide](docs/USER_GUIDE.md) | Full walkthrough. Also in the app: **System → Information** (operators: **Help** in the workstation header) |
| [docs/plugins-mep.md](docs/plugins-mep.md) | `.mep` format and host API |
| [CONTRIBUTING.md](CONTRIBUTING.md) | How to contribute |
| [SUPPORT.md](SUPPORT.md) | Getting help |
| [SECURITY.md](SECURITY.md) | Private vulnerability reports via [GitHub Security Advisories](https://github.com/krwg/metrika/security/advisories) |

Contributions are welcome in warehouse and scanner workflows, onboarding, automated tests, documentation and localization. For larger architectural changes, open an issue first. English is the canonical README language; keep [README.ru.md](README.ru.md) in sync.

## Built with

| Layer | Technology |
|:--|:--|
| Desktop runtime | [Electron 31](https://www.electronjs.org/) |
| UI | [React 18](https://react.dev/) + [Vite](https://vitejs.dev/), [TypeScript 5](https://www.typescriptlang.org/) |
| Database | [better-sqlite3](https://github.com/WiseLibs/better-sqlite3) |
| Native stock engine | [Rust](https://www.rust-lang.org/) + N-API |
| Scanners and scales | [serialport](https://serialport.io/) |
| Barcode rendering | [bwip-js](https://github.com/metafloor/bwip-js) |
| CSV | [Papa Parse](https://www.papaparse.com/) |

Metrika is distributed under the [GNU General Public License v3.0](LICENSE). You are free to use, study, modify and redistribute it under the terms of that license.

GPL-3.0 · [krwg](https://github.com/krwg)
