// The server's routes and what they are built from, over a stand-in for Actual: src/api.js,
// refresh.js, payload.js, transactions-routes.js, category-activity.js, bank-sync.js.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createRouter } from '../demo/router.js';
import { registerApi } from '../src/api.js';
import { createBankSyncEngine } from '../src/bank-sync.js';
import { buildPace, predictIncome, splitTotals } from '../src/payload.js';
import { createRefreshEngine } from '../src/refresh.js';

const id = (n) => `11111111-1111-4111-8111-${String(n).padStart(12, '0')}`;
const [FOOD, RENT, PAY] = [id(1), id(2), id(3)];
const log = () => {};
const category = (cid, name, budgeted, spent) => ({ id: cid, name, budgeted, spent, balance: budgeted + spent, hidden: false });
const MONTH = {
  totalBudgeted: -160000, totalSpent: -103000, totalIncome: 200000, toBudget: 40000,
  categoryGroups: [
    { id: id(10), name: 'Living', budgeted: 160000, spent: -103000, balance: 57000, categories: [category(FOOD, 'Groceries', 60000, -3000), category(RENT, 'Rent', 100000, -100000)] },
    { id: id(11), name: 'Money in', is_income: true, categories: [{ id: PAY, name: 'Income', hidden: false }] },
  ],
};
const rowOf = (n, over = {}) => ({
  id: id(100 + n), date: '2026-10-04', amount: -1000, 'payee.name': 'Corner Coffee', category: FOOD, 'category.name': 'Groceries',
  'account.name': 'Checking', 'account.offbudget': false, is_parent: false, is_child: false, transfer_id: null, ...over,
});

// A server on 5 October, over `actual`: the stand-in with what a test changes about it.
async function serve({ actual = {}, config = {} } = {}) {
  const calls = [];
  const stand = {
    sync: async () => {}, months: async () => ['2026-09', '2026-10', '2026-11'], month: async () => MONTH,
    accounts: async () => [{ id: id(20), name: 'Checking', offbudget: false, balance: 12300 }, { id: id(21), name: 'Old', closed: true, balance: 0 }],
    recentEntries: async () => [rowOf(1)], entriesBetween: async () => [rowOf(1)], entriesInCategory: async () => [rowOf(1)],
    entry: async () => ({ id: id(101), amount: -1000, is_parent: false }),
    setCategory: async (...args) => { calls.push(['setCategory', ...args]); }, split: async (...args) => { calls.push(['split', ...args]); },
    syncBank: async (...args) => { calls.push(['syncBank', ...args]); }, ...actual,
  };
  const settings = {
    appTitle: 'Test', currency: 'EUR', locale: 'de-DE', tz: 'UTC', readOnly: false, goals: [], networth: null, app: { baseCategories: [], hiddenPayees: ['Starting Balance'] }, ...config,
  };
  const snapshots = { all: () => [], save: () => {} };
  const refreshEngine = createRefreshEngine({ config: settings, actual: stand, snapshots, log, now: () => new Date('2026-10-05T12:00:00Z') });
  const bankSyncEngine = createBankSyncEngine({ actual: stand, refreshEngine, log });
  const { app, handle } = createRouter();
  registerApi(app, { config: settings, actual: stand, refreshEngine, bankSyncEngine, log, currentMonth: () => '2026-10' });
  return { ask: handle, calls, refreshEngine };
}
const served = async (options) => {
  const server = await serve(options);
  await server.refreshEngine.refresh();
  return server;
};

