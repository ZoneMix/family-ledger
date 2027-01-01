// Which budget group an entry belongs to, and the money spent split by group. Pure.
import { leftBudget, needsCategory } from './entries.js';
import { NO_CATEGORY, OTHER, SPLIT } from './groups.js';

// categoryOptions as { byId: category id -> group name, names: the groups in Budget's
// order, income after them, income: the names of the income groups }.
export function groupIndex(options) {
  const groups = (options || []).map(g => ({ name: g.groupName, isIncome: !!g.isIncome, items: g.items || [] }));
  const [spending, income] = [groups.filter(g => !g.isIncome), groups.filter(g => g.isIncome)];
  return {
    byId: new Map(groups.flatMap(g => g.items.map(c => [c.id, g.name]))),
    names: [...spending, ...income].map(g => g.name),
    income: new Set(income.map(g => g.name)),
  };
}

// The name an entry is grouped under, or null for a plain transfer and for an
// off-budget entry, which take no category.
export function groupOf(t, index, offBudget) {
  if (t.isParent) return SPLIT;
  if (needsCategory(t, offBudget)) return NO_CATEGORY;
  return t.categoryId ? index.byId.get(t.categoryId) || OTHER : null;
}

// [{ name, spent }] in Budget's order, then what is in no group. It counts the entries a
// day's total counts, so the parts add up to the days.
export function spentByGroup(entries, index, offBudget) {
  const sums = new Map();
  for (const t of entries) {
    if (!leftBudget(t, offBudget)) continue;
    const name = groupOf(t, index, offBudget) || OTHER;
    sums.set(name, (sums.get(name) || 0) - t.amount);
  }
  return [...index.names, OTHER, SPLIT, NO_CATEGORY].filter(name => sums.has(name)).map(name => ({ name, spent: sums.get(name) }));
}
