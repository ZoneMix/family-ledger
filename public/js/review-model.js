// What stands out in some entries. Pure.
import { leftBudget, needsCategory } from './entries.js';

// { bare, bareSpent, doubles, largest }: without a category, the same day and amount
// twice, and what cost most. offBudget: Set of account names.
export function reviewEntries(entries, offBudget) {
  const spending = entries.filter(t => leftBudget(t, offBudget));
  const same = new Map();
  for (const t of spending) {
    const key = `${t.date}|${t.amount}`;
    same.set(key, [...(same.get(key) || []), t]);
  }
  // Money in needs a category too; only what went out is added up.
  const bare = entries.filter(t => needsCategory(t, offBudget));
  return {
    bare,
    bareSpent: bare.reduce((s, t) => s + Math.max(0, -t.amount), 0),
    doubles: [...same.values()].filter(g => g.length > 1),
    largest: [...spending].sort((a, b) => a.amount - b.amount),
  };
}
