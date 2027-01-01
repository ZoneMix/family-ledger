// What is left of the budget for the days to come, and whether the month is on pace.
// Pure, cents in and out.

// Within this share of the budget either side of even is "on pace".
const ON_PACE = 0.05;
// On the 1st and 2nd a single purchase swings the pace, so none is shown.
const FIRST_PACE_DAY = 3;

// With config.json's baseCategories, only what is decided day to day counts: rent and
// money set aside leave early in the month and would read as overspending.
export const spendable = (totals) => totals.discretionary || totals;

export function leftToSpend({ budgeted, spent }, day, daysInMonth) {
  const left = budgeted - spent;
  const daysLeft = daysInMonth - day + 1;   // today can still be spent
  const gap = spent - Math.round((budgeted * day) / daysInMonth);
  let pace = null;
  if (budgeted > 0 && day >= FIRST_PACE_DAY && left >= 0) {
    pace = Math.abs(gap) < budgeted * ON_PACE ? 'on' : gap > 0 ? 'over' : 'under';
  }
  return { left, daysLeft, perDay: left > 0 ? Math.floor(left / daysLeft) : 0, pace, gap: Math.abs(gap) };
}

// Where the month ends if the rest goes like the days so far. Null in the first days, on
// the last, and where bills are in the figure, since those do not come evenly.
export function likelyByEnd({ totals, day, daysInMonth }) {
  if (!totals.discretionary || day < FIRST_PACE_DAY || day >= daysInMonth) return null;
  return Math.round((totals.discretionary.spent / day) * daysInMonth);
}
