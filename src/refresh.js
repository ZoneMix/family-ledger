// src/refresh.js: keeps the /api/budget payload in memory and rebuilds it from Actual.

import { monthBounds } from './budget-month.js';
import { dayIn, firstDay, lastDay, monthsBefore } from './calendar.js';
import { buildGoals, buildNetworth } from './networth.js';
import { INCOME_MONTHS, RECENT_FETCHED, buildPayload, findCategory, predictIncome } from './payload.js';

const NEVER_SYNCED = {
  lastSyncAt: null, lastSyncStatus: 'none', lastSyncError: null, lastSyncDurationMs: null, results: [],
};

// The page can do without some parts of the payload, so one that fails is null, not the
// end of the refresh.
async function orNull(log, what, work) {
  try {
    return await work();
  } catch (err) {
    log(`${what} failed (non-fatal):`, err.message);
    return null;
  }
}

async function incomeAhead(actual, budgetMonth, month) {
  const income = findCategory(budgetMonth, 'Income');
  if (!income) return null;
  return predictIncome(await actual.entriesInCategory(income.id, firstDay(monthsBefore(month, INCOME_MONTHS)), lastDay(monthsBefore(month, 1))));
}

async function readBudget({ config, actual, snapshots, log, now }) {
  const today = dayIn(config.tz, now());
  const { month } = today;
  const budgetMonth = await actual.month(month);
  const accounts = await actual.accounts();
  const savedAt = new Date().toISOString();
  return {
    config, today, budgetMonth, accounts,
    recent: await actual.recentEntries(RECENT_FETCHED),
    monthRows: await orNull(log, 'month pace', () => actual.entriesBetween(firstDay(month), lastDay(month))),
    // Without them the month picker steps on, and the server answers 404 past either end.
    bounds: await orNull(log, 'budget bounds', async () => monthBounds(await actual.months())),
    incomePrediction: await orNull(log, 'income prediction', () => incomeAhead(actual, budgetMonth, month)),
    networth: await orNull(log, 'networth build', () => buildNetworth({ accounts, month, manualAssets: config.networth, snapshots, savedAt })),
    goals: buildGoals({ goalsConfig: config.goals, categoryNamed: (name) => findCategory(budgetMonth, name), accounts }),
  };
}

// now() is the day the budget is read for.
export function createRefreshEngine({ config, actual, snapshots, log, now = () => new Date() }) {
  let cache = null;
  let running = null;
  let isAskedAgain = false;
  let lastError = null;
  let bankSync = NEVER_SYNCED;

  async function readOnce() {
    const started = Date.now();
    try {
      log('refresh started');
      await actual.sync();
      const read = await readBudget({ config, actual, snapshots, log, now });
      cache = buildPayload({ ...read, updatedAt: new Date().toISOString(), bankSync: { ...bankSync } });
      lastError = null;
      log(`refresh complete in ${Date.now() - started}ms (${cache.categoryGroups.length} groups, ${cache.recentTransactions.length} recent txns)`);
    } catch (err) {
      lastError = err.message;
      log('refresh FAILED:', err.message);
    }
  }

  async function readUntilSettled() {
    do {
      isAskedAgain = false;
      await readOnce();
    } while (isAskedAgain);
    running = null;
  }

  // Asked for during a refresh, it reads once more: what changed may have been read already.
  function refresh() {
    if (running) isAskedAgain = true;
    else running = readUntilSettled();
    return running;
  }

  return {
    refresh,
    getCache: () => cache,
    isRefreshing: () => running !== null,
    getLastError: () => lastError,
    getBankSyncTelemetry: () => bankSync,
    setBankSyncTelemetry: (telemetry) => { bankSync = telemetry; },
  };
}
