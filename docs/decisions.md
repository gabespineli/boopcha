# Engineering decisions

Use the [Kabe main snapshot](https://github.com/gabespineli/kabe-studios/tree/3388384ae3099d04d3c77b46b7d4c7e181a584d4) read-only. Reference src/features/dashboard/ for shell, navigation, page-frame, ui, table-header, table-selection and overview, plus src/app/globals.css. Preserve Inter, Lucide, Recharts, plain CSS and responsive behavior. Use the supplied Boopcha logo and a warm berry, coral, peach and cream palette. Keep operational copy short and friendly. Boopcha owns all business logic.

Sample records live in src/features/dashboard/sample.ts. Figures illustrate layout only. The 7/30-day chart ends on the latest regular record. Events never feed regular totals.

Supabase CLI initialized on main for Boopcha Dashboard (tqjktedpvgymkrpiczuk). The linked database is production. Validate migrations locally first. Migration 20261229072424 establishes self-read administrator membership with RLS. A server-only session helper is available. Production reads authenticated revisions with RLS. A single revision covers all modules and inventory adjustments. The file-based preview is restricted to local development. No synthetic fallback is allowed in production.

Before financial automation confirm Cost, payment recognition, consignment and expense month. Before stock automation confirm sorting, flavor breakdowns, release stage, linked purchases, event allocation versus final deduction and returns. Before launch confirm users, opening counts, thresholds and cutover.
