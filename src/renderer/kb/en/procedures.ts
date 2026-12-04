import type { KbArticle } from '../../knowledgeTypes';

export const KB_PROCEDURES: KbArticle[] = [
  {
    id: 'proc-lookup',
    thesis: 'Product lookup',
    title: 'Procedure: lookup and product card',
    section: 'procedures',
    roles: ['operator', 'user', 'admin'],
    procedureId: 'lookup',
    body: `## Purpose

The Lookup procedure (lookup) does not change warehouse balances. Use it to open a product card quickly from a barcode or search string, verify SKU, available quantity, storage bins, and print Code 128 labels when needed. On an operator shift you may see an informational line in the Shift panel without any line in the warehouse journal.

## How to open

On the user home page, open the Lookup tile or pick it in the operations block. In the operator workstation the mode starts from a tile, Recent procedures, or global search: short queries such as "lookup" or "search" rank the procedure above catalog hits. From this help article, Run opens the same mode when your rights allow it.

## Workflow

Choose Lookup, scan a barcode or type part of a SKU or name. Metrika shows the card or a hint when the code is unknown. Check balances: on_hand, reserved, and available (on_hand minus reserved). With catalog rights, open the full product card or label printing. For batch checks without leaving the mode, use catalog table search with prefixes (#code, @name).

## Limits and rights

You need product view access (inventory or catalog read per your user card). Location scope limits which address balances you see: other bins may be hidden. An operator without catalog edit cannot change the card, only view it. Lookup does not create warehouse journal movements (receipt, issue, move, adjustment, reserve, release). Session events appear in the action journal only when the system records an error or notification, not a stock movement.

## Typical failures

"Product not found": check alternate barcodes on the card and duplicates under Analytics → Data quality. "No access to this warehouse": an administrator narrowed location scope. Empty card after a scan: the code is a bin address, not a product; switch mode (putaway, receipt). Scanner beeps but the screen ignores input: confirm COM port in settings and keep focus in the workstation field, not another window.

## See also

Operational receipt and issue change balances and write the warehouse journal. Formal surplus and write-off acts are separate. The article "Operational modes vs acts" helps you choose a path. The catalog product card shows full movement history for the SKU.`,
    steps: [
      'Select Lookup on the workstation tile or from procedure search.',
      'Scan a barcode or find the product in the search field.',
      'Open the card or print labels if needed.',
    ],
  },
  {
    id: 'proc-receipt',
    thesis: 'Receipt',
    title: 'Procedure: receipt',
    section: 'procedures',
    roles: ['operator', 'user', 'admin'],
    procedureId: 'receipt',
    warn: 'Do not confuse with the Surplus act: a SURP act is required for a formal numbered document in the document journal.',
    body: `## Purpose

Operational receipt increases balance in the selected bin in one shift action. It suits high-volume receiving when speed matters and you do not need a separate warehouse act number. After a scan Metrika writes a receipt movement to the warehouse journal and updates on_hand in that bin. This is not a formal surplus act: no SURP series is created and no row appears in the document journal as a posted act.

## How to open

Receipt tile on the user home page or in the operator workstation. Global search: "receipt", "incoming". Recent procedures after first use. Run from help. On Warehouse → Locations, manual balance increase also creates a receipt in the warehouse journal, but the workstation is faster on shift.

## Workflow

Open Receipt mode. Specify the bin before or right after quantity (default 1; you may raise quantity before scanning). Scan the product. Confirm the success message and check the Shift panel and, if needed, Analytics → warehouse journal: type Receipt, bin, product, quantity. When the bin has a capacity limit, Metrika blocks overflow (see the capacity article).

## Limits and rights

Requires inventory and location scope access to the bin. Receipt without a bin is rejected. Project reserves do not block receipt: on_hand rises and available is recalculated. The action journal does not duplicate stock movements; receipt appears only in the warehouse journal. For accounting or stocktake posting with basis, PDF, and posting cancellation use the Surplus act (SURP) and post_surplus.

## Typical failures

"Bin capacity exceeded": reduce quantity, choose another bin, or clear the limit in the address card (administrator rights). "No access to this warehouse": scope. "Product not found": catalog. SURP confusion: when you need a document number and document journal row, close operational mode and open Surplus.

## See also

Surplus act (proc-surplus, SURP). Article "Operational modes vs acts". "Bin capacity on receipt and transfer". Product + bin putaway for flow after receiving into a staging zone.`,
    steps: [
      'Open Receipt mode.',
      'Select a bin.',
      'Set quantity if needed.',
      'Scan the product.',
      'Check the Shift panel and warehouse journal.',
    ],
  },
  {
    id: 'proc-issue',
    thesis: 'Issue',
    title: 'Procedure: issue',
    section: 'procedures',
    roles: ['operator', 'user', 'admin'],
    procedureId: 'issue',
    warn: 'When the system mentions a reserve, a work order holds part of the quantity. Release the reserve or issue through the project.',
    body: `## Purpose

Operational issue decreases balance in a bin. Use it for shipment, production issue, or fast shift write-off without a formal act. An Issue movement is written to the warehouse journal. Metrika does not let available go negative: project reserves count (available = on_hand minus reserved). This is not a WOFF write-off act: no warehouse act series, PDF print, or standard posting cancel through the document journal is created here.

## How to open

Issue tile in the workstation, search "issue" or "outbound", recent procedures, help Run. On Locations, manual balance decrease is equivalent for the warehouse journal, but scanning flow prefers the workstation.

## Workflow

Choose Issue, set bin and quantity (default 1). Scan the product. On success balance drops, a line appears on Shift, and the warehouse journal shows Issue. Before picking you can check available via Lookup without posting. When quantity exceeds available, Metrika shows an error and may cite reserves.

## Limits and rights

Requires inventory and location scope on the bin. You cannot issue below reserved quantity without releasing reserve or working through an assembly project. Defect, loss, or accounting write-off belongs in the Write-off act (WOFF) with post_writeoff. The action journal records sign-in and UI errors; it does not replace the warehouse journal for issue.

## Typical failures

"Not enough available quantity": check reserves on the product card and in the reserve register. "Balance zero": wrong bin or product. A repeat scan doubles issue: lower quantity in mode or use Undo last movement for a fresh mistake. For basis and PDF, use an act, not this mode.

## See also

Write-off act WOFF (proc-writeoff). Operational vs formal path comparison. Project reserves. Undo last movement only for fresh operational rows, not posted act cancel.`,
    steps: [
      'Open Issue mode.',
      'Set bin and quantity.',
      'Scan the product.',
      'Confirm the message and warehouse journal.',
    ],
  },
  {
    id: 'proc-transfer',
    thesis: 'Transfer',
    title: 'Procedure: transfer between bins',
    section: 'procedures',
    roles: ['operator', 'user', 'admin'],
    procedureId: 'transfer',
    tip: 'On Locations you can transfer by dragging a balance row between bins.',
    body: `## Purpose

Transfer issues quantity from the source bin and receives it on the destination bin in one ledger operation. The warehouse journal shows type Move with both addresses. Total warehouse on_hand does not change; only location changes. Use it to refill pick faces, consolidate stock, or change storage address without a formal act.

## How to open

Transfer tile in the workstation, search "transfer" or "move", recent procedures. Full UI users: Warehouse → Locations, drag a balance row between bins and confirm in the Metrika dialog. Help: Run for procedure transfer.

## Workflow

Choose Transfer, set source and destination bins (they must differ), set quantity, scan the product. Confirm the dialog when prompted. Verify both sides on the product card and one move row in the warehouse journal. Destination capacity applies: when a limit is set, transfer may fail on overflow.

## Limits and rights

Inventory on both bins; location scope must include both addresses. Source needs free quantity after reserves. You cannot move into the same bin. Operators use the same scope as receipt and issue. The move does not appear in the action journal as a stock operation.

## Typical failures

"Not enough at source": reserve or wrong bin. "Bins match": pick another address. "Destination capacity": see proc-capacity. Scope error on one side: widen the user address list. After a failed drag on Locations, balances change only after a successful confirm dialog.

## See also

Bin capacity. Putaway (pair) for unit-by-unit layout (+1 per scan pair). Warehouse journal to verify moves. Receiving then transfer from staging to main bins.`,
    steps: [
      'Select Transfer.',
      'Set source and destination bins.',
      'Set quantity.',
      'Scan the product or confirm on Locations.',
      'Check the warehouse journal.',
    ],
  },
  {
    id: 'proc-pair',
    thesis: 'Putaway',
    title: 'Procedure: product + bin (putaway)',
    section: 'procedures',
    roles: ['operator', 'user', 'admin'],
    procedureId: 'pair',
    body: `## Purpose

Putaway mode (pair) links one product to one bin with two scans in either order. After the pair completes, bin balance increases by 1. It suits spreading received goods across addresses without picking a bin from a list. The warehouse journal records receipt on the bin (or equivalent increase within the shift). Total warehouse on_hand rises when stock was not already counted elsewhere; you often use pair after receipt into a buffer zone.

## How to open

Putaway or Product + bin tile in the workstation, search "putaway" or "pair", recent procedures, help. Typical flow: operator receipts into a staging zone, then switches to pair for address storage.

## Workflow

Open the mode. First scan: product or bin. On-screen hints show what is missing (two products in a row wait for a bin; two bins in a row wait for a product). The second scan completes the pair. Message format: product → bin (+1). Repeat for the next unit. Check Shift and, if unsure, the warehouse journal (receipt on target bin).

## Limits and rights

Inventory and scope on the target bin. Quantity per pair is fixed (+1); for lots use receipt with quantity or transfer. Bin capacity is checked like a normal receipt. The action journal does not replace movement review: look for Receipt in the warehouse journal.

## Typical failures

Two product scans in a row: the system waits for a bin; do not scan a third product without resetting the mode. Bin code instead of product EAN: ensure bin barcodes do not collide with product codes. Bin overflow: change address or free space. Versus transfer: pair adds on the bin; transfer moves from another bin.

## See also

Receipt into a staging zone. Transfer between bins. Capacity. Lookup to verify where stock already landed.`,
    steps: [
      'Open Putaway mode.',
      'Scan the product.',
      'Scan the bin (or the reverse order).',
      'Confirm the message product → bin (+1).',
    ],
  },
  {
    id: 'proc-audit',
    thesis: 'Bin stocktake',
    title: 'Procedure: bin stocktake',
    section: 'procedures',
    roles: ['operator', 'user', 'admin'],
    procedureId: 'audit',
    warn: 'You cannot accept counted quantity below reserve on a line.',
    body: `## Purpose

Bin stocktake (audit) recounts physical quantity at one address. A session opens on the bin; each product scan adds +1 to counted fact (rescanning the same unit adds +1 again). On accept, book quantity aligns to fact: gaps post as adjustments in the warehouse journal (type Adjustment) tied to a stocktake document (REV series). This is the main shelf-to-system tool for operators with post_revision.

## How to open

Stocktake tile in the workstation, search "audit" or "stocktake". Full UI: Warehouse → Revision, pick a bin and open a session. Help with procedureId audit. Quick inventory without a bin at start is free-audit (not on the operator workstation).

## Workflow

Select a bin and open stocktake. Scan every physical unit, including surplus and items missing from books (surplus becomes plus on accept). Finish scanning and review variance summary. Accept stocktake and confirm. The document appears in the document journal; adjustments appear in the warehouse journal. Closing the session without accept does not change balances.

## Limits and rights

Requires inventory, post_revision, and address access. Cannot accept fact below reserved quantity on a line: release or move reserve first. Operators follow scope. Error events may appear in the action journal; stock corrections appear only in the warehouse journal.

## Typical failures

Missed a line: fact below books, accept posts a decrease. Double scan of one unit: fact too high. "Below reserve": clear project reserve. Session left open: finish or cancel before another stocktake on the same bin per UI rules. Versus surplus act: stocktake aligns books to bin fact; SURP posts deliberate surplus above books as a document.

## See also

Quick inventory (free-audit). Document journal for REV. Reserves. Data quality when minuses persist after stocktake.`,
    steps: [
      'Open Stocktake mode.',
      'Select a bin and open stocktake.',
      'Scan all products by fact (repeat scan = +1).',
      'Accept stocktake and confirm.',
    ],
  },
  {
    id: 'proc-free-audit',
    thesis: 'Quick inventory',
    title: 'Procedure: quick inventory',
    section: 'procedures',
    roles: ['user', 'admin'],
    procedureId: 'free-audit',
    body: `## Purpose

Quick inventory (free-audit) builds a fact list by scanning products without choosing a bin first. You accumulate physical counts in one list, then assign addresses and post per the Quick inventory screen under Revision. Use it to recount a zone or pallet before putaway into bins. The operator workstation has no tab for this mode: on shift use bin stocktake (audit).

## How to open

Search "quick inventory" or "free-audit", tile on the user home page (not the operator workstation). Warehouse → Revision, Quick inventory tab. Run from help. The procedure appears in recent after first launch.

## Workflow

Open the tab. Scan products into the accumulator (each scan increases fact for the line). Edit quantities manually when the form allows. Assign target bin or split per on-screen instructions. Complete posting: Metrika creates adjustments and a stocktake document; rows appear in the warehouse journal (adjustment) and document journal. Reconcile with physical layout after moving to addresses.

## Limits and rights

Roles user and administrator. Requires post_revision and inventory, plus scope on bins where you post the result. Operators cannot bypass the missing tab via search: rights and UI differ. Reserve rules match bin stocktake: you cannot post a result that violates reserve on a line.

## Typical failures

Opening from operator workstation: tab is hidden; use audit by bin. Empty list at posting: add scans. Wrong bin on the final step: cancel the draft if allowed and restart with the correct address. Expecting rows in the action journal: stock outcomes belong in the warehouse journal.

## See also

Bin stocktake (audit). Operator rights and workstation limits. Transfer and putaway after a free count for layout.`,
    steps: [
      'Open Quick inventory from search, tile, or help.',
      'Scan products into the list.',
      'Assign a bin and finish per on-screen instructions.',
    ],
  },
  {
    id: 'proc-writeoff',
    thesis: 'Write-off act',
    title: 'Procedure: write-off act',
    section: 'procedures',
    roles: ['operator', 'user', 'admin'],
    procedureId: 'writeoff',
    body: `## Purpose

A write-off act is a formal warehouse document with bin, product lines, quantities, comment, and optional basis document. After posting it receives a series number (default WOFF), issues per line go to the warehouse journal, and a posted row appears in the document journal with PDF print. Use it for defect, loss, or memo-driven write-off. Operational Issue in the workstation does not create this act or a WOFF number.

## How to open

Tile or search "writeoff", warehouse acts area, help. Requires post_writeoff and inventory. Operators see the procedure only when an administrator grants write-off posting.

## Workflow

Open Write-off. Set the bin. Add lines: product, quantity. Fill comment and basis link when needed (incoming document, order). Save draft if needed and post. Print PDF from the card or document journal. To cancel, use Cancel posting in the journal (cancel_stock, no blocking follow-ons): reversal rows appear in the warehouse journal.

## Limits and rights

post_writeoff, inventory, scope. Cannot post more than available in the bin after reserves. Canceling an act is not the same as undo last movement in the workstation: cancel goes through the document. The action journal may record a posting error; stock movements belong in the warehouse journal.

## Typical failures

"Not enough balance": reserve or wrong bin. Cancel disabled: dependent documents or insufficient balance for reversal. Operator posted where shift issue was enough: for paperless shipment use Issue mode. Duplicate WOFF: check drafts in the document journal.

## See also

Operational issue. Surplus act SURP. Overview of warehouse acts. Operational modes vs acts.`,
    steps: [
      'Open Write-off.',
      'Set bin, products, quantities, and comment.',
      'Add basis if needed.',
      'Post the document.',
    ],
  },
  {
    id: 'proc-surplus',
    thesis: 'Surplus act',
    title: 'Procedure: surplus posting act',
    section: 'procedures',
    roles: ['operator', 'user', 'admin'],
    procedureId: 'surplus',
    body: `## Purpose

The surplus posting act (SURP) formalizes balance increase above current books with document number, print, and posting cancel. Use it after inventory when surplus needs a paper trail, or when accounting requires it. Operational receipt in the workstation is faster but creates no SURP series and no row in the document journal as an act. After posting, receipts per line appear in the warehouse journal.

## How to open

Search "surplus", warehouse act tile, help. Requires post_surplus. Operators with the right may post from the workstation when the tile is exposed.

## Workflow

Set bin, add surplus products and quantities, comment with basis (stocktake act, protocol). Post. Verify SURP number in the document journal and receipts in the warehouse journal. PDF via print. Cancel per cancel_stock when nothing blocks it.

## Limits and rights

post_surplus, inventory, scope. Bin capacity applies when posting. Does not replace stocktake accept: to align books to bin fact, run stocktake first; post deliberate surplus above fact as SURP when needed. The action journal does not duplicate receipts.

## Typical failures

Versus operational receipt: when you need a SURP number, open the act, not Receipt mode. Capacity exceeded: see proc-capacity. Cancel fails: follow-on documents posted or insufficient balance to reverse the receipt.

## See also

Operational receipt. Stocktake. Operational modes vs acts. Overview of warehouse acts.`,
    steps: [
      'Open Surplus.',
      'Bin, product lines, quantities, comment.',
      'Post and print if needed.',
    ],
  },
  {
    id: 'proc-regrade',
    thesis: 'Regrade',
    title: 'Procedure: regrade act',
    section: 'procedures',
    roles: ['operator', 'user', 'admin'],
    procedureId: 'regrade',
    body: `## Purpose

A regrade act (RGRD) in one bin issues the source SKU and receives the target SKU for the same quantity. SKUs must differ. An RGRD document enters the document journal; the warehouse journal shows matched issue and receipt without changing total item count, only the SKU split. Typical after relabeling, receiving error, or shelf SKU swap.

## How to open

Search "regrade", act tile, help. Requires post_regrade.

## Workflow

Choose the bin. Set product A (source), product B (target), quantity. Confirm enough available on source. Post the act. Reconcile both balances in the bin and the movement pair in the warehouse journal. Print PDF when needed.

## Limits and rights

post_regrade, inventory, scope. Same source and target SKU is forbidden. Reserve on source limits quantity. Cancel posting via cancel_stock when unblocked.

## Typical failures

Zero source balance: wrong SKU or bin. Versus kitting: regrade swaps one article for another, it does not build a kit. Two separate issues and receipts in the workstation: use one act for linked movements and document_ref.

## See also

Kitting and dismantling. Document journal RGRD. Lookup to verify balances before the act. Operational modes vs acts when regrade is attempted as separate issue and receipt scans.`,
    steps: [
      'Open Regrade.',
      'Bin, source product, target product, quantity.',
      'Post.',
    ],
  },
  {
    id: 'proc-assemble',
    thesis: 'Kitting',
    title: 'Procedure: kitting act',
    section: 'procedures',
    roles: ['operator', 'user', 'admin'],
    procedureId: 'assemble',
    body: `## Purpose

A kitting act issues components from a bin and receives the finished kit into the same bin for the number of kits you specify. You set the kit (result SKU), kit count, and component usage per one kit. The document gets a kitting warehouse act series and a row in the document journal. The warehouse journal shows component issues and kit receipt. Reverse operation: dismantling.

## How to open

Search "assemble" or "kitting", tile, help. Posting right in ACL (kitting act post flag on the user card).

## Workflow

Select bin, kit, kit quantity. Add component lines with quantity per one kit. Metrika checks each component × kits against available after reserve. Post and print if needed. Verify kit balance and component issues in the warehouse journal.

## Limits and rights

Inventory, scope, act posting right. Shortage of any component blocks posting. Cancel via cancel_stock. Issuing components one by one in operational mode without an act does not create a kit in one step.

## Typical failures

Wrong BOM quantity: recalculate per kit. Reserve on a component: release project reserve. Versus regrade: kitting issues several lines into one kit SKU. The action journal does not show act composition: use the document and warehouse journal.

## See also

Dismantling. Project reserves. Overview of warehouse acts.`,
    steps: [
      'Open Kitting.',
      'Bin, kit, kit quantity.',
      'Add components and usage per kit.',
      'Post.',
    ],
  },
  {
    id: 'proc-disassemble',
    thesis: 'Dismantling',
    title: 'Procedure: dismantling act',
    section: 'procedures',
    roles: ['operator', 'user', 'admin'],
    procedureId: 'disassemble',
    body: `## Purpose

A dismantling act (DISA) issues the kit from a bin and receives components into the same bin per quantities for each kit. Set kit, kit count, and at least one component line. DISA appears in the document journal; the warehouse journal shows kit issue and component receipts. Use when breaking finished goods or returning parts to stock.

## How to open

Search "disassemble" or "dismantling", tile, help. Requires post_disassemble.

## Workflow

Bin, kit, kit count, component lines with quantities. Verify free kit balance × kit count. Post. Reconcile component receipts and kit issue. PDF and cancel follow general act rules.

## Limits and rights

post_disassemble, inventory, scope. Not enough kits in the bin blocks posting. Capacity when receiving several components may block posting in a tight bin.

## Typical failures

Wrong BOM: fix the draft before posting. Several operational issues in the workstation: one act keeps document_ref and paired movements in the warehouse journal. Reserve on kit from a project: release reserve. Multiple components hit capacity: move dismantling to another address or free space by transfer.

## See also

Kitting. Warehouse journal. Overview of acts. Bin capacity when receiving components.`,
    steps: [
      'Open Dismantling.',
      'Bin, kit, kit count.',
      'Add components and quantities.',
      'Post.',
    ],
  },
  {
    id: 'proc-undo',
    thesis: 'Undo movement',
    title: 'Procedure: undo last movement',
    section: 'procedures',
    roles: ['operator', 'user', 'admin'],
    procedureId: 'undo',
    warn: 'Undo affects only the latest matching movement, not any older operation.',
    body: `## Purpose

Undo reverses the latest matching operational movement (shift receipt or issue) and restores bin balance. It does not cancel a posted warehouse act from the document journal: for WOFF, SURP, and other acts use Cancel posting on the document card (cancel_stock). The result appears in the warehouse journal as a compensating movement. Use it right after a wrong scan in the workstation.

## How to open

Edit menu, search "undo", home tile, Run on this help article, and in warehouse journal context where the UI hints that only the last operation can be undone.

## Workflow

Start undo last movement from the menu without changing mode. Metrika finds the latest eligible ledger row in the current context (shift, user, in/out types per backend rules). On success balance rolls back and a compensating row appears in the warehouse journal. Check Shift. If other movements happened between the mistake and undo, the latest eligible row reverses, not the original scan: stay alert.

## Limits and rights

Inventory, scope. Cannot undo transfer, stocktake adjustment, or movement from a posted act with this procedure. Without cancel_stock, undo may still work for operational rows, but act cancel is document-only. The action journal may show "nothing to undo".

## Typical failures

"Cannot undo": last movement is another type or from an act. A new scan after the mistake: undo reverses the new scan, not the old one. History confusion: trace the chain in the warehouse journal, not the action journal. After undo, bin capacity recalculates automatically.

## See also

Warehouse journal. Cancel posting in the document journal. Operational receipt and issue.`,
    steps: [
      'Run Undo last movement from menu, search, or tile.',
      'Check the message and bin balance.',
      'Reconcile the warehouse journal if needed.',
    ],
  },
  {
    id: 'stock-acts',
    thesis: 'Warehouse acts',
    title: 'Overview of warehouse acts',
    section: 'procedures',
    roles: ['operator', 'user', 'admin'],
    body: `## Purpose

Warehouse acts are formal documents with series numbers, status (draft, posted, canceled), PDF print, and controlled cancel posting. In Metrika they include write-off (WOFF), surplus (SURP), regrade (RGRD), kitting, dismantling (DISA), and stocktake documents (REV) as count results. Acts write document_ref, enter the document journal, and create movements in the warehouse journal. Operational workstation modes (receipt, issue, transfer, pair) are faster but do not always create their own series number.

## How to open

Procedure tiles on the user home page and workstation (per post_* rights). Search by act name or series. Document journal for posted rows and drafts. Help: separate articles per act type in Procedures.

## Workflow

Create a document, fill bin and lines, post. Print PDF after posting when needed. To cancel, open the document in the journal and choose cancel posting: Metrika reverses ledger rows when no blocking follow-ons and enough balance exists for reverse movements. Configure series under Document numbering. Reconcile totals in the warehouse journal (receipt, issue, adjustment, move) and on the document card.

## Limits and rights

Each act type needs its post_* (post_writeoff, post_surplus, post_regrade, post_disassemble, kitting per ACL). cancel_stock for cancel. inventory and location scope on bins in lines. Operators see only acts their role allows. The action journal holds admin and system events; it does not replace the document journal.

## Typical failures

Operational receipt instead of SURP: document journal empty, warehouse journal has receipt. Cancel grayed out: dependent document or short balance for reversal. Wrong series on print: check numbering settings. Operator without post_* sees no Post button.

## See also

Operational modes vs acts. Articles proc-writeoff, proc-surplus, proc-regrade, proc-assemble, proc-disassemble, proc-audit. Warehouse journal and document journal.`,
  },
  {
    id: 'proc-compare-ops',
    thesis: 'Operations and acts',
    title: 'Operational modes vs acts',
    section: 'procedures',
    roles: ['operator', 'user', 'admin'],
    body: `## Purpose

Reference guide: when operational workstation modes (receipt, issue, transfer, putaway, undo) are enough, and when you need a formal warehouse act with number, PDF, and cancel posting in the document journal. Both paths change balances and appear in the warehouse journal, but only acts create document_ref for WOFF, SURP, RGRD, DISA, kitting, and related statuses. Neither path is duplicated in the action journal as a stock operation.

## How to open

This help article, search "comparison", "act or receipt", "operational". Not a procedure tile: use before shift planning. Linked from warnings in proc-receipt and proc-issue.

## How to choose

Shift flow, scanner shipment, fast receipt to a known bin: operational modes. Defect, loss, inventory surplus with paper trail, regrade, kit build or break: the matching act. Bin stocktake aligns books; deliberate posting above books without stocktake is usually SURP, not operational receipt. When accounting needs number and print, always use an act.

## Limits and rights

Operational modes need inventory; acts also need post_*. cancel_stock only for posted acts; undo only for the latest operational in/out. An operator may have inventory without post_writeoff: shift issue works, write-off act does not. Location scope limits both paths the same way.

## Typical failures

Double booking: workstation receipt and SURP for the same quantity. Looking for WOFF in the action journal: use document journal and warehouse journal. Trying undo to cancel an act: use document cancel posting. External reconciliation: print or export the act; collect operational moves from warehouse journal export for the period.

## See also

Overview of warehouse acts. proc-receipt, proc-issue, proc-writeoff, proc-surplus. Warehouse journal (receipt, issue, move, adjustment, reserve, release). Document journal.`,
  },
  {
    id: 'proc-capacity',
    thesis: 'Bin capacity',
    title: 'Bin capacity on receipt and transfer',
    section: 'procedures',
    roles: ['operator', 'user', 'admin'],
    body: `## Purpose

A capacity limit on a bin caps total units (or book volume per address settings) you may place at that address. Checks run on operational receipt, acts with receipt on a bin (SURP, kitting, dismantling with component receipt), transfer to destination, and putaway (pair). Goal: prevent overstating physical address fill in books. The warehouse journal gets no row when Metrika rejects an operation for capacity.

## How to open

Set the limit on the address card in the storage hierarchy (administrator or warehouse structure edit rights). Checks at work: automatic in receipt, transfer, pair, and act posting. This article from search "capacity".

## Workflow

Before receiving, read the bin limit on the address card or UI hint when shown. On receipt, set quantity so current on_hand plus new amount stays within the limit. On transfer Metrika evaluates destination: on overflow, redirect to another bin or free space by issue or transfer. On error read the message, lower quantity or change address, scan again.

## Limits and rights

Capacity does not remove inventory or scope. Operators cannot change limits without warehouse structure rights. Zero or empty limit usually means no cap (see the card: when unset, check may be skipped). Reserve does not consume a physical slot in capacity math: on_hand after the operation is what counts.

## Typical failures

"Capacity exceeded" on transfer while source has space: limit is on destination. pair rejected after successes: bin is full to the limit. SURP will not post: reduce the line or pick another bin. Expecting a row in the action journal: rejection creates no movement; warehouse journal stays quiet until success.

## See also

proc-receipt, proc-transfer, proc-pair, proc-surplus. Locations page and bin card. Operational modes vs acts.`,
  },
];