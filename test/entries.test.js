// What an entry counts as, and what a list of them says: public/js/entries.js,
// entry-groups.js, review-model.js, likely.js and split-model.js.
import { beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { dayTotals, matches, mergeEntries, needsCategory } from '../public/js/entries.js';
import { groupIndex, groupOf, spentByGroup } from '../public/js/entry-groups.js';
import { useLocale } from '../public/js/format.js';
import { likelyCategories } from '../public/js/likely.js';
import { reviewEntries } from '../public/js/review-model.js';
import { splitState } from '../public/js/split-model.js';

const OPTIONS = [
  { groupName: 'Money in', isIncome: true, items: [{ id: 'pay', name: 'Salary' }, { id: 'open', name: 'Starting Balances' }] },
  { groupName: 'Table', isIncome: false, items: [{ id: 'food', name: 'Groceries' }, { id: 'out', name: 'Restaurants' }] },
  { groupName: 'Rolling', isIncome: false, items: [{ id: 'fuel', name: 'Fuel' }] },
];
const OFF = new Set(['Boat loan']);
let n = 0;
const entry = (over = {}) => {
  n += 1;
  return { id: `t${n}`, date: '2026-10-10', amount: -1000, payee: 'Corner Coffee', categoryId: null, category: null, account: 'Checking', isParent: false, isTransfer: false, ...over };
};
const filed = (categoryId, over) => entry({ categoryId, category: OPTIONS.flatMap(g => g.items).find(c => c.id === categoryId).name, ...over });

beforeEach(() => useLocale({ locale: 'en-US', currency: 'USD' }));

describe('an entry that needs a category', () => {
  it('is one a person can give one to', () => {
    assert.ok(needsCategory(entry(), OFF));
    for (const none of [filed('food'), entry({ isTransfer: true }), entry({ isParent: true }), entry({ account: 'Boat loan' })]) assert.ok(!needsCategory(none, OFF));
  });
});

describe('the list', () => {
  it('keeps yesterday on the 1st, and nothing twice', () => {
    const today = entry({ id: 'a', date: '2026-11-01' });
    const merged = mergeEntries([today], [today, entry({ id: 'b', date: '2026-10-31' })]);
    assert.deepEqual(merged.map(t => t.id), ['a', 'b']);
  });

  it('adds up a day without transfers, refunds and accounts off budget', () => {
    const [day] = dayTotals([entry({ amount: -500 }), entry({ amount: -250 }), entry({ amount: 900 }), entry({ amount: -7000, isTransfer: true }), entry({ amount: -30, account: 'Boat loan' })], OFF);
    assert.equal(day.spent, 750);
    assert.equal(day.entries.length, 5);
  });

  it('is found by payee, category, account and amount', () => {
    const t = filed('food', { payee: 'Grocery Mart', amount: -104210, account: 'Joint card' });
    const finds = (query) => matches(t, { query, offBudget: OFF });
    for (const query of ['', 'mart', 'grocer', 'joint', '1,042.10', '1042.1', '1042,10']) assert.ok(finds(query), query);
    assert.ok(!finds('coffee'));
    assert.ok(matches(entry(), { query: 'no category', offBudget: OFF }));
  });

  it('is found by an amount as the locale writes it', () => {
    useLocale({ locale: 'de-DE', currency: 'EUR' });
    assert.ok(matches(entry({ amount: -104210 }), { query: '1.042,10', offBudget: OFF }));
  });
});

describe('the group of an entry', () => {
  const index = groupIndex(OPTIONS);
  const group = (t) => groupOf(t, index, OFF);

  it('is its category\'s, or the reason it has none', () => {
    assert.deepEqual([filed('food'), entry({ categoryId: 'hidden' }), entry(), entry({ isParent: true }), entry({ isTransfer: true })].map(group), ['Table', 'Other', 'No category', 'Split entries', null]);
  });

  it('adds up to the days it came from', () => {
    const list = [filed('food', { amount: -500 }), filed('fuel', { amount: -300 }), filed('food', { amount: -200 }), entry({ amount: -50 }), entry({ amount: -9000, isTransfer: true })];
    const sums = spentByGroup(list, index, OFF);
    assert.deepEqual(sums, [{ name: 'Table', spent: 700 }, { name: 'Rolling', spent: 300 }, { name: 'No category', spent: 50 }]);
    assert.equal(sums.reduce((s, g) => s + g.spent, 0), dayTotals(list, OFF)[0].spent);
  });

  it('lists income last', () => assert.deepEqual(index.names, ['Table', 'Rolling', 'Money in']));
});

describe('what stands out', () => {
  it('is the same amount twice on 1 day, and not on 2 days', () => {
    const { doubles } = reviewEntries([entry({ id: 'a' }), entry({ id: 'b', payee: 'Other shop' }), entry({ id: 'c', date: '2026-10-11' })], OFF);
    assert.deepEqual(doubles.map(g => g.map(t => t.id)), [['a', 'b']]);
  });

  it('is what has no category, with only the money out added up', () => {
    const { bare, bareSpent } = reviewEntries([entry({ amount: -400 }), entry({ amount: 900 }), filed('food')], OFF);
    assert.equal(bare.length, 2);
    assert.equal(bareSpent, 400);
  });

  it('is the largest first', () => {
    assert.deepEqual(reviewEntries([entry({ amount: -1 }), entry({ amount: -900 }), entry({ amount: 5000 })], OFF).largest.map(t => t.amount), [-900, -1]);
  });
});

describe('the categories offered first', () => {
  const names = (t, before) => likelyCategories(t, before, OPTIONS).map(c => c.name);
  const before = [filed('food', { payee: 'Grocery Mart' }), filed('food', { payee: 'Grocery Mart' }), filed('fuel', { payee: 'Gas & Go' }), filed('open', { amount: 90000 }), filed('pay', { amount: 200000 })];

  it('start with what the payee had before', () => {
    assert.deepEqual(names(entry({ payee: 'Gas & Go' }), before), ['Fuel', 'Groceries']);
  });

  it('are income for money in, and never an opening balance', () => {
    assert.deepEqual(names(entry({ payee: 'New employer', amount: 5000 }), before), ['Salary']);
  });

  it('are none in a new budget', () => assert.deepEqual(names(entry(), []), []));
});

describe('a split', () => {
  const part = (category, text) => ({ category, text });

  it('can be saved once 2 parts with a category come to the entry', () => {
    const state = splitState(-1000, [part('food', '7.50'), part('fuel', '2,50')]);
    assert.deepEqual(state, { left: 0, canSave: true, splits: [{ category: 'food', amount: -750 }, { category: 'fuel', amount: -250 }] });
  });

  it('says what is left, also below zero', () => {
    assert.equal(splitState(-1000, [part('food', '7.50'), part('', '')]).left, 250);
    assert.equal(splitState(-1000, [part('food', '7.50'), part('fuel', '3')]).left, -50);
  });

  it('cannot be saved with a part that lacks a category or an amount', () => {
    assert.ok(!splitState(-1000, [part('food', '10')]).canSave);
    assert.ok(!splitState(-1000, [part('food', '5'), part('', '5')]).canSave);
    assert.ok(!splitState(-1000, [part('food', '10'), part('fuel', '0')]).canSave);
  });

  it('keeps the sign of a refund', () => {
    assert.deepEqual(splitState(1000, [part('food', '4'), part('fuel', '6')]).splits.map(s => s.amount), [400, 600]);
  });
});
