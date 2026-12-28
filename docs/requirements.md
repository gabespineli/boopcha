# Dashboard scope

Phase 1 supports navigation, chart comparisons, search, sorting, detail dialogs and a settings preview. Values and thresholds are illustrative. Editing is in memory only. Authentication is future work.

- Overview compares regular activity across 7 or 30 days. Keep event results independent everywhere.
- Sales & Expenses combines flexible can pricing and monthly expenses. Derive monthly sales less recorded expenses. Flag incomplete periods. Allow optional expense quantities.
- Can Inventory distinguishes buying empty cans from preparing each flavor. Plan separate thresholds, traceable receipts, sorting, releases and corrections. Never infer revenue from stock-outs.
- Events compares revenue less expenses per event. Allow non-can receipts.
- Settings covers account, business and stock warnings. Avoid storefront or generic ERP features.

Sales & Expenses defaults to All months in the current Manila year, with All years available. Month and Year filters apply across all three views and use dates from regular sales and expenses. Can Sales and Monthly Expenses group editable entries under collapsible monthly subtotals. Sorting stays within each month. Filtered subtotals reflect matches. Category totals are a separate expense view. Expenses accept item, optional quantity and amount with an optional category. Blank categories use Uncategorized. Only a sales payment checkbox indicates payment. No row selection. Payment and fulfillment changes are staged individually until Save.

Inventory shows on-hand, reserved and available quantities. The preview treats pending order and event holds as physically present but unavailable. Reservations identify each source and flavor split. Fill cans stages a manual one-for-one transfer from empties to finished flavors in the local preview. Show thresholds in Settings only. Confirm reservation and release timing before implementing writes.

Can Sales uses Customer, Order (can quantity) and Cost. The Order cell opens a flavor breakdown with a live total. Done or clicking outside stages valid counts for Save or Discard. Escape or Cancel drops only that popover edit. Quantity edits preserve the recorded cost. Can Sales dates use MM/DD/YYYY. Searchable notes appear in a dedicated column or beneath mobile records with notes. Order and Cost are right-aligned, with monthly can and peso totals in their respective columns. The sheet checkmark means paid. Payment and fulfillment are independent. The local preview simulates releasing reserved cans on fulfillment and restoring them on undo. Review the release rule before implementing real stock movements. Monthly figures still include all recorded sales pending confirmation of recognition rules.

Events defaults to All months and filters by start month using a dropdown. It opens with expandable blocks showing itemized costs and income, separate can counts and calculated totals. Missing amounts stay pending. Preview entries and edits last until reload. Never copy event entries into regular sales or expenses.
The black sidebar contains Overview, Sales & Expenses, Can Inventory, Events and Account. Reach settings via Account. Inventory has All stock, Reservations, Pricing and Price History, with alerts inline. Both sales statuses use independently clickable checkboxes.

Batch sales and expenses accept multiple rows, including pasted spreadsheet columns. Unspecified flavors never change stock. Edit source entries directly and use the shared Save or Discard bar. Reservations and financial aggregates are derived. Changes last until reload. Real inventory corrections will need an audit trail and reasons.

Pricing preview uses illustrative rates per sale type and effective date. Add sale sums both flavor counts and calculates each total at the applicable per-can or whole-pack rate. Partial packs and missing rates require a manual total. Typed and pasted amounts stay fixed until the user switches back to automatic pricing. Price History groups recorded orders (including unpaid) by sale type and effective period. Estimated unit costs never enter monthly expenses automatically. Confirm pricing models, cost categories and pack rules before persistence.
