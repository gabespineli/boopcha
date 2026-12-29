# Boopcha Supabase

Initialized with Supabase CLI 3.8.0 and PostgreSQL 17. The dashboard preview runs independently.

For local development, start Docker Desktop and run `npx supabase start` from the repository root. Keep CLI state, secrets and tracker data out of Git.

The dedicated Boopcha Dashboard project is production. On a fresh checkout, `npx supabase link --project-ref tqjktedpvgymkrpiczuk` sets the local CLI target. Verify it with `npx supabase migration list --remote`. Linking does not enable application persistence.

The initial migration creates an empty administrators table. Only a trusted database operator can enroll a verified Auth user. Signed-in users can read their own membership. Public sign-up alone grants no dashboard membership.

Configure .env.local from .env.example with the Boopcha publishable key. No service secret is needed. The server helper in src/lib/supabase/server.ts is for route handlers and server actions. Sign-in, session refresh middleware and route protection are pending. Keep preview records out of production.

Validate migrations locally before a hosted push. Check the target and pending files with npx supabase db push --remote --dry-run. After schema changes regenerate src/lib/supabase/database.types.ts with npx supabase gen types --remote --schema public.
