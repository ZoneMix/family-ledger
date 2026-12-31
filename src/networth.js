// src/networth.js: net worth and goals, in whole currency units rather than cents. Pure:
// what is kept between months is src/snapshots.js.

const round2 = (v) => Number(v.toFixed(2));

// Actual already carries the whole balance sheet as accounts, so net worth is every balance
// plus what networth.json lists by hand (a home, cars). `liquid` is the on-budget accounts.
// snapshots: { save(entry), all() }, 1 entry a month. The series is only ever what this app
// has seen, so it starts in the month the app does.
export function buildNetworth({ accounts, month, manualAssets, snapshots, savedAt }) {
  const sums = { onBudget: 0, offAssets: 0, offDebts: 0 };
  for (const a of accounts) {
    if (a.closed) continue;
    const kind = !a.offbudget ? 'onBudget' : a.balance >= 0 ? 'offAssets' : 'offDebts';
    sums[kind] += a.balance / 100;
  }
  const home = manualAssets?.homeValue || 0;
  const cars = (manualAssets?.cars || []).reduce((sum, c) => sum + (c.value || 0), 0);
  const total = round2(sums.onBudget + sums.offAssets + sums.offDebts + home + cars);
  const liquid = round2(sums.onBudget);
  const components = {
    onBudget: liquid, offAssets: round2(sums.offAssets), offDebts: round2(sums.offDebts), home, cars,
  };
  snapshots.save({ ym: month, ts: savedAt, total, liquid, components });
  const series = snapshots.all()
    .map(s => ({ ym: s.ym, total: s.total, liquid: s.liquid, source: 'snapshot' }))
    .sort((a, b) => (a.ym < b.ym ? -1 : 1));
  return { total, liquid, components, series, manualAsof: manualAssets?.asof || null };
}

// How much of a goal is there, by its `source`. null when what it names is not in Actual,
// and the page then leaves the goal out.
const FUNDED = {
  category(goal, { categoryNamed }) {
    const category = categoryNamed(goal.category);
    return category ? Math.max(0, (category.balance || 0) / 100) : null;
  },
  'account-paydown'(goal, { accounts }) {
    const account = accounts.find(a => a.name === goal.account && !a.closed);
    return account ? Math.max(0, goal.target - Math.abs(account.balance / 100)) : null;
  },
  static: (goal) => goal.funded ?? null,
};

export function buildGoals({ goalsConfig, categoryNamed, accounts }) {
  return (goalsConfig || []).map((goal) => {
    const funded = Object.hasOwn(FUNDED, goal.source) ? FUNDED[goal.source](goal, { categoryNamed, accounts }) : null;
    return {
      id: goal.id,
      name: goal.name,
      target: goal.target,
      funded: funded === null ? null : round2(funded),
      targetDate: goal.targetDate || null,
      note: goal.note || null,
    };
  });
}
