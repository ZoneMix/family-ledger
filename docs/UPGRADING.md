# Upgrading

## The version lockstep rule (read this first)

`docker-compose.yml` pins the Actual Budget server image to an exact tag:

```yaml
image: actualbudget/actual-server:26.9.0
```

`package.json` pins the `@actual-app/api` client library to the matching exact version:

```json
"@actual-app/api": "26.9.0"
```

**These two numbers are a tested pair, not independent settings.** Actual's budget-file format can migrate when the server starts up on a newer version, and that migration is **one-way** — an older API client can't read a file a newer server has already migrated, and a newer client talking to an older server can hit API calls the server doesn't support yet. Bumping either one alone risks:

- The dashboard failing to connect or misreading budget data after a server auto-migration
- `seed-demo.js` or the split-transaction endpoint calling an API method that changed shape between versions

**Never bump the server image tag or the `@actual-app/api` version independently.** Only take an upgrade when both have been updated together and tested — i.e., pull a tagged release of this repo rather than hand-editing one version number.

As of 26.9.0, Actual's server container images moved to Node 24 (32-bit ARM users should use the `:26.9.0-alpine` tag instead); this does not affect the dashboard's own `node:22-alpine` base, since `@actual-app/api` only requires Node >= 20.

## Upgrade procedure

1. **Back up first.** Always, no exceptions — a bad migration is not reversible from inside Actual.

   ```bash
   ./backup.sh
   ```

   This briefly pauses `actual-server` for a consistent snapshot (restarted automatically afterward, even on failure) and tars `actual-data/` (Actual's server-side budget data) and `state/` (this dashboard's net worth snapshot history) into `backups/family-ledger-<timestamp>.tar.gz` — or `.tar.gz.age` if `BACKUP_AGE_RECIPIENT` is set, see [README.md](../README.md#backups).

2. **Pull the new version.** If you're tracking releases:

   ```bash
   git pull
   ```

   Check the diff on `docker-compose.yml` and `package.json` — a real upgrade PR from this project changes the `actualbudget/actual-server` tag and the `@actual-app/api` version together. If you only see one of them change, something's wrong — don't proceed.

3. **Rebuild and restart:**

   ```bash
   docker compose up -d --build
   ```

   (`./update.sh` does steps 2-3 for you, but intentionally does **not** touch the pinned server version on its own — see the comment at the top of `update.sh`.)

4. **Watch the logs on first boot after an upgrade:**

   ```bash
   docker compose logs -f actual-server
   ```

   A version bump that includes a data migration will log it here. Let it finish before opening the dashboard.

## Rollback

Because budget-file migrations are one-way, there is no supported "downgrade the server and keep your data" path. If an upgrade goes wrong:

1. Stop the stack: `docker compose down`
2. Restore the backup taken in step 1: extract `backups/family-ledger-<timestamp>.tar.gz` back over `actual-data/` and `state/`
3. Check out the previous tagged release of this repo (`git checkout <previous-tag>`)
4. `docker compose up -d --build`

If you didn't take a backup before upgrading, your only recourse is Actual's own export/import (gear icon → Settings → Export budget), if you happened to have a recent one, or your `./backup.sh` cron history if the daily 3am job was enabled during `./setup.sh`.

## 1.1.0 → 2.0.0

The page is new and everything behind it stays. Your budget, `.env`, `config.json`, `goals.json`,
`networth.json` and the net worth history work as they are, and both Actual versions stay at 26.9.0.
See [CHANGELOG.md](../CHANGELOG.md#200---2027-01-01) for the full list of changes.

1. **Back up first:** `./backup.sh`.
2. Run `./update.sh`, which pulls the new version and rebuilds the dashboard.
3. Open the dashboard once on each phone. It picks up the new page by itself. If a phone still shows
   the old one, close the app and open it again.
4. To get the new icon, remove the app from the home screen and add it again.

Things that moved:

| In version 1 | In version 2 |
|---|---|
| Tap on the header to hide amounts | "Hide amounts" under More on a phone, or at the bottom of the menu |
| Refresh and sync buttons in the footer | "Refresh now" and "Sync now" under Accounts |
| Category pill of an entry | Open the entry, then tap its category |
| Tap on an amount to split | Open the entry, then "Split entry" |
| Monthly report at the end of the page | "Month report" at the end of Budget |

To look at it before you upgrade, run `npm run demo` in a copy of the repository.

If you go back to 1.1.0, check out the older version and run `docker compose up -d --build`. Nothing in
your data has changed, so there is no backup to restore.

If you read `/api/budget` from a script of your own, it keeps working. Version 2 only adds keys.

## 1.0.0 → 1.1.0

See [CHANGELOG.md](../CHANGELOG.md#110---2026-09-09) for the full list of changes — this is a
security-hardening release, no breaking changes.

1. **Back up first:** `./backup.sh`.
2. `git pull`, then `docker compose up -d --build`. Both images change: `actual-server` moves to
   26.9.0 (see the lockstep rule above) and the dashboard image is rebuilt with the new server-side
   hardening and the self-hosted fonts.
3. Every new setting (`READ_ONLY`, `BIND_ADDR`, `TRUST_PROXY`, `ACTUAL_FILE_PASSWORD`,
   `BACKUP_AGE_RECIPIENT`) is off/default unless you opt in — your existing `.env` needs no edits
   to keep working exactly as before.
4. `.env` will be re-chmodded to `600` automatically the next time `./setup.sh` runs. To pick that
   up sooner, run `chmod 600 .env` by hand now.
