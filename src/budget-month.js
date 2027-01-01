// src/budget-month.js: one budget month for the month picker.
// GET /api/budget/month?month=YYYY-MM  (defaults to the current month in TZ)
//   → { month, currentMonth, bounds: { first, last }, totals, categoryGroups }
//
// Actual serves past, current and future months alike: a future month has its budgets and
// zero spending. All amounts are integer cents, normalized exactly like /api/budget
// (src/payload.js uses the same helpers), so the current month reads the same through
// either endpoint.

import { MONTH_RE } from './calendar.js';

const signed = (v) => v || 0;
// `0 - v` rather than `-v`, so zero never becomes -0.
const flipped = (v) => 0 - (v || 0);

// The groups money is spent in, without the hidden ones and without income. Actual returns
// spending negative, so `spent` is flipped: refunds larger than the month's spending read
// as negative. `balance` stays signed (negative = overspent).
export function visibleCategoryGroups(categoryGroups) {
  return (categoryGroups || [])
    .filter(g => !g.hidden && !g.is_income)
    .filter(g => (g.categories || []).some(c => !c.hidden))
    .map(g => ({
      id: g.id,
      name: g.name,
      budgeted: signed(g.budgeted),
      spent: flipped(g.spent),
      balance: signed(g.balance),
      categories: (g.categories || [])
        .filter(c => !c.hidden)
        .map(c => ({
          id: c.id,
          name: c.name,
          budgeted: signed(c.budgeted),
          spent: flipped(c.spent),
          balance: signed(c.balance),
        })),
    }));
}

// Month totals. Actual returns budgeted/spent negative, so they are
// flipped; toBudget keeps its sign (negative = overbudgeted).
export function monthTotals(budgetMonth) {
  return {
    budgeted: flipped(budgetMonth.totalBudgeted),
    spent: flipped(budgetMonth.totalSpent),
    income: signed(budgetMonth.totalIncome),
    toBudget: signed(budgetMonth.toBudget),
  };
}

// First and last month Actual can serve. It keeps budgets from a few months before the
// oldest transaction to about a year ahead and throws "No budget exists for month"
// outside that range.
export function monthBounds(months) {
  const valid = (months || []).filter(m => MONTH_RE.test(m)).sort();
  return valid.length ? { first: valid[0], last: valid[valid.length - 1] } : null;
}

export const inBounds = (month, bounds) =>
  !!bounds && month >= bounds.first && month <= bounds.last;

export function buildMonthView(budgetMonth, { month, currentMonth, bounds }) {
  return {
    month,
    currentMonth,
    bounds,
    totals: monthTotals(budgetMonth),
    categoryGroups: visibleCategoryGroups(budgetMonth.categoryGroups),
  };
}

// deps: { actual, log, isReady, currentMonth }
export function registerBudgetMonth(app, deps) {
  app.get('/api/budget/month', async (req, res) => {
    // A plain string only: ?month[]=2026-10 parses to an array, rejected too.
    const raw = req.query.month;
    const month = raw === undefined || raw === '' ? deps.currentMonth() : raw;
    if (typeof month !== 'string' || !MONTH_RE.test(month)) {
      return res.status(400).json({ error: 'month must be YYYY-MM' });
    }
    if (!deps.isReady()) return res.status(503).json({ error: 'warming up' });
    try {
      const bounds = monthBounds(await deps.actual.months());
      if (!inBounds(month, bounds)) {
        return res.status(404).json({ error: `no budget for ${month}`, bounds });
      }
      const budgetMonth = await deps.actual.month(month);
      res.json(buildMonthView(budgetMonth, { month, currentMonth: deps.currentMonth(), bounds }));
    } catch (err) {
      deps.log('budget month failed:', err.message);
      res.status(500).json({ error: err.message });
    }
  });
}
