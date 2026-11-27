# Access control — roles, permissions, location scope

Metrika Home ACL lives in the **main** process (`src/main/permissions.ts`, `src/main/registry.ts`). The renderer never decides authorization.

## Roles

| Role | Meaning |
| --- | --- |
| `admin` | Full access; skips permission and location-scope checks |
| `user` | Configurable permission map (defaults in `DEFAULT_USER_PERMS`) |
| `operator` | Narrower defaults (`DEFAULT_OPERATOR_PERMS`); typically floor work |

Empty `location_scope` (null / `[]`) means **all locations**. A non-empty scope is a allow-list of location ids (warehouse / bin); child locations inherit access via `parent_location_id`.

## Stock operations matrix

| Operation | IPC | Perm keys | Location scope |
| --- | --- | --- | --- |
| Set / adjust qty | `inventory:set`, `inventory:adjust` | `inventory` | Yes — target location |
| Batch adjust | `inventory:batchAdjust` | `inventory` | Yes — **each** action line |
| Transfer / move | `inventory:transfer`, `inventory:move` | `inventory` + `post_transfer` | Yes — from and to |
| Stock acts | `stockOps:post` | `inventory` + `post_*` by kind | Yes — act location |
| Stocktake start/count/accept | `inventory:start|count|accept` | `inventory` (+ `post_revision` on start/accept) | Yes — session location |
| Quick stocktake | `inventory:assignStocktake` | `inventory` + `post_revision` | Yes |
| PO receive | `purchases:receive` | purchases / post receive | Yes — receive location |
| Project consume | `projects:consume` | `projects` | Yes — each reservation location + FG location |

Document post keys: `post_writeoff`, `post_surplus`, `post_regrade`, `post_disassemble`, `post_assemble`, `post_revision`, `post_po_receive`, `post_transfer`, `post_wo` (see `DOC_POST_PERM` / `PERM_KEYS`).

## Raw SQL

- `db:query` — admin only; `SELECT` / `WITH` / `PRAGMA`
- `db:run` — admin only; **blocked** for ledger tables; other mutations need `security.allowRawSql=1` and are audited

## Self-test

```powershell
npm run test:acl
```
