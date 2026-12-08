import type { KbArticle } from '../../knowledgeTypes';

/** English KB: administration and FAQ. */
export const KB_ADMIN_FAQ: KbArticle[] = [
  {
    id: 'admin-users',
    thesis: 'Users and ACL',
    title: 'Organizations, users, and rights',
    section: 'admin',
    roles: ['admin'],
    body: `
## Purpose of this area

This area controls access to warehouses, directories, and document posting. Organization is chosen at sign-in: one installation may host several organizations, each with its own operational database and users.

Role sets the ceiling: administrator sees debug, backups, and users; the operator role is limited to fast scanning; the user role works from granted flags. A disabled user cannot sign in, but journal history for that login remains.

## User card

The card holds login, password, role, and active flag. For the user role, mark section checkboxes: products, purchases, projects, documents, analytics. Grant post_* separately for act posting: write-off, surplus, stocktake, PO receive, transfer, cancel stock operations.

Location scope lists warehouses and bins the account can see balances for. Empty list means all addresses. Transfer needs rights on both source and destination.

## Groups and profiles

Permission groups clone the same flag set for clerks, buyers, and accounting. After group change, check active sessions: new limits apply at next sign-in.

Do not disable the only active administrator. Lost administrator password is recovered via backup or installation service account, not ACL bypass in the UI.

## After changes

Ask the user to sign in again and run a typical path: view balances, post a transfer, print a label. "Insufficient rights" almost always means a missing post_* flag or section.

Sign-in and sign-out with login appear in the action journal (Debug and control). User card edits appear there with action codes. Stock movements stay in the warehouse journal (Analytics) as Receipt, Issue, Move, Adjustment, Reserve, Release.

## Related topics

Operator roles and user home are in Start. For the rights matrix see FAQ Insufficient rights. The action journal does not replace balance control: when misuse is suspected, compare warehouse journal and product card.
`,
  },
  {
    id: 'admin-backup',
    thesis: 'Backups',
    title: 'Backup and restore',
    section: 'admin',
    roles: ['admin'],
    warn: 'Restore without a fresh copy makes rollback harder. Export before rebuilding balances from ledger.',
    body: `
## Why backups matter

A backup captures organization database state: products, balances, movement journal, documents, users. Use it before Metrika updates, bulk directory edits, disk failure recovery, and before Rebuild balances from ledger in diagnostics.

Manual export writes a file on administrator request. Auto backups run separately: on sign-in, sign-out, on a timer, and on application exit. File list and folder appear in backup settings.

## Manual export and import

Database export saves a full snapshot. Organization export dumps one organization when several exist on the install. Before import confirm the correct file and that nobody works in the same database concurrently.

Import replaces the current database. Metrika creates a safety copy before replace, but keep an external copy on another medium. After restore verify sign-in, control SKU balances, and latest warehouse journal rows.

## Diagnostics after backup

The same area offers SQLite diagnostics: integrity, foreign keys, negative balances, drift between inventory snapshot and ledger sum. The report shows whether rebuild or heal from Data quality center is needed.

Diagnostics do not change data. Fixes use Data quality center or formal acts. backup.create and db.diagnose appear in the action journal, not the warehouse journal.

## Journals

Backup create and restore write to the action journal with backup.* codes. These are admin events. Receipt and issue after restore still belong in the warehouse journal filtered by date and product.

Missing movements after import usually mean wrong organization file or old timestamp. Match backup file time with journal period.

## Floor practice

Agree frequency: daily manual export to network share on critical sites plus scheduled auto backups. Keep at least three generations. Before annual inventory create a named backup before stocktake.
`,
  },
  {
    id: 'admin-quality',
    thesis: 'Quality and ABC',
    title: 'Data quality and ABC',
    section: 'admin',
    roles: ['admin'],
    body: `
## Two tools

Data quality in the analytics menu collects directory and balance checks. ABC describes turnover and SKU coverage: which lines drive issue and which have been idle. That is planning, not error repair.

Do not mix reports: ABC does not fix barcodes or clear reserves. Data quality center does not replace purchasing: it shows where data blocks act posting or label print.

## Typical quality checks

Duplicate barcodes, empty required fields, similar categories, balances without bin, stale reserves, expired lots. Drift between shelf quantity (inventory) and ledger sum is highlighted separately.

Each issue expands to a product list with jump to card. Fix in directories or warehouse acts, not by editing the report row.

## ABC and warehouse work

A/B/C classes prioritize walk paths, stocktake frequency, and minimum stock policy. A lines get more bin and barcode checks at receiving.

ABC reads movement history from the warehouse journal. Aligned journal but empty ABC: check report period and organization filter.

## Warehouse journal vs action journal

Ledger heal from Data quality center creates warehouse journal rows type Adjustment and source System when books change. Running diagnostics or heal logs to the action journal (db.healLedgerDrift).

Investigations open warehouse journal by movement type. Sessions, notifications, and settings use action journal filtered by user and action code.

## Routine

Weekly quality summary before planning meetings. Zero issue count does not cancel spot checks on A SKUs. After bulk catalog import run barcode checks before first receiving.
`,
  },
  {
    id: 'admin-settings',
    thesis: 'Settings',
    title: 'Application settings',
    section: 'admin',
    roles: ['admin'],
    body: `
## Settings layout

Settings are grouped: interface, print and labels, COM scanner, backup, document series, automation, integrations, additional processings. Most values live in the organization database and apply to all users after save.

Access needs settings right. Administrator edits all; user without the flag sees only workspace screens.

**Additional processings** installs external \`.mep\` packages into the current organization store. Details are in “Additional processings (.mep)”. Metrika ships with no processings preinstalled.

## Scanner and print

COM port and reader parameters define where barcode text arrives. After port change re-enter scan mode and check window focus. Label templates and list density affect handheld picking and desktop print.

Print cancel or printer warnings go to the notification center. Text duplicates in the action journal as ui.print or ui.warn.

## Window and session behavior

Close window to tray keeps the process in the background. See the tray article. Language and theme apply immediately; some UI strings reload without restarting Metrika.

Critical changes (auto backup interval, retention limit) log as settings.set in the action journal. They are not stock movements.

## Change control

Before seasonal label template changes agree test print with warehouse staff. Track who changed what via action journal filter type settings.

Settings that reset: check restore from old backup or two Metrika instances on one database file.

## Related articles

Backup schedule, theme and language, document series, and additional processings have separate admin articles. Receiving and stocktake procedures do not need settings but depend on a correct scanner port.
`,
  },
  {
    id: 'admin-processings',
    thesis: 'Processings .mep',
    title: 'Additional processings (.mep)',
    section: 'admin',
    roles: ['admin'],
    tip: 'Metrika ships with no processings preinstalled. A package appears in the sidebar only after you install it for this organization.',
    body: `
## What it is

An external processing is a single \`.mep\` file: its own HTML form and a narrow warehouse bridge from the host. The form does not get raw SQL and cannot mutate the database directly. Installing a processing does not change Metrika’s executables.

Typical flow: an administrator installs the package for the organization; an operator opens the form from the sidebar (tab or separate window). Theme and language follow Metrika settings.

## Install and remove

Path: **Settings → Additional processings → Add from file…**. Choose a \`.mep\` file (or a compatible ZIP with \`plugin.json\`). The package unpacks into the current organization’s processing store.

Double-clicking a \`.mep\` in Explorer also starts install in Metrika when the file association is registered. If no session is open yet, install continues after you enter the organization.

Remove deletes the package from the organization store. Form data kept only in that processing’s settings keys usually goes with it — take a DB backup before swapping versions if you need a rollback.

## Catalog writes

When a processing proposes item, category, or stock changes, Metrika follows one path: validate the proposal → explicit operator confirmation → apply. There are no silent catalog writes. Allowed fields are the host allowlist; arbitrary SQL is refused. Binary item photos are still uploaded only in the Metrika UI; a processing may see metadata only.

## README and updates

If the processing manifest declares \`repository\` (GitHub), the processings list offers:

- **README** — default-branch text (Russian or English from Metrika locale);
- **Check** — compare the installed version to the latest release that ships a \`.mep\` asset;
- **Download** — replace the package in the organization store the same way as a manual install.

There is no silent auto-update: the administrator chooses.

## Navigation

The **Additional processings** sidebar group appears once at least one processing is installed. Entries open the form as a workspace tab; the form toolbar can detach a separate window.

## Related articles

Install rights and settings layout are covered in “Application settings”. Back up before bulk processing changes — see the backup article.
`,
  },
  {
    id: 'doc-series',
    thesis: 'Numbering',
    title: 'Document number series',
    section: 'admin',
    roles: ['admin'],
    tip: 'Counter reset affects only the next number; issued numbers are not rewritten.',
    body: `
## What a series is

Each warehouse or purchase document type uses its own series: prefix, numeric length, optional period (year or month) in the number. Series keeps document_ref unique in the document journal and on printed forms.

Numbers issue at posting or draft save per type rules. Users do not edit numbers manually in the standard path so print and warehouse journal stay aligned.

## UI setup

In settings open the series subsection. Each type shows current counter and next number preview. Save applies immediately; two identical prefixes for different types are allowed when full prefixes differ.

Document status labels are configured nearby but do not affect numbering. Label change does not alter document_ref on posted acts.

## Counter reset

Reset clears only the internal series counter. Posted documents keep old numbers. The next act gets a number from range start or one per preview.

Reset asks confirmation because two acts in one period may look similar when archive already holds numbers. Before year-start reset export the document journal.

## Warehouse journal link

Posted act creates warehouse journal rows Receipt, Issue, Move, Adjustment, Reserve, or Release with document_ref. Act cancel sets status canceled and reverses movements but keeps the number in history.

Action journal records series settings change (settings.set), not movements. Find document numbers in document journal and warehouse journal.

## Practical tips

Use different prefixes per branch even on one database. Do not mix PO series with write-off acts: document type defines the rule.
`,
  },
  {
    id: 'audit-log',
    thesis: 'Action journal',
    title: 'Action journal (debug and control)',
    section: 'admin',
    roles: ['admin', 'user'],
    body: `
## Two journals: do not mix them

The warehouse journal under Analytics records balance changes only. Row types: Receipt, Issue, Move, Adjustment, Reserve, Release. Each row ties to product, bin, quantity, and often a document.

The action journal under Debug and control records application and account activity: sign-in and sign-out with login, UI notification mirror, settings changes, directory edits, backups, errors, and warnings. Receipt, issue, and transfer are not written here.

## What enters the action journal

Sessions session.open and session.close with user name. Notifications ui.notify with the same text as the bell. Errors ui.error, app.error, and warnings. Product, category, bin, supplier, counterparty edits. User and group creation, backup.create, db.diagnose.

Row click opens the event card and field diff on the Fields tab. Useful to see a setting value before save.

## Journal filters

Filters by date range, user, event type (session, notifications, errors, settings, directories, admin), and action code dropdown. Text search covers comment, object, and login.

Theme change: type settings and code settings.set. Failed sign-in: filter sessions by user and date. Balance movements belong only in the warehouse journal.

## Incident investigation

Typical chain: user reports missing stock. First warehouse journal by product and Issue or Move. Suspected settings tampering: action journal for settings.* and catalog. Bell-only message is stored as ui.notify.

Formal acts from the document journal duplicate movements in the warehouse journal but not line by line in the action journal.

## Limits

The action journal is not accounting archive and shows no balance as-of date. KPI movements aggregate from the warehouse journal. Retention follows database policy; export before purge.
`,
  },
  {
    id: 'console',
    thesis: 'Console',
    title: 'Command console',
    section: 'admin',
    roles: ['admin'],
    body: `
## Purpose

The console provides text commands for quick queries and admin operations without walking every screen. Available with console right, mainly for administrators and advanced clerks in training.

help prints syntax. Some commands open UI pages, others read balances and history. Formal acts with print still post through the document journal.

## Security and rights

The console does not bypass ACL: without inventory or post_transfer the operation returns denied. Dangerous database rebuild commands need administrator and log to the action journal.

Avoid giving console to POS operators unless required. A wrong command can mass-edit directories, harder to undo than one bad scan.

## Typical scenarios

Jump to warehouse journal, find product by barcode, open hotkey help. After a version update on shift the administrator runs help and a test balance query.

Undo last movement through the journal UI is safer than console experiments: it creates a clear Receipt or Issue pair in the warehouse journal.

## UI failures

When the console panel stops opening after a React error, reload the window from the crash screen or menu. Tray process can stay running. Syntax error in dev build (Vite) also needs reload after code fix.

Console application error text lands in ui.error in the action journal. Posting errors belong in form messages and the warehouse journal.

## Boundaries

The console does not print legally significant forms outside standard print flow. Do not use it as the only command archive: govern admin actions via the action journal.
`,
  },
  {
    id: 'tray-close',
    thesis: 'System tray',
    title: 'Minimize to tray and exit',
    section: 'admin',
    roles: ['admin', 'user'],
    body: `
## Default behavior

Closing the main window usually minimizes Metrika to the notification area instead of exiting. That keeps scanner session, background auto backups, and avoids breaking a long receiving job.

Relaunch from the shortcut raises the running process. For full exit use Exit on the tray icon menu.

## Configuration

Interface settings can disable close hides in tray. Then the close button ends the process like explicit exit. Common on shared terminals where users forget to end shift.

Changing this setting logs to the action journal. Balances are unaffected.

## Auto backups and tray

Exit may trigger database auto backup. Hiding in tray is not exit, so on-close trigger does not run. Schedule auto backups by hour interval, not only on close discipline.

Long shift with Metrika in tray is normal with handheld picking. Administrator still sees active sessions in sign-in journal.

## Blank or blue screen

When the window is blank but tray icon is alive, open from tray and use Reload window on the crash screen. Full tray exit only when the process hangs.

See FAQ Empty or blue interface window.

## End of shift

Clerk posts open documents, signs out (session.close in action journal), and exits Metrika via tray when needed. That runs exit backups and avoids orphaned sessions.
`,
  },
  {
    id: 'company-profile',
    thesis: 'Company',
    title: 'Company profile and related registers',
    section: 'admin',
    roles: ['admin', 'user'],
    body: `
## Why fill legal details

The company card supplies name, tax ID, address, and bank details to PDF acts, labels, and cover sheets. Empty print fields usually mean missing register data, not a template bug.

Organizations on the install are chosen at sign-in. Administrator maintains the list; users do not switch legal entity without signing in again.

## Related ERP registers

Employees, counterparties, contracts, fixed assets, and extended company blocks widen the corporate contour. Warehouse cycle (receiving, issue, stocktake) runs when products, bins, and rights exist even if some company registers are still empty.

Electronic document exchange and account portal support document exchange but do not block manual act posting in the document journal.

## Access

Organization edit needs org_edit or administrator role. Print forms need documents and items_view. Counterparty edit logs counterparty.update in the action journal.

Stock movements by counterparty still appear in the warehouse journal by document, not in the action journal.

## Data consistency

Before bulk print after legal address change update templates and test one act. Old PDFs in Downloads are not regenerated automatically.

Find duplicate counterparties in Data quality center, not the action journal.

## Rollout practice

At project start fill minimum: organization, one warehouse, suppliers from active POs. Add other company registers as accounting and EDI connect.
`,
  },
  {
    id: 'quality-center',
    thesis: 'Data quality center',
    title: 'Data quality center',
    section: 'admin',
    roles: ['admin'],
    body: `
## Screen purpose

Data quality center combines directory, balance, reserve, lot checks, and inventory versus ledger drift. Entry shows an overall health score and factor list with score penalties.

This is administrator and warehouse lead workspace, not daily clerk screen. Fix on product and bin cards and via formal acts.

## Key checks

Duplicate barcodes and empty names. Negative and over-reserved balances. Stale project reserves. Expired and expiring lots. Ledger drift: shelf quantity differs from movement sum.

Each group opens a table with jump to product. Drift offers heal that creates correcting movements marked System.

## Heal and warehouse journal

Heal changes book balances and appears in the warehouse journal as Adjustment with source System. Comment usually cites quality heal.

Heal or rebuild start logs to the action journal (db.healLedgerDrift, db.rebuildInventory). Rebuild from journal is risky without fresh backup: export first, then run.

## ABC and analytics

ABC reads turnover from the warehouse journal. While drift exists, analytics per SKU may disagree with card balance. Work order: clear drift, then ABC and dashboard.

Expired lots are not auto-deleted: clerk writes off or moves per policy with an act.

## Maintenance routine

Weekly summary review. After Excel catalog import fix barcodes before receiving. Before annual stocktake clear stale reserves and save diagnostic export or screenshot.
`,
  },
  {
    id: 'backup-schedule',
    thesis: 'Backup schedule',
    title: 'Backup schedule and rotation',
    section: 'admin',
    roles: ['admin'],
    body: `
## Auto backup channels

Metrika may backup on user sign-in, sign-out, on a timer every N hours, and on full application exit. Channels complement each other; they do not replace manual export to external media.

Auto backup folder appears in backup settings. Open explorer and refresh file list from there.

## Interval and retention

Auto backup interval hours sets the background timer period. Keep auto backups limits rotation: old files delete past the cap. Minimum values guard against keeping a single file only.

Interval or limit change saves in settings and logs to the action journal. On active warehouse keep interval at 6 to 12 hours and retention at least 10 files.

## Manual run

Make auto backup now creates a file without waiting for the timer. Use before risky bulk catalog edit or server OS update.

backup.auto or backup.create appears in the action journal. Spot-check balances after backup, not only file creation.

## Tray interaction

When users only hide the window in tray, application exit trigger does not run; timer and sign-in or sign-out still do. Set interval so backups do not depend on closing discipline.

Overnight on a PC without shift, confirm the timer still writes or schedule manual export to server.

## Restore from auto backup

Pick file by time, match size and date to the incident. Import during downtime. After restore open warehouse journal on control SKUs and action journal for unauthorized settings.* before failure.
`,
  },
  {
    id: 'theme-locale',
    thesis: 'Theme and language',
    title: 'Theme, language, and notifications in audit',
    section: 'admin',
    roles: ['admin'],
    body: `
## Theme

Light and dark themes change UI palette without touching accounting data. Switch is immediate on most screens. List density and table font size are configured nearby for warehouse displays.

Theme stores in organization settings or profile per key. Limited users change only what policy allows.

## Interface language

Switching ru/en changes menu labels, hints, and system messages. Documents and user-entered product names are not auto-translated.

After language change test label print: templates may have bilingual fields set separately.

## Notifications and action journal

Bell messages duplicate in the action journal as ui.notify with the same text the user saw. Print and job cancel warnings use ui.warn or ui.print.

This mirror helps investigate flashes that disappeared. Theme change does not create stock movements: no Receipt or Issue in the warehouse journal.

## Save and audit

Each settings.set records key and new value in field diff. Filter action journal type settings for users reporting language reset.

Values that roll back alone: look for database restore or second Metrika instance on the same database file.

## Recommendations

Pin one language on shared terminals via administrator. Dark theme on night shift is acceptable when occupational health agrees on contrast.
`,
  },
  {
    id: 'faq-stock',
    thesis: 'FAQ: stock',
    title: 'Not enough available stock or all in reserve',
    section: 'faq',
    roles: ['admin', 'user', 'operator'],
    body: `
## How to read quantities

In a bin you have on_hand (booked physical), reserved (held for project or order), and available (free to issue). Shortage messages on posting almost always check available, not on_hand alone.

Product card and reserve register show which project holds the lock. The operator role shows fewer fields but the same error.

## Check first

Correct bin and lot. Scope not pointing at a neighbor warehouse. No transfer draft reserving quantity on another step.

For assembly project open reserve status: finish or release reserve when work is canceled. Release creates Release movement in the warehouse journal.

## Versus rights error

Insufficient rights does not show balance. When you see balance and refusal, look for post_* or inventory. Administrator cannot add stock without surplus act or receiving.

## Where to see trail

Successful moves: warehouse journal filtered by product: Receipt, Issue, Reserve, Release. Failed attempt may leave only ui.warn in action journal, no stock row.

Shortage notification duplicates in bell and action journal.

## Prevention

Keep minimums and ABC priorities current. Before large shipment reconcile project reserves and walk A bins.

When the same line often runs out despite on_hand, train shift on reserved versus available on a live project.

## Escalation note

When available is zero but on_hand looks fine, reserve almost always explains the gap. Posting an extra receipt without releasing reserve duplicates the problem. Fix reserve first, then reissue from the same bin and confirm a new Release or Issue row in the warehouse journal, not only a bell message.
`,
  },
  {
    id: 'faq-rights',
    thesis: 'FAQ: rights',
    title: 'Insufficient rights for operation',
    section: 'faq',
    roles: ['admin', 'user', 'operator'],
    body: `
## Error text

The UI disables the button or shows denied when the session lacks the PermKey. Administrator bypasses the matrix; operator role has a narrow page whitelist.

Denial is not a balance bug: usually unchecked post_transfer, post_revision, cancel_stock, or purchases section.

## Common operation-right pairs

Write-off posting: post_writeoff. Surplus: post_surplus. Stocktake: post_revision. PO receive: post_po_receive. Transfer: post_transfer. Cancel posted act: cancel_stock. Movement journal view: history_view.

Settings, backups, users need settings, backup, users. Action journal needs users or admin.

## Administrator actions

Open user card, enable flag, ask re-login. Check location scope: even with inventory you cannot transfer outside allowed bins.

Rights change logs user.update in action journal. Successful posting after fix appears in warehouse journal.

## Operator role

Operator cannot open settings, console, or much analytics. For broader access switch to user role with targeted flags, not administrator password sharing.

## Diagnostics

Match denial time with action journal for ui.error. Confirm organization at sign-in. Same login in two organizations confuses rights checks.

## After fix

Retest the same button after re-login. If denial persists, export a screenshot and the exact PermKey from the message so the administrator can map it to ACL without guessing from warehouse journal rows.
`,
  },
  {
    id: 'faq-scope',
    thesis: 'FAQ: warehouses',
    title: 'No access to this warehouse or bin',
    section: 'faq',
    roles: ['admin', 'user', 'operator'],
    body: `
## What scope is

For the user role you can limit visible storage addresses with location scope. Empty list means all warehouses. Non-empty hides other bins from balances, handheld picking, and some reports.

Administrator and operator do not use scope the same way as a branch clerk by default.

## Symptoms

Product exists in catalog but balances empty. Transfer cannot pick destination. Stocktake cannot see the aisle. Scanner finds product but issue form says no access.

Error appears before quantity check: inventory is present but bin is outside scope.

## Fix

Add warehouse or bin to user scope or clear the list for full access. Cross-warehouse transfer needs both ends in scope or full access.

Re-login after save. Scope change logs user.update.

## Journals

Successful moves in allowed bins appear in warehouse journal. Attempts to open blocked pages may give ui.warn in action journal without stock row.

## Access design

Split scope by physical warehouse, not product category. For cross-dock use a dedicated account with both warehouses in the list.

## Escalate to administrator

Save error screenshot with bin name and login. Administrator matches user card scope to handheld route. Urgent shipment workaround must not use shared admin password: widen scope or let dispatcher with full access post transfer. After fix confirm Move in warehouse journal, not settings change in action journal.

## Quick test

After scope change the user must sign out and in. Open the same bin in Locations and in the workstation: both should list the address. If only one screen sees it, the session still carries old scope until re-login.
`,
  },
  {
    id: 'faq-cancel',
    thesis: 'FAQ: cancel',
    title: 'Cancel a posted warehouse act',
    section: 'faq',
    roles: ['admin', 'user'],
    body: `
## Cancel vs rollback

Cancel act in document journal sets status canceled and reverses book movements. Undo last in warehouse journal rolls back only one latest movement without full document workflow.

For formal printed acts use cancel_stock, not undo last movement.

## Dependent documents

When follow-on acts left movements, Metrika may require cascade cancel or block the operation. Unwind from the end: child transfers and write-offs first.

Project-linked reserve: clear via project or Release, then cancel parent act.

## Journal visibility

Reversal creates opposite pairs in warehouse journal (for example Issue after canceling Receipt). document_ref keeps link to original number.

Cancel may show ui.notify. Settings and cancel rights are not posted as Receipt.

## Rights

Needs cancel_stock and document journal access. Operator role usually does not cancel posted acts.

## Practice

Export database before canceling a large act. After cancel reconcile bin balance and print copy for accounting.

## Print and external systems

When act already went to accounting, cancel in Metrika does not replace written reversal for counterparty. Reprint form with canceled status when template supports it. EDI is separate: warehouse journal cancel is mandatory even when paper pack is not out yet. Cancel notification in action journal; reversal pairs in warehouse journal by document_ref.

## Document status

Open the act card after cancel: status must read canceled while number stays in archive. Warehouse journal should show symmetric reversal rows tied to the same document_ref. If only ui.notify appears and no stock rows, cancel did not post; check cancel_stock and blocking follow-ons.
`,
  },
  {
    id: 'faq-transfer',
    thesis: 'FAQ: transfer',
    title: 'Transfer will not post',
    section: 'faq',
    roles: ['admin', 'user', 'operator'],
    body: `
## Checklist

Source and destination are different bins. Quantity greater than zero. Enough available at source after reserves. Both addresses in location scope. post_transfer and inventory present.

For lot tracking pick a valid lot with balance.

## Destination capacity

When capacity_qty is set, total on_hand after transfer must stay within limit. Error looks like posting denied, not low stock.

See capacity FAQ. Temporarily move to unlimited bin or raise capacity in address register.

## Reserves and projects

Cannot move quantity reserved for active project without releasing reserve or changing kitting. Check reserve register by SKU.

## Journal

Successful transfer shows Move in warehouse journal (often source minus and destination plus). Denied attempt stays as ui.warn in action journal only.

## Input mistakes

Swapped bin barcodes when scanning. Handheld picking step not refreshed after job change. Rescan after pause and check window focus.

## Call administrator

Repeated denial on different SKUs in same bin pair: check destination capacity and scope. Single SKU only: check reserves and lot. Administrator opens warehouse journal on both bins for 24h: Move chain should be symmetric. Bell error without Move row means no posting, not lost stock.

## Verify success

Filter warehouse journal by both bins and movement type Move within five minutes of the scan. Symmetric quantity on source and destination confirms posting. ui.warn alone means balances unchanged.
`,
  },
  {
    id: 'faq-scanner',
    thesis: 'FAQ: scanner',
    title: 'Scanner does not fill barcode',
    section: 'faq',
    roles: ['admin', 'user', 'operator'],
    body: `
## Hardware chain

Check USB-COM cable or keyboard emulation. Correct COM port in settings. Driver shows device in Windows Device Manager.

After port change save settings: event goes to action journal as scanner.ports or settings.set.

## Focus and mode

Scanner sends characters to the active field. Open receiving, issue, or handheld screen and click the input first. Dialog on top steals input.

Keyboard mode on some devices needs Enter suffix in firmware.

## Code scans but product missing

Barcode not in catalog or duplicated. Open Data quality center and fix card. Check scale prefix and leading zeros.

Successful product create logs item.create in action journal, not Receipt.

## Shift diagnostics

One PC fails: compare port settings with neighbor. All PCs fail: driver update or USB hub.

## Print after scan

Label print cancel gives ui.print in action journal. Stock movement appears only after act posts in warehouse journal.

## Swap terminal on shift

Connect scanner to spare PC, copy port from working profile, test scan in Notepad. Then open handheld picking and repeat. Old PC may leave tray process with wrong port. scanner.ports in action journal confirms administrator saved settings.

## Metrika focus

Confirm the Metrika window title is active, not another app. Keyboard wedge scanners type into whatever has focus; warehouse journal will stay empty until a procedure actually posts.
`,
  },
  {
    id: 'faq-notify-audit',
    thesis: 'FAQ: notifications',
    title: 'Where to find notification vs stock movement',
    section: 'faq',
    roles: ['admin', 'user'],
    body: `
## Two information channels

Bell and toasts show operation result live: saved, denied, print, theme change. Same text copies to action journal as notifications with ui.notify, ui.warn, or ui.print.

Balance change always appears in warehouse journal (Analytics) as Receipt, Issue, Move, Adjustment, Reserve, or Release. Sign-in and language change do not go there.

## Typical mix-ups

Settings saved does not mean product receipt. Rebuild balances finished shows Adjustment in warehouse journal and db.* in action journal with different meaning.

Act posting error often duplicates in notification and ui.error. Unposted act does not create Receipt.

## How to search

Action journal: date, user, type notifications or errors, action code, text search for bell phrase.

Warehouse journal: product, bin, movement type, document_ref. Sessions only in action journal, sign-in filter.

## Investigation

Capture exact notification text and time. Find ui.notify. For stock questions go to warehouse journal by SKU, not wider audit search.

## Shift training

Clerk needs: bell for short messages, warehouse journal for where stock went. Audit for settings and sign-in disputes.

## Shift inspector checklist

Record time, login, exact notification. Filter action journal by date, user, notifications, ui.notify if needed. Then warehouse journal same interval by product and movement type. Audit-only match means balance unchanged: check rights, settings, or draft, not missing receipt.

## Remember

The action journal never replaces the warehouse journal for quantity disputes. If both are empty for the SKU in the time window, the operation did not post.
`,
  },
  {
    id: 'faq-blue-screen',
    thesis: 'FAQ: UI failure',
    title: 'Empty, white, or blue interface window',
    section: 'faq',
    roles: ['admin', 'user', 'operator'],
    body: `
## What happened

Interface guard caught an unhandled render error. Instead of blank screen you see Metrika interface failure card with error text and Reload window button.

Database data is usually intact: client failure, not automatic rollback of stock transactions.

## First steps

Press Reload window. If window is closed, open Metrika from tray or shortcut. Check unfinished posting form: draft may wait in document journal.

Copy error text with Copy error for administrator or support.

## Development mode (Vite)

On dev build syntax error in a module also breaks UI. Fix file, wait for HMR or restart npm run dev. Not a warehouse data defect.

In production same reload raises window without restarting exe when tray process is alive.

## Tray and full exit

When reload fails, exit via tray icon and start again. Hung process rarely needs Task Manager. Auto backup on full exit protects database.

## Journals

ui.error or app.error may reach action journal if logged before crash. Stock movements before crash remain in warehouse journal. Do not look for Receipt in audit because of blue screen.

## Versus hung tray

When crash card does not appear and window is white without buttons, open from tray or kill process and restart. After restart check unposted draft in document journal. On repeat one screen administrator collects error text and action journal minutes before crash, not warehouse journal.

## After recovery

Posted movements before the crash are still valid in the warehouse journal. Re-open the same document draft only if the document journal shows draft status; do not repost the same receipt twice.
`,
  },
  {
    id: 'faq-capacity',
    thesis: 'FAQ: capacity',
    title: 'Bin capacity exceeded',
    section: 'faq',
    roles: ['admin', 'user', 'operator'],
    body: `
## Rule

A bin may have capacity_qty in pieces. Metrika sums on_hand lines in that bin and compares to limit on receive, transfer, and sometimes adjustment.

Empty capacity field means unlimited. Zero limit blocks any placement.

## Messages

Posting denied without balance change. Notification may cite overflow or fill percent on address card.

Not a rights error or negative stock: available may exist but bin limit is full.

## On shift

Pick another bin with capacity headroom, split transfer in two lots, or temporarily raise capacity_qty when shelf physically fits.

Dashboard occupancy aggregates bins with limits.

## Journal

Successful placement after fix gives Receipt or Move in warehouse journal. Denied attempt stays as ui.warn only.

## Prevention

Set capacity only where physical ceiling matters. For pallet zones round limit down for pick clearance.

## Zone planning

On rack reorg update capacity_qty in address register first, then fix fact with transfers, not a chain of adjustments. Fill dashboard finds tight bins before season peak. Limit denial writes no warehouse journal row; successful split gives two Move rows to different destinations.

## Operator hint

Capacity checks destination bin totals, not source free space. A full destination blocks transfer even when source has plenty of stock.
`,
  },
  {
    id: 'faq-negative-stock',
    thesis: 'FAQ: negative',
    title: 'Negative balance on shelf',
    section: 'faq',
    roles: ['admin', 'user', 'operator'],
    body: `
## How minus appears

on_hand fell below zero from manual issue above available, receive cancel in wrong order, inventory versus ledger drift, or bad import.

Database diagnostics and Data quality center flag negative and ledger_drift separately.

## Cannot hide minus with stocktake

Stocktake accept with fact below reserved quantity is blocked. Release or fulfill reserve first, then record fact.

Masking minus with surplus without root cause harms ABC and purchasing.

## Fix

Find latest Issue and Move in warehouse journal by product and bin. Match documents. On drift use heal in Data quality center or rebuild from journal only after backup.

Formal surplus act or receiving fixes books with document trail.

## Action journal

db.rebuildInventory and db.diagnose appear in audit. Correcting movements are Adjustment rows in warehouse journal.

## Control

After incident spot-check A SKUs and ban scanner bypass on issue. Administrator reviews negative block in quality weekly.

## Align with stocktake

Schedule full bin stocktake on minus only after root cause fix and corrective act. Otherwise stocktake hits reserve again or creates false surplus. Heal from Data quality center shows as Adjustment in warehouse journal; rebuild from diagnostics also logs db.rebuildInventory in action journal.

## Priority

Fix negative before seasonal replenishment runs. ABC and purchase plans treat negative as real consumption and distort order quantities until books are corrected.
`,
  },
];
