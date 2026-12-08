<p align="center">
  <img src="docs/assets/readme/logo.png" width="88" height="88" alt="Metrika" />
</p>

<h1 align="center">Metrika</h1>

<p align="center">
  <strong>Inventory management for Windows.</strong>
  <br />
  Catalog, storage, stock operations and assembly — with a Rust stock engine under the hood.
</p>

<p align="center">
  <a href="README.ru.md">🇷🇺 Русский</a> ·
  <a href="https://github.com/krwg/metrika/releases">Download</a> ·
  <a href="docs/USER_GUIDE.md">Documentation</a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/license-GPL--3.0-555?style=flat-square&labelColor=2F6FED" alt="GPL-3.0" />
  <img src="https://img.shields.io/badge/version-0.6.3-555?style=flat-square&labelColor=0B57D0" alt="Version 0.6.3" />
  <img src="https://img.shields.io/badge/platform-Windows%2010%2F11-555?style=flat-square&labelColor=0078D6&logo=windows&logoColor=white" alt="Windows 10/11" />
  <img src="https://img.shields.io/badge/Electron-31-555?style=flat-square&labelColor=47848F&logo=electron&logoColor=white" alt="Electron" />
  <img src="https://img.shields.io/badge/React-18-555?style=flat-square&labelColor=20232A&logo=react&logoColor=61DAFB" alt="React" />
  <img src="https://img.shields.io/badge/Rust-stock%20engine-555?style=flat-square&labelColor=DEA584&logo=rust&logoColor=black" alt="Rust" />
  <img src="https://img.shields.io/badge/SQLite-555?style=flat-square&labelColor=003B57&logo=sqlite&logoColor=white" alt="SQLite" />
  <img src="https://img.shields.io/badge/TypeScript-5-555?style=flat-square&labelColor=3178C6&logo=typescript&logoColor=white" alt="TypeScript" />
</p>

---

## Overview

Metrika is a Windows desktop application for managing physical inventory.

It brings product data, warehouse locations, barcode scanning, stock movements, purchasing, assembly and reporting into a single system backed by SQLite — with hot stock paths running in a **Rust** engine (`metrika-core` / `metrika-napi`) behind Electron.

The application is intended for small warehouses, workshops, laboratories, component stores and businesses that need structured inventory management without a hosted SaaS platform.

In-app help covers the same topics in more detail: **System → Information** (operators: **Help** in the workstation header).

### Design principles

| Principle | Implementation |
|:--|:--|
| SQLite storage | Inventory data is stored in SQLite databases on the host PC. |
| Rust where it matters | Ledger-critical stock, transfers, kits, ABC and replenishment prefer the native engine. |
| Single source of truth | One PC acts as the primary host for application data. |
| Scanner-oriented | Barcode workflows cover both item identification and storage placement. |
| Controlled access | Organizations, user roles and location-scoped permissions. |
| Extensible | Optional integrations, automation, and external processings (`.mep`). |

### Scope

Metrika is designed around warehouse inventory operations, not as a replacement for every business system.

| Within scope | Outside scope |
|:--|:--|
| Single-PC inventory management | Mandatory cloud infrastructure |
| Small teams and independent operators | Multi-site ERP without a dedicated server |
| Internal document workflows | Certified EDO or УКЭП operator services |
| Barcode-based warehouse operations | External regulatory certification |

## Features

### Inventory and catalog

| Module | Functionality |
|:--|:--|
| Catalog | SKUs, multiple barcodes per item, nested categories, custom fields, variants and kits |
| Search | Prefix-based search by barcode, name, category, storage bin and low-stock quantity |
| Storage | Warehouses, sub-locations, bin maps, zones and capacity limits |
| Stock movements | Receiving, issuing, transfers, batch acts and transaction history |
| Stocktake | Bin-by-bin counting, comparison against recorded balances and variance correction |
| Import | CSV import with preview; existing barcodes are skipped |
| Printing | Code 128 labels, printable forms and optional ZPL output |
| Backup | Full database export and import with a safety copy before replacement |

### Warehouse automation

**Barcode scanning**

Serial COM scanners are supported through `serialport`. The scanning workflow accepts item and bin barcodes in either order, allowing an operator to register an item at a storage location with a single quantity adjustment.

**Assembly and production**

- Bill of Materials (BOM).
- Configurable production run sizes.
- Cell-based material reservations.
- TSD-based picking.
- Component consumption and kit completion.

**Purchasing and replenishment**

- Supplier directory.
- Purchase orders.
- Partial receipts.
- Shipment tracking.
- Replenishment calculations based on 90-day usage, lead time and safety stock.
- Exportable purchasing plans.

