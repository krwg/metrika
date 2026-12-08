# External processings (`.mep`)

A **`.mep`** file is a Metrika external processing (1C `.epf` analogue), not a loose folder plugin.

Three required properties:

1. **Install from one file** — administrator picks a `.mep`; the host unpacks it into the organization store.
2. **UI form** — `contributes.ui` with an HTML entry; opened as a detached window from «Дополнительные обработки».
3. **Safe catalog bridge** — the form gets `window.mepHost` only (no `getDb`, no raw SQL). Catalog writes go through validate → user confirm → apply.

## Opening on Windows

Double-click a `.mep` file to open it in Metrika (file association + yellow «M» icon). Metrika installs the processing into the current organization; if no session is open yet, install runs after you enter the warehouse.

Installer builds register the association via `fileAssociations`. For a local/dev build, run:

```powershell
powershell -ExecutionPolicy Bypass -File scripts/register-mep-association.ps1
```

## Package layout

`.mep` is a ZIP archive:

```
plugin.json
ui/index.html
ui/...          # assets referenced by the form
host.js         # optional; no database access
```

## `plugin.json`

```json
{
  "id": "chat-agent",
  "name": "Чат Агент",
  "version": "0.1.0",
  "description": "…",
  "author": "krwg",
  "minAppVersion": "0.6.3",
  "permissions": ["catalog.read", "catalog.propose", "net.fetch"],
  "contributes": {
    "ui": [{ "id": "main", "title": "Чат Агент", "entry": "ui/index.html" }],
    "placement": ["catalog", "system"]
  }
}
```

- `id` — stable folder name under `%userData%/plugins/org-{orgId}/{id}/`
- `minAppVersion` — host refuses install if Metrika is older
- `permissions` — declared capabilities; host enforces them on bridge calls
- `contributes.ui` — required for `.mep` (at least one entry)
- `contributes.placement` — where the processing appears in navigation groups

## Host API (`window.mepHost`)

| Method | Role |
|--------|------|
| `catalog.listItems(query?)` | Read items (session + view rights) |
| `catalog.getItem(id)` | Read one item |
| `catalog.listCategories()` | Read categories |
| `catalog.listLocations()` | Read storage bins |
| `catalog.validateProposal(proposal)` | Allowlist; create/update/delete; moves; preview/errors |
| `catalog.applyProposal(proposal, { confirmed: true })` | Write after explicit confirm |
| `ui.dockToHost()` | Open as Metrika tab and close floating window |
| `ai.proxyFetch(url, init)` | Main-process fetch (CORS); needs `net.fetch` |
| `settings.get/set(key, value)` | Scoped to processing id |
| `ui.getThemeTokens()` | Host theme (`auto`/`light`/`dark`/`oled`), resolved id, locale, CSS tokens |
| `ui.setTheme(id)` | Write Metrika theme and sync all windows / MEP forms |
| `ui.getLocale()` / `ui.setLocale()` | Host UI language `ru` \| `en` |
| `ui.onHostSettings(handler)` | Subscribe to `theme` / `locale` (and other) host setting changes |

### Proposal allowlist

Allowed item fields: `name`, `sku`, `category`, `description`, `print_name`, `manufacturer`, `origin`, `supplier_sku`, `unit_symbol`.

**Not allowed:** `sale_price`, `cost_price`, photos, stock quantities, arbitrary SQL.

Category ops in a proposal: `create` / `rename` by name (still confirm + `categories_edit`).

## Legacy folder plugins

Directories with `plugin.json` + optional `main.js` that receive `getDb` remain loadable for compatibility. New processings must ship as `.mep` and must not rely on `getDb`.
