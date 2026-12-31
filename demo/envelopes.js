// demo/envelopes.js: Actual's envelope budget, worked out from entries. Pure, integer cents.
//
// What a category has left goes with it into the next month. What it lacks does not: that
// comes out of the next month's money to budget.

const sum = (list, of) => list.reduce((total, x) => total + of(x), 0);

const moneyIn = (rows, id, month) => sum(rows.filter(r => r.category === id && r.date.startsWith(month)), r => r.amount);

// One month after `before`: { balances: Map, toBudget, spent: Map, budgeted: Map, income }.
function nextMonth(before, { month, categories, incomeIds, rows, budgets }) {
  const spent = new Map(categories.map(c => [c.id, moneyIn(rows, c.id, month)]));
  const budgeted = new Map(categories.map(c => [c.id, budgets.get(month)?.[c.name] || 0]));
  const balances = new Map(categories.map(({ id }) => [id, Math.max(0, before.balances.get(id) || 0) + budgeted.get(id) + spent.get(id)]));
  const received = new Map(incomeIds.map(id => [id, moneyIn(rows, id, month)]));
  const income = sum([...received.values()], v => v);
  const missing = sum([...before.balances.values()], v => Math.min(0, v));
  return { balances, spent, budgeted, received, income, toBudget: before.toBudget + income + missing - sum([...budgeted.values()], v => v) };
}

function spendingGroup(g, m) {
  const categories = g.categories.map(c => ({
    id: c.id, name: c.name, group_id: g.id, is_income: false, hidden: false,
    budgeted: m.budgeted.get(c.id), spent: m.spent.get(c.id), balance: m.balances.get(c.id), carryover: false,
  }));
  const total = (key) => sum(categories, c => c[key]);
  return { id: g.id, name: g.name, is_income: false, hidden: false, budgeted: total('budgeted'), spent: total('spent'), balance: total('balance'), categories };
}

const incomeGroup = (g, m) => ({
  id: g.id, name: g.name, is_income: true, hidden: false, received: m.income,
  categories: g.categories.map(c => ({ id: c.id, name: c.name, group_id: g.id, is_income: true, hidden: false, received: m.received.get(c.id) })),
});

// The month as api.getBudgetMonth() gives it, budgeted and spent below zero in its totals.
// book: { groups: [{ id, name, isIncome, categories: [{ id, name }] }], rows: entries that
// count for the budget, budgets: Map of month to { category name: cents }, months: from the
// first one on }
export function budgetMonth({ groups, rows, budgets, months }, month) {
  const categories = groups.filter(g => !g.isIncome).flatMap(g => g.categories);
  const incomeIds = groups.filter(g => g.isIncome).flatMap(g => g.categories.map(c => c.id));
  let now = { balances: new Map(), toBudget: 0 };
  for (const m of months.slice(0, months.indexOf(month) + 1)) now = nextMonth(now, { month: m, categories, incomeIds, rows, budgets });
  const total = (map) => sum([...map.values()], v => v);
  return {
    month,
    toBudget: now.toBudget,
    totalBudgeted: -total(now.budgeted),
    totalIncome: now.income,
    totalSpent: total(now.spent),
    totalBalance: total(now.balances),
    categoryGroups: groups.map(g => (g.isIncome ? incomeGroup(g, now) : spendingGroup(g, now))),
  };
}
