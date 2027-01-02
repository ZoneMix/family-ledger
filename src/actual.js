// src/actual.js: the connection to Actual, over @actual-app/api. It keeps a copy of the
// budget in this process. actual-rest.js is the other one. The rest of the server takes
// `actual` as an argument, so the demo can hand it a budget kept in memory (demo/book.js has
// the same methods).

import api from '@actual-app/api';
import * as queries from './queries.js';

const built = ({ table, options = {}, filter = {}, select, groupBy, orderBy, limit }) => {
  let query = api.q(table).options(options).filter(filter).select(select);
  if (groupBy) query = query.groupBy(groupBy);
  if (orderBy) query = query.orderBy(orderBy);
  return limit ? query.limit(limit) : query;
};
const rowsOf = async (query) => (await api.runQuery(built(query))).data || [];

const actual = {
  sync: () => api.sync(),
  months: () => api.getBudgetMonths(),
  month: (month) => api.getBudgetMonth(month),
  async accounts() {
    const totals = new Map((await rowsOf(queries.accountTotals())).map(({ account, total }) => [account, total]));
    return (await api.getAccounts()).map(a => ({ ...a, balance: totals.get(a.id) ?? 0 }));
  },
  recentEntries: (limit) => rowsOf(queries.recentEntries(limit)),
  entriesBetween: (start, end) => rowsOf(queries.entriesBetween(start, end)),
  entriesInCategory: (category, start, end) => rowsOf(queries.entriesInCategory(category, start, end)),
  entry: async (id) => (await rowsOf(queries.entryById(id)))[0] ?? null,

  setCategory: (id, category) => api.updateTransaction(id, { category }),
  async split(id, parts) {
    await api.updateTransaction(id, { subtransactions: parts });
    await api.sync();
  },
  syncBank: (accountId) => api.runBankSync({ accountId }),
};

export async function connect(config) {
  await api.init({
    dataDir: config.actualDataDir,
    serverURL: config.actualServerUrl,
    password: config.actualPassword,
  });
  await api.downloadBudget(config.actualSyncId, config.actualFilePassword ? { password: config.actualFilePassword } : undefined);
  return {
    actual,
    async close() {
      try {
        await api.shutdown();
      } catch {
        // best-effort on process exit: nothing left to recover into
      }
    },
  };
}