describe('GET /api/budget', () => {
  it('answers 503 until Actual has been read, and keeps the last figures when it stops', async () => {
    let isDown = false;
    const { ask, refreshEngine } = await serve({ actual: { sync: async () => { if (isDown) throw new Error('unreachable'); } } });
    assert.deepEqual([(await ask('GET', '/api/budget')).status, (await ask('GET', '/api/health')).body], [503, { ok: false }]);
    await refreshEngine.refresh();
    isDown = true;
    assert.deepEqual((await ask('POST', '/api/refresh')), { status: 500, body: { status: 'error', error: 'unreachable' } });
    assert.equal((await ask('GET', '/api/budget')).status, 200);
  });

  it('reads once more when it is asked to during a refresh', async () => {
    let amount = -1000;
    let reads = 0;
    const { ask, refreshEngine } = await serve({ actual: {
      recentEntries: async () => {
        reads += 1;
        const rows = [rowOf(1, { amount })];
        if (reads === 1) {
          amount = -2500;
          refreshEngine.refresh();
          refreshEngine.refresh();
        }
        return rows;
      },
    } });
    await refreshEngine.refresh();
    assert.equal((await ask('GET', '/api/budget')).body.recentTransactions[0].amount, -2500);
    assert.deepEqual([reads, refreshEngine.isRefreshing()], [2, false]);
  });

  it('is in cents, without closed accounts, and with the settings of the household', async () => {
    const { ask } = await served();
    const { body } = await ask('GET', '/api/budget');
    assert.deepEqual(body.totals, { budgeted: 160000, spent: 103000, income: 200000, toBudget: 40000, base: null, discretionary: null });
    assert.deepEqual(body.accounts, [{ id: id(20), name: 'Checking', offbudget: false, balance: 12300 }]);
    assert.deepEqual([body.app.currency, body.app.locale, body.app.demo], ['EUR', 'de-DE', false]);
    assert.deepEqual([body.month, body.dayOfMonth, body.daysInMonth], ['2026-10', 5, 31]);
  });

  it('does without a part that fails', async () => {
    const { ask } = await served({ actual: { months: async () => { throw new Error('no'); }, entriesBetween: async () => { throw new Error('no'); } } });
    const { status, body } = await ask('GET', '/api/budget');
    assert.deepEqual([status, body.budgetBounds, body.pace], [200, null, null]);
    assert.equal(body.categoryGroups.length, 1);
  });

  it('lists the parent of a split and not its parts', async () => {
    const rows = [rowOf(1, { is_parent: true, category: null }), rowOf(2, { is_child: true }), rowOf(3, { is_child: true })];
    const { ask } = await served({ actual: { recentEntries: async () => rows } });
    const { recentTransactions } = (await ask('GET', '/api/budget')).body;
    assert.deepEqual(recentTransactions.map(t => [t.id, t.isParent]), [[id(101), true]]);
  });
});

describe('what the payload works out', () => {
  const groups = [{ name: 'Living', categories: [{ id: FOOD, name: 'Groceries', budgeted: 60000, spent: 3000 }, { id: RENT, name: 'Rent', budgeted: 100000, spent: 100000 }] }];

  it('sets the base categories apart', () => {
    assert.deepEqual(splitTotals(groups, ['Rent']), { base: { budgeted: 100000, spent: 100000 }, discretionary: { budgeted: 60000, spent: 3000 } });
  });

  it('adds up the spending of each day, with the parts of a split and no base category', () => {
    const rows = [
      rowOf(1, { date: '2026-10-01', amount: -500 }), rowOf(2, { date: '2026-10-03', amount: 200 }), rowOf(3, { date: '2026-10-03', category: RENT, amount: -100000 }),
      rowOf(4, { date: '2026-10-02', is_parent: true, amount: -900 }), rowOf(5, { date: '2026-10-02', is_child: true, amount: -900 }), rowOf(6, { date: '2026-10-09', amount: -1 }),
    ];
    assert.deepEqual(buildPace({ rows, groups, baseCategories: ['Rent'], day: 3 }), { day: 3, cumulative: [500, 1400, 1200], byGroup: [{ name: 'Living', days: [500, 900, -200] }] });
  });

  it('expects the average income of 3 months', () => {
    assert.equal(predictIncome([{ amount: 300000 }, { amount: 300000 }, { amount: 60000 }]).predicted, 220000);
  });
});

