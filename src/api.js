// src/api.js: every /api route but the login. It needs no Express and no Node, only an
// `app` with get, post and patch, so the demo answers with this very code (demo/answers.js).

import { registerBudgetMonth } from './budget-month.js';
import { registerCategoryActivity } from './category-activity.js';
import { readOnlyGuard } from './read-only.js';
import { registerTransactions } from './transactions-routes.js';

function registerBudget(app, { refreshEngine }) {
  app.get('/api/budget', (req, res) => {
    const cache = refreshEngine.getCache();
    if (!cache) return res.status(503).json({ error: 'warming up', lastError: refreshEngine.getLastError() });
    res.json(cache);
  });
  // Open without a login (src/auth.js), so it never says more than this.
  app.get('/api/health', (req, res) => {
    res.json({ ok: !!refreshEngine.getCache() });
  });
  // Asks Actual now instead of waiting for the interval.
  app.post('/api/refresh', async (req, res) => {
    if (refreshEngine.isRefreshing()) return res.status(202).json({ status: 'already-refreshing' });
    await refreshEngine.refresh();
    const error = refreshEngine.getLastError();
    if (error) return res.status(500).json({ status: 'error', error });
    res.json({ status: 'refreshed', updatedAt: refreshEngine.getCache()?.updatedAt });
  });
}

function registerSync(app, { config, refreshEngine, bankSyncEngine }) {
  app.post('/api/sync', readOnlyGuard(config), async (req, res) => {
    const { skipped, status, error, results } = await bankSyncEngine.runBankSyncCycle();
    if (skipped) return res.status(202).json({ status: 'already-syncing' });
    if (status === 'failed' && !results) return res.status(500).json({ status: 'error', error });
    res.json({
      status,
      syncStatus: status,
      error: refreshEngine.getBankSyncTelemetry().lastSyncError,
      updatedAt: refreshEngine.getCache()?.updatedAt,
      results,
    });
  });
}

// deps: { config, actual, refreshEngine, bankSyncEngine, log, currentMonth }
export function registerApi(app, deps) {
  const all = { ...deps, isReady: () => !!deps.refreshEngine.getCache() };
  registerBudget(app, all);
  registerBudgetMonth(app, all);
  registerCategoryActivity(app, all);
  registerSync(app, all);
  registerTransactions(app, all);
}
