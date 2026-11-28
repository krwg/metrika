# Bench note: ABC + replenishment (#60)

## ABC by days

Query: per-item `out` usage over `datetime('now', '-N days')` (non-reversed), running share, class A/B/C at 80% / 95% cutoffs, average daily + coverage.

| Engine | Notes |
|--------|--------|
| TS | `analytics:abc` SQL when `core.engine=ts` or date-range filter |
| Rust (`core.engine=rust`) | `abc_by_days` via owned rusqlite connection |

Date-range ABC (`from`/`to`) stays on the TS path.

## Replenishment suggestions

Query: on-hand, project reservations, condition blocks, 90/30/prev-30 usage, open PO qty (`ordered`/`partial`), then target = max(min_stock, ceil(avg_daily × seasonal × (lead+safety))) with MOQ/pack rounding.

| Engine | Notes |
|--------|--------|
| TS | Same formulas in `analytics:replenishment` handler |
| Rust (`core.engine=rust`) | `replenishment_suggestions` |

Measure locally on a large `items` + `transactions` set: compare IPC latency before/after flipping `core.engine`. CI selftest checks class A ranking and a positive Bolt suggestion.
