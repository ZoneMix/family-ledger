# The Family Ledger

A calm self-hosted family dashboard for [Actual Budget](https://actualbudget.org), on every phone in the house.

![A tour of the app on a phone: what is left to spend, filing an entry, the budget, and the month before](docs/screenshots/tour.gif)

<sub>Every picture here shows the demo's made-up household.</sub>

## What is this?

Actual Budget is a great envelope budgeting app, built for 1 person at work in a full budgeting tool. The rest of the household mostly wants to know "how are we doing this month?" from a phone. The Family Ledger sits in front of your Actual server and answers that on a single screen. It shows what is left to spend, the few things that need somebody, and the rest of the money 1 tap further.

It does not replace Actual. It reads the same budget through Actual's own API, and it can file, split and sync. The budgeting itself still happens in Actual.

## Try it with sample data

You need [Node.js](https://nodejs.org) 22 or newer, and nothing else. There is no Actual server, no Docker and no install step.

```bash
git clone https://github.com/ZoneMix/family-ledger.git
cd family-ledger
npm run demo
```

Open the address it prints. You get the whole app with an invented household, dated from today. File an entry, split one or sync the banks, and it all works. Changes live in memory and are gone when you stop it.

`npm run demo:build` writes the same demo to `demo-site/` as plain files. They run from any folder of any web server, and the page asks no server for its figures.

## Features

- **Home** shows what is left to spend, how much that is a day, and what needs doing. That can be a bank that stopped updating, a charge that looks paid twice, entries without a category, or overspending. Each opens to the screen that settles it, or can be put off.
- **Budget** lists every group and category with what is left, in any month you have. A group opens to its categories, and a category to its entries. A laptop also draws its last 6 months.
- **Entries** can be searched, narrowed to a group, filed under another category and split.
- **Accounts** shows every balance, whether the banks are up to date, and a button to sync them now.
- **Goals** *(optional)* follow a category, a debt or an amount you enter.
- **Net worth** builds its own history month by month, and can include a house or a car. It stays covered until you tap it.
- **Month report** sums up income and spending, the largest entries, and what went over.
- **Hide amounts** masks every number and name before you hand someone your phone.
- **Any currency** and number format that your browser knows.
- **An optional password** of its own, and a read-only mode for the rest of the household.
- **Installs like an app**, and follows the light or dark setting of the device.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/laptop-dark.png">
  <img alt="The app on a laptop, with the budget groups in a list and one category with its last 6 months opened beside it" src="docs/screenshots/laptop-light.png">
</picture>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/phones-dark.png">
  <img alt="4 screens on a phone: Home, Budget, Entries and Accounts" src="docs/screenshots/phones-light.png">
</picture>

## What you need

- A computer that stays on at home, such as a Raspberry Pi, an old laptop or a small NAS box
- No spare computer? It runs just as well on your everyday machine with [Docker Desktop](https://docs.docker.com/desktop/), and is reachable while that machine is awake
- [Docker](https://docs.docker.com/engine/install/) and the Docker Compose plugin (setup.sh offers to install these for you on Debian-family Linux)
- About 10 minutes

You do **not** need to know how to program. If you can copy-paste a command into a terminal, you can run this.

## The 10-minute setup

```bash
git clone https://github.com/ZoneMix/family-ledger.git
cd family-ledger
./setup.sh
```

The script walks you through everything:

1. Checks that Docker is installed and running
2. Asks a few basic questions (app title, timezone, ports, an optional dashboard password)
3. Starts Actual Budget and waits for it to come up
4. Has you open Actual in your browser, set a server password, and click "Start fresh" to create your budget
5. Connects the dashboard to that budget automatically. If it cannot find the Sync ID, it walks you through copying it
6. Builds and starts the dashboard, and offers to schedule a daily automatic backup

When it's done, it prints the URLs for both the dashboard and Actual itself.

Prefer a full visual walkthrough? See the companion blog post, [Self-hosting a budget app: a beginner's guide](https://zonemix.tech/blog/self-host-budget-app-beginners-guide/). It was written for version 1, so its pictures look different.

### Fill Actual with sample data

To try the whole stack, Actual included, before you connect real accounts:

```bash
./seed-demo.sh
```

This puts a few months of made-up entries into your new, empty budget. It refuses to run on a budget that already has entries in it.

## Put it on your phone

Open the dashboard URL from setup (`http://<your server's LAN IP>:3100`) in your phone's browser while connected to your home Wi-Fi, then use "Add to Home Screen" (Safari on iOS) or the browser's install prompt (Chrome on Android). It behaves like a normal app from there, with no App Store.

Over HTTPS the page itself also opens without a network, because browsers allow that on a secure address only. Tailscale Serve and the Caddy overlay both provide one. Your figures are never stored on the phone, so they need the connection.

## Everyday use

- Tap any row to open it. A laptop shows it beside the list
- Tap an entry, then its category to change it, or "Split entry" to divide it
- The arrows beside the month show an earlier or a later one
- Accounts has "Sync now" for the banks and "Refresh now" for the figures
- "Hide amounts" is under More on a phone, and at the bottom of the menu on a laptop
- Everything updates on its own. The page asks for new figures every 30 seconds, and the server syncs with your banks on a schedule

## Configuration

Everything is set through environment variables in `.env` (written for you by `./setup.sh`) plus a few optional JSON files at the repo root for things like goals and net worth assets.

| Variable | Required | Description |
|---|---|---|
| `ACTUAL_PASSWORD` | Yes | Your Actual Budget server password |
| `ACTUAL_SYNC_ID` | Yes | The Sync ID of the budget file to display |
| `APP_TITLE` | No | Title in the menu, the browser tab and on the home screen (default: "The Family Ledger") |
| `TZ` | No | Timezone for month/day calculations |
| `DASHBOARD_PORT` / `ACTUAL_PORT` | No | Host ports (defaults: 3100 / 5006) |
| `CURRENCY` / `LOCALE` | No | Number/date formatting |
| `DASHBOARD_PASSWORD` | No | Optional login for the dashboard itself |
| `READ_ONLY` | No | Set `true` to disable bank sync, recategorizing, and splitting |

See [docs/CONFIGURATION.md](docs/CONFIGURATION.md) for the full variable table, the optional `config.json` / `goals.json` / `networth.json` files with copy-paste examples, and how the Caddy overlay works.

## Away from home

**This project is designed to run on your home network, not to be exposed directly to the public internet.** For checking the budget while you're out, the recommended approach is [Tailscale](https://tailscale.com/). Install it on your server and on your phone, and you get a private, encrypted connection back to your home dashboard with no ports opened to the internet.

If you'd rather put a real domain in front of it with automatic HTTPS (and you understand the tradeoff of exposing it publicly), there's an optional Caddy overlay:

```bash
docker compose -f docker-compose.yml -f docker-compose.caddy.yml up -d
```

See [docs/CONFIGURATION.md](docs/CONFIGURATION.md#away-from-home-the-caddy-overlay) for the setup steps.

Either way, you can also restrict which network interface the dashboard binds to by setting `BIND_ADDR` in `.env` (for example `BIND_ADDR=127.0.0.1` when Caddy fronts the stack, or `BIND_ADDR=100.x.y.z` for your Tailscale IP to expose it on the tailnet only, instead of every interface).

## Security

A few defaults worth knowing, whether you're keeping this on a trusted home LAN or exposing it further:

- **Set `DASHBOARD_PASSWORD`** to 12+ characters in `.env`. The dashboard prints a warning at startup if it's unset, since anyone who can reach the port can view and edit the budget.
- **`READ_ONLY=true`** turns the dashboard into a viewer for the rest of the household. Bank sync, recategorizing, and splitting are all disabled, in the UI and at the API.
- **`BIND_ADDR`** restricts which network interface gets published. Set it to `127.0.0.1` when Caddy fronts the stack, or your Tailscale IP to publish on the tailnet only, instead of every interface by default.
- The session cookie is marked `Secure` automatically once the dashboard is reached over HTTPS (Caddy overlay, Tailscale Serve), with nothing to configure.
- **Without a login** only the sign-in page, its styles and icon, and `/api/health` answer. `/api/health` only ever returns `{"ok": true|false}`.
- **End-to-end-encrypted budgets are supported**. Set `ACTUAL_FILE_PASSWORD` to the encryption password you chose in Actual.
- **Backups pause Actual for a consistent snapshot, are verified before the script reports success, and can be encrypted at rest** with `BACKUP_AGE_RECIPIENT` (see [Backups](#backups) below).

See [docs/CONFIGURATION.md](docs/CONFIGURATION.md) for the full variable table.

## Updating

```bash
./backup.sh   # always back up first
./update.sh   # git pull + rebuild the dashboard
```

**Important:** the Actual Budget server version and this dashboard's Actual client library are pinned together on purpose and tested as a pair. `./update.sh` intentionally does not touch the server version. Don't bump one without the other. [docs/UPGRADING.md](docs/UPGRADING.md) has the full lockstep rule, the upgrade procedure, and what changes with version 2.

## Backups

```bash
./backup.sh
```

Tars up your Actual data and dashboard state into `backups/`, keeping the newest 14 (override with `KEEP=N ./backup.sh` for a different count). If `actual-server` is running, it's briefly stopped for a consistent snapshot (the dashboard keeps running off its cache in the meantime, so you'll see a few seconds of sync errors in its logs, which is normal) and restarted automatically afterward, even if the backup itself fails. If you've deliberately taken Actual down yourself, the script leaves it down, because it only restarts what it stopped. Every archive is verified before the script reports success. One that fails to read is deleted and the script exits with an error rather than leaving a silently-corrupt backup in `backups/`.

Say yes to the daily 3am cron job during `./setup.sh` and this happens automatically.

**Encrypt backups at rest:** set `BACKUP_AGE_RECIPIENT` in `.env` to an [age](https://github.com/FiloSottile/age) public key and `backup.sh` writes `family-ledger-<timestamp>.tar.gz.age` instead of a plain tarball. Generate a keypair with:

```bash
age-keygen -o key.txt   # prints the public key (age1...); put that in BACKUP_AGE_RECIPIENT and keep key.txt safe and offline
```

Restore an encrypted backup with:

```bash
age -d -i key.txt family-ledger-<timestamp>.tar.gz.age | tar -xz
```

Either way, **copy `backups/` somewhere off this machine**, since a backup on the same disk as the thing it's backing up won't survive a dead disk. For extra safety, also use Actual's own built-in "Export budget" (gear icon -> Settings) now and then. It produces a portable `.zip` independent of this project entirely.

## Troubleshooting

- **"Port already in use"**: something else on your server is using 3100 or 5006. Re-run `./setup.sh` and pick different ports, or free up the ones you want.
- **Wrong password**: the dashboard login (if you set one) is separate from Actual's own server password. Check which one the error is actually about.
- **A "warming up" message / 503**: the dashboard just started and hasn't finished its first data pull yet. Give it a few seconds and refresh.
- **Phone can't connect**: make sure your phone is on the same home Wi-Fi as the server. This dashboard isn't reachable from outside your home network unless you've set up Tailscale or the Caddy overlay (see above).

## FAQ

**Is it private?** Yes. Everything runs on your own hardware, talks only to your own Actual server, and there's no telemetry or external calls of any kind. Your financial data never leaves your network unless you choose to expose it (Tailscale keeps it private even then, and a public domain via the Caddy overlay is your call to make). Your `.env` file holds your Actual server password and is created owner-read-only (permissions `600`) by `setup.sh`.

**Can I use Actual's end-to-end encryption?** Yes. Set `ACTUAL_FILE_PASSWORD` (or `ACTUAL_FILE_PASSWORD_FILE`) in `.env` to the encryption password you chose in Actual. See [docs/CONFIGURATION.md](docs/CONFIGURATION.md).

**Where do the colors of my groups come from?** From their names. A group called "Food" or "Car" gets the color and icon that go with the word, and any other name gets a color that is still free.

**What if the project dies / stops being maintained?** Your actual financial data lives in Actual Budget, not in this dashboard. This project only reads and lightly edits it through Actual's API. You can export your full budget anytime from Actual itself (gear icon -> Settings -> Export budget) as a portable file, whether or not this dashboard exists.

## Credits

Built on top of [Actual Budget](https://actualbudget.org), an excellent open-source budgeting app. This project is **not affiliated with or endorsed by** the Actual Budget team. It is an independent dashboard that talks to Actual's API.

## Using with Claude Code

This project includes a `CLAUDE.md` that gives Claude Code the module map, the `/api/budget` payload shape, the cents-vs-dollars convention and the design rules.

```bash
claude    # Start Claude Code: reads CLAUDE.md automatically
```

## License

GPL-3.0-only: see [LICENSE](LICENSE).

Copyright (c) 2026 ZoneMix.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md)

## Documentation

- Human guides: [docs/README.md](docs/README.md), [docs/CONFIGURATION.md](docs/CONFIGURATION.md), [docs/UPGRADING.md](docs/UPGRADING.md)
- Agent guide: [AGENTS.md](AGENTS.md), [docs/agents/architecture.md](docs/agents/architecture.md) and [docs/agents/design.md](docs/agents/design.md)
