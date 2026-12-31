// demo/answers.js: the server's own routes (src/api.js) over a budget in memory. It needs
// no Express and nothing of Node, so the same demo runs in a small server (demo/serve.js)
// and in the page itself (demo/transport.js).

import { openBook } from './book.js';
import { household } from './household.js';
import { createRouter } from './router.js';
import { registerApi } from '../src/api.js';
import { createBankSyncEngine } from '../src/bank-sync.js';
import { dayIn } from '../src/calendar.js';
import { createRefreshEngine } from '../src/refresh.js';

export const TITLE = 'Parker Ledger';
const SYNCED_AGO_MS = 74 * 60 * 1000;

// Net worth by month, kept in memory: the methods of src/snapshots.js.
function snapshotsOf(earlier) {
  let kept = earlier.map(s => ({ ym: s.month, total: s.total, liquid: null }));
  return { all: () => kept, save: (entry) => { kept = [...kept.filter(s => s.ym !== entry.ym), entry]; } };
}

// The last pull went well for every account but one.
async function lastSync(book, stuck) {
  const results = (await book.accounts()).filter(a => !a.offbudget)
    .map(({ id, name }) => (name === stuck.account ? { id, name, ok: false, error: stuck.error, durationMs: 900 } : { id, name, ok: true, durationMs: 700 }));
  return {
    lastSyncAt: new Date(Date.now() - SYNCED_AGO_MS).toISOString(), lastSyncStatus: 'partial',
    lastSyncError: `1 of ${results.length} failed: ${stuck.account}`, lastSyncDurationMs: 2300, results,
  };
}

function localDay() {
  const now = new Date();
  return [now.getFullYear(), now.getMonth() + 1, now.getDate()].map(n => String(n).padStart(2, '0')).join('-');
}

// today: 'YYYY-MM-DD', the day it is on this computer unless given.
// → answer(method, url, body), which resolves to { status, body }.
export function createDemo({ today = localDay(), currency = 'USD', locale = 'en-US' } = {}) {
  const house = household(today);
  const actual = openBook(house);
  const config = {
    demo: true, readOnly: false, appTitle: TITLE, currency, locale, tz: 'UTC',
    app: { baseCategories: house.baseCategories, hiddenPayees: ['Starting Balance'] },
    goals: house.goals, networth: house.networth,
  };
  const now = () => new Date(`${today}T12:00:00Z`);
  const log = () => {};
  const refreshEngine = createRefreshEngine({ config, actual, snapshots: snapshotsOf(house.earlierNetWorth), log, now });
  const bankSyncEngine = createBankSyncEngine({ actual, refreshEngine, log });
  const { app, handle } = createRouter();
  registerApi(app, { config, actual, refreshEngine, bankSyncEngine, log, currentMonth: () => dayIn(config.tz, now()).month });
  const started = lastSync(actual, house.stuck).then((telemetry) => {
    refreshEngine.setBankSyncTelemetry(telemetry);
    return refreshEngine.refresh();
  });
  return async (method, url, body) => {
    await started;
    return handle(method, url, body);
  };
}
