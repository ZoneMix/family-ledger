// src/transactions-routes.js: a month's entries, giving one a category, and splitting one.

import { MONTH_RE, firstDay, lastDay } from './calendar.js';
import { UUID_RE } from './ids.js';
import { mapEntry } from './payload.js';
import { readOnlyGuard } from './read-only.js';

const MIN_PARTS = 2;
const NOTE_LENGTH = 200;

// Every entry of a month; /api/budget has only the latest 20. Without the parts of a split.
function registerMonth(app, { config, actual, log, currentMonth }) {
  const hidden = new Set(config.app.hiddenPayees);
  app.get('/api/transactions/month', async (req, res) => {
    const month = req.query.month || currentMonth();
    if (typeof month !== 'string' || !MONTH_RE.test(month)) {
      return res.status(400).json({ error: 'month must be YYYY-MM' });
    }
    try {
      const rows = await actual.entriesBetween(firstDay(month), lastDay(month));
      const transactions = rows.filter(t => !t.is_child && !hidden.has(t['payee.name'])).map(mapEntry);
      res.json({ month, count: transactions.length, transactions });
    } catch (err) {
      log('month transactions query failed:', err.message);
      res.status(500).json({ error: err.message });
    }
  });
}

// The category is the only thing about an entry that can be changed here.
function registerCategory(app, { config, actual, refreshEngine, log }) {
  app.patch('/api/transactions/:id', readOnlyGuard(config), async (req, res) => {
    const { id } = req.params;
    const { category } = req.body || {};
    if (!UUID_RE.test(id)) return res.status(400).json({ error: 'invalid transaction id' });
    if (category !== null && !UUID_RE.test(category || '')) return res.status(400).json({ error: 'invalid category id' });
    try {
      await actual.setCategory(id, category);
      log(`mutated transaction ${id} category → ${category}`);
      // Not awaited: the page asks for /api/budget again after this answer, and holds the
      // choice on screen until the new figures carry it.
      refreshEngine.refresh();
      res.json({ status: 'updated', id, category });
    } catch (err) {
      log('mutate transaction failed:', err.message);
      res.status(500).json({ error: err.message });
    }
  });
}

function wrongParts(splits) {
  if (!Array.isArray(splits) || splits.length < MIN_PARTS) return `at least ${MIN_PARTS} splits required`;
  if (splits.some(s => !Number.isInteger(s?.amount))) return 'split amount must be integer cents';
  if (splits.some(s => s.category != null && !UUID_RE.test(s.category))) return 'invalid split category id';
  return null;
}

// Body: { splits: [{ category: "<uuid>|null", amount: <int cents>, notes: "..." }, ...] },
// which must come to the entry's own amount.
function registerSplit(app, { config, actual, log }) {
  app.post('/api/transactions/:id/split', readOnlyGuard(config), async (req, res) => {
    const { id } = req.params;
    const { splits } = req.body || {};
    if (!UUID_RE.test(id)) return res.status(400).json({ error: 'invalid transaction id' });
    const problem = wrongParts(splits);
    if (problem) return res.status(400).json({ error: problem });
    try {
      const parent = await actual.entry(id);
      if (!parent) return res.status(404).json({ error: 'transaction not found' });
      if (parent.is_parent) return res.status(409).json({ error: 'transaction is already split; edit in the Actual UI' });
      const splitSum = splits.reduce((sum, s) => sum + s.amount, 0);
      if (splitSum !== parent.amount) {
        return res.status(400).json({
          error: `split sum (${splitSum}) must equal parent amount (${parent.amount})`,
          splitSum,
          parentAmount: parent.amount,
        });
      }
      await actual.split(id, splits.map(s => ({
        amount: s.amount, category: s.category || null, notes: String(s.notes || '').slice(0, NOTE_LENGTH) || null,
      })));
      log(`split transaction ${id} into ${splits.length} parts`);
      res.json({ status: 'split', count: splits.length });
    } catch (err) {
      log('split transaction failed:', err.message);
      res.status(500).json({ error: err.message });
    }
  });
}

// deps: { config, actual, refreshEngine, log, currentMonth }
export function registerTransactions(app, deps) {
  registerMonth(app, deps);
  registerCategory(app, deps);
  registerSplit(app, deps);
}
