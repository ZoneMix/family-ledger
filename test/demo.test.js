// The demo: answers of the same shape as the server's, a household that shows every feature
// on any day, and edits that work.
import { after, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setImmediate } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { createDemo } from '../demo/answers.js';
import { overspent, standing } from '../public/js/month-lines.js';
import { decisions } from '../public/screens/home/decisions.js';
import { mergeEntries } from '../public/js/entries.js';

// What version 1 answered, and the page reads: every key with its kind. 'x?' may be null.
const ENTRY = { id: 'string', date: 'string', amount: 'cents', payee: 'string?', categoryId: 'string?', category: 'string?', account: 'string', isParent: 'boolean', isTransfer: 'boolean' };
const LINE = { id: 'string', name: 'string', budgeted: 'cents', spent: 'cents', balance: 'cents' };
const PART = { budgeted: 'cents', spent: 'cents' };
const BOUNDS = { first: 'string', last: 'string' };
const TOTALS = { budgeted: 'cents', spent: 'cents', income: 'cents', toBudget: 'cents' };
const BUDGET = {
  month: 'string', dayOfMonth: 'cents', daysInMonth: 'cents', year: 'cents', monthNum: 'cents', updatedAt: 'string',
  app: { title: 'string', currency: 'string', locale: 'string', baseSplitEnabled: 'boolean', hiddenPayees: ['string'], readOnly: 'boolean' },
  totals: { ...TOTALS, base: PART, discretionary: PART },
  categoryGroups: [{ ...LINE, categories: [LINE] }],
  budgetBounds: BOUNDS,
  accounts: [{ id: 'string', name: 'string', offbudget: 'boolean', balance: 'cents' }],
  recentTransactions: [ENTRY],
  categoryOptions: [{ groupName: 'string', isIncome: 'boolean', items: [{ id: 'string', name: 'string' }] }],
  incomePrediction: { predicted: 'cents', avg3: 'cents', basis: 'string' },
  networth: { total: 'number', liquid: 'number', components: { onBudget: 'number', offAssets: 'number', offDebts: 'number', home: 'number', cars: 'number' }, series: [{ ym: 'string', total: 'number', liquid: 'number?', source: 'string' }], manualAsof: 'string?' },
  goals: [{ id: 'string', name: 'string', target: 'number', funded: 'number?', targetDate: 'string?', note: 'string?' }],
  bankSync: { lastSyncAt: 'string?', lastSyncStatus: 'string', lastSyncError: 'string?', lastSyncDurationMs: 'cents?', results: [{ id: 'string', name: 'string', ok: 'boolean', durationMs: 'cents' }] },
};
const MONTH = { month: 'string', currentMonth: 'string', bounds: BOUNDS, totals: TOTALS, categoryGroups: [{ ...LINE, categories: [LINE] }] };

// Where a value is not what the shape says, as a list of paths.
function wrong(shape, value, path = '') {
  if (Array.isArray(shape)) return Array.isArray(value) && value.length ? value.flatMap((v, i) => wrong(shape[0], v, `${path}[${i}]`)) : [`${path} is no filled list`];
  if (typeof shape === 'object') return value && typeof value === 'object' ? Object.entries(shape).flatMap(([key, s]) => wrong(s, value[key], `${path}.${key}`)) : [`${path} is no object`];
  if (shape.endsWith('?') && value === null) return [];
  const kind = shape.replace('?', '');
  const fits = kind === 'cents' ? Number.isInteger(value) : typeof value === kind;
  return fits ? [] : [`${path} is ${JSON.stringify(value)}, not ${shape}`];
}

const DAYS = ['2026-03-01', '2026-02-28', '2026-06-02', '2026-10-15', '2026-12-31', '2028-02-29'];
const read = async (ask, path) => (await ask('GET', path)).body;

describe('the demo\'s answers', () => {
  it('have the shape of the server\'s', async () => {
    const ask = createDemo({ today: '2026-10-15' });
    assert.deepEqual(wrong(BUDGET, await read(ask, '/api/budget')), []);
    assert.deepEqual(wrong(MONTH, await read(ask, '/api/budget/month?month=2026-09')), []);
    assert.deepEqual(wrong({ month: 'string', count: 'cents', transactions: [ENTRY] }, await read(ask, '/api/transactions/month?month=2026-09')), []);
  });

  it('say that the data is made up', async () => {
    assert.equal((await read(createDemo(), '/api/budget')).app.demo, true);
  });

  it('are for the day it is', async () => {
    const [y, m] = [new Date().getFullYear(), new Date().getMonth() + 1];
    assert.equal((await read(createDemo(), '/api/budget')).month, `${y}-${String(m).padStart(2, '0')}`);
  });
});

