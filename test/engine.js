// Stands in for @actual-app/api, so the tests need no install. It does what the real one does
// and a reader would not expect: it applies only the first operator of a condition, and it
// leaves the parent of a split out unless it is asked for all.

const entry = (id, date, amount, more) => ({ id, date, amount, account: 'a1', category: 'food', is_parent: false, is_child: false, ...more });
let entries = [
  entry('t1', '2026-09-30', -100),
  entry('t2', '2026-10-01', -200),
  entry('t3', '2026-10-31', -700, { category: null, is_parent: true }),
  entry('t3a', '2026-10-31', -300, { is_child: true }),
  entry('t3b', '2026-10-31', -400, { is_child: true, category: 'home' }),
  entry('t4', '2026-11-01', 5000, { account: 'a2', category: 'pay' }),
];

const OPERATORS = { $gte: (a, b) => a >= b, $lte: (a, b) => a <= b };
function matches(value, condition) {
  if (Array.isArray(condition)) return condition.every(c => matches(value, c));
  if (condition === null || typeof condition !== 'object') return value === condition;
  const [operator, operand] = Object.entries(condition)[0];
  return OPERATORS[operator](value, operand);
}

const inOrder = (orderBy) => (a, b) => {
  for (const [field, direction] of orderBy.flatMap(Object.entries)) {
    if (a[field] !== b[field]) return (a[field] < b[field] ? -1 : 1) * (direction === 'desc' ? -1 : 1);
  }
  return 0;
};

function q(table, asked = { options: {}, filter: {}, orderBy: [], limit: Infinity }) {
  const and = (name) => (value) => q(table, { ...asked, [name]: value });
  return { table, asked, options: and('options'), filter: and('filter'), select: and('select'), groupBy: and('groupBy'), orderBy: and('orderBy'), limit: and('limit') };
}

export default {
  init: async () => {},
  downloadBudget: async () => {},
  shutdown: async () => {},
  sync: async () => {},
  getBudgetMonths: async () => ['2026-09', '2026-10', '2026-11'],
  getBudgetMonth: async (month) => ({ month, categoryGroups: [] }),
  getAccounts: async () => ['a1', 'a2', 'a3'].map(id => ({ id, name: id, offbudget: false, closed: false })),
  updateTransaction: async (id, fields) => { entries = entries.map(e => (e.id === id ? { ...e, ...fields } : e)); },
  q,
  async runQuery({ asked }) {
    const found = entries
      .filter(e => asked.options.splits === 'all' || !e.is_parent)
      .filter(e => Object.entries(asked.filter).every(([field, condition]) => matches(e[field], condition)))
      .sort(inOrder(asked.orderBy))
      .slice(0, asked.limit);
    if (!asked.groupBy) return { data: found };
    const groups = Map.groupBy(found, e => e[asked.groupBy]);
    return { data: [...groups].map(([key, rows]) => ({ [asked.groupBy]: key, total: rows.reduce((sum, e) => sum + e.amount, 0) })) };
  },
};
