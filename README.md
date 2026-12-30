# Boopcha

Development defaults to synthetic records that reset on reload. The optional [local workbook preview](docs/data-migration.md) loads a private seed in development and saves committed edits in this browser. Local development needs no hosted project.

Use Node 24.x and npm. Run `npm ci`, then `npm run dev -- --hostname 127.0.0.1` and open [the dashboard](http://127.0.0.1:3000/dashboard).

Run `npm run lint`, `npm run typecheck` and `npm run build`. For browser tests install Chromium once with `npx playwright install chromium`, then run `npm test`. Tests start an isolated local server on port 3191. Stop other dev servers in this checkout first, or run `$env:TEST_LOCAL_PREVIEW='1'; npm test` in PowerShell to check the running preview on port 3000.

See [scope](docs/requirements.md), [decisions](docs/decisions.md) and [migration](docs/data-migration.md).

Production runs at https://boopcha.vercel.app with administrator PIN sign-in. Use the private links below to enroll accounts. Production does not read the local workbook file or browser edits. See supabase/README.md for configuration and concurrency behavior.

## Private administrator links

From the Boopcha repository on a trusted computer with Node 24 and Supabase CLI access to production, run one command per person. If needed, first run npx supabase login and npx supabase link --project-ref tqjktedpvgymkrpiczuk.

```powershell
npm run invite -- person@example.com
```

Open the printed local file and send its entire URL privately to the verified recipient. Whoever holds it can set the PIN and get full administrator access. The recipient enters the same six digits twice and signs in. No email is sent, and no deployment or environment change is needed. Delete your local copy after handoff.

Each link expires after 24 hours. Running the same command again replaces a pending invitation. Use the following commands separately for an existing administrator's PIN reset or to cancel an unused link.

```powershell
npm run invite -- person@example.com reset
npm run invite -- person@example.com cancel
```

Cancel does not revoke an active account. A reset link can change the PIN of an existing administrator. Verify the requester's identity before sharing it. A failed setup after redemption requires a new link. If an Auth user exists without membership, inspect the account before proceeding.
