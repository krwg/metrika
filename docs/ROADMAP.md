# Roadmap — Metrika 0.x

Public orientation. Implementation detail lives in [milestones](https://github.com/krwg/metrika/milestones) and issues.

## Shipped — 0.5 Home

- Stable local warehouse: catalog, bins, scanner, stocktake, assembly
- SQLite backups, CSV import, labels
- ABC / replenishment analytics
- Extended local contour (orgs / CRM / internal EDO) without promising cloud

## In progress — milestone [0.6](https://github.com/krwg/metrika/milestone/1)

Done on `main` (see closed issues):

- Stocktake preserves lots (FIFO/FEFO); surplus uses document lot
- Decimal quantities via `normalizeQtyForItem` (no `Math.floor` on stock paths)
- Stock / SQL-guard / ACL self-tests in `npm run test:all`
- Tray minimize that stays hidden; `ui.closeToTray`
- MIAPI default bind `127.0.0.1`, opt-in LAN, tighter CORS
- Hardened `db:run` (ledger tables blocked; `security.allowRawSql` escape hatch)
- Location scope enforced on batch stock paths
- Rust stock core deepened (epic #45): owned DB, count delta, multi-line transfer, kit reserve/consume, ledger heal; default `core.engine=rust` with TS fallback (#51 / PR #58)

Still open (priority order):

- Optional: further renderer thinning after ABC/replenishment Rust paths (#60)
- Dependency hygiene (safe bumps; Electron major stays opt-in)

## Later (on demand)

- Optional server contour for client portal off-box
- Richer print forms
- Honest external exchange adapters (no “magic 1C-everything”)

## Not goals for 0.x

- Cloud SaaS as required mode
- Pretending to be a certified EDO / УКЭП operator
- UI framework rewrite without product need
