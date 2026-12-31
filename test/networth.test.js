// Net worth and goals, in whole currency units: src/networth.js, src/snapshots.js and the
// models of the 2 screens.
import { after, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { known, shareOf, summary } from '../public/screens/goals/goals-model.js';
import { balance, change, everyMonth, runs, summarize, yearTicks } from '../public/screens/networth/networth-model.js';
import { buildGoals, buildNetworth } from '../src/networth.js';
import { openSnapshots } from '../src/snapshots.js';

const ACCOUNTS = [
  { name: 'Checking', balance: 150050 }, { name: 'Visa', balance: -20000 }, { name: 'Fund', balance: 900000, offbudget: true },
  { name: 'Boat loan', balance: -400000, offbudget: true }, { name: 'Closed', balance: 77700, closed: true },
];
const kept = () => {
  const list = [];
  return { list, all: () => list, save: (entry) => { list.push(entry); } };
};

describe('net worth', () => {
  it('is every open account plus what networth.json lists, in units', () => {
    const snapshots = kept();
    const nw = buildNetworth({ accounts: ACCOUNTS, month: '2026-10', manualAssets: { homeValue: 1000, cars: [{ name: 'A', value: 300 }, { name: 'B', value: 200 }], asof: '2026-01-01' }, snapshots, savedAt: 'now' });
    assert.deepEqual(nw.components, { onBudget: 1300.5, offAssets: 9000, offDebts: -4000, home: 1000, cars: 500 });
    assert.deepEqual([nw.total, nw.liquid, nw.manualAsof], [7800.5, 1300.5, '2026-01-01']);
    assert.deepEqual(nw.series, [{ ym: '2026-10', total: 7800.5, liquid: 1300.5, source: 'snapshot' }]);
  });

  it('is only the accounts without that file', () => {
    assert.equal(buildNetworth({ accounts: ACCOUNTS, month: '2026-10', manualAssets: null, snapshots: kept(), savedAt: 'now' }).total, 6300.5);
  });

  it('is owned less owed, with cards beyond the cash among the debts', () => {
    const parts = { onBudget: -250, offAssets: 9000, offDebts: -4000, home: 0, cars: 500 };
    const b = balance(parts);
    assert.deepEqual([b.cash, b.cards, b.owned, b.owed, b.owned - b.owed], [0, 250, 9500, 4250, 5250]);
  });
});

describe('the months of net worth', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ledger-state-'));
  after(() => rmSync(dir, { recursive: true }));

  it('outlive a restart, 1 figure a month, the last one of it', () => {
    const first = openSnapshots(dir, () => {});
    first.save({ ym: '2026-09', total: 1 });
    first.save({ ym: '2026-10', total: 2 });
    first.save({ ym: '2026-10', total: 3 });
    assert.deepEqual(openSnapshots(dir, () => {}).all(), [{ ym: '2026-09', total: 1 }, { ym: '2026-10', total: 3 }]);
    assert.deepEqual(readdirSync(dir), ['networth-snapshots.json']);
  });

  it('start over when the file cannot be read', () => {
    writeFileSync(join(dir, 'networth-snapshots.json'), '{ cut off');
    assert.deepEqual(openSnapshots(dir, () => {}).all(), []);
  });

  it('are compared with the month before, a year before and the highest', () => {
    const s = summarize([{ ym: '2026-10', total: 80 }, { ym: '2025-08', total: 50 }, { ym: '2026-09', total: 90 }, { ym: '2025-10', total: 60 }]);
    assert.deepEqual([s.latest.total, s.prev.total, s.yearAgo.total, s.peak.total], [80, 90, 60, 90]);
    assert.equal(summarize([]), null);
    assert.deepEqual([change({ total: 50 }, 60), change({ total: -50 }, -25), change({ total: 0 }, 5)], [{ diff: 10, share: 0.2 }, { diff: 25, share: 0.5 }, { diff: 5, share: null }]);
  });

  it('stand at the last figure where none was kept, and say so', () => {
    const months = everyMonth([{ ym: '2025-11', total: 5 }, { ym: '2026-02', total: 9 }]);
    assert.deepEqual(months.map(m => [m.ym, m.total, m.recorded]), [['2025-11', 5, true], ['2025-12', 5, false], ['2026-01', 5, false], ['2026-02', 9, true]]);
    assert.deepEqual(runs(months), [{ recorded: true, from: 0, to: 1 }, { recorded: false, from: 1, to: 3 }, { recorded: true, from: 3, to: 4 }]);
  });

  it('name each January, and fewer of them where they would touch', () => {
    const [from, to] = [2020 * 12 + 5, 2026 * 12 + 9];
    assert.deepEqual(yearTicks(from, to, 900).at.map(i => i / 12), [2021, 2022, 2023, 2024, 2025, 2026]);
    assert.deepEqual(yearTicks(from, to, 150).at.map(i => i / 12), [2022, 2024, 2026]);
    assert.deepEqual(yearTicks(2026 * 12 + 2, 2026 * 12 + 9, 900), { ends: true, at: [2026 * 12 + 2, 2026 * 12 + 9] });
  });
});

describe('goals', () => {
  const categoryNamed = (name) => ({ Holiday: { balance: 45000 }, Overdrawn: { balance: -100 } })[name] || null;
  const funded = (goal) => buildGoals({ goalsConfig: [{ id: 'g', name: 'G', target: 5000, ...goal }], categoryNamed, accounts: ACCOUNTS })[0].funded;

  it('are filled from a category, from a debt that is paid down, or by hand', () => {
    assert.equal(funded({ source: 'category', category: 'Holiday' }), 450);
    assert.equal(funded({ source: 'category', category: 'Overdrawn' }), 0);
    assert.equal(funded({ source: 'account-paydown', account: 'Boat loan' }), 1000);
    assert.equal(funded({ source: 'static', funded: 12 }), 12);
  });

  it('have no amount when what they name is not in Actual', () => {
    for (const goal of [{ source: 'category', category: 'Gone' }, { source: 'account-paydown', account: 'Closed' }, { source: 'toString' }]) assert.equal(funded(goal), null);
  });

  it('are left out without an amount, and count as met from their target on', () => {
    const goals = known([{ funded: 50, target: 100 }, { funded: null, target: 100 }, { funded: 130, target: 100 }]);
    assert.deepEqual(goals.map(shareOf), [0.5, 1]);
    assert.deepEqual(summary(goals), { met: 1, toGo: 50 });
  });
});
