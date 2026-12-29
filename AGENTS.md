# Boopcha

Private dashboard for a Philippine kombucha business. Production uses Supabase administrator sign-in and append-only revisions. Development uses synthetic records or an isolated private workbook preview.

- Start with git status and relevant files. Keep tool output narrow. Skip generated files, lockfile dumps, broad history, the original chat and tracker unless needed.
- Read README.md for commands, docs/requirements.md for workflows, docs/decisions.md for open rules or reference paths, docs/data-migration.md only for import work. Update the relevant file when decisions change. Keep this file short.
- Work only in Boopcha. Kabe Studios is a read-only UI reference. Preserve its dashboard shell, styling and interactions. Never reuse its data, secrets, accounts, branding or services.
- Three modules only. Sales & Expenses excludes all Events money. The sales checkmark means paid. Fulfillment is independent. Can Inventory tracks empty, Strawberry Hibiscus and Ginger Lemon. Overview and Settings support them. Use PHP centavos and Asia/Manila. Unknown is distinct from zero.
- Never commit private records or secrets. Keep synthetic fixtures separate. No further remote changes, deployment or import without further direction.
- Follow existing Next.js App Router, strict TypeScript and plain CSS. Check relevant installed Next guides in node_modules/next/dist/docs/ for unfamiliar APIs. Run relevant checks and verify desktop and mobile for UI changes.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
