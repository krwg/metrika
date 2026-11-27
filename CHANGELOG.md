# Changelog

All notable **public** releases of Metrika are listed here.  
Format inspired by [Keep a Changelog](https://keepachangelog.com/). Versioning follows the Home product line (`package.json`).

## [Unreleased] — milestone 0.6 (on `main`)

### Fixed

- Stocktake accept no longer collapses lot-tracked stock to `lot_id=0` (FIFO/FEFO + document surplus lot).
- Decimal quantities on set/adjust/batch/transfer/stockOps (no `Math.floor` on item qty).
- Window close stays in tray (`ui.closeToTray`); keepAlive no longer force-shows a hidden window.

### Security

- MIAPI binds `127.0.0.1` by default; LAN via `setting:miapi.lan`; CORS no longer `*` by default.
- `db:run` cannot mutate ledger tables; other admin SQL needs `security.allowRawSql=1` (audited).
- Location scope enforced per line on `inventory:batchAdjust` and related stock mutators ([docs/ACL.md](docs/ACL.md)).

### Tests / repo

- `npm run test:stock`, `test:sql-guard`, `test:acl`; CI workflow on Windows.
- GitHub issue/PR templates, SUPPORT, Code of Conduct, Dependabot.

## [0.5.0] — Home [0.5] — 2026-11-10

### Added — first public release

- First official public distribution of **Metrika Home [0.5]** for Windows.
- Local-first warehouse core: catalog, address storage, COM scanner flows, stock operations, stocktake, assembly (BOM / reserves / TSD), purchasing, CSV import, labels/print forms, ABC–XYZ / replenishment analytics, SQLite backup/restore.
- Extended local contour on the same desktop build: organizations and ACL, document journal, CRM / client windows, internal EDO, MIAPI / webhooks / automation (optional, machine-bound).
- Public docs baseline: bilingual README, Contributing, Security, Getting started / User guide / Architecture / Roadmap.
- Windows NSIS installer artifact: `Metrika-Setup-0.5.0.exe` (product name **Metrika**, English install path).
- New app icon for shortcut / taskbar / tray / installer.
- Empty first launch: no seeded organizations or demo users; first administrator is created by the user when adding an organization.

### Notes

- No prior public GitHub Release exists; this entry is the initial baseline (not a diff against a previous published tag).
- Platform scope for binaries: Windows 10/11 only.
- Local user data lives in `%APPDATA%\metrika\` and is not wiped by reinstall.

[0.5.0]: https://github.com/krwg/metrika/releases/tag/v0.5.0
