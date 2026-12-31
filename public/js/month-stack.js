// The month's spending by budget group, day by day. Pure, cents: pace as api/budget sends
// it, { cumulative: [], byGroup: [{ name, days: [] }] }.

function running(days) {
  let sum = 0;
  return days.map((v) => { sum += v; return sum; });
}

// Each group's running total, in the order of Budget: [{ name, through }].
export const groupsThrough = ({ byGroup }) => byGroup.map(g => ({ name: g.name, through: running(g.days) }));

// The same as bands standing on each other: [{ name, tops }], the lowest first.
// The highest top is always the month's own total. A group refunded below zero has
// no height, so for that day the others give up its amount between them, each by
// its size. Null when a total itself is below zero: there is nothing to stand on.
export function stack(pace) {
  const groups = groupsThrough(pace);
  if (!groups.length || pace.cumulative.some(v => v < 0)) return null;
  const heights = pace.cumulative.map((_, i) => groups.reduce((sum, g) => sum + Math.max(0, g.through[i]), 0));
  const below = pace.cumulative.map(() => 0);
  return groups.map(({ name, through }) => ({
    name,
    tops: through.map((v, i) => {
      below[i] += Math.max(0, v);
      return heights[i] > 0 ? (below[i] / heights[i]) * pace.cumulative[i] : 0;
    }),
  }));
}
