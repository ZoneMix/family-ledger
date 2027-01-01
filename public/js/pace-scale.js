// The geometry of the month's drawing. Pure.

const LABEL_PX = 64;   // two names under the drawing stand no closer than this
const HEADROOM = 1.12;

// The y range: 0 at the bottom unless the running total is truly negative
// (a month of net refunds), then down to its lowest point. The budget is the
// top edge, until the spending passes it.
export function paceDomain({ cumulative, budgeted }) {
  const most = Math.max(...cumulative, 1);
  const low = Math.min(0, ...cumulative);
  return [low < 0 ? low * HEADROOM : 0, most > budgeted ? most * HEADROOM : budgeted];
}

// Day d ends at X(d), so day 1 has a width of its own and X(0) is the month's start.
export function monthScale({ width, height, pad, days, yDomain }) {
  const [y0, y1] = yDomain;
  const base = height - pad.b;
  return {
    width, base,
    X: (day) => (day / days) * width,
    Y: (cents) => pad.t + (1 - (cents - y0) / Math.max(1, y1 - y0)) * (base - pad.t),
    // The day whose end is nearest to x.
    dayAt: (x) => Math.round((x / width) * days),
  };
}

// Money is spent on a day, not between days: flat, then straight up.
export function stepLine(cumulative, { X, Y }) {
  const f = (v) => v.toFixed(1);
  return cumulative.reduce((d, v, i) => `${d}V${f(Y(v))}H${f(X(i + 1))}`, `M${f(X(0))},${f(Y(0))}`);
}

// Which ends of the month are named beside the day on show: neither within reach of it.
export function namedEnds(day, days, width) {
  const x = (day / days) * width;
  return { first: x >= LABEL_PX, last: width - x >= LABEL_PX };
}
