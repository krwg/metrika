import type { KbArticle } from '../../knowledgeTypes';

/** English KB: warehouse (catalog/stock) and ops (supply/documents). */
export const KB_WAREHOUSE_OPS: KbArticle[] = [
  {
    id: 'catalog',
    thesis: 'Catalog',
    title: 'Product catalog',
    section: 'warehouse',
    roles: ['user', 'admin'],
    tip: 'When the scanner misses a line, check barcodes on the product card and Analytics → Data quality.',
    body: `The Catalog → Products page holds the organization item master. Here you open cards, print Code 128 labels, view balances by bin, project reserves, and the "Why is balance like this?" chain. Without a barcode on the card an operator on shift cannot tie a scan to the line.

## Where to open

Side menu: Catalog section, Products subsection. items_view shows the table; items_edit allows create, edit, bulk edit of selected rows, and CSV import (separate CSV import article). Export balances to PDF and Excel from the table toolbar when stock view rights allow.

## Product card

The form combines working and print name, SKU, primary and alternate barcodes, category from the tree, unit, minimum stock, cost and sale price, photo, serial and lot tracking flags, and package purchase mode. The balances-by-bin block shows on_hand, reserved, and available. Below: active project reserves, serials on hand (when S/N tracking is on), lots, and operational movement shortcuts.

## Search and views

The search field accepts prefixes: #code (barcode or code), @name, !category, =bin (stock at address), quantity comparisons (<10, >5), ~field=value for custom fields (empty: ~field!=, filled: ~field). A custom-field filter supports equals, contains, empty, and numeric compares. Named views save filters and sort so you return to one catalog slice without manual setup.

## Custom fields

Types: text, number, date, yes/no, list, formula. Formulas are set under System → Settings → Custom fields; on the card the field is read-only and recalculates on save and live. Example: round(cost_price * 1.2, 2). Empty values inherit from the category template when not filled manually.

## Stock and analytics links

The card does not post formal acts: receipt and issue use workstation procedures, warehouse acts, or PO receiving. From the card you can launch operational movement, open bin stocktake with prefilled address, or open Analytics → warehouse journal filtered to the product. Replenishment forecast appears in the usage block on the same form.`,
  },
  {
    id: 'deep-catalog',
    thesis: 'Categories',
    title: 'Categories and item templates',
    section: 'warehouse',
    roles: ['admin', 'user'],
    body: `The category tree defines catalog structure and default values for new products. A node may set table color, SKU prefix, and default fields: min, max, reorder point, brand, unit, serial and lot flags, package purchase, storage conditions, and custom fields.

## Where to open

Menu Catalog → Categories. Tree on the left, node card on the right. The Category field on a product card uses the same tree. Category edit is usually for administrators and users with directory access.

## Node template

When you create a product in a category, empty card fields fill from the node and parents up the tree. You can default unit to pcs, set minimum stock, enable serial tracking for a branch, or set price_basis to package purchase for uniform packs. Template changes do not overwrite filled fields on existing cards until you run a bulk action.

## Bulk apply

On the category card use Apply to empty fields (only unfilled fields on products in the branch) and Overwrite all (caution: overwrites all products in the category). Before overwrite, back up under System → Settings → Backups when changing units or price modes on a large branch.

## Delete and move

Node delete is blocked when products or child categories remain. Move items to a sibling node or clear the branch bottom-up first. Renaming a category does not break product links: the database stores id links, not path text.

## Search and ABC

On Products, prefix !category filters by node name. On Analytics → Analytics, category filter builds ABC by branch. Data quality highlights similar sibling node names as a procurement and reporting confusion risk.`,
  },
  {
    id: 'units-guide',
    thesis: 'Units of measure',
    title: 'Units of measure register',
    section: 'warehouse',
    roles: ['admin', 'user'],
    body: `Units of measure (symbols such as pcs, m, kg) live in a dedicated register. Each product card references one unit. All quantities in balances, reserves, purchases (except package purchase mode on PO), and projects use the card unit.

## Where to open

Catalog → Units. Table of symbols with short names. On create, Unit defaults from category or to pcs. CSV import looks up the symbol here; unknown symbols fall back to pcs (see CSV import article).

## Changing unit on a card

Changing unit on an existing card only changes labels in UI and reports. Historical ledger movements and document line quantities are not recalculated automatically. If you entered pack instead of pcs by mistake, fix deliberately: reconcile balances and acts, then use stocktake or surplus or write-off acts if needed.

## Package purchase link

In package purchase mode the card unit stays pcs: warehouse always counts pieces while the supplier order counts packages. Do not confuse the unit register with pieces per package on the card: the latter is for pricing and PO receiving, not replacing the unit of measure.

## Reports and replenishment

Replenishment and ABC use consumption in the card unit. When comparing two products with different units manually, normalize symbols yourself. Printed forms take unit name from the register at print time.

## Data entry practice

Keep a short symbol list without duplicates (avoid mixing pcs and pc). Create new symbols before bulk CSV import with a unit column. The operator workstation shows quantity with the symbol stored on the card.`,
  },
  {
    id: 'storage',
    thesis: 'Addresses and balances',
    title: 'Locations: addresses, balances, and ledger',
    section: 'warehouse',
    roles: ['user', 'admin'],
    warn: 'Stocktake will not accept fact below total reserve on a line in the bin.',
    body: `Warehouse → Locations shows the address hierarchy and balances only at bin level. Structure: warehouse, optional sub-warehouse, bin. List and map show fill level, zones, and let you drag balances between bins with inventory and access to both addresses.

## Three balance numbers

On a bin and product card: on_hand (physical count in books), reserved (held by active projects), available (free to issue or move: on_hand minus reserved). Issue and transfer check available, not on_hand alone.

## Ledger (movement journal)

Every balance change writes a ledger row: in, out, move, sometimes reserve or release for reserve audit. Rows carry reason, source, comment, and document_ref when a formal document exists. Operational receipt or issue in the workstation is faster than an act but may not get a print series number when not linked to a document.

## Inventory integrity

Bin balance table should match the sum of non-canceled ledger movements. Analytics → Data quality and admin diagnostics show drift. Rebuild balances from ledger is available after backup. reserve and release events do not change on_hand; they change reserved and available only.

## Location scope

On the user card, allowed addresses narrow visible warehouses and bins. Empty list means all addresses. Transfer needs rights on both source and destination. A narrow-scope operator does not see foreign bins in the workstation.

## Map and capacity

On the bin map you can set capacity and zone. This guides placement; capacity overflow may block receipt in operational modes, and fill overview appears on the admin home when configured.`,
  },
  {
    id: 'deep-stock',
    thesis: 'Reserves',
    title: 'Warehouse reserve register',
    section: 'warehouse',
    roles: ['user', 'admin'],
    procedureId: 'reserves',
    tip: 'Search "reserves" globally or open Warehouse → Reserves.',
    body: `Project and work-order reserves live in a separate register, not only as a column on the product card. On reserve, on_hand is unchanged: available becomes on_hand minus reserved. Kit issue or reserve release clears register rows.

## Where to open

Warehouse → Reserves or Reserves in procedure search. Table of active holds: project, product, bin, quantity, due, status. The product card reserve block shows a short list for the line.

## Project status and reserve

Holds remain while the work order is reserved, picking, picked, or assembly. After component issue or project completion reserve clears. Ledger may get reserve or release events for audit, but on_hand is unchanged.

## Diagnostics

Analytics → Data quality and service diagnostics catch stale reserves (inactive project) and reserved greater than on_hand in a bin. Such rows block issue and stocktake: release reserve or finish the project before fixing balance.

## Handheld picking and kitting

After reserve, the project Kitting tab shows a route: which bin to pick each BOM line. Warehouse → Handheld picking confirms scans for the work order. Partial picking does not clear reserve automatically until project status changes.

## Rights

projects and inventory are needed to reserve from stock. An operator without project access only sees reserve as lower available on issue.`,
  },
  {
    id: 'inventory-modes',
    thesis: 'Count modes',
    title: 'Bin stocktake and quick inventory',
    section: 'warehouse',
    roles: ['user', 'admin', 'operator'],
    body: `Metrika offers two fact-count workflows. Both create a stocktake document in Operations → document journal after accept, but differ in when you pick the address and whether the operator workstation exposes quick inventory.

## Bin stocktake (by address)

Warehouse → Revision, Bin stocktake tab, or Stocktake procedure in the workstation. Flow: select bin, open the act, scan fact (each rescan of the same line adds +1), accept. After the act opens the scanner is in stocktake mode. Suited to address storage and daily operator work on the floor.

## Quick inventory

Same Warehouse → Revision page, Quick inventory tab (also Quick stocktake tile on user home). Flow: scans into a basket without address, then assign bin and accept. Use when goods sit in receiving and bins are not labeled yet. The full-screen operator workstation hides this tab: operators work by address only.

## Shared limits

Cannot accept fact below reserve on a line: if a project holds 5 pcs and fact is 3, accept stops. Closing the act without Accept leaves books unchanged. Serial-tracked products prompt for S/N on surplus and shortage at accept (see Serial numbers and lots). Requires inventory and post_revision.

## After accept

The stocktake document gets a series number, enters the document journal, movements show under Analytics → warehouse journal. Canceling a posted stocktake follows cancel_stock like other acts.

## When to use which

Bin stocktake: regular rack count, operator shift, single-address control from Locations → bin contents → Start stocktake. Quick inventory: first putaway after receiving, pallet breakdown, before bin labels exist.`,
  },
  {
    id: 'scanner',
    thesis: 'Scanner',
    title: 'Barcode scanner',
    section: 'warehouse',
    roles: ['operator', 'user', 'admin'],
    warn: 'Without Metrika window focus some keyboard-emulation scanners will not deliver codes to the active procedure.',
    body: `The scanner connects on a COM port. Port and baud are set by an administrator under System → Settings → Scanner. On success the console or action journal shows connection to COMx. Scans send the read code to the active mode: receipt, stocktake, handheld picking, lookup.

## Working rule

Pick the operation or open the target page first, then scan. In product + bin mode Metrika distinguishes item codes from address codes (bins may have barcodes). A repeat scan in an open stocktake adds +1 to fact for the line. Unknown code: check Catalog → Products and barcodes on the card.

## Port setup

After changing COM or speed, reconnect the cable and keep the Metrika window focused. The Windows driver must expose the port without conflict. If the port is busy, change the number in Device Manager or close the other client.

## Operator workstation

On shift the operator does not open settings: the administrator checks the scanner beforehand. The workstation header search accepts typing and scans. Stocktake needs a bin chosen and the act open.

## Typical failures

Scanner silent: cable, power, wrong port, no window focus. Scan works in Notepad but not Metrika: another app steals focus or prefix or suffix strips the code. Code finds no product: duplicate barcode in Data quality, CSV typo, trailing spaces.

## Session security

Scan does not bypass ACL: without inventory or when the bin is outside location scope, the operation fails on rights or address even with a valid code.`,
  },
  {
    id: 'labels',
    thesis: 'Labels and printing',
    title: 'Labels and document PDF',
    section: 'warehouse',
    roles: ['user', 'admin', 'operator'],
    body: `Label and document PDF printing uses the Windows system printer and organization templates. Product labels print from the card; an operator can print the last found product label from the workstation after Lookup.

## Product labels

Catalog → Products → card → Code 128 print. The label shows barcode and, per settings, name or SKU. Density and field layout are set by an administrator under System → Settings (print and templates). Canceling print in notifications does not create a stock movement.

## Serial numbers

For S/N tracked products, Serial numbers on hand lets you print one serial label or a batch of all S/N on hand (barcode or QR for the serial plus product name). This speeds labeling after PO receiving.

## Document PDF

Acts, purchase orders, stocktakes, and work orders print to PDF with details from Company. Print PDF on the document card in Operations → document journal. Saving to file instead of printer depends on the Windows dialog.

## Templates

System → Templates sets layouts when the organization uses the form designer. Standard acts use built-in forms with company details.

## Floor practice

Apply bin labels separately from product labels: address codes speed product + bin receipt and stocktake. After changing a barcode on the card, reprint the label or the old code may point to another line or nowhere.`,
  },
  {
    id: 'packs',
    thesis: 'Package purchase',
    title: 'Package purchase mode',
    section: 'warehouse',
    roles: ['user', 'admin'],
    tip: 'For uniform goods in cartons one card in package purchase mode is usually enough.',
    body: `Package purchase mode (price_basis = package) keeps stock on one product card without a separate SKU for the carton.

## Card setup

Catalog → Products: type Product, unit pcs, price mode Package purchase, Pieces per package (for example 150). Cost and sale price are per package. A category template may enable this mode for a whole branch.

## Warehouse accounting

Balances, issue, reserve, and project lines are always in pieces. Analytics unit cost equals package price divided by pieces per package. ABC and replenishment count pieces, not cartons.

## Purchasing (PO)

Operations → Purchases: line quantity is package count, price is per package. On receive the Pkg→pcs toggle (on by default) posts packages × pieces per package. When a shipment has a different count per box, enter fact on receive; package price need not change.

## When not to use

Separate pack, set, or kit cards are for assortments or selling a bundle as its own barcode line. Package purchase is for one SKU in small-unit retail packaging.

## Input mistakes

If you forgot the mode and entered a PO in pieces at box price, cost and balances drift. Fix by reversing receive when possible or corrective acts agreed with accounting and warehouse lead. Before seasonal buys reconcile pieces per package on the card with carton labeling.`,
  },
  {
    id: 'serial-lots',
    thesis: 'Serials and lots',
    title: 'Serial numbers and lots',
    section: 'warehouse',
    roles: ['user', 'admin', 'operator'],
    body: `Serial (S/N) and lot tracking is enabled on the product card or inherited from the category template. Flags track_serials and track_lots control whether specific numbers are required on receipt, issue, transfer, and stocktake.

## Where to configure

Catalog → Products → card → Lots and Serial numbers blocks. Turn flags on before first movements when you want end-to-end tracking. Already posted quantities are not back-filled with serials automatically.

## Serials on balance

Serials land on balance from PO receiving, operational receipt with S/N entry, and stocktake surplus. On the card, Serial numbers on hand lists up to 40 rows with print label per number.

## Issue and transfer

On movement dialogs for serial products quantity equals the count of S/N entered (one per line). On issue you can pick serials from on-hand list. Required serial mode fails receipt or issue without serials.

## Lots

Lots support expiry and split accounting for one SKU. On PO receive the lot field may be mandatory when track_lots is on. Stocktake shows lot or S/N markers beside lines.

## Stocktake with serials

On surplus Metrika asks for serials for the added quantity; on shortage you can specify which S/N were removed. This ties the physical count to the serial register and shelf labels.`,
  },
  {
    id: 'csv-import',
    thesis: 'CSV import',
    title: 'Import products from CSV',
    section: 'warehouse',
    roles: ['user', 'admin'],
    body: `Bulk item creation runs from Catalog → Products with Import CSV. Requires items_edit. Import adds only new lines: matching barcodes are skipped without overwrite.

## File format

CSV with a header row. UTF-8 encoding. Comma or semicolon delimiter (Papa parser). Russian or English headers normalize: Barcode, Name, SKU, Category, Minimum, Quantity, Bin, Description, Price, Cost price, Unit, and synonyms (see preview hint).

## Required fields

Name column (or Product, name) is required. Barcode is recommended: without it the line is created but the scanner will not find it. When quantity and location_barcode are set, successful create also posts opening balance and an in movement with reason INITIAL_INVENTORY; the bin must exist by its barcode.

## Limits and preview

One import processes at most 5000 rows; excess tail is dropped with a warning. Preview shows first rows, parse errors, and counters. Import new products runs only after review.

## Categories and units

Unknown category is created automatically with a palette color. Unit symbol is resolved in Catalog → Units; otherwise pcs is used. Duplicate barcode in items or item_barcodes increments skipped count.

## Row errors

Row errors return as a list (for example bin not found). Fix the file and re-import skipped rows. Existing cards with the same barcode are not updated: edit via card or table bulk edit.`,
  },
  {
    id: 'supply',
    thesis: 'Replenishment',
    title: 'Stock replenishment',
    section: 'ops',
    roles: ['user', 'admin'],
    body: `Warehouse → Replenishment builds order suggestions from usage, supplier lead time, safety stock, current reserves, and open PO quantities already on order. The forecast column shows lead plus safety horizon; Only to order hides lines with enough coverage.

## Data sources

Accuracy depends on card minimums, ledger usage history, and filled supplier lead times. Empty history yields empty or inflated plans. Before the first season load opening balances and run several weeks of regular issue.

## Product card

Forecast block: average daily usage, coverage days, estimated stockout date, sparkline. From there you can push a line to a new or existing purchase order.

## Rights

Replenishment and purchases access via ACL (purchases, replenishment sections). Without purchase rights you can only view the plan. Location scope does not cut replenishment by SKU but affects balance visibility in related reports.

## Smart parameters

Card and supplier settings hold MOQ, pack multiple, lead time, and safety stock. All with usage on the replenishment page clears Only to order and shows the full consumed catalog for manual pick.

## ABC link

ABC class from Analytics → Analytics helps prioritize which plan lines to order first. A items with short coverage enter PO before C items with rare demand.`,
  },
  {
    id: 'purchases',
    thesis: 'Purchasing',
    title: 'Purchase orders (PO)',
    section: 'ops',
    roles: ['user', 'admin'],
    procedureId: 'purchases',
    body: `Purchase order lifecycle: draft, ordered, partially received, received, canceled. Operations → Purchases holds the list and PO card with lines, prices, supplier, and receive status.

## Warehouse receiving

Partial receive posts receipt with document_ref of the PO number. Warehouse quantity is in pieces; for package purchase use Pkg→pcs on the receive line. Serial and lot products require S/N and lot on receive or the line will not post.

## Rights

Requires purchases, inventory, post_po_receive. Receive reversal is possible with rights and enough balance for reverse movement. Supplier card stores contacts and linked price lines.

## Replenishment link

From Warehouse → Replenishment selected lines move to a new PO with prefilled quantity. Conversely, an open PO reduces already ordered in replenishment math only after status ordered.

## Journal and print

PO appears in Operations → document journal with series from System → Settings → Document numbering. PDF print uses Company details.

## Typical errors

Receive without bin when policy requires address: set bin in receive settings or on the line. Wrong package vs piece price in package mode breaks cost: check card price_basis. Open PO draft does not reserve stock: ordered quantity counts in replenishment only after ordered status.`,
  },
  {
    id: 'projects',
    thesis: 'Assembly and picking',
    title: 'Assembly projects (work orders)',
    section: 'ops',
    roles: ['user', 'admin'],
    procedureId: 'projects',
    body: `A work order (assembly project) moves through draft, BOM, reserve, picking, issue, and completion. Operations → Projects holds the list and card with Specification and Picking tabs.

## Reserve

Reserve holds components on stock and lowers available without changing on_hand. Active reserves show under Warehouse → Reserves and on product cards. Without reserve the Picking tab is empty.

## Picking

On Picking the route shows which bin to take each BOM line from. Scan confirmation is available in Warehouse → Handheld picking (Handheld picking article). picking and picked statuses record progress.

## Issue and completion

After assembly, component issue reduces on_hand and clears reserve. Finished goods may post on a separate line or via a kitting act per organization rules. A completed project no longer holds reserve.

## Rights

projects; inventory for warehouse steps. Operators join via handheld picking when granted access. A draft without BOM does not reserve stock: fill specification and save the project card first.

## Document link

The work order gets a series number, enters the document journal, and component movements appear in the warehouse journal with document link. When canceling an open project, release reserve before deleting BOM lines or available stays blocked on bins.`,
    steps: ['Create project, fill components and quantity.', 'Reserve.', 'Pick on handheld or manually.', 'Issue and complete.'],
  },
  {
    id: 'documents',
    thesis: 'Document journal',
    title: 'Document journal',
    section: 'ops',
    roles: ['user', 'admin'],
    procedureId: 'documents',
    body: `Operations → document journal collects formal numbered documents: purchase orders, stocktakes, work orders, warehouse acts (write-off, surplus, regrade, dismantling, kitting), and other rows with document_ref in ledger.

## Document card

Status (draft, posted, canceled), author, basis, lines, linked follow-ons. PDF print and, with rights, cancel posting start here. Status labels are configured under Document numbering.

## Print and cancel

Print outputs PDF with organization details. Cancel posting on a posted act reverses ledger rows (needs cancel_stock), blocked when follow-ons live or balance is short for reversal. On cascade Metrika asks to cancel children first.

## Difference from undo

Undo last movement rolls back only the latest operational ledger row, not an arbitrary act from the journal. On shift, formal mistakes need a user with cancel rights.

## Warehouse journal link

Every posting writes rows to Analytics → warehouse journal with the same document_ref. Filter by document number in movement history mirrors the journal card for balance analysis.

## Numbering

Prefixes WOFF, SURP, RGRD, DISA, PO, stocktake, and work orders use separate series. Counter reset does not rewrite issued numbers. Search the journal by document number or post date: drafts without ledger movement do not appear in the warehouse journal.`,
  },
  {
    id: 'deep-docs',
    thesis: 'Warehouse journal',
    title: 'Warehouse journal: movement history',
    section: 'ops',
    roles: ['admin', 'user'],
    body: `Analytics → warehouse journal (subtitle Balance movements) answers why a balance looks the way it does. Line-level ledger: receipt, issue, transfer, adjustment, reserve, release. This is not the document journal and not the application action journal.

## What it shows

Each row: product, bin, movement type, quantity, source, comment, document link when present. Rows with source System and heal comments often come from Analytics → Data quality after rebuild from ledger.

## Filters

By product, bin, movement type, period, text. From the product card, Why is balance like this? opens the same journal filtered to the line. For formal acts also use Operations → document journal for status, print, and cancel posting.

## Product journal

Narrow slice for one SKU without extra columns. Useful when disputing a single line after stocktake or receiving.

## Action journal

Debug and control → action journal records sign-in, notifications, errors, settings changes. Stock quantities are not written there. Administrators separate user action from balance change.

## Investigation practice

Chain: available dropped but on_hand unchanged, search reserve in the warehouse journal. on_hand dropped without a document, operational issue or receive reversal. Variance with physical count, compare last stocktake and movements after it.`,
  },
  {
    id: 'tsd-guide',
    thesis: 'Handheld picking',
    title: 'Handheld picking terminal',
    section: 'ops',
    roles: ['user', 'admin', 'operator'],
    body: `Warehouse → Handheld picking supports work-order picking without a mouse: large buttons, BOM line scans, quantity progress. The list shows only projects in reserved, picking, picked, or assembly with a non-empty BOM.

## Start a job

Pick a work order from the list. A component table opens: required, scanned, bin. A product scan increments the line when the code matches a BOM component. Wrong scan shows an error without changing balances.

## Finish picking

The finish button asks for confirmation. When scans are short of required you may confirm partial picking deliberately. Project status moves to picked; further issue follows organization process on the project card.

## Queue and offline

The outbox panel shows deferred operations when database link is temporarily down (where that feature exists). Sync sends the queue. After flush refresh the order list.

## Rights and scope

Page and project access per ACL. Route bins must fall in user location scope. An operator with handheld rights works like a clerk but without side menu when logged in as operator.

## Reserve link

Without prior reserve handheld picking has nothing to pick: Operations → Projects → reserve first. Reserves hold available, so parallel issue from another window on the same bins hits insufficient free stock.`,
  },
  {
    id: 'abc-analytics',
    thesis: 'ABC analytics',
    title: 'ABC and movement analytics',
    section: 'ops',
    roles: ['user', 'admin'],
    body: `Analytics → Analytics combines ABC, ABC/XYZ, inventory value, and movement analytics tabs. It prioritizes purchasing and turnover control; it does not replace the Replenishment table.

## ABC tab

Classes A, B, C by share of issue or revenue for the chosen period (last N days or date range). Category filter narrows to a catalog branch. Row click opens the product card. Use with Warehouse → Replenishment to order A lines with low coverage first.

## ABC/XYZ

Adds demand stability (X/Y/Z). Helps separate stable C SKUs from volatile A SKUs with spikes. Saved reports (when enabled) store filter snapshots.

## Inventory value

The value tab estimates stock at cost, highlights lines missing cost. MOQ and purchases do not auto-fix missing cost: set cost_price on the card or on PO receive.

## Movements

Period summary of issue and receipt grouped by product, category, or movement type. Cross-check with warehouse journal for anomalies (single large out without document).

## Rights

Usually available to user and administrator with analytics section. Operators without analytics do not see the page. Export and saved reports depend on workspace settings. Empty ABC class: widen period or confirm issue movements in ledger for the interval.`,
  },
];
