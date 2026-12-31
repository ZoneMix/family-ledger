// src/actual.js: the only module that talks to @actual-app/api. The rest of the server
// takes `actual` as an argument, so the demo can hand it a budget kept in memory
// (demo/book.js has the same methods).

import api from '@actual-app/api';

export async function initActual(config) {
  await api.init({
    dataDir: config.actualDataDir,
    serverURL: config.actualServerUrl,
    password: config.actualPassword,
  });
  await api.downloadBudget(config.actualSyncId, config.actualFilePassword ? { password: config.actualFilePassword } : undefined);
}

export async function shutdownActual() {
  try {
    await api.shutdown();
  } catch {
    // best-effort on process exit: nothing left to recover into
  }
}

const ENTRY_FIELDS = [
  'id', 'date', 'amount',
  'payee.name', 'category', 'category.name', 'account.name', 'account.offbudget',
  'is_parent', 'is_child', 'transfer_id',
];

// splits: 'all' is load-bearing: the default ('inline') leaves split parents out and
// returns only their parts, so a split entry would vanish from the list.
const entries = () => api.q('transactions')
  .options({ splits: 'all' })
  .select(ENTRY_FIELDS)
  .orderBy({ date: 'desc' })
  .orderBy({ amount: 'desc' });
const rowsOf = async (query) => (await api.runQuery(query)).data || [];

export const actual = {
  sync: () => api.sync(),
  months: () => api.getBudgetMonths(),
  month: (month) => api.getBudgetMonth(month),
  accounts: () => api.getAccounts(),

  // Actual's own getAccountBalance() only answers for accounts a bank connector fills, so
  // a balance is always the sum of the account's entries.
  async balanceOf(accountId) {
    const sum = await api.runQuery(api.q('transactions').filter({ account: accountId }).calculate({ $sum: '$amount' }));
    return sum.data || 0;
  },

  recentEntries: (limit) => rowsOf(entries().limit(limit)),
  // Dates are 'YYYY-MM-DD' text, so comparing them as text is right.
  entriesBetween: (start, end) => rowsOf(entries().filter({ date: { $gte: start, $lte: end } })),
  // The parts of a split are in here, their parent is not.
  entriesInCategory: (category, start, end) => rowsOf(entries().filter({ category, is_parent: false, date: { $gte: start, $lte: end } })),
  async entry(id) {
    const [found] = await rowsOf(api.q('transactions').options({ splits: 'all' }).filter({ id }).select(['id', 'amount', 'is_parent']).limit(1));
    return found || null;
  },

  setCategory: (id, category) => api.updateTransaction(id, { category }),
  async split(id, parts) {
    await api.updateTransaction(id, { subtransactions: parts });
    await api.sync();
  },
  syncBank: (accountId) => api.runBankSync({ accountId }),
};
