import type { KbArticle } from '../../knowledgeTypes';

export const KB_START_ROLES: KbArticle[] = [
  {
    id: 'what-is',
    thesis: 'What is Metrika',
    title: 'Metrika: warehouse accounting and operations',
    section: 'start',
    roles: ['admin', 'user', 'operator'],
    body: `Metrika: desktop inventory management software for Windows. You can manage several organizations on one installation: each has its own SQLite database, its own users, balances, documents and settings. After logging in, a workstation is opened that is consistent with the account role: a full administrator client, a user workstation with a side menu, or a full-screen operator workstation.

## Accounting object

The system maintains catalog products (barcodes, articles, categories, units), a hierarchy of storage addresses and balances only in bins. Operational movements (receipt, issue, movement, placement of “product + bin”) are written in the warehouse journal. Formal warehouse acts receive their own series of numbers: write-off, surplus, regrade, dismantling, bundling. bin stocktake, quick inventory, reserves for assembly projects, orders to supplier with partial acceptance, document journal with PDF printing and cancellation are supported.

## Analytics and control

The “Analytics” section provides ABC classification, a data quality report and a “warehouse journal” (line changes in balances). The “Debug and control” section contains the “action journal”: inputs, interface notifications, settings, errors and directory edits. These two journals answer different questions and do not replace one another.

## Hardware and data

A connected COM barcode scanner speeds up acceptance and changeover. Labels are printed in Code 128 format. Database backup is performed by the administrator from the organization settings.

## Session

In the login window, select the organization and user. A password is requested if it is specified in the account card. The set of visible menu sections and the right to post documents are determined by the role and ACL checkboxes. The user and administrator display menu sections on the left; subsections open in a pop-up panel (flyout) after clicking on the section. The operator does not have a side menu: on the screen there are procedure tiles, a search bar and a “Shift” panel.

## Where to go next

Map of menu items: article “Map of menu sections”. The procedure for the first launch of a warehouse: “First launch of a warehouse.” Roles and interfaces: section “Roles”. Description of specific operations: group “Procedures” in the same help.`,
  },
  {
    id: 'product-scope',
    thesis: 'Section map',
    title: 'Menu section map',
    section: 'start',
    roles: ['admin', 'user'],
    body: `The side menu of the administrator and user workstations shows only top-level sections. Clicking on a section opens a subsection panel (flyout) with a list of pages available by rights. Items hidden by the administrator in the navigation order setting are not displayed even if an ACL is present.

## Home

“Overview” subsection (dashboard page). For the administrator, this is an analytical panel: KPIs for the catalog and balances, charts, positions below the minimum, recent warehouse operations. The user has a summary, search bar, recent procedures, activity tiles and an attention sidebar on the main page.

## Catalog

“Products”: item cards, search with prefixes, CSV import, label printing. “Categories”: a tree with field templates for new positions. “Units of measurement”: reference book of symbols (pieces, kg, m, etc.).

## Warehouse

“Locations”: map and list of addresses, bin capacity, zones, dragging stock balances. “Revision”: recalculation by bin and quick inventory tab. “Reserves”: register of deductions for projects. “Replenishment”: calculation of requirements and transfer to an order to the supplier. “handheld picking”: confirmation of packaging by scan.

## Operations and Analytics

In “Operations”: purchases (orders to supplier and acceptance), assembly projects, document log (acts, PO, revisions, work orders with stamp). In “Analytics”: ABC, data quality, “warehouse journal”. The latter shows receipts, issues, movements, adjustments, reserves and withdrawals of reserves by ledger lines.

## Debug and control vs warehouse log

“Debug and control” → “action journal” records the life of the application: who entered and exited, what notifications the interface showed, what settings and directories were changed, errors and warnings. Movements of stock are not included here. To answer “why the bin balance has changed,” open “Analytics” → “warehouse journal” and, if necessary, “Operations” → “Document Journal” for formal acts.

## Company and system

“Company”: details for PDF, list of organizations at the installation, employees, electronic document flow, fixed assets, account cabinet. “System”: templates of printed forms, section “Information” (this help), settings for theme, language, scanner, numbering and backup copies. The console right, if granted, opens a command panel (console) separate from the flyout items.`,
  },
  {
    id: 'start-login',
    thesis: 'Sign-in',
    title: 'Sign-in window: organization and user',
    section: 'start',
    roles: ['admin', 'user', 'operator'],
    body: `The login window opens when Metrika is launched and after exiting the session. It is compact: the first step is a list of organizations on this installation, the second is a list of users of the selected organization and the password field, if one is specified.

## Creating an organization

The “Create” button in the first step opens a wizard for a new organization and the first administrator account. Without at least one active administrator, you cannot enter an empty database. The organization details that you fill out later in “Company” will appear in the printed PDF forms of warehouse documents.

## Login order

1. Select an organization from the list (one click to select).
2. Click “Next” or double-click on the organization line.
3. Select a user. If you have a password, enter it in the field below the list.
4. Click “Login” or double-click the user (instant login attempt).

After successful authentication, the interface corresponding to the role will open: a menu with tabs, analytical main or operator workstation of the operator.

## Change organization without exit

While the session is active, you can switch the database through “File” → “Change organization” (if the item is available in the application menu). This ends the current session in the selected database and returns to the list of organizations. Recent procedures and tabs are tied to the organization: after changing the base, the set is different.

## Closing the login window

By default, the window cross does not terminate the application process, but minimizes it to the system tray (when the corresponding setting is enabled in “System” → “Settings”). A complete exit is performed from the context menu of the tray icon. The topic “Minimize to tray” is covered in more detail in the articles in the administration section.

## Login security

An unsuccessful password blocks login, but does not remove the user from the list. The administrator can disable the account using the “active” flag in “Company” → “Organization” (list of users). If necessary, look for successful and unsuccessful attempts in “Debug and control” → “action journal” after logging in with an account with access to this section.`,
    tip: 'If the required organization does not exist, create it using the “Create” button or restore the database from a backup copy under the active administrator.',
  },
  {
    id: 'first-setup',
    thesis: 'First launch',
    title: 'First launch of the warehouse',
    section: 'start',
    roles: ['admin', 'user'],
    body: `To keep track of balances, an organization needs three supports: a storage address with at least one bin, a position in the catalog and an increase in the balance of the bin. Below is the working procedure for a new warehouse without unnecessary documents at the first step.

## Storage address

Open “Warehouse” → “Locations”. Create a top-level warehouse, if necessary a sub-warehouse and one or more bins. In Metrika, balances are stored only in bins: the system will not accept arrival at an “empty” warehouse without a bin. If your configuration has a starting address layout wizard on the “Locations” page, you can use it to speed up the layout of acceptance and selection zones.

For the bin, set the capacity in pieces and the zone (reception, storage, shipment). The specified capacity limits the arrival, movement, acceptance of an order to the supplier and the execution of acts for this bin.

## First product

Go to “Catalogue” → “Products”. Create a card: name, unit, barcode (preferably for a scanner), if necessary, article, category, minimum balance and prices. Alternative: CSV import (the “Barcode” and “Title” columns are required). Strings with an existing barcode do not overwrite the card when imported.

## First posting

Select the appropriate channel:
- the “Arrival” procedure on the main page, in the header search or in the operator workstation: bin, quantity, scan of the product;
- “Product + bin” mode: two scans in a row, stock balance +1;
- receipt from the product card, if the form offers placement;
- “Surplus” act, if you immediately need a formal document with the SURP series number.

After posting, open the product card and make sure that on_hand and available in the selected bin match the expectation. The line will appear in “Analytics” → “warehouse journal”.

## Administrator settings at start

From “System” → “Settings”, check the scanner COM port, theme and language, document series prefixes, backup schedule. In “Company”, create shift accounts with the user or operator roles and, if necessary, limit the location scope to them. It is better not to start recalculating balances from the ledger without a fresh backup.

## Checking readiness

Open “Catalog” → “Products” and “Warehouse” → “Locations”: the balance is visible on the bin. Print the Code 128 label from the card if using paper addresses. Scanner and port errors are reflected in the notification center (a bell in the header) and are duplicated in the action log.`,
    steps: [
      'Create a warehouse and bin in “Warehouse” → “Locations”.',
      'Add a product to “Catalog” → “Products” (or CSV import).',
      'Capitalize the quantity per bin using the “Incoming” procedure or the “Surplus” act.',
      'Check the balance on the card and print a label if necessary.',
    ],
  },
  {
    id: 'nav-menu',
    thesis: 'Menu on the left',
    title: 'Navigation: sections and subsections',
    section: 'start',
    roles: ['admin', 'user'],
    body: `The left menu of the administrator and user workstation shows top-level sections without nested items in the column itself. This is done intentionally: the address tree and long lists of pages do not compress the main workspace.

## List of sections

In the standard configuration, the following groups are displayed: “Home”, “Catalogue”, “Warehouse”, “Operations”, “Analytics”, “Company”, “Debug and control”, “System”. The composition of subsections within flyout is fixed for the product, but the visibility of each page depends on the ACL and whether the item is hidden by the administrator in the navigation order setting.

## How to open a page

1. Click a section on the left (for example, “Warehouse”).
2. To the right of the column or on top of the work area, the flyout panel will appear with a list of subsections (“Locations”, “Revision”, “Reserves”, etc.).
3. Select a subsection: the page will open in the workspace tab.

Clicking the active section again closes flyout or switches focus (depending on whether flyout was already open). In collapsed menu mode, only section icons remain; flyout shifts to a narrow stripe.

## Subsections by group

"Home": Review. “Catalog”: Products, Categories, Units. “Warehouse”: Locations, Revision, Reserves, Replenishment, handheld picking. “Operations”: Purchasing, Projects, Document Log. “Analytics”: ABC, Quality, warehouse journal. “Company”: company card, organizations, employees, electronic document flow, fixed assets, office. "Debug and control": action journal. “System”: Templates, Information, Settings.

## Permissions and empty menu

If after logging in only “Home” or an almost empty list is visible, the account has unchecked sections in the user card (“Company” → users) or a strict navigation order has been applied. The operator does not use the side menu: he is assigned a separate full-screen interface with tiles.

## Menu alternatives

The global search line in the tab header (the “Global search in the header” article) opens products and procedures without bypassing flyout. Favorite and recent pages are available via buttons next to the search. The search and procedure tiles are duplicated on the user's home page.`,
  },
  {
    id: 'how-to-read',
    thesis: 'How to read the help',
    title: 'How to use the "Information" section',
    section: 'start',
    roles: ['admin', 'user', 'operator'],
    body: `The built-in help of Metrika is designed as a corporate knowledge base for warehouse operations. Its task: to give an answer on the interface, rights and order of actions without accessing external files.

## Where to open

User and administrator: “System” → “Information”. Operator: “Help” button in the operator workstation header (the same directory with a filter by role opens). The “Information” page works in the tab as a regular menu section.

## Screen structure

On the left, the table of contents is grouped by sections (Start, Roles, Procedures, Warehouse, etc.) and short abstracts of articles. On the right is the heading, the main text with subheadings “##” and “###”, numbered steps if necessary, a hint (tip) and a warning (warn). The text of the article goes through the parseKbBody markup: second and third level headings, bulleted and numbered lists.

## Filter by role

The list on the left depends on the session role and the set of roles for the article. The operator does not see purely administrative backup topics if they are marked for admin only. The administrator receives a full set of groups. The user sees the work sections of the menu, procedures and general role articles without the operator recess if it is marked only operator.

## Search help

The search bar above the table of contents searches by abstract, title, article body, steps, tips and warnings. A short query “arrival” or “warehouse journal” usually finds several articles: select the one you need by title.

## Running procedures

Articles in the “Procedures” group have a “Run” button. It opens the same mode as the tile on the main page, the global search in the header, or the recent procedure. This is a full-fledged work with the database: the movements performed will go into the warehouse journal. There is no educational sandbox in the help.`,
  },
  {
    id: 'app-update',
    thesis: 'Application updates',
    title: 'How to update the application',
    section: 'start',
    roles: ['admin', 'user'],
    body: `An update replaces Metrika program files; the organization database on disk stays in place. Back up and finish open postings before you install.

## 1. Database backup

File → Backup, or Settings → Backups → export database. Store the file on another medium or a network share. With several organizations, confirm you backed up the correct database.

## 2. Download and install

File → Update application, or Settings → Updates. Click Check now, then Download when a version is found. After the download finishes, click Install and restart. Metrika does not download or install updates without your action; on startup you only get a notice when a newer version exists.

## 3. Verify after restart

Sign in to the same organization. Compare on-hand on control SKUs and the latest warehouse journal rows. If anything looks wrong, restore the step‑1 backup via File → Restore database and verify again.`,
  },
  {
    id: 'windows-tabs',
    thesis: 'Tabs and windows',
    title: 'Tabs, cards and dialogs',
    section: 'start',
    roles: ['admin', 'user'],
    body: `The administrator and user workplace is built around a strip of tabs under the header. Each menu subsection usually opens in its own tab. Product and document cards can additionally be opened in separate floating windows so as not to lose the context of the list.

## Page tabs

Clicking on a subsection in flyout creates a new tab or activates an already open one with the same page ID. Closing a tab with a cross does not end the session. The middle mouse button on a tab will usually close it. Tab order and favorite pages are saved for the installation + organization pair if enabled in Settings.

## Floating card windows

A separate window for a product or document card appears in the tab strip marked “hidden” when the window is minimized. Clicking restores focus. This way you can keep several cards and a list open at the same time.

## Confirmation dialogs

Moving balances, deleting lines, posting and canceling documents take place through internal dialogues in the Metrics topic. The texts of the questions contain bins, quantity and name of the product. The Windows system gray window is not used for standard scenarios: if it appears, it is probably due to external shell software or an outdated path in the code.

## Exit and hat

The logout button in the header ends the session and returns to the login window. The notification bell and global search remain in the header on all tabs. Split screen, if enabled, duplicates the second page next to the active one: control via buttons next to favorites.

## Tab context menu

Right-clicking on a tab opens commands: close, close others, close all, close on the right or left, detach the tab into a separate window (if the function is available in the assembly). This speeds up cleaning the work area after bulk opening of logs.`,
  },
  {
    id: 'recents',
    thesis: 'Recent procedures',
    title: 'Recent procedures',
    section: 'start',
    roles: ['admin', 'user', 'operator'],
    body: `Metrika remembers the last running warehouse procedures within the pair “this installation + current organization”. The list speeds up the repetition of similar shift operations and does not duplicate the accounting log.

## Where displayed

The user's chips of recent procedures are on the main page under the search bar. The administrator on the main analytics may not have a separate recent bar: he often uses the global search in the tab header. For the operator, the “Recent” block is located above the operator workstation tiles: one click again opens the same mode (receipt, issue, audit, etc.).

## Where records come from

Any successful launch from the operations tile, global search, the "Run" button in help, a recent chip, or a transition from a card. The order is updated over time: the last procedure comes first. Launching only a menu page without a procedure is not written to the list.

## What it is not

Recent procedures are not a warehouse journal and do not replace “Analytics” → “warehouse journal”. The absence of a procedure on the list does not mean that the movement was not carried out yesterday. To audit balances, use the warehouse journal and document journal.

## Change organization and another PC

After “File” → “Change organization” your set of recent ones is shown. On another computer, the list is also different: the data is stored in this installation’s profile.

## Cleaning

There may not be an explicit “clear recent procedures” button in the interface: the list is gradually being replaced by new runs according to the limit. Recent menu pages (not procedures) are controlled by a separate “Recent” button in the tab header of the user and administrator.`,
  },
  {
    id: 'about',
    thesis: 'About the program',
    title: 'About the program',
    section: 'start',
    roles: ['admin', 'user', 'operator'],
    body: `Metrika is a desktop warehouse ERP based on Electron, React and SQLite. The organization’s data is stored in a database file on the installation disk.

## Multi-organization

One copy of the program on a computer can contain several organizations with separate databases. The switch is performed on the login window or by changing the organization in the application menu. Backup and recovery are performed for each database separately.

## Functional outline

Catalog and storage addresses, operational movements and formal acts, purchases and assembly projects, reserves, audits, document log, ABC and data quality, COM scanner, label printing and PDF. The admin, user, and operator roles define the framework of the interface; detailed rights are configured using ACL checkboxes.

## Version

See the build number in the “About” dialog from the account menu or header (the exact location depends on the role). The version refers to the program delivery and not to the warehouse data. Updating the application does not change the rules scheme without a migration performed by the installer.

## Reference materials

Description of menu sections: “Map of menu sections.” Accounting overview: “Metrika: warehouse accounting and operations.” Rights and Roles: The Roles section of this knowledge base.

## Technical support

Interface error texts are copied from the failure dialogs. action journal (“Debug and control”) stores notifications and errors associated with the session user. Provide the administrator with the event time and login if an incident analysis is needed.`,
  },
  {
    id: 'notify-center',
    thesis: 'Notifications',
    title: 'Notification Center (bell)',
    section: 'start',
    roles: ['admin', 'user', 'operator'],
    body: `In the header of the workplace (user, administrator and operator) there is a button with a bell icon. It opens the Notifications panel: brief messages about operation results, warnings, errors, and print cancellations.

## What does the bell show?

The counter on the bell shows the number of unread messages. Opening the panel marks the current set as read (the indicator goes off). The list is stored in the installation’s browser storage up to a limit (several dozen of the latest messages). The “Clear” button at the bottom of the panel removes accumulated lines from the screen, but does not cancel warehouse movements that have already been carried out.

## Typical texts

Successful receipt or debit, refusal due to rights or location scope, bin capacity exceeded, label printing failure, saving a theme or language, launching a procedure from help. The message level affects the formatting of the line (information, warning, error).

## Link to activity log

The same texts of many notifications are duplicated in “Debug and control” → “action journal” with the “Notifications” type and binding to the session login. The bell is responsible for instant feedback on the job site. action journal is needed to search by date, user and event type filter.

## What is not in notifications

Warehouse journal lines (ledger) do not go here. Each change in the balance is visible in “Analytics” → “warehouse journal”. For formal acts, see “Operations” → “Document Journal”. Do not confuse the three channels: bell, action journal, warehouse journal.

## If the panel is empty

This means that there were no recorded messages during the session or the list was cleared. Scanner and execution errors during active operation should appear both in the bell and during access in the action log. If both are missing, check the date filter in the log and that you are in the same organization.`,
  },
  {
    id: 'workspace-search',
    thesis: 'Search in the header',
    title: 'Global search in the header',
    section: 'start',
    roles: ['admin', 'user', 'operator'],
    body: `The “Global Search” field in the workspace header combines the search for catalog products and warehouse procedures. The same logic is available on the user's main page and in the operator's workstation (there is a field in the top panel). The administrator uses search above the tab bar.

## What is

As you enter, a drop-down list is formed: lines of goods (opening a card or going to “Catalog” → “Products”) and lines of procedures with the “Procedure” badge (launching the mode of receipt, issue, revision, movement, cancellation and other modes from the catalog of procedures). An empty request does not show any hints; if there are no matches, “Nothing found” is displayed.

## Priority for short words

Requests like “arrival”, “revision”, “moving”, “writing off”, “cancellation” usually raise the procedure above the goods. A long barcode or article often brings the product card to the first place. The scanner can enter the code directly into the field if the focus is in the search.

## Difference from searching in lists

On the “Catalogue” → “Products” or “Warehouse” → “Locations” page, only the rows of the current list are filtered. Global search in the header works across the entire nomenclature database and the register of procedures, regardless of the open tab.

## Rights

The procedure in the search results may be hidden or rejected at launch if the session does not have inventory or the required post_*. The product can be opened for reading, but card editing will be limited to the ACL. Location scope affects within the mode (bin selection), and not on the search itself.

## Related header elements

Nearby are the “Recent” and “Favorites” buttons for the menu pages (not to be confused with the recent procedures on the main page). The notification bell captures the result text after launching from a search.`,
  },
  {
    id: 'roles',
    thesis: 'Three roles',
    title: 'Roles and Interfaces',
    section: 'roles',
    roles: ['admin', 'user', 'operator'],
    body: `The account role determines the framework of the interface after logging in: which panels are visible by default and whether there is a side menu. Within the role, access to sections and document posting is specified by ACL checkboxes and, if necessary, location scope (list of allowed warehouses and bins).

## Administrator

Full client with side menu and analytical main. Available are “Company” (users, rights), “System” → “Settings”, backups, “Analytics” → “Quality”, “Debug and control”, console when the console right is granted. The administrator usually creates organizations, configures the scanner, grants access and monitors the integrity of the balances.

## User

Side menu, tabs, home with summary, search and action tiles. Suitable for office work with a warehouse, purchasing and projects with purchases, projects, etc. ticked. There is no required full-screen operator workstation: operations can be performed from tiles and procedures.

## Operator

Full screen operator workstation without side menu: procedure tiles, search, Shift panel, help and exit. ABC analytics, organization settings, and user cards are not shown in the interface, even if there are accidentally extra ACL checkboxes left in the database.

## Directory and article filter

In “System” → “Information” the list of articles is filtered by the role of the current session. General articles in the “Start” section are visible to all roles. Advanced admin topics are marked for admin only.

## Next steps

Post_* checkboxes and warehouse restrictions: article “ACL rights and warehouse restrictions”. Changing the role in the user card: “Changing the role of the account.” Workplaces by role: articles “User Workplace”, “Main Administrator”, a block of operator articles.`,
    tip: "Changing the role in the user's card takes effect the next time this account is logged in.",
  },
  {
    id: 'deep-rights',
    thesis: 'ACL rights',
    title: 'ACL rights and warehouse restrictions',
    section: 'roles',
    roles: ['admin', 'user', 'operator'],
    body: `Rights are configured by the administrator in the user card in the “Company” section (list of users of the organization). Two independent layers: visibility of menu sections and the right to carry out documents or operations (post_* and inventory).

## View and conduct

You can allow opening “Operations” → “Document Journal” without the right to write off. You can issue post_revision without cancel_stock, then you can accept the revision, but you cannot cancel someone else’s act. Before issuing rights, check the business process: who signs the documents, who only scans on shift.

## Typical checkboxes

post_writeoff (write-off act), post_surplus (surplus), post_regrade (regrade), post_disassemble (disassembly), post_revision (acceptance of revision), post_po_receive (acceptance of an order to a supplier), cancel_stock (cancellation of a completed warehouse act), inventory (operational movements and work with balances), purchases, projects, settings, console (command panel). The exact labels on the form correspond to your build.

## Location scope

The list of marked storage addresses limits the bins for operations. An empty list (nothing checked) means access to all bins in the organization. When restricted, movement requires the right to both the “from” and “to” bins. The message "There is no access to this warehouse" indicates a scope, not a program failure.

## Role is like a ceiling

The operator does not have full access to settings and users through the operator workstation interface. An administrator should not delete the admin role for himself without another active administrator: otherwise there is no one to restore rights.

## Audit of edits

Creating a user, changing a role, changing checkboxes and scope are written in “Debug and control” → “action journal”. Compare the time with complaints “it was still working yesterday” when analyzing requests to the accounting service.`,
  },
  {
    id: 'user-home',
    thesis: 'User Home',
    title: "User's workstation",
    section: 'roles',
    roles: ['user'],
    body: `After logging in under the user role, a side menu on the left opens, a strip of tabs and the main page “Home” → “Overview”. The screen is focused on mixed work: quick launch of procedures, monitoring of summary indicators without extensive administrator analytics.

## Upper zone

A greeting with a name, a search bar for products and procedures (the same logic as the global search in the tab header), and, if necessary, a notification bell in the work area header.

## Indicators

KPI strip: number of catalog items, total balance, quantity below the minimum, bin filling, income and issue for the current month (aggregates according to the organization). The numbers are interactive where they lead to the corresponding section of the menu.

## Operations

Recent chip procedures under search. Below, the tiles of operations are grouped by meaning (reception, shipment, control, directories). Each tile calls a registered procedure and is included in the recent ones.

## Right column

Attention blocks (low balances that require action) and a feed of the latest movements in the warehouse in a brief form. For the full story, open “Analytics” → “warehouse journal”.

## Difference from other roles

The administrator on the “Overview” sees expanded graphs and ABC slices. The operator does not use this main one: he immediately goes to the operator workstation with tiles on the entire screen.

## Navigation from home

Clicking on a KPI if there is a link will open the corresponding tab (for example, a list of products below the minimum). Global search in the header is available from any tab and duplicates the search bar to “Browse”. A bell in the header indicates rights denials when launching a tile.`,
  },
  {
    id: 'admin-home',
    thesis: 'Admin Panel',
    title: 'Administrative Home',
    section: 'roles',
    roles: ['admin'],
    body: `The main admin panel (“Home” → “Overview”) is the analytical center of the organization, and not a shift screen with a scanner. It answers the questions “what is happening in the warehouse” and “where are the risks in terms of balances”, and does not replace the procedures for arriving at the operator workstation.

## KPIs and cards

Summary indicators for the catalog and balances: volume of items, aggregated on_hand, positions below the minimum, bin loading, monthly turnover. Individual tiles can lead to “Analytics” → “Quality” or “Catalogue” → “Products”.

## Graphs and slices

Dynamics of movements, breakdown by category, lists of recent operations. The data is read from the same database as the warehouse journal: a discrepancy between the KPI and the journal signals a recalculation task or an import error.

## When not to use main

It is more convenient to launch operational arrival of pallets on shift under the user or operator through the “Incoming” tile or global search. The administrator's home page is not optimized for continuous scanning.

## Go to control

From the side menu: “Company” for users, “System” → “Settings” for the scanner and backup, “Debug and control” when investigating incidents. Global search in the tab header duplicates the quick launch of procedures without returning to “Overview”.

## Neighborhood with rights

The administrator sees partitions for which ACLs have not been cleared. It is better not to limit your own account to scope without a separate emergency admin.

## Data update

Indicators in the “Overview” are recalculated when returning to the tab and after performing operations in other windows. If the numbers diverge from the “warehouse journal”, first check the period filter on the chart, then open “Analytics” → “Quality” for inventory and ledger discrepancies.`,
  },
  {
    id: 'op-screen',
    thesis: 'operator workstation screen',
    title: 'Operator workstation screen',
    section: 'roles',
    roles: ['operator'],
    body: `After logging in under the operator role, a full-screen operator workstation opens. The side menu of ERP sections is hidden: the entire focus is on scanning, selecting a procedure and monitoring the current shift.

## Hat

On the left is calling by name. In the center is a line for a unified search for products and procedures. On the right is “Help” (opens “Information” with the operator filter), “Exit” or “← Menu” within the active mode. The notification bell shows the result of recent operations.

## Center tiles

Procedures are grouped into blocks (reception, shipment, others). If available, chips of recent procedures are displayed above the tiles. Clicking immediately enters the mode without bypassing the product catalog.

## Shift panel

On the right is a quick list of actions for the current session: scans, short signatures, contextual yellow button (accept revision, return focus to search, etc.). This is an on-screen shift log, not an accounting ledger.

## What's not on the screen

Main user KPI, ABC, user cards, backup settings. If necessary, the administrator temporarily logs in as user or admin.

## Window size

operator workstation is designed for a maximized window or the entire monitor screen of a data collection terminal. The narrow window compresses the tiles, but does not disable the scanner.

## Go inside the mode

After selecting a tile, the center of the screen is occupied by the procedure form: bin fields, quantity, scanning area. The “← Menu” button in the header saves incomplete input only where the mode allows it; otherwise the system will prompt you to confirm the exit. The COM scanner state is tied to the organization's settings and is common to all operator workstation modes.`,
  },
  {
    id: 'op-day',
    thesis: 'Working day',
    title: 'Typical Operator Working Day',
    section: 'roles',
    roles: ['operator'],
    body: `Operator change is built around a cycle: select a procedure, set the context (bins, quantity), scan products and addresses, check the “Shift” panel and notifications, if necessary, issue a document or open a product card.

## Start of shift

1. Log in to the desired organization using the operator account.
2. Make sure that the scanner responds (test scan in search or in arrival mode).
3. Select a tile, a recent procedure, or find a mode using a short word in the search.

## Main thread

Fill in the required mode fields (bin “from” and “to” for movement, quantity for batch receipt). Scan product barcodes; in the “Product + bin” mode, alternate the product and address. Read messages in the bell when there is a failure due to balance, reserve or scope.

## Control without stopping

The Shift panel shows the sequence of scans. The erroneous line can be removed from the shift list; this does not automatically reverse the warehouse: to roll back the movement, use the cancellation procedure or a statement according to the regulations.

## Completion

“← Menu” returns to the tiles without ending the session. "Exit" closes operator workstation and opens the login window. The warehouse journal for shift verification is opened by the boss under the user or admin role in “Analytics” → “warehouse journal”.

## Warehouse restrictions

If the administrator has set a location scope, work only in allowed addresses. Otherwise, every scan outside the list will end with a refusal with the text in the notification.

## Breaks and account changes

Exiting operator workstation does not cancel the completed movements. If another employee sits at the terminal, end the session with the “Logout” button and log in with your login: the warehouse journal stores a link to the ledger user.`,
    steps: [
      'Log in as operator and select a procedure.',
      'Specify bins and quantity according to the requirements of the mode.',
      'Scan goods and control the “Shift”.',
      'If there is a discrepancy, check the “warehouse journal” with the shift supervisor.',
    ],
  },
  {
    id: 'op-search',
    thesis: 'Search in operator workstation',
    title: 'Unified search for products and procedures',
    section: 'roles',
    roles: ['operator', 'user'],
    body: `One search line serves both the product catalog and the catalog of warehouse procedures. The operator sees her wearing the operator workstation header. The user duplicates the function on the main and global search tab headers. The administrator uses the same field above the tabs.

## Results

The dropdown list mixes product and procedure cards. Procedures are marked with a “Procedure” badge. Selecting a product opens a card or substitutes the item in the current mode if it is already active. Selecting a procedure launches the corresponding dialog or full screen mode.

## Input hints

Short Russian or Latin keywords (“arrival”, “issue”, “revision”, “undo”, “movement”) shift the ranking in favor of procedures. The full EAN barcode or internal SKU usually finds the item first. Spaces and case are not critical for most queries.

## Scanner in search

The COM scanner enters data into the active field. Before a series of scans in the arrival mode, move the focus from the search to the mode field, otherwise the code may open the card instead of swiping it. In the “Search” mode (lookup), the scan immediately searches for the product.

## Rights and Disclaimers

A procedure may appear in the list but fail with a permissions error when run. The product will open for viewing without editing rights. Location scope is checked when selecting bins within a mode.

## Link to recent ones

A successful launch from the search ends up in recent procedures. Repeated frequent mode is faster to open with the recents chip than to type the text again.`,
  },
  {
    id: 'op-shift',
    thesis: 'Shift list',
    title: 'Shift panel',
    section: 'roles',
    roles: ['operator'],
    body: `The right column of operator workstation is the “Shift” panel: a chronological list of actions in the current session (scans, confirmations, opening cards in lookup mode). The list helps the shift supervisor check the sequence without immediately going to the ERP logs.

## String contents

Typical line: time, brief description of the product or procedure, result (+1 arrival, refusal, card opened). Revision mode shows a set of scanned items before acceptance.

## Cleaning and deleting lines

Clearing the list or deleting a single line does not roll back the rest of the database. This is only a screen change buffer reset. To reverse a movement, use the procedure for canceling the last movement or drawing up an act according to the organization’s regulations.

## Yellow button

The lower contextual button changes according to the active mode: return focus to the search, open the card of the found product, confirm acceptance of the revision and other actions specified by the mode. The text on the button is duplicated by a hint in the center of the screen.

## Official story

For a legally significant story, open “Analytics” → “warehouse journal” (under the account with the menu) or ask the office to check “Operations” → “Document Journal” for acts. The Shift panel does not export to PDF.

## Collaboration

Several operators on different accounts have independent shift lists. Intersections are visible only in the general warehouse log by time and ledger user.

## Printing and errors

Messages about canceling label printing are duplicated in a bell and may appear as a line in the “Change” panel, if the mode supports it. Repeat printing from the product card under the user or admin role if the operator is not given access to the printer settings.`,
  },
  {
    id: 'op-limits',
    thesis: 'Operator restrictions',
    title: 'What is not available to the operator',
    section: 'roles',
    roles: ['operator'],
    body: `The operator role sets the ceiling of the interface: even with erroneous checkboxes in the user card, operator workstation will not show the organization settings, list of users, backup, console, database quality page and detailed ABC analytics.

## What is usually available

Inventory procedures (receipt, consumption, movement, placement, revision with issued post_revision), acts, if the administrator issued the corresponding post_*, search and product card within the rights, certificate and exit.

## Location scope

The message “There is no access to this warehouse” means: the user’s card contains an incomplete list of addresses. Expand the scope or remove the limitation (empty list = all addresses). The error appears before writing to the ledger, the stock balance does not change.

## Escalation to administrator

Introducing new products, editing categories, setting up a COM port, restoring a backup, recalculating balances from the ledger, editing ACLs are performed under admin. The operator transmits the time of the incident and the text of the notification.

## Temporary access

For a one-time office task, the administrator can issue a user account or perform the action himself without increasing the operator role in the card: the role change occurs at the next login (see the article “Changing the account role”).

## Typical shift requests

The operator will not open "System" → "Settings", "Company" for the user list, "Analytics" → "Quality" and "Debug and control" in operator workstation. If during a shift you need to edit the minimum product or create a bin, submit a request to the office or administrator with the article number, barcode and desired storage address.`,
  },
  {
    id: 'role-switch',
    thesis: 'Role change',
    title: 'Changing the account role',
    section: 'roles',
    roles: ['admin'],
    body: `The role (admin, user, operator) is stored in the organization’s user card. The administrator changes it in “Company” → organization and user management section when editing the selected account.

## When it comes into effect

The role change is applied the next time the account is successfully logged in. The currently open session is not rebuilt instantly: the user who remains logged in as user will continue to see the user menu until they log out.

## Interface effect

Switching to operator closes the side menu the next time you log in and opens operator workstation. Switching to admin adds the analytical main and a full set of sections with the ACL checkboxes saved. Switching to user removes operator workstation and returns the tiles to "Browse".

## ACL when changing role

Section and post_* checkboxes are not reset automatically. After changing the role to operator, it makes sense to check that unnecessary admin-only rights in the data are not granted (they are still hidden in operator workstation, but remain in the audit). Templates of rights when changing a role in the form can substitute a default set for the new role: confirm before saving.

## Security

Don't leave your organization without an active admin. If you demote yourself, check for another admin account. The role change event falls into “Debug and control” → “action journal”.

## Operation practice

To seasonally switch a storekeeper to office work, create a separate user account or temporarily change the role with a planned exit from the session, instead of sharing one login between two people.`,
    warn: 'Do not disable the last active administrator when performing a bulk role change.',
  },
];