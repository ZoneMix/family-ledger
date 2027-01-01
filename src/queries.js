// src/queries.js: the questions put to Actual, as plain data, so the direct connection
// (actual.js) and the REST API (actual-rest.js) ask the same ones.
//
// Actual applies only the first operator of a condition and says nothing about the rest:
// { $gte, $lte } has no end. So each operator is a condition of its own.

const ENTRY_FIELDS = [
  'id', 'date', 'amount',
  'payee.name', 'category', 'category.name', 'account.name', 'account.offbudget',
  'is_parent', 'is_child', 'transfer_id',
];

// Dates are 'YYYY-MM-DD' text, so comparing them as text is right.
const between = (start, end) => [{ $gte: start }, { $lte: end }];

// splits: 'all' is load-bearing: the default ('inline') leaves split parents out and
// returns only their parts, so a split entry would vanish from the list.
const entries = (more) => ({
  table: 'transactions',
  options: { splits: 'all' },
  select: ENTRY_FIELDS,
  orderBy: [{ date: 'desc' }, { amount: 'desc' }],
  ...more,
});

export const recentEntries = (limit) => entries({ limit });
export const entriesBetween = (start, end) => entries({ filter: { date: between(start, end) } });
// The parts of a split are in here, their parent is not.
export const entriesInCategory = (category, start, end) => entries({ filter: { category, is_parent: false, date: between(start, end) } });
export const entryById = (id) => entries({ select: ['id', 'amount', 'is_parent'], filter: { id }, limit: 1 });
// Actual's own getAccountBalance() only answers for accounts a bank connector fills, so a
// balance is always the sum of the account's entries.
export const accountTotals = () => ({ table: 'transactions', groupBy: 'account', select: ['account', { total: { $sum: '$amount' } }] });
