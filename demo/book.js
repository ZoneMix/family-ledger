// demo/book.js: a budget kept in memory, with the methods of `actual` in src/actual.js.
// A change lasts as long as the page or the process it lives in.

import { budgetMonth } from './envelopes.js';
import { monthsBefore } from '../src/calendar.js';

const MONTHS_AHEAD = 12;   // as far as Actual itself offers

// Ids look like Actual's, because the server takes nothing else. The same thing gets the
// same id each time, so a link to it still works after a restart.
function numbered() {
  let n = 0;
  return () => {
    n += 1;
    return `00000000-0000-4000-8000-${n.toString(16).padStart(12, '0')}`;
  };
}

function openGroups({ groups, incomeCategories }, nextId) {
  const open = (name, categories, isIncome) => ({ id: nextId(), name, isIncome, categories: categories.map(c => ({ id: nextId(), name: c })) });
  return [...groups.map(g => open(g.name, g.categories, false)), open('Income', incomeCategories, true)];
}

const newestFirst = (a, b) => (a.date === b.date ? b.amount - a.amount : a.date < b.date ? 1 : -1);

// house: from household() in household.js.
export function openBook(house) {
  const nextId = numbered();
  const groups = openGroups(house, nextId);
  const accounts = house.accounts.map(a => ({ id: nextId(), name: a.name, offbudget: a.offbudget, closed: false }));
  const categories = groups.flatMap(g => g.categories);
  const accountNamed = (name) => accounts.find(a => a.name === name);
  const categoryIdOf = (name) => categories.find(c => c.name === name)?.id ?? null;
  const months = Array.from({ length: house.budgets.length + MONTHS_AHEAD }, (_, i) => monthsBefore(house.budgets.at(-1).month, -i));
  const budgets = new Map(house.budgets.map(b => [b.month, b.byCategory]));
  let entries = [];
  let stuck = house.stuck;

  const plain = (e, changes) => ({
    id: nextId(), date: e.date, amount: e.amount, payee: e.payee, account: e.account, category: categoryIdOf(e.category), is_parent: false, is_child: false, transfer_id: null, ...changes,
  });
  const partsOf = (parent, parts) => parts.map(p => ({ ...parent, id: nextId(), amount: p.amount, category: p.category, is_parent: false, is_child: true, parent_id: parent.id }));
  function record(e) {
    if (e.parts) {
      const parent = plain(e, { is_parent: true });
      return [parent, ...partsOf(parent, e.parts.map(p => ({ amount: p.amount, category: categoryIdOf(p.category) })))];
    }
    if (!e.to) return [plain(e)];
    // Both ends of a transfer are entries, each named after the other's account.
    const [from, to] = [plain(e, { payee: e.to }), plain(e, { payee: e.account, account: e.to, amount: -e.amount, category: null })];
    return [{ ...from, transfer_id: to.id }, { ...to, transfer_id: from.id }];
  }
  entries = house.entries.flatMap(record);

  const rowOf = (e) => ({
    id: e.id, date: e.date, amount: e.amount, is_parent: e.is_parent, is_child: e.is_child, transfer_id: e.transfer_id,
    'payee.name': e.payee, category: e.category, 'category.name': categories.find(c => c.id === e.category)?.name ?? null,
    'account.name': e.account, 'account.offbudget': accountNamed(e.account).offbudget,
  });
  const rows = (test) => entries.filter(test).sort(newestFirst).map(rowOf);
  const replace = (id, change) => { entries = entries.flatMap(e => (e.id === id ? change(e) : [e])); };
  const counted = () => entries.filter(e => !e.is_parent && !accountNamed(e.account).offbudget);

  const balanceOf = ({ name }) => entries.filter(e => !e.is_child && e.account === name).reduce((sum, e) => sum + e.amount, 0);

  return {
    sync: async () => {},
    months: async () => months,
    month: async (month) => {
      if (!months.includes(month)) throw new Error(`No budget exists for month: ${month}`);
      return budgetMonth({ groups, rows: counted(), budgets, months }, month);
    },
    accounts: async () => accounts.map(a => ({ ...a, balance: balanceOf(a) })),
    recentEntries: async (limit) => rows(() => true).slice(0, limit),
    entriesBetween: async (start, end) => rows(e => e.date >= start && e.date <= end),
    entriesInCategory: async (category, start, end) => rows(e => !e.is_parent && e.category === category && e.date >= start && e.date <= end),
    entry: async (id) => entries.find(e => e.id === id) ?? null,
    setCategory: async (id, category) => replace(id, e => [{ ...e, category }]),
    split: async (id, parts) => replace(id, (e) => {
      const parent = { ...e, category: null, is_parent: true };
      return [parent, ...partsOf(parent, parts)];
    }),
    // The stuck feed works again and brings what it held back.
    syncBank: async (id) => {
      if (!stuck || accountNamed(stuck.account).id !== id) return;
      entries = [...entries, ...record(stuck.arriving)];
      stuck = null;
    },
  };
}
