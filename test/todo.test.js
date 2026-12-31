// What Home asks for, in which order, and when something put off comes back:
// public/screens/home/decisions.js and set-aside.js, with js/sync-state.js.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { syncState } from '../public/js/sync-state.js';
import { decisions } from '../public/screens/home/decisions.js';
import { sortAside } from '../public/screens/home/set-aside.js';

const NOW = Date.parse('2026-10-21T12:00:00Z');
const FEEDS = [{ id: 'c', name: 'Checking', ok: true }, { id: 'v', name: 'Visa', ok: false, error: 'sign in' }];
const synced = (over = {}) => ({ lastSyncAt: '2026-10-21T11:00:00Z', lastSyncStatus: 'ok', results: [], ...over });

const quiet = {
  month: '2026-10', app: { readOnly: false }, totals: { toBudget: 0 }, bankSync: synced(),
  accounts: [{ id: 'c', name: 'Checking', offbudget: false, balance: 1 }, { id: 'v', name: 'Visa', offbudget: false, balance: -1 }],
  categoryGroups: [{ name: 'Table', categories: [{ id: 'out', name: 'Restaurants', budgeted: 100, spent: 50, balance: 50 }] }],
};
const overBudget = [{ name: 'Table', categories: [{ id: 'out', name: 'Restaurants', budgeted: 100, spent: 900, balance: -800 }] }];
const entry = (id, over = {}) => ({ id, date: '2026-10-20', amount: -1000, payee: 'Shop', categoryId: 'out', account: 'Checking', isParent: false, isTransfer: false, ...over });
const ids = (data, entries = []) => decisions({ ...quiet, ...data }, entries, NOW).map(d => d.id);

describe('the things to do', () => {
  it('are none in a month that is in order', () => assert.deepEqual(ids({}, [entry('a')]), []));

  it('stand in the order of what waiting costs', () => {
    const entries = [entry('a'), entry('b'), entry('c', { amount: -5, categoryId: null })];
    assert.deepEqual(ids({ totals: { toBudget: -100 }, bankSync: synced({ lastSyncStatus: 'partial', results: FEEDS }), categoryGroups: overBudget }, entries), ['assigned', 'banks', 'twice', 'file', 'over']);
  });

  it('do not ask for a category where nothing can be changed', () => {
    const bare = [entry('a', { categoryId: null })];
    assert.deepEqual(ids({}, bare), ['file']);
    assert.deepEqual(ids({ app: { readOnly: true } }, bare), []);
  });

  it('ask for a category of last month, but not about its double charges', () => {
    assert.deepEqual(ids({}, [entry('a', { date: '2026-09-30' }), entry('b', { date: '2026-09-30' })]), []);
    assert.deepEqual(ids({}, [entry('a', { date: '2026-09-30', categoryId: null })]), ['file']);
  });

  it('say what a double charge would give back', () => {
    const [d] = decisions(quiet, [entry('a'), entry('b'), entry('c')], NOW);
    assert.equal(d.cents, 2000);
  });

  it('name the bank that is stuck, with its account', () => {
    const [d] = decisions({ ...quiet, bankSync: synced({ lastSyncStatus: 'partial', results: FEEDS }) }, [], NOW);
    assert.deepEqual(d.feeds.map(f => [f.name, f.account.balance]), [['Visa', -1]]);
  });

  it('leave a budget alone that is kept by hand and never syncs', () => {
    assert.deepEqual(ids({ bankSync: { lastSyncAt: null, lastSyncStatus: 'none', results: [] } }), []);
  });
});

describe('something put off', () => {
  const daily = { id: 'file', until: 'day', sig: 'a,b' };
  const lasting = { id: 'over', until: 'change', sig: 'x' };
  const notes = { file: { sig: 'a,b', on: '2026-10-21' }, over: { sig: 'x', on: '2026-10-21' } };
  const open = (list, today) => sortAside(list, today, notes).open.map(d => d.id);

  it('stays away for the day, or until it changes', () => {
    assert.deepEqual(open([daily, lasting], '2026-10-21'), []);
    assert.deepEqual(open([daily, lasting], '2026-10-22'), ['file']);
  });

  it('comes back at once when it is about something else', () => {
    assert.deepEqual(open([{ ...daily, sig: 'a,b,c' }, { ...lasting, sig: 'y' }], '2026-10-21'), ['file', 'over']);
  });
});

describe('how fresh the banks are', () => {
  const at = (minutesAgo, over) => syncState(synced({ lastSyncAt: new Date(NOW - minutesAgo * 60000).toISOString(), ...over }), NOW);

  it('is their age, and late after 6 hours', () => {
    assert.deepEqual([0, 5, 125, 60 * 24 * 3].map(m => at(m).long), ['Synced just now', 'Synced 5m ago', 'Synced 2h ago', 'Synced 3d ago']);
    assert.deepEqual([at(359).isOk, at(361).isOk], [true, false]);
  });

  it('is a failure only when every feed failed', () => {
    const part = at(5, { lastSyncStatus: 'partial', results: FEEDS });
    assert.deepEqual([part.long, part.isOk, part.stuck.map(f => f.name)], ['Synced 5m ago', false, ['Visa']]);
    const failed = at(5, { lastSyncStatus: 'failed', lastSyncError: 'no answer' });
    assert.deepEqual([failed.long, failed.error], ['Failed 5m ago', 'no answer']);
  });

  it('says so when there was never a sync', () => {
    assert.deepEqual([syncState(undefined, NOW).long, syncState(undefined, NOW).isOk], ['Not synced yet', true]);
  });
});
