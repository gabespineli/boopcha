# Boopcha

Development defaults to synthetic records that reset on reload. The optional [local workbook preview](docs/data-migration.md) loads a private seed in development and saves committed edits in this browser. Local development needs no hosted project.

Use Node 24.x and npm. Run `npm ci`, then `npm run dev -- --hostname 127.0.0.1` and open [the dashboard](http://127.0.0.1:3000/dashboard).

Run `npm run lint`, `npm run typecheck` and `npm run build`. For browser tests install Chromium once with `npx playwright install chromium`, then run `npm test`. Tests start an isolated local server on port 3191. Stop other dev servers in this checkout first, or run `$env:TEST_LOCAL_PREVIEW='1'; npm test` in PowerShell to check the running preview on port 3000.

See [scope](docs/requirements.md), [decisions](docs/decisions.md) and [migration](docs/data-migration.md).

Production runs at https://boopcha.vercel.app with Supabase passwordless sign-in and administrator-only data access. Use the same browser to request and open the email link. Production does not read the local workbook file or browser edits. See supabase/README.md for configuration and concurrency behavior.