describe('the household', () => {
  for (const today of DAYS) {
    it(`shows every feature on ${today}`, async () => {
      const ask = createDemo({ today });
      const data = await read(ask, '/api/budget');
      const month = (await read(ask, '/api/transactions/month')).transactions;
      const entries = mergeEntries(month, data.recentTransactions);
      assert.equal(data.totals.toBudget, 15000);
      assert.deepEqual(decisions(data, entries, Date.now()).map(d => d.id), ['banks', 'twice', 'file', 'over']);
      assert.deepEqual(overspent(data.categoryGroups).map(c => [c.name, c.balance]), [['Eating Out', -2345]]);
      const clothes = data.categoryGroups.flatMap(g => g.categories).find(c => c.name === 'Clothes');
      assert.equal(standing(clothes).is, 'covered');
      assert.ok(month.some(t => t.isParent) && month.some(t => t.amount > 0 && t.category === 'Clothes'));
      assert.ok(entries.every(t => t.date <= today));
      assert.ok(data.goals.some(g => g.funded >= g.target) && data.goals.some(g => g.funded < g.target));
    });
  }

  it('keeps to its budget in every earlier month', async () => {
    const ask = createDemo({ today: '2026-10-15' });
    for (const month of ['2026-04', '2026-05', '2026-06', '2026-07', '2026-08', '2026-09']) {
      const { totals, categoryGroups } = await read(ask, `/api/budget/month?month=${month}`);
      assert.deepEqual([totals.toBudget, overspent(categoryGroups)], [0, []], month);
    }
  });

  // Envelope budgeting in one line: every unit in the accounts has a job or waits for one.
  it('has as much in its envelopes as in its accounts', async () => {
    const data = await read(createDemo({ today: '2026-10-15' }), '/api/budget');
    const bare = mergeEntries(null, data.recentTransactions).filter(t => !t.categoryId && !t.isTransfer && !t.isParent && t.account !== 'Car Loan' && t.account !== 'Index Fund');
    const inAccounts = data.accounts.filter(a => !a.offbudget).reduce((sum, a) => sum + a.balance, 0);
    const inEnvelopes = data.categoryGroups.reduce((sum, g) => sum + g.balance, 0) + data.totals.toBudget;
    assert.equal(inAccounts, inEnvelopes + bare.reduce((sum, t) => sum + t.amount, 0));
  });
});

describe('an edit in the demo', () => {
  const lineOf = (data, name) => data.categoryGroups.flatMap(g => g.categories).find(c => c.name === name);
  // A change refreshes the figures by itself, and a refresh that runs already is not awaited.
  const refreshed = async (ask) => {
    while ((await ask('POST', '/api/refresh')).status !== 200) await setImmediate();
    return read(ask, '/api/budget');
  };
  const start = async () => {
    const ask = createDemo({ today: '2026-10-15' });
    return { ask, before: await read(ask, '/api/budget'), entries: (await read(ask, '/api/transactions/month')).transactions };
  };

  it('files an entry, and the budget follows', async () => {
    const { ask, before, entries } = await start();
    const bare = entries.find(t => t.payee === 'Hilltop Hardware' && !t.categoryId);
    const fun = lineOf(before, 'Fun Money');
    assert.equal((await ask('PATCH', `/api/transactions/${bare.id}`, { category: fun.id })).status, 200);
    const now = lineOf(await refreshed(ask), 'Fun Money');
    assert.deepEqual([now.spent, now.balance], [fun.spent - bare.amount, fun.balance + bare.amount]);
  });

  it('splits an entry between 2 categories', async () => {
    const { ask, before, entries } = await start();
    const t = entries.find(e => e.category === 'Groceries');
    const splits = [{ category: lineOf(before, 'Groceries').id, amount: t.amount + 1000 }, { category: lineOf(before, 'Gifts').id, amount: -1000 }];
    assert.equal((await ask('POST', `/api/transactions/${t.id}/split`, { splits })).status, 200);
    const now = await refreshed(ask);
    assert.deepEqual([lineOf(now, 'Groceries').spent, lineOf(now, 'Gifts').spent], [lineOf(before, 'Groceries').spent - 1000, 1000]);
    assert.equal(now.accounts.find(a => a.name === t.account).balance, before.accounts.find(a => a.name === t.account).balance);
    assert.equal((await ask('POST', `/api/transactions/${t.id}/split`, { splits })).status, 409);
  });

  it('mends the bank that is stuck and brings 1 entry, once', async () => {
    const { ask, entries } = await start();
    for (const _ of [1, 2]) assert.equal((await ask('POST', '/api/sync')).body.status, 'ok');
    assert.equal((await read(ask, '/api/transactions/month')).count, entries.length + 1);
  });

  it('is gone when the demo starts again', async () => {
    const { ask, entries } = await start();
    await ask('POST', '/api/sync');
    assert.equal((await read((await start()).ask, '/api/transactions/month')).count, entries.length);
  });
});

describe('the static demo', () => {
  const BUILD = fileURLToPath(new URL('../demo/build.js', import.meta.url));
  const out = mkdtempSync(join(tmpdir(), 'ledger-demo-'));
  after(() => rmSync(out, { recursive: true }));
  const build = () => execFileSync(process.execPath, [BUILD, out], { stdio: 'pipe' });

  it('is files that ask nobody and stand in any folder', async () => {
    build();
    const files = readdirSync(out, { recursive: true });
    assert.ok(!files.includes('login.html'));
    for (const file of files.filter(f => /\.(js|html)$/.test(f))) {
      const text = readFileSync(join(out, file), 'utf8');
      assert.ok(file === 'sw.js' || !/(?<![.\w$])fetch\(/.test(text), `${file} asks a server`);
      assert.doesNotMatch(text, /(?:href|src)="\/|^(?:import|export) .*from '(?!\.)/m, `${file} needs the root of a site, or a package`);
    }
    // The page's own way to the figures, all the way through.
    const { transport } = await import(join(out, 'js/transport.js'));
    const { status, text } = await transport('GET', 'api/budget');
    assert.deepEqual([status, JSON.parse(text).app.title], [200, 'Parker Ledger']);
  });

  it('never writes over a folder that has something in it', () => {
    writeFileSync(join(out, 'mine.txt'), 'keep');
    assert.throws(build, /is not empty/);
    assert.equal(readFileSync(join(out, 'mine.txt'), 'utf8'), 'keep');
  });
});
