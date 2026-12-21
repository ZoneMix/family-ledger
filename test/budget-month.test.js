// Tests for src/budget-month.js: run with `npm test` (no npm deps needed).
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  MONTH_RE, buildMonthView, inBounds, monthBounds, monthTotals, registerBudgetMonth,
  visibleCategoryGroups,
} from '../src/budget-month.js';

// Shaped like @actual-app/api getBudgetMonth(): integer cents, budgeted
// negative in the totals, expense spending negative.
const budgetMonth = ({ spent = 0, toBudget = -20000 } = {}) => ({
  totalBudgeted: -210000,
  totalSpent: spent,
  totalIncome: 400000,
  toBudget,
  categoryGroups: [
    {
      id: 'g-food', name: 'Food', is_income: false, hidden: false,
      budgeted: 60000, spent, balance: 60000 + spent,
      categories: [
        { id: 'c-groceries', name: 'Groceries', hidden: false, budgeted: 60000, spent, balance: 60000 + spent },
        { id: 'c-old', name: 'Old Category', hidden: true, budgeted: 0, spent: 0, balance: 0 },
      ],
    },
    {
      id: 'g-home', name: 'Housing', is_income: false, hidden: false,
      budgeted: 150000, spent: 0, balance: 150000,
      categories: [{ id: 'c-rent', name: 'Rent', hidden: false, budgeted: 150000, spent: 0, balance: 150000 }],
    },
    {
      id: 'g-hidden', name: 'Archived', is_income: false, hidden: true, budgeted: 0, spent: 0, balance: 0,
      categories: [{ id: 'c-x', name: 'X', hidden: false, budgeted: 0, spent: 0, balance: 0 }],
    },
    {
      id: 'g-inc', name: 'Income', is_income: true, hidden: false,
      categories: [{ id: 'c-pay', name: 'Paycheck', hidden: false, received: 400000 }],
    },
  ],
});

describe('MONTH_RE', () => {
  it('accepts real months and rejects the rest', () => {
    for (const ok of ['2026-01', '2026-10', '2026-12']) assert.ok(MONTH_RE.test(ok), ok);
    for (const bad of ['2026-00', '2026-13', '2026-1', '26-10', '2026-10-01', '', '2026-1a']) {
      assert.ok(!MONTH_RE.test(bad), bad);
    }
  });
});

describe('visibleCategoryGroups', () => {
  it('drops hidden and income groups and hidden categories', () => {
    const groups = visibleCategoryGroups(budgetMonth().categoryGroups);
    assert.deepEqual(groups.map(g => g.name), ['Food', 'Housing']);
    assert.deepEqual(groups[0].categories.map(c => c.name), ['Groceries']);
  });
  it('keeps cents, spent positive, balance signed', () => {
    const [food] = visibleCategoryGroups(budgetMonth({ spent: -65000 }).categoryGroups);
    assert.deepEqual(food.categories[0], { id: 'c-groceries', name: 'Groceries', budgeted: 60000, spent: 65000, balance: -5000 });
  });
  it('shows a net refund as negative spending, not as money spent', () => {
    const [food] = visibleCategoryGroups(budgetMonth({ spent: 4000 }).categoryGroups);
    assert.equal(food.spent, -4000);
    assert.equal(food.categories[0].spent, -4000);
    assert.equal(food.categories[0].balance, 64000);
  });
  it('keeps a negative budget negative', () => {
    const [g] = visibleCategoryGroups([{ id: 'g', name: 'G', budgeted: -5000, spent: 0, balance: -5000,
      categories: [{ id: 'c', name: 'C', budgeted: -5000, spent: 0, balance: -5000 }] }]);
    assert.equal(g.budgeted, -5000);
    assert.equal(g.categories[0].budgeted, -5000);
  });
  it('reads a future month (budgets, nothing spent) as +0 spent', () => {
    const [, housing] = visibleCategoryGroups(budgetMonth().categoryGroups);
    assert.equal(housing.categories[0].budgeted, 150000);
    assert.ok(Object.is(housing.categories[0].spent, 0));
  });
  it('tolerates a missing list', () => {
    assert.deepEqual(visibleCategoryGroups(undefined), []);
  });
});

