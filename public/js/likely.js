// Which categories to offer first for an entry, so most are filed without looking for
// one: what the same payee had before, then what the household files under most, for
// money going the same way. Pure.
const SHOWN = 4;
const OPENING = /^starting balances?$/i;   // Actual's own category for a new account

const goesIn = (t) => t.amount > 0;

// entries: what is filed already. options: data.categoryOptions.
// The answer: [{ id, name, groupName, isIncome }], at most 4.
export function likelyCategories(t, entries, options) {
  const all = options.flatMap(g => g.items.map(c => ({ id: c.id, name: c.name, groupName: g.groupName, isIncome: g.isIncome })));
  const items = new Map(all.filter(c => !OPENING.test(c.name)).map(c => [c.id, c]));
  const filed = entries.filter(x => x.id !== t.id && items.has(x.categoryId));
  const before = filed.filter(x => x.payee === t.payee).map(x => x.categoryId);
  const counts = new Map();
  for (const x of filed.filter(e => goesIn(e) === goesIn(t))) counts.set(x.categoryId, (counts.get(x.categoryId) || 0) + 1);
  const used = [...counts].sort((a, b) => b[1] - a[1]).map(([id]) => id);
  const income = goesIn(t) ? [...items.values()].filter(c => c.isIncome).map(c => c.id) : [];
  return [...new Set([...before, ...income, ...used])].slice(0, SHOWN).map(id => items.get(id));
}
