# Migration notes

Keep the tracker outside Git. Reconcile detail rows privately before import. Can Sales has combined April–May data, omitted rows in totals, unchecked records, missing amounts and inconsistent notes. Monthly Expenses has omitted labor, a possible duplicated event expense and a missing amount. Review Events with zero revenue and positive quantities. Monthly Sales is empty. Can Inventory zeros are placeholders.

Preserve reporting periods without inventing dates or flavors. Distinguish missing and zero. Use stable source keys, review exceptions, reconcile by period and event, and repeat a dry run to check for duplicates. Establish stock from a dated physical count. Do not deduct historical sales again.

## Local workbook preview

Run the development server bound to 127.0.0.1 on port 3000 only. Set BOOPCHA_LOCAL_WORKBOOK=1 in the ignored .env.development.local file. The local seed lives in %LOCALAPPDATA%/Boopcha/tracker-v1.json outside the checkout. The workbook is never modified. The seed is a one-time snapshot, not a live link. Never serve this preview through a tunnel, proxy or shared host.

Open http://127.0.0.1:3000/dashboard. The workbook disclosure above the heading explains provisional fields and allows a confirmed reset. Only committed state goes into IndexedDB (boopcha-tracker-v1) in this browser profile. Use one tab for editing. Clearing site data loses edits. Reset restores all modules from the original seed on reload. Port 3191 and the automated test fixture use the synthetic dataset.

Orders have sequential IDs and carry the source row. A combined period uses its last month. Undated records use day one. Imported orders use unspecified flavors and placeholder fulfillment. Missing amounts are flagged as provisional zero and affect totals until corrected. Event expenses already included in the event breakdown are excluded from regular expenses. Inventory and product rates are illustrative. Never use preview placeholders as production facts.

## Production

Revision one contains the workbook detail rows. Source row numbers and generated display IDs are distinct. April and May share a reporting period. Month-only entries stay out of daily analytics. Unrecorded prices, fulfillment, sale types and opening inventory remain null. Event amounts stay in Events. The overlapping event expense is excluded from regular expenses. The recorded zero revenue for October remains zero pending review. Inventory needs a physical count and price schedules require operator entry. Browser preview changes never sync to production.
