# External processings (`.mep`)

A `.mep` file is a self-contained extension package for Metrika. It adds its own form and features to an organization without modifying the application and without direct database access.

Every `.mep` has three defining properties:

1. **Single-file install.** An administrator selects one `.mep` file; the host unpacks it into the organization store.
2. **Own UI.** `contributes.ui` declares an HTML entry. The form opens as a detached window or a docked Metrika tab from **Additional processings**.
3. **Restricted catalog bridge.** The form receives `window.mepHost` only: no `getDb`, no raw SQL. Catalog writes follow one path: validate → user confirmation → apply.

## Opening on Windows

Double-click a `.mep` file to open it in Metrika (file association, yellow "M" icon). Metrika installs the processing into the current organization. If no session is open yet, installation runs after you enter the warehouse.

Installer builds register the association through `fileAssociations`. For a local or dev build, register it manually:

```powershell
powershell -ExecutionPolicy Bypass -File scripts/register-mep-association.ps1
```

## Package layout

A `.mep` is a ZIP archive:

```text
plugin.json
ui/index.html
ui/...          # assets referenced by the form
host.js         # optional; no database access
```

### `plugin.json`

```json
{
  "id": "example-processing",
  "name": "Example processing",
  "version": "0.1.0",
  "description": "…",
  "author": "example",
  "repository": "https://github.com/example/example-processing",
  "minAppVersion": "0.6.4",
  "permissions": ["catalog.read", "catalog.propose", "net.fetch"],
  "contributes": {
    "ui": [{ "id": "main", "title": "Example", "entry": "ui/index.html" }],
    "placement": ["catalog", "system"]
  }
}
```

| Field | Description |
|-------|-------------|
| `id` | Stable folder name under `%userData%/plugins/org-{orgId}/{id}/`. |
| `repository` | GitHub URL or `owner/repo`. Enables README viewing and update checks (see below). |
| `minAppVersion` | The host refuses installation if Metrika is older. |
| `permissions` | Declared capabilities. The host enforces them on bridge calls. |
| `contributes.ui` | Required for `.mep`: at least one entry. |
| `contributes.placement` | Navigation groups where the processing appears. |

## README and updates from the client

When `repository` points at GitHub, **Settings → Additional processings** offers:

| Action | Behavior |
|--------|----------|
| **README** | Fetches `README.ru.md` (Russian locale) or `README.md` from the default branch and opens it in a floating markdown window, the same renderer used for app release notes. |
| **Check** | Reads `GET /repos/{owner}/{repo}/releases/latest`, compares its semver with the installed version, and looks for a `.mep` (or `.zip`) asset. |
| **Download** | Downloads that asset and reinstalls it through the same path as **Add from file…**, replacing the organization's plugin folder. |

There is no silent auto-update. The operator chooses **Check**, then **Download**.

## Host API (`window.mepHost`)

### Catalog

| Method | Role |
|--------|------|
| `catalog.listItems(query?)` | Read items (requires session and view rights). |
| `catalog.searchItems(query?)` | Search items by text / category (slim rows for tool calling). |
| `catalog.getItem(id)` | Read one item (stock by location, barcodes, custom fields, prices, photo metadata). |
| `catalog.listCategories()` | Read categories. |
| `catalog.listLocations()` | Read storage bins. |
| `catalog.listLowStock(limit?)` | Items at or below `min_stock`. |
| `catalog.listMovements(opts?)` | Recent ledger rows (`item_id?`, `limit?`). |
| `catalog.abc(days?)` | ABC by outbound volume (Rust when available). |
| `catalog.replenishment(opts?)` | Replenishment suggestions (`lead_time_days`, `safety_days`). |
| `catalog.validateProposal(proposal)` | Check against the allowlist. Covers create / update / delete, moves and stock_ops; returns preview or errors. |
| `catalog.applyProposal(proposal, { confirmed: true, confirmedStockWrites? })` | Write, only after explicit confirmation. `stock_ops` also need `confirmedStockWrites: true`. |

### UI, settings and network

| Method | Role |
|--------|------|
| `ui.dockToHost()` | Open as a Metrika tab and close the floating window. |
| `ui.getThemeTokens()` | Host theme (`auto` / `light` / `dark` / `oled`), resolved id, locale and CSS tokens. |
| `ui.setTheme(id)` | Set the Metrika theme and sync all windows and MEP forms. |
| `ui.getLocale()` / `ui.setLocale()` | Host UI language: `ru` or `en`. |
| `ui.onHostSettings(handler)` | Subscribe to theme, locale and other host setting changes. |
| `settings.get(key)` / `settings.set(key, value)` | Key-value storage scoped to the processing id. |
| `ai.proxyFetch(url, init)` | Fetch through the main process (avoids CORS). Requires `net.fetch`. |

## Proposal allowlist

**Item fields allowed:** `name`, `sku`, `category`, `description`, `print_name`, `manufacturer`, `origin`, `supplier_sku`, `unit_symbol`, `min_stock`, `barcodes`, `custom_fields`, `sale_price`, `cost_price`.

**Category operations:** create and rename by name. These still require confirmation and the `categories_edit` right.

**Stock:** moves of quantity between locations. Optional `stock_ops` (`receive` / `adjust`) require a second confirmation flag (`confirmedStockWrites`).

**Photos:** read-only metadata on `getItem` (`photos`, `photo_count`, `has_photo`). Binary upload/delete stays in the Metrika UI.

**Not allowed:** arbitrary SQL.

## Legacy folder plugins

Directories with `plugin.json` and an optional `main.js` that receives `getDb` remain loadable for compatibility. New processings must ship as `.mep` and must not rely on `getDb`.

Metrika ships with no processings preinstalled. Operators add `.mep` packages per organization under **Settings → Additional processings**.
