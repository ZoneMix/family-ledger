# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [2.0.0] - 2027-01-01

A new app on the same budget. Your data, `.env` and the 3 optional JSON files stay as they are. See
[docs/UPGRADING.md](docs/UPGRADING.md#110--200) for the upgrade steps and where things moved.

### Changed

- **The whole page is new.** Instead of 1 long scroll there are places of their own: Home, Budget,
  Entries, Accounts, and Goals and Net worth when you have them. A phone shows 1 figure and 1 short
  list at a time. A laptop shows the list with the opened row beside it, and the charts there.
- Home leads with what is left to spend, how much that is a day, and what needs doing. A bank that
  stopped updating, a charge that looks paid twice, entries without a category and overspending each
  open to the screen that settles them, or can be put off.
- A category that spent more than its month, but still had money from earlier months, now says
  "Covered" instead of counting as overspent.
- Accounts leads with what is on budget, the cash less the cards. Off-budget accounts have a sum of
  their own.
- Every group has a color and an icon, chosen from the words in its name and the same on every screen.
- Every screen has an address of its own, so the back button, a reload and a bookmark work. A
  bookmark of a month from version 1 still opens that month.
- The page uses the fonts of the device. The bundled Fraunces and Figtree files are gone.
- "Hide amounts" is a button in the menu instead of a tap on the header.
- The new icon reaches a phone when the app is added to its home screen again.

### Added

- `npm run demo` opens the app on a made-up household, with no Actual server, no Docker and no
  install. Edits work and stay in memory. `npm run demo:build` writes the same demo as static files.
- A category opens to its last 6 months and its entries, from the new route
  `GET /api/categories/:id/activity?month=YYYY-MM`.
- `/api/budget` has 2 new keys, `pace` (spending by day and group) and `app.demo`. Nothing was
  renamed or removed.
- The dashboard can read and change the budget through actual-budget-rest-api 3 instead of connecting
  to Actual itself. Set `ACTUAL_API_URL` and `ACTUAL_API_TOKEN`. The direct connection stays the
  default. See [docs/CONFIGURATION.md](docs/CONFIGURATION.md#through-the-rest-api).
- Amounts, hidden amounts and the split form follow any `CURRENCY` and `LOCALE`, including signs
  after the number, decimal commas and other digits.
- The figure at the top changes digit by digit when it changes, and screens slide on a phone.
  Nothing moves for people whose device asks for less motion.
- Tests for the routes, the sign-in, the page's rules, contrast and color-blind sight, offline use
  and the demo.

### Fixed

- The entries of an earlier month, a category's history and the expected income no longer count what
  came after the month.
- A change that arrives while the figures are being read is no longer left for the next refresh.
- The service worker stores every file of the page, and an update that changes any file reaches every
  phone without a version number to remember.

## [1.1.0] - 2026-09-09

Response to an external security review. No breaking changes for an existing install — every new
setting is off by default. See [docs/UPGRADING.md](docs/UPGRADING.md#100--110) for the upgrade steps.

### Security

- Bumped `actualbudget/actual-server` and `@actual-app/api` to 26.9.0 (exact pin, kept in lockstep
  per [docs/UPGRADING.md](docs/UPGRADING.md)) and added an `overrides.qs` pin to `^6.16.0`, clearing
  all 7 npm audit advisories (3 high, 4 moderate) that came from express's transitive `qs` dependency.
- `/api/health` now returns only `{"ok": true|false}`. The fields it used to expose
  (`refreshing`, `syncing`, `updatedAt`, `lastError`, `bankSync`) were reachable without
  authentication and are no longer sent there — that detail now lives on `/api/budget`, which
  sits behind the login gate.
- Every `/api/*` response now carries `Cache-Control: private, no-store`, so a shared browser,
  proxy, or device cache never holds onto budget data.
- The session cookie is marked `Secure` automatically when the dashboard is reached over HTTPS
  (Caddy overlay, Tailscale Serve); plain-HTTP LAN logins are unaffected.
- Added `TRUST_PROXY` (default: private ranges only) so the login rate limiter can't be fooled by
  a spoofed `X-Forwarded-*` header from outside the LAN, while a legitimate reverse proxy is
  still trusted.
- Added `BIND_ADDR` to restrict which network interface the published ports listen on — e.g.
  `127.0.0.1` behind the Caddy overlay, or a Tailscale IP to publish on the tailnet only.
- The dashboard now warns loudly at startup when `DASHBOARD_PASSWORD` is unset, and refuses to
  start if it's set but shorter than 12 characters. `setup.sh`'s prompt re-asks until the
  password is empty or 12+ characters.
- `setup.sh` now writes `.env` with `0600` permissions (umask + `chmod`, covering a pre-existing
  file too) instead of default permissions.
- Added `ACTUAL_FILE_PASSWORD` (and `ACTUAL_FILE_PASSWORD_FILE`) so an end-to-end-encrypted
  Actual budget can be read. Every secret variable — `ACTUAL_PASSWORD`, `DASHBOARD_PASSWORD`,
  `ACTUAL_FILE_PASSWORD` — now also accepts a `<NAME>_FILE` path (the Docker secrets convention);
  the direct variable wins if both are set.
- `public/index.html` no longer loads fonts from `fonts.googleapis.com` — Fraunces and Figtree
  are now bundled and served from this project, so the browser makes zero requests off the host
  machine to render the page. The README's "no telemetry or external calls of any kind" claim is
  now literally true.

### Added

- `READ_ONLY=true` turns the dashboard into a viewer: automatic and manual bank sync,
  recategorizing, and splitting are disabled, both in the UI (the sync button hides, category
  pills and split amounts become inert) and at the API (403 on the affected routes).
- `backup.sh` now stops `actual-server` before archiving, so the tarball isn't a snapshot of a
  live, mid-write SQLite database.
- Every backup archive is now verified before the script reports success (`gzip -t` + `tar -tzf`
  for a plain archive, an age-header check for an encrypted one); a failed verification deletes
  the bad archive and exits with an error instead of leaving a silently-corrupt backup behind.
- Added `BACKUP_AGE_RECIPIENT`: set it to an [age](https://github.com/FiloSottile/age) public key
  and `backup.sh` streams straight into `age`, writing `family-ledger-<timestamp>.tar.gz.age`
  instead of a plain tarball.
- `backup.sh` now reads `KEEP` from the shell environment (`KEEP=30 ./backup.sh`) to override how
  many backups it keeps, instead of a hardcoded 14.

### Changed

- Transaction splitting now uses `@actual-app/api`'s native `updateTransaction(id, { subtransactions })`
  (fixed upstream in Actual 26.8.0, [actualbudget/actual#8467](https://github.com/actualbudget/actual/pull/8467))
  instead of this project's delete-and-recreate workaround. Verified live against 26.9.0: one call
  now produces the parent plus N children correctly, preserves `imported_id`/payee/date/cleared,
  and survives `sync()` and a fresh `downloadBudget`.

### Fixed

- `backup.sh` no longer unconditionally restarts `actual-server` — it only restarts what it
  itself stopped, so a household member's deliberate downtime survives the next cron backup.
- Added `set -o pipefail` to `backup.sh` so a `tar` failure on the age-encryption path is no
  longer masked by `age` itself "succeeding" on partial input; the script now deletes the partial
  archive and exits with an error.
- Rewrote the backup-pruning loop to avoid piping through `head`, which could trigger a `SIGPIPE`
  in the upstream `sort` under `pipefail` and make a successful backup report failure to cron.

## [1.0.0] - 2026-07-31

Initial release.
