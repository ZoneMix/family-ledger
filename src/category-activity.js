// src/category-activity.js: one category, looked at closely.
// GET /api/categories/:id/activity?month=YYYY-MM
//   → { month, categoryId, name, history: [{ ym, spent, budgeted }], transactions }
// history is the 6 months that end with `month`. transactions are that month's, newest
// first, with the parts of a split: a supermarket run shows here with its groceries alone.

import { MONTH_RE, firstDay, lastDay, monthsBefore } from './calendar.js';
import { visibleCategoryGroups } from './budget-month.js';
import { UUID_RE } from './ids.js';

const HISTORY_MONTHS = 6;

// Months from before the budget existed throw, and the history then starts later.
async function readHistory({ actual, log }, id, month) {
  const found = [];
  for (let back = HISTORY_MONTHS - 1; back >= 0; back -= 1) {
    const ym = monthsBefore(month, back);
    try {
      const { categoryGroups } = await actual.month(ym);
      const category = visibleCategoryGroups(categoryGroups).flatMap(g => g.categories).find(c => c.id === id);
      if (category) found.push({ ym, category });
    } catch (err) {
      log(`category activity: ${ym} skipped:`, err.message);
    }
  }
  return found;
}

// deps: { config, actual, log, isReady, currentMonth }
export function registerCategoryActivity(app, deps) {
  const hidden = new Set(deps.config.app.hiddenPayees);
  app.get('/api/categories/:id/activity', async (req, res) => {
    const { id } = req.params;
    const month = req.query.month || deps.currentMonth();
    if (!UUID_RE.test(id)) return res.status(400).json({ error: 'invalid category id' });
    if (typeof month !== 'string' || !MONTH_RE.test(month)) return res.status(400).json({ error: 'month must be YYYY-MM' });
    if (!deps.isReady()) return res.status(503).json({ error: 'warming up' });
    try {
      const found = await readHistory(deps, id, month);
      if (!found.length) return res.status(404).json({ error: 'category not found' });
      const rows = await deps.actual.entriesInCategory(id, firstDay(month), lastDay(month));
      res.json({
        month,
        categoryId: id,
        name: found.at(-1).category.name,
        history: found.map(({ ym, category }) => ({ ym, spent: category.spent, budgeted: category.budgeted })),
        transactions: rows.filter(t => !hidden.has(t['payee.name']))
          .map(t => ({ id: t.id, date: t.date, amount: t.amount, payee: t['payee.name'], account: t['account.name'] })),
      });
    } catch (err) {
      deps.log('category activity failed:', err.message);
      res.status(500).json({ error: err.message });
    }
  });
}
