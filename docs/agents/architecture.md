# Architecture Reference (Agent)

## Server Modules (`server.js` and `src/`)

`server.js` bootstraps configuration, connects to Actual Budget, starts the refresh and bank-sync intervals, registers Express routes, and handles graceful shutdown.

- `src/config.js`: Sole reader of `process.env` plus optional `config.json`, `goals.json`, and `networth.json`.
- `src/actual.js`: Connection lifecycle and query wrapper over `@actual-app/api`.
- `src/refresh.js`: Builds the cached `/api/budget` payload polled by the frontend every 30s.
- `src/bank-sync.js`: Periodic bank-connector sync timer (independent of cache refresh).
- `src/auth.js`: Optional `DASHBOARD_PASSWORD` HMAC cookie gate (stateless, no session store).
- `src/read-only.js`: Optional `READ_ONLY` middleware returning 403 on sync, recategorize, and split routes.
- `src/routes.js`: Static PWA assets, login, `/api/budget`, `/api/health`, `/api/refresh`, `/api/sync`.
- `src/transactions-routes.js`: `/api/transactions/month`, inline category PATCH, and split transaction endpoint.
- `src/networth.js`: Monthly net worth snapshotting (`state/networth-snapshots.json`) and goal funding.

## Frontend (`public/`)

Vanilla ES modules loaded directly by the browser with no bundler (`public/js/{util,state,chart,sections,ledger,main}.js`, `index.html`, `login.html`, `styles.css`, `sw.js`). All read views render from the single `GET /api/budget` payload.

## `/api/budget` Payload Keys

`month`, `dayOfMonth`, `daysInMonth`, `year`, `monthNum`, `updatedAt`, `app` (`title`, `currency`, `locale`, `baseSplitEnabled`, `hiddenPayees`, `readOnly`), `totals` (`budgeted`, `spent`, `income`, `toBudget`, `base`, `discretionary`), `categoryGroups`, `accounts`, `recentTransactions`, `categoryOptions`, `incomePrediction`, `networth`, `goals`, `bankSync`.
