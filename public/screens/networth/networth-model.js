// Net worth's arithmetic: which months were recorded, how a month compares with
// the ones before it, and what is owned against what is owed. Pure, in whole units.
const YEAR_GAP = 40;        // px one year's name needs

export const monthIndex = (ym) => Number(ym.slice(0, 4)) * 12 + Number(ym.slice(5, 7)) - 1;
const indexYm = (i) => `${Math.floor(i / 12)}-${String((i % 12) + 1).padStart(2, '0')}`;

// { points, latest, prev, yearAgo, peak }, points oldest first, or null without a record.
// yearAgo is the latest one from at least a year before.
export function summarize(series) {
  const points = [...(series || [])].sort((a, b) => (a.ym < b.ym ? -1 : 1));
  if (!points.length) return null;
  const latest = points.at(-1);
  const then = `${Number(latest.ym.slice(0, 4)) - 1}${latest.ym.slice(4)}`;
  return {
    points, latest,
    prev: points.at(-2) || null,
    yearAgo: points.findLast(p => p.ym <= then) || null,
    peak: points.reduce((best, p) => (p.total > best.total ? p : best)),
  };
}

// Every calendar month from the first record to the last: { ym, total, recorded }.
// A month with no record keeps the last recorded figure, and says so.
export function everyMonth(points) {
  const byYm = new Map(points.map(p => [p.ym, p.total]));
  const first = monthIndex(points[0].ym);
  const count = monthIndex(points.at(-1).ym) - first + 1;
  let total = points[0].total;
  return Array.from({ length: count }, (_, i) => {
    const ym = indexYm(first + i);
    const recorded = byYm.has(ym);
    if (recorded) total = byYm.get(ym);
    return { ym, total, recorded };
  });
}

// Neighboring months of one kind, as [{ recorded, from, to }], to not included.
export function runs(months) {
  return months.reduce((list, m, i) => {
    const last = list.at(-1);
    if (last?.recorded === m.recorded) return [...list.slice(0, -1), { ...last, to: i + 1 }];
    return [...list, { recorded: m.recorded, from: i, to: i + 1 }];
  }, []);
}

// How a total moved since an earlier point; no share when that point was zero.
export const change = (from, total) => ({ diff: total - from.total, share: from.total ? (total - from.total) / Math.abs(from.total) : null });

// Month indexes to name under the drawing: each January, or every second or third
// one where they would touch. Under two of them, the first and last month.
export function yearTicks(first, last, width) {
  const januaries = [];
  for (let y = Math.ceil(first / 12); y * 12 <= last; y += 1) januaries.push(y * 12);
  if (januaries.length < 2) return { ends: true, at: first === last ? [first] : [first, last] };
  const gap = (width * 12) / (last - first);
  const every = Math.max(1, Math.ceil(YEAR_GAP / gap));
  return { ends: false, at: januaries.filter((_, i) => (januaries.length - 1 - i) % every === 0) };
}

// What is owned and owed, so that owned less owed is the net worth. Cards owed beyond the
// cash on hand count as owed. components: data.networth.components.
export function balance({ onBudget, offAssets, offDebts, home, cars }) {
  const cash = Math.max(0, onBudget);
  const cards = Math.max(0, -onBudget);
  const loans = Math.abs(offDebts);
  return { home, cars, held: offAssets, cash, owned: home + cars + offAssets + cash, loans, cards, owed: loans + cards };
}
