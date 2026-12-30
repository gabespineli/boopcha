# Boopcha Supabase

Initialized with Supabase CLI 3.8.0 and PostgreSQL 17. The dashboard preview runs independently.

For local development, start Docker Desktop and run `npx supabase start` from the repository root. Keep CLI state, secrets and tracker data out of Git.

The dedicated Boopcha Dashboard project is production. On a fresh checkout, `npx supabase link --project-ref tqjktedpvgymkrpiczuk` sets the local CLI target. Verify it with `npx supabase migration list --remote`. Linking does not enable application persistence.

The initial migration creates an empty administrators table. Only a trusted database operator can enroll a verified Auth user. Signed-in users can read their own membership. Public sign-up alone grants no dashboard membership.

Configure .env.local from .env.example with the Boopcha publishable key. No service secret is needed. The server helper in src/lib/supabase/server.ts is for route handlers and server actions. A private setup link authorizes creation of a confirmed administrator account. The operator verifies the recipient before sharing the link. Remove administrator membership to revoke dashboard access.

The server checks the session and membership on every ledger request. Postgres enforces administrator access independently. Every save appends a complete dashboard_revisions snapshot. A stale revision is rejected and must be reconciled before retrying. Never reset or reseed production from a local preview. When recovering, inspect historical versions and append an approved correction. Keep product images small because revisions include image data.

Validate migrations locally before a hosted push. Check the target and pending files with npx supabase db push --remote --dry-run. After schema changes regenerate src/lib/supabase/database.types.ts with npx supabase gen types --remote --schema public.

PIN sign-in requires a server-only random BOOPCHA_PIN_SECRET and Supabase secret key. Use the operator commands in the root README. PIN sign-in is limited to five attempts per account per 15 minutes. Development bypasses sign-in. Never log PINs, passwords or link tokens.