describe('monthTotals', () => {
  it('flips budgeted and spent positive, keeps toBudget signed', () => {
    assert.deepEqual(monthTotals(budgetMonth({ spent: -60000 })), {
      budgeted: 210000, spent: 60000, income: 400000, toBudget: -20000,
    });
  });
  it('reads a month of net refunds as negative spending', () => {
    assert.equal(monthTotals(budgetMonth({ spent: 4000 })).spent, -4000);
  });
  it('reads missing fields as zero', () => {
    assert.deepEqual(monthTotals({}), { budgeted: 0, spent: 0, income: 0, toBudget: 0 });
  });
});

describe('monthBounds / inBounds', () => {
  it('takes the first and last valid month', () => {
    const b = monthBounds(['2026-12', '2025-10', 'junk', '2027-09']);
    assert.deepEqual(b, { first: '2025-10', last: '2027-09' });
    assert.ok(inBounds('2026-11', b));
    assert.ok(!inBounds('2027-10', b));
    assert.ok(!inBounds('2025-09', b));
  });
  it('is null for no months, and nothing is in null bounds', () => {
    assert.equal(monthBounds([]), null);
    assert.ok(!inBounds('2026-10', null));
  });
});

describe('buildMonthView', () => {
  it('carries the month, today and the bounds', () => {
    const bounds = { first: '2025-10', last: '2027-09' };
    const v = buildMonthView(budgetMonth(), { month: '2026-11', currentMonth: '2026-10', bounds });
    assert.equal(v.month, '2026-11');
    assert.equal(v.currentMonth, '2026-10');
    assert.deepEqual(v.bounds, bounds);
    assert.equal(v.totals.toBudget, -20000);
    assert.equal(v.categoryGroups.length, 2);
  });
});

describe('GET /api/budget/month', () => {
  const MONTHS = ['2026-07', '2026-08', '2026-09', '2026-10', '2026-11', '2026-12'];
  const setup = ({ ready = true, fail = false } = {}) => {
    const routes = {};
    const asked = [];
    const app = { get: (path, fn) => { routes[path] = fn; } };
    const api = {
      getBudgetMonths: async () => MONTHS,
      getBudgetMonth: async (m) => {
        asked.push(m);
        if (fail) throw new Error('boom');
        return budgetMonth();
      },
    };
    registerBudgetMonth(app, { api, log: () => {}, isReady: () => ready, currentMonth: () => '2026-10' });
    const call = (query) => new Promise((resolve) => {
      const res = { code: 200, status(c) { this.code = c; return this; }, json(b) { resolve({ code: this.code, body: b }); } };
      routes['/api/budget/month']({ query }, res);
    });
    return { call, asked };
  };

  it('defaults to the current month', async () => {
    const { call, asked } = setup();
    const r = await call({});
    assert.equal(r.code, 200);
    assert.equal(r.body.month, '2026-10');
    assert.deepEqual(asked, ['2026-10']);
  });
  it('serves a future month', async () => {
    const r = await setup().call({ month: '2026-12' });
    assert.equal(r.code, 200);
    assert.equal(r.body.month, '2026-12');
    assert.equal(r.body.currentMonth, '2026-10');
    assert.deepEqual(r.body.bounds, { first: '2026-07', last: '2026-12' });
  });
  it('rejects malformed months with 400 before touching Actual', async () => {
    for (const month of ['2026-13', '2026-1', 'x', ['2026-10'], ['2026-10', '2026-11'], { $gt: '' }]) {
      const { call, asked } = setup();
      const r = await call({ month });
      assert.equal(r.code, 400, JSON.stringify(month));
      assert.deepEqual(asked, []);
    }
  });
  it('answers 404 with the bounds outside the budget range', async () => {
    const { call, asked } = setup();
    const r = await call({ month: '2027-01' });
    assert.equal(r.code, 404);
    assert.deepEqual(r.body.bounds, { first: '2026-07', last: '2026-12' });
    assert.deepEqual(asked, []);
  });
  it('answers 503 while warming up', async () => {
    const r = await setup({ ready: false }).call({ month: '2026-11' });
    assert.equal(r.code, 503);
  });
  it('answers 500 when Actual throws', async () => {
    const r = await setup({ fail: true }).call({ month: '2026-11' });
    assert.equal(r.code, 500);
    assert.equal(r.body.error, 'boom');
  });
});
