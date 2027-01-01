// src/payload.js: what GET /api/budget answers, built from what Actual says. Pure: no
// requests and no clock. Amounts are integer cents, except networth and goals, which are
// in whole currency units (src/networth.js).

import { monthTotals, visibleCategoryGroups } from './budget-month.js';

const RECENT_SHOWN = 20;
export const RECENT_FETCHED = 40;   // twice as many, because the parts of a split are dropped
export const INCOME_MONTHS = 3;

export function mapEntry(t) {
  return {
    id: t.id,
    date: t.date,
    amount: t.amount,
    payee: t['payee.name'],
    categoryId: t.category,
    category: t['category.name'],
    account: t['account.name'],
    isParent: !!t.is_parent,
    // Actual gives a transfer between accounts no category, so the page must not ask for one.
    isTransfer: !!t.transfer_id,
  };
}

// Every category an entry can be filed under. Income is in here, which
// visibleCategoryGroups leaves out.
export function categoryOptions(budgetMonth) {
  return (budgetMonth.categoryGroups || [])
    .filter(g => !g.hidden && (g.categories || []).some(c => !c.hidden))
    .map(g => ({
      groupName: g.name,
      isIncome: !!g.is_income,
      items: g.categories.filter(c => !c.hidden).map(c => ({ id: c.id, name: c.name })),
    }));
}

export function findCategory(budgetMonth, name) {
  return (budgetMonth.categoryGroups || []).flatMap(g => g.categories || []).find(c => c.name === name) || null;
}

const sumOf = (categories) => categories.reduce(
  (sum, c) => ({ budgeted: sum.budgeted + c.budgeted, spent: sum.spent + c.spent }), { budgeted: 0, spent: 0 },
);

// config.json's baseCategories (rent, insurance) apart from everything else. Both are null
// while none are named.
export function splitTotals(groups, baseCategories) {
  if (!baseCategories.length) return { base: null, discretionary: null };
  const isBase = new Set(baseCategories);
  const all = groups.flatMap(g => g.categories);
  return {
    base: sumOf(all.filter(c => isBase.has(c.name))),
    discretionary: sumOf(all.filter(c => !isBase.has(c.name))),
  };
}

// The spending that "left to spend" counts, day by day up to today: cumulative[0] is the
// 1st, and byGroup says what each group spent on each day. rows are the month's entries
// with the parts of every split.
export function buildPace({ rows, groups, baseCategories, day }) {
  const isBase = new Set(baseCategories);
  const groupOf = new Map(groups.flatMap(g => g.categories.filter(c => !isBase.has(c.name)).map(c => [c.id, g.name])));
  const spent = new Map(groups.map(g => [g.name, Array(day).fill(0)]));
  for (const t of rows) {
    const date = Number(t.date.slice(8, 10));
    const group = groupOf.get(t.category);
    if (group === undefined || t.is_parent || t['account.offbudget'] || date > day) continue;
    spent.get(group)[date - 1] -= t.amount;
  }
  const byGroup = [...spent].map(([name, days]) => ({ name, days })).filter(g => g.days.some(v => v !== 0));
  let running = 0;
  const cumulative = Array.from({ length: day }, (_, i) => {
    running += byGroup.reduce((sum, g) => sum + g.days[i], 0);
    return running;
  });
  return { day, cumulative, byGroup };
}

// rows: entries under "Income" in the full months before this one.
export function predictIncome(rows) {
  const average = Math.round(rows.reduce((sum, t) => sum + (t.amount || 0), 0) / INCOME_MONTHS);
  return { predicted: average, avg3: average, basis: `avg of the last ${INCOME_MONTHS} months` };
}

export function buildPayload({
  config, today, updatedAt, budgetMonth, bounds, accounts, recent, monthRows, incomePrediction, networth, goals, bankSync,
}) {
  const groups = visibleCategoryGroups(budgetMonth.categoryGroups);
  const { baseCategories, hiddenPayees } = config.app;
  return {
    month: today.month,
    dayOfMonth: today.day,
    daysInMonth: today.daysInMonth,
    year: today.year,
    monthNum: today.monthNum,
    updatedAt,
    app: {
      title: config.appTitle,
      currency: config.currency,
      locale: config.locale,
      baseSplitEnabled: baseCategories.length > 0,
      hiddenPayees,
      readOnly: !!config.readOnly,
      demo: !!config.demo,
    },
    totals: { ...monthTotals(budgetMonth), ...splitTotals(groups, baseCategories) },
    pace: monthRows && buildPace({ rows: monthRows, groups, baseCategories, day: today.day }),
    categoryGroups: groups,
    budgetBounds: bounds,
    accounts: accounts.filter(a => !a.closed).map(a => ({ id: a.id, name: a.name, offbudget: a.offbudget, balance: a.balance })),
    recentTransactions: recent.filter(t => !t.is_child).slice(0, RECENT_SHOWN).map(mapEntry),
    categoryOptions: categoryOptions(budgetMonth),
    incomePrediction,
    networth,
    goals,
    bankSync,
  };
}