describe('changing an entry', () => {
  it('gives it a category, or takes it away', async () => {
    const { ask, calls } = await served();
    assert.equal((await ask('PATCH', `/api/transactions/${id(101)}`, { category: RENT })).status, 200);
    assert.equal((await ask('PATCH', `/api/transactions/${id(101)}`, { category: null })).status, 200);
    assert.deepEqual(calls, [['setCategory', id(101), RENT], ['setCategory', id(101), null]]);
  });

  it('refuses what is not an id before Actual sees it', async () => {
    const { ask, calls } = await served();
    assert.equal((await ask('PATCH', '/api/transactions/abc', { category: RENT })).status, 400);
    assert.equal((await ask('PATCH', `/api/transactions/${id(101)}`, { category: 'Rent' })).status, 400);
    assert.equal((await ask('PATCH', `/api/transactions/${id(101)}`)).status, 400);
    assert.deepEqual(calls, []);
  });

  it('splits it into parts that come to its amount', async () => {
    const { ask, calls } = await served();
    const splits = [{ category: FOOD, amount: -600, notes: 'lunch' }, { category: null, amount: -400 }];
    assert.deepEqual((await ask('POST', `/api/transactions/${id(101)}/split`, { splits })).body, { status: 'split', count: 2 });
    assert.deepEqual(calls, [['split', id(101), [{ category: FOOD, amount: -600, notes: 'lunch' }, { category: null, amount: -400, notes: null }]]]);
  });

  it('refuses parts that do not add up, a single one, and an entry that is split already', async () => {
    const split = async (splits, actual) => (await (await served({ actual })).ask('POST', `/api/transactions/${id(101)}/split`, { splits })).status;
    const half = { category: FOOD, amount: -500 };
    assert.equal(await split([half, { category: FOOD, amount: -400 }]), 400);
    assert.equal(await split([{ category: FOOD, amount: -1000 }]), 400);
    assert.equal(await split([half, { category: FOOD, amount: -500.5 }]), 400);
    assert.equal(await split([half, half], { entry: async () => ({ id: id(101), amount: -1000, is_parent: true }) }), 409);
    assert.equal(await split([half, half], { entry: async () => null }), 404);
  });
});

describe('READ_ONLY', () => {
  it('blocks every change and still reads', async () => {
    const { ask, calls } = await served({ config: { readOnly: true } });
    const changes = [['PATCH', `/api/transactions/${id(101)}`, { category: RENT }], ['POST', `/api/transactions/${id(101)}/split`, {}], ['POST', '/api/sync']];
    for (const change of changes) assert.equal((await ask(...change)).status, 403, change[1]);
    assert.deepEqual(calls, []);
    assert.equal((await ask('POST', '/api/refresh')).status, 200);
    assert.equal((await ask('GET', '/api/budget')).body.app.readOnly, true);
  });
});

describe('POST /api/sync', () => {
  it('goes on past a bank that fails, and says which', async () => {
    const accounts = async () => [{ id: id(20), name: 'Checking' }, { id: id(22), name: 'Visa' }];
    const syncBank = async (account) => { if (account === id(20)) throw new Error('sign in'); };
    const { ask } = await served({ actual: { accounts, syncBank } });
    const { status, body } = await ask('POST', '/api/sync');
    assert.deepEqual([status, body.status, body.results.map(r => [r.name, r.ok])], [200, 'partial', [['Checking', false], ['Visa', true]]]);
    assert.match((await ask('GET', '/api/budget')).body.bankSync.lastSyncError, /Checking/);
  });
});

describe('GET /api/transactions/month', () => {
  it('leaves out hidden payees and the parts of a split', async () => {
    const rows = [rowOf(1), rowOf(2, { 'payee.name': 'Starting Balance' }), rowOf(3, { is_child: true })];
    const { ask } = await served({ actual: { entriesBetween: async () => rows } });
    const { body } = await ask('GET', '/api/transactions/month?month=2026-10');
    assert.deepEqual([body.count, body.transactions.map(t => t.id)], [1, [id(101)]]);
    assert.equal((await ask('GET', '/api/transactions/month?month=2026-13')).status, 400);
  });
});

describe('GET /api/categories/:id/activity', () => {
  it('goes back 6 months, or to where the budget begins', async () => {
    const month = async (ym) => {
      if (ym < '2026-08') throw new Error('No budget exists');
      return MONTH;
    };
    const { ask } = await served({ actual: { month } });
    const { body } = await ask('GET', `/api/categories/${FOOD}/activity?month=2026-10`);
    assert.deepEqual(body.history, ['2026-08', '2026-09', '2026-10'].map(ym => ({ ym, spent: 3000, budgeted: 60000 })));
    assert.deepEqual(body.transactions, [{ id: id(101), date: '2026-10-04', amount: -1000, payee: 'Corner Coffee', account: 'Checking' }]);
  });

  it('answers 404 for a category that is not there, and 400 for what is no id', async () => {
    const { ask } = await served();
    assert.equal((await ask('GET', `/api/categories/${id(99)}/activity`)).status, 404);
    assert.equal((await ask('GET', '/api/categories/food/activity')).status, 400);
  });
});
