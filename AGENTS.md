# The Family Ledger Agent Guide

Self-hosted family budget PWA sitting in front of Actual Budget (`Node 22 + Express + @actual-app/api`, vanilla ES-module frontend with zero build step). Public GPL-3.0-only repository (`ZoneMix/family-ledger`).

## Context Pointers

- **Module architecture, routes, demo and `/api/budget` cache shape**: read `docs/agents/architecture.md`.
- **Anything a person sees (screens, words, color, motion)**: read `docs/agents/design.md`.
- **Human setup, configuration, and upgrade guides**: `README.md`, `docs/README.md`, `docs/CONFIGURATION.md`, `docs/UPGRADING.md`.
- **Contribution rules and issue tracking**: `CONTRIBUTING.md`, `docs/agents/issue-tracker.md`.

## Hard Invariants

- **Public repo hygiene**: Keep all docs, fixtures, and examples strictly generic (zero personal finances, private hostnames, or internal IPs).
- **Version lockstep**: `actualbudget/actual-server` in `docker-compose.yml` and `@actual-app/api` in `package.json` are a tested pair; upgrade both together (`docs/UPGRADING.md`).
- **Mixed units convention**: Everything in `/api/budget` is integer cents (`totals`, `categoryGroups`, `accounts`, `recentTransactions`) EXCEPT `networth` and `goals`, which are dollar floats due to rounding in `src/networth.js`. Preserve that contract.
- **Optional panels degrade cleanly**: When `config.json`, `goals.json`, or `networth.json` is absent, hide the corresponding UI panel client-side without raising errors.
- **Single env entry point**: Only `src/config.js` reads `process.env`. `READ_ONLY=true` (`src/read-only.js`) blocks sync, recategorize, and split routes in both UI and API.
- **No budget's names in code**: Group, category, payee and account names differ in every household. `public/js/groups.js` matches common words and nothing may depend on a particular name.
- **Any currency**: Only `public/js/format.js` writes money, from `CURRENCY` and `LOCALE`.
- **The demo follows the server**: It runs `src/api.js` itself, so keep that file and its imports free of Express and Node, and give `demo/book.js` and `src/actual-rest.js` every method `src/actual.js` gains.
- **Shell hygiene**: Avoid heredocs (`<<`) in shell scripts and commands (`CONTRIBUTING.md`).

## Verification

```bash
npm run lint:syntax
npm test              # No install needed; also checks the page rules, contrast and the demo
npm run lint:css      # Fails if public/css/ has a class or property nothing uses
npm run demo          # Look at the change on made-up data, at phone and laptop width
```

The pre-push hook runs the checks listed in `.githooks/pre-push`. Turn it on once per clone: `git config core.hooksPath .githooks`
