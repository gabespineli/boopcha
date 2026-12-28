# Boopcha Supabase

Initialized with Supabase CLI 3.8.0 and PostgreSQL 17. The dashboard preview runs independently.

For local development, start Docker Desktop and run `npx supabase@3.8.0 start` from the repository root. Keep CLI state, secrets and tracker data out of Git.

The dedicated Boopcha Dashboard project is production. On a fresh checkout, `npx supabase@3.8.0 link --project-ref tqjktedpvgymkrpiczuk` sets the local CLI target. Verify it with `npx supabase@3.8.0 migration list --remote`. Linking does not enable application persistence.
