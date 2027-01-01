# Architecture Reference (Agent)

## Server (`server.js` and `src/`)

`server.js` loads the configuration, connects to Actual Budget, starts the refresh and bank sync intervals, serves the Express app and shuts down cleanly.

- `src/config.js`: the only reader of `process.env`, and of the optional `config.json`, `goals.json` and `networth.json`.
- `src/actual.js`: the connection to Actual, over `@actual-app/api`. `src/actual-rest.js` is the other one, over the REST API, used when `ACTUAL_API_URL` is set. `connect(config)` of either answers `{ actual, close }`, and `actual` has the same methods in both. Nothing else talks to Actual.
- `src/queries.js`: every query, as plain data for both connections. Actual applies only the first operator of a condition, so each one gets a condition of its own.
- `src/refresh.js`: builds the cached `/api/budget` answer from `src/payload.js` (totals, pace, entries, expected income) and `src/networth.js` (net worth, goals).
- `src/snapshots.js`: 1 net worth figure a month, in `state/networth-snapshots.json`.
- `src/bank-sync.js`: asks the banks, 1 account at a time, and records which one failed.
- `src/api.js`: every `/api` route but the login. The routes for months, entries and categories are in `src/budget-month.js`, `src/transactions-routes.js` and `src/category-activity.js`.
- `src/routes.js`: the Express app around it, with the static files, the login and the headers.
- `src/auth.js`: the optional `DASHBOARD_PASSWORD` cookie, without a session store.
- `src/read-only.js`: answers 403 to sync, recategorize and split when `READ_ONLY` is set.
- `src/app-files.js`: the manifest with the household's title, and the service worker with a hash of `public/` in its cache name, so every changed file reaches every phone.
- `src/calendar.js`, `src/ids.js`: months and days in the household's timezone, and the check of an id.

`src/api.js` and what it imports use neither Express nor Node, because the demo runs the same code in a browser.

## Routes

| Route | Answer |
|---|---|
| `GET /api/budget` | the current month, polled every 30 s |
| `GET /api/budget/month?month=` | totals and categories of any month |
| `GET /api/transactions/month?month=` | the entries of a month |
| `GET /api/categories/:id/activity?month=` | 6 months of a category, and its entries in that month |
| `PATCH /api/transactions/:id` | sets or clears a category |
| `POST /api/transactions/:id/split` | splits an entry |
| `POST /api/refresh`, `POST /api/sync` | asks Actual now, asks the banks now |
| `GET /api/health` | `{ ok }`, the only route besides the login that needs no password |

## `/api/budget` Payload Keys

`month`, `dayOfMonth`, `daysInMonth`, `year`, `monthNum`, `updatedAt`, `app` (`title`, `currency`, `locale`, `baseSplitEnabled`, `hiddenPayees`, `readOnly`, `demo`), `totals` (`budgeted`, `spent`, `income`, `toBudget`, `base`, `discretionary`), `pace` (`day`, `cumulative`, `byGroup`), `categoryGroups`, `budgetBounds`, `accounts`, `recentTransactions`, `categoryOptions`, `incomePrediction`, `networth`, `goals`, `bankSync`.

Amounts are integer cents, except in `networth` and `goals`, which are in whole units of the currency.

## Frontend (`public/`)

Vanilla ES modules, loaded by the browser as they are. There is no build step and no dependency. [design.md](design.md) has the rules for how it looks.

- `app.js` starts the page. `js/live.js` fetches the payload and holds an update back while someone types or picks.
- `js/router.js` reads the address `#/place/kind/id`, and `js/shell.js` draws it: 1 screen on a phone, the list and the opened row on a laptop.
- `screens/<place>/<place>.js` is 1 place each: `home`, `budget`, `entries`, `accounts`, `goals`, `networth`. It exports `list`, `rows`, `first` and sometimes `up`, and it is loaded when it is first opened.
- `js/parts.js` builds the pieces of a screen, `js/format.js` writes money and dates, `js/groups.js` gives groups their color and icon, `js/privacy.js` hides amounts and names.
- `js/transport.js` is the only file that asks the server. The demo replaces it.
- `sw.js` stores every file for offline use and never stores an answer of `/api`.

## Demo (`demo/`)

`npm run demo` serves the app on made-up data and `npm run demo:build` writes the same demo as static files.

- `demo/household.js` and `demo/spending.js` are the invented household, dated from today. `demo/envelopes.js` carries its envelopes from month to month as Actual does.
- `demo/book.js` keeps it in memory and has the same methods as `src/actual.js` and `src/actual-rest.js`. A new method needs one in all 3.
- `demo/answers.js` runs `src/api.js` over that book with `demo/router.js` in place of Express, so the demo cannot drift from the server's answers.
- `demo/serve.js` is the small local server. `demo/build.js` copies `public/` and the modules the demo needs, and puts `demo/transport.js` in place of `js/transport.js`, so the page answers itself.
