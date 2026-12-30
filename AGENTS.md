# The Family Ledger Agent Guide

Self-hosted family budget PWA sitting in front of Actual Budget (`Node 22 + Express + @actual-app/api`, vanilla ES-module frontend with zero build step). Public GPL-3.0-only repository (`ZoneMix/family-ledger`).

## Context Pointers

- **Module architecture and `/api/budget` cache shape**: read `docs/agents/architecture.md`.
- **Human setup, configuration, and upgrade guides**: `README.md`, `docs/README.md`, `docs/CONFIGURATION.md`, `docs/UPGRADING.md`.
- **Contribution rules and issue tracking**: `CONTRIBUTING.md`, `docs/agents/issue-tracker.md`.

## Hard Invariants

- **Public repo hygiene**: Keep all docs, fixtures, and examples strictly generic (zero personal finances, private hostnames, or internal IPs).
- **Version lockstep**: `actualbudget/actual-server` in `docker-compose.yml` and `@actual-app/api` in `package.json` are a tested pair; upgrade both together (`docs/UPGRADING.md`).
- **Mixed units convention**: Everything in `/api/budget` is integer cents (`totals`, `categoryGroups`, `accounts`, `recentTransactions`) EXCEPT `networth` and `goals`, which are dollar floats due to rounding in `src/networth.js`. Preserve that contract.
- **Optional panels degrade cleanly**: When `config.json`, `goals.json`, or `networth.json` is absent, hide the corresponding UI panel client-side without raising errors.
- **Single env entry point**: Only `src/config.js` reads `process.env`. `READ_ONLY=true` (`src/read-only.js`) blocks sync, recategorize, and split routes in both UI and API.
- **Shell hygiene**: Avoid heredocs (`<<`) in shell scripts and commands (`CONTRIBUTING.md`).

## Verification

```bash
node --check server.js
node --test test/*.test.js
node scripts/dev/css-audit.mjs   # Fails if public/styles.css has unused selectors
```

The pre-push hook runs the checks listed in `.githooks/pre-push`. Turn it on once per clone: `git config core.hooksPath .githooks`
