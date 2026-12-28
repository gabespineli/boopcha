# Boopcha

Local dashboard preview with fictional records ending December 28, 2026. All changes, including saved edits, reset on reload. Use synthetic data only. No credentials, database or hosted project required. The supplied Boopcha artwork is in public/boopcha.png.

Use Node 24.x and npm. Run `npm ci`, then `npm run dev -- --hostname 127.0.0.1` and open [the dashboard](http://127.0.0.1:3000/dashboard).

Run `npm run lint`, `npm run typecheck` and `npm run build`. For browser tests install Chromium once with `npx playwright install chromium`, then run `npm test`. Tests start an isolated local server on port 3191. Stop other dev servers in this checkout first, or run `$env:TEST_LOCAL_PREVIEW='1'; npm test` in PowerShell to check the running preview on port 3000.

See [scope](docs/requirements.md), [decisions](docs/decisions.md) and [migration](docs/data-migration.md). Do not deploy this unauthenticated preview. Before any release, verify separate Boopcha access, local migrations, private auth and RLS, environment isolation and owner approval.
