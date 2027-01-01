// Which entries count as what, which of them a search finds, and their days. Pure.
import { openMoney } from './format.js';

export const offBudgetNames = (accounts) => new Set((accounts || []).filter(a => a.offbudget).map(a => a.name));

// An entry a person still has to give a category. Transfers and split parents have none by
// design, and an off-budget account (a loan, an investment) takes none at all. offBudget:
// Set of account names.
export const needsCategory = (t, offBudget) => !t.categoryId && !t.isTransfer && !t.isParent && !offBudget.has(t.account);

// Money that left the budget: a transfer or a value correction off budget is not spending.
export const leftBudget = (t, offBudget) => t.amount < 0 && !t.isTransfer && !offBudget.has(t.account);

// The month's list, then newer or older recent ones it does not hold: on the
// 1st the month is nearly empty, and yesterday still matters.
export function mergeEntries(month, recent) {
  if (!month) return [...(recent || [])];
  const ids = new Set(month.map(t => t.id));
  return [...month, ...(recent || []).filter(t => !ids.has(t.id))]
    .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
}

const kindWords = (t, offBudget) => (needsCategory(t, offBudget) ? 'uncategorized, no category' : t.isTransfer ? 'transfer' : t.isParent ? 'split' : '');

// query is lower case. It finds a payee, category, account or amount, typed as it is shown
// or without its thousands marks ("1042.10", "1042,10").
export function matches(t, { query, offBudget }) {
  if (!query) return true;
  const plain = (Math.abs(t.amount) / 100).toFixed(2);
  return [t.payee, t.category || kindWords(t, offBudget), t.account, openMoney(Math.abs(t.amount)), plain, plain.replace('.', ',')]
    .some(text => (text || '').toLowerCase().includes(query));
}

// [{ date, entries, spent }] newest first.
export function dayTotals(entries, offBudget) {
  const days = new Map();
  for (const t of entries) {
    if (!days.has(t.date)) days.set(t.date, { date: t.date, entries: [], spent: 0 });
    const day = days.get(t.date);
    day.entries.push(t);
    if (leftBudget(t, offBudget)) day.spent -= t.amount;
  }
  return [...days.values()];
}