### External processings (`.mep`)

Install a single `.mep` file under **Settings → Additional processings**. Each processing opens its own form (window or docked tab) and talks to the catalog only through `window.mepHost` — read, validate a proposal, apply after explicit confirm. No raw SQL, no prices/photos on the allowlist.

If `plugin.json` declares `repository` (GitHub URL or `owner/repo`), the same settings screen can:

- open the processing **README** in a floating markdown window (same renderer as app release notes);
- **check** GitHub Releases for a newer `.mep` and **download** it into the current organization store.

Format and host API: [`docs/plugins-mep.md`](docs/plugins-mep.md). Reference processing: [Chat Agent](https://github.com/krwg/chat-agent).

### Reporting and analytics

- Low-stock monitoring.
- ABC / XYZ classification (Rust hot path).
- Stock coverage analysis.
- Replenishment planning from usage, lead time and safety stock (Rust hot path).
- Saved reports.

### Rust stock engine

Metrika 0.6 ships with a native stock core written in **Rust** and exposed to Electron through **N-API** (`crates/metrika-core`, `crates/metrika-napi`):

- Owned SQLite access for stock mutations and ledger integrity.
- Count deltas, multi-line transfers, kit reserve / consume, lot-aware paths.
- ABC and replenishment analytics on the native side.
- Default `core.engine=rust` with an automatic TypeScript fallback if the addon is unavailable.

The desktop shell remains **Electron + React**. Performance-critical warehouse math lives in Rust — that is the native investment in 0.6.

### Organizations and access control

Metrika supports multiple organizations, each with its own users, roles and location-scoped permissions.

The document journal follows a controlled lifecycle:

`Draft → Posted → Cancelled`

An internal EDO journal and operator packages are available for internal document workflows. These do not replace an external certified EDO or УКЭП operator.

### Search syntax

Search supports explicit prefixes for common warehouse queries.

| Prefix | Search target |
|:--:|:--|
| `#` | Barcode |
| `@` | Item name |
| `!` | Category |
| `=` | Storage bin |
| `<` | Quantity below a specified value |

## Architecture

Metrika uses Electron as its desktop runtime, React for the renderer and SQLite for persistent storage.

The application separates the user interface, privileged desktop operations and database access.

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

### Data organization

Application data is stored under:

```text
%APPDATA%\metrika\
```

The directory contains the application registry and separate warehouse databases for individual organizations. Installed `.mep` processings are copied per organization:

```text
%APPDATA%\metrika\plugins\org-{organizationId}\{pluginId}\
```

A fresh installation starts with an empty organization list. No demo organization, pre-seeded users or default administrator credentials are created.

### External processing bridge

MEP forms load in an Electron `webview` with a dedicated preload. The form sees `window.mepHost` only: catalog read, proposal validate/apply, scoped settings, theme/locale sync, and optional `ai.proxyFetch`. Host APIs that touch SQLite or the Rust stock engine stay in the main process behind session and permission checks. See [`docs/plugins-mep.md`](docs/plugins-mep.md).

### Operational flow

The following sequence illustrates a typical warehouse workflow, from barcode-based placement to assembly.

```mermaid
sequenceDiagram
    participant Operator
    participant UI as Metrika
    participant Main as Electron main
    participant DB as SQLite

    Operator->>UI: Scan item and bin barcodes
    UI->>Main: IPC stock adjustment (+1)
    Main->>DB: Update ledger and balance

    Operator->>UI: Create assembly order
    UI->>Main: Reserve BOM quantities by cell
    Main->>DB: Update reservation register

    Operator->>UI: Pick components / consume kit
    Main->>DB: Record consumption and project status
```

### Deployment

Metrika does not require an account or a hosted backend for daily operation.

Optional API ports and integrations remain under the control of the host machine.

Disk encryption is handled at the operating-system level. See [SECURITY.md](SECURITY.md) for security considerations.

## Technology stack

| Layer | Technology | Responsibility |
|:--|:--|:--|
| Desktop runtime | [Electron 31](https://www.electronjs.org/) | Application windows and Windows packaging |
| UI | [React 18](https://react.dev/) + [Vite](https://vitejs.dev/) | Workspace, themes and localization |
| Language | [TypeScript 5](https://www.typescriptlang.org/) | Main and renderer processes |
| Database | [better-sqlite3](https://github.com/WiseLibs/better-sqlite3) | Catalog, ledger and persistent storage |
| Native stock engine | [Rust](https://www.rust-lang.org/) + N-API (`metrika-core` / `metrika-napi`) | Ledger, transfers, kits, ABC, replenishment |
| Hardware | [serialport](https://serialport.io/) | COM barcode scanners and scales |
| Barcode rendering | [bwip-js](https://github.com/metafloor/bwip-js) | Code 128 labels |
| CSV processing | [Papa Parse](https://www.papaparse.com/) | Import preview and data processing |

## Getting started

### Installation

**Requirements**

- Windows 10 or Windows 11.
- No separate runtime installation is required for the packaged application.

**Install Metrika**

1. Download the [Windows installer](https://github.com/krwg/metrika/releases).
2. Run the installer.
3. Launch Metrika from the Start Menu or desktop shortcut.
4. Select **Add...** to create your first organization.
5. Enter the organization name and create an administrator account.
6. Set up a warehouse, storage locations and bins.
7. Add inventory manually or import it from CSV.

The first launch starts with an empty organization list. Administrator credentials are created during organization setup.

**Existing application data**

If an older installation leaves organizations visible after reinstalling, application data can be cleared manually:

```text
%APPDATA%\metrika\
```

This directory contains user data and is not removed or replaced as part of the installer itself. Back up any data you intend to keep before clearing it.

### Development environment

**Prerequisites**

- Windows 10 / 11.
- [Node.js 20+](https://nodejs.org/) (LTS).
- npm.
- Optional: USB COM barcode scanner.

Keyboard-wedge scanners can also be used through the application input field.

**Clone and install**

```powershell
git clone https://github.com/krwg/metrika.git
cd metrika

npm install
npm run rebuild
npm run build:native
npm run dev
```

The native build steps serve different purposes:

| Command | Purpose |
|:--|:--|
| `npm run rebuild` | Recompiles Electron native modules, including `better-sqlite3` and `serialport`. |
| `npm run build:native` | Builds the Rust stock engine (`metrika-napi`). |

The Rust engine is preferred for ledger integrity. If the native engine is unavailable, the application falls back to the TypeScript implementation.

For a combined preparation step:

```powershell
npm run dev:prepare
```

### Initial warehouse configuration

A typical setup follows this order:

1. **Storage** — create a warehouse, sub-locations and bins. Assign address barcodes where possible.
2. **Categories** — organize inventory and assign category colors used in the catalog and warehouse map.
3. **Items** — create catalog entries manually or import a CSV file.
4. **Scanner** — configure the COM port and baud rate in Settings.

Additional documentation:

- [Getting Started](docs/GETTING_STARTED.md)
- [User Guide](docs/USER_GUIDE.md)
- In the app: **System → Information**

## Building

### Windows installer

```powershell
npm run build
npm run dist:win
```

The resulting installer is generated at:

```text
release/Metrika-Setup-<version>.exe
```

Build artifacts are excluded from Git.

### Portable package

To create an unpacked Windows package without the NSIS installer:

```powershell
npm run package:win
```

### Self-tests

```powershell
npm run test:all
```

Runs headless SQLite, access-control and stock-operation self-tests located under `scripts/`.

## Repository structure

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

## Contributing

Contributions are welcome, particularly in the following areas:

- Warehouse and scanner workflows.
- Onboarding and usability.
- Automated tests.
- Documentation and localization.

For larger architectural changes, open an issue before submitting an implementation.

### Development workflow

1. Fork the repository and create a branch from `main`.
2. Install dependencies and prepare the native modules:

   ```powershell
   npm install
   npm run rebuild
   npm run dev
   ```

3. Run the relevant `npm run test:*` command, or the complete suite:

   ```powershell
   npm run test:all
   ```

4. Submit a pull request describing the motivation, implementation and verification steps.

Project contribution policies:

- [CONTRIBUTING.md](CONTRIBUTING.md)
- [SUPPORT.md](SUPPORT.md)
- [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md)

English is the canonical README language. Keep [README.ru.md](README.ru.md) synchronized when updating structure, functionality or product claims.

## Security

For security-related reports, use a private [GitHub Security Advisory](https://github.com/krwg/metrika/security/advisories).

Additional information is available in [SECURITY.md](SECURITY.md).

## License

Metrika is distributed under the [GNU General Public License v3.0](LICENSE).

You are free to use, study, modify and redistribute the software under the terms of the GPL-3.0 license.

---

<p align="center">
  <img src="docs/assets/readme/logo.png" width="36" height="36" alt="Metrika" />
  <br />
  <sub>Metrika · Inventory management for Windows</sub>
  <br />
  <sub><a href="https://github.com/krwg">krwg</a></sub>
</p>
