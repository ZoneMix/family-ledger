// One entry as a row, wherever entries are listed. It opens on Entries.
import { offBudgetNames } from './entries.js';
import { groupIndex, groupOf } from './entry-groups.js';
import { money, shortDate } from './format.js';
import { INCOME, NO_CATEGORY, SPLIT, TRANSFER, groupIcon } from './groups.js';
import { row } from './parts.js';
import { mask, maskName } from './privacy.js';
import { address } from './router.js';

export const contextOf = (data) => ({ index: groupIndex(data.categoryOptions), offBudget: offBudgetNames(data.accounts) });

export const payeeOf = (t) => maskName(t.payee || 'Unknown');
export const amountOf = (t) => `${t.amount > 0 ? '+' : ''}${money(Math.abs(t.amount))}`;

// What an entry stands under: the group whose icon it takes, and the words for it.
export function kindOf(t, { index, offBudget }) {
  const group = groupOf(t, index, offBudget);
  if (group === SPLIT) return { group, text: 'Split' };
  if (group === NO_CATEGORY) return { group, text: group };
  if (group) return { group: index.income.has(group) ? INCOME : group, text: t.category || group };
  return { group: TRANSFER, text: t.isTransfer ? 'Transfer' : 'Not in budget' };
}

// Only one of the month's own list has a screen: a part of a split has none.
export const entryAddress = (t, data, month = data.month) => `${address('entries', 'entry', t.id)}${month === data.month ? '' : `?month=${month}`}`;

// isDated: the day beside the category, for a list that is not in days.
export function entryRow(data, t, { context = contextOf(data), isDated = false, month } = {}) {
  const { group, text } = kindOf(t, context);
  return row({
    mark: groupIcon(group), name: payeeOf(t), sub: [isDated && shortDate(t.date), mask(text)].filter(Boolean).join(', '),
    end: amountOf(t), tone: t.amount > 0 ? 'good' : '', to: entryAddress(t, data, month),
  });
}
