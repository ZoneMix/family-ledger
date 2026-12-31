// The month that made "Left to spend", as one drawing: spending day by day in the colors
// of its groups. The space up to the top line is the money left.
import { chartBox, chartSvg, chartText, flatLine, uprightLine } from './chart.js';
import { svgEl } from './dom.js';
import { shortDate, wholeMoney } from './format.js';
import { groupColor } from './groups.js';
import { stack } from './month-stack.js';
import { monthScale, namedEnds, paceDomain, stepLine } from './pace-scale.js';
import { mask } from './privacy.js';
import { pickedAt, scrub } from './scrub.js';

const KEY = 'pace';
const HEIGHT = 240;
const PAD = { t: 22, b: 26 };
const NAME_ROOM = 24;   // half of what the name of a day takes

export const dayName = (month, day) => mask(shortDate(`${month}-${String(day).padStart(2, '0')}`));

// The still part of the drawing: spending in the colors of its groups, the budget at the top.
function drawMonth(svg, pace, s) {
  const { X, Y, base, width } = s;
  const { cumulative, budgeted } = pace;
  const area = (tops, ground = base) => `${stepLine(tops, s)}V${ground}H${X(0)}Z`;
  // Each group's area reaches to the ground, and the one below it is drawn over it.
  const bands = stack(pace);
  if (!bands) svg.append(svgEl('path', { d: area(cumulative, Y(0)), class: 'pc-fill' }));
  else {
    svg.append(...bands.reverse().map(({ name, tops }) => {
      const band = svgEl('path', { d: area(tops), class: 'pc-band' });
      band.style.setProperty('--c', groupColor(name));
      return band;
    }));
  }
  if (budgeted > 0) {
    if (cumulative.at(-1) > budgeted) svg.append(svgEl('path', { d: area(cumulative.map(v => Math.max(v, budgeted)), Y(budgeted)), class: 'pc-over' }));
    svg.append(flatLine(0, width, Y(budgeted), 'base-line'), chartText(0, Y(budgeted) - 6, 'start', `Budget ${wholeMoney(budgeted)}`));
  }
  svg.append(flatLine(0, width, base, 'base-line'));
}

// The part that moves: the day on show, named under the drawing with the month's ends.
function drawDay(group, pace, s, picked) {
  const { X, Y, base, width } = s;
  const day = picked ?? pace.day;
  const x = X(day);
  const y = base + 20;
  const ends = namedEnds(day, pace.daysInMonth, width);
  const name = day === pace.day ? 'Today' : dayName(pace.month, day);
  group.replaceChildren(...[
    picked && uprightLine(x, 0, base, 'day-line'),
    svgEl('circle', { cx: x, cy: Y(pace.cumulative[day - 1]), r: 5, class: 'dot' }),
    ends.first && chartText(0, y, 'start', dayName(pace.month, 1)),
    ends.last && chartText(width, y, 'end', dayName(pace.month, pace.daysInMonth)),
    chartText(Math.max(NAME_ROOM, Math.min(width - NAME_ROOM, x)), y, 'middle', name, 'is-now'),
  ].filter(Boolean));
}

// pace: { month, day, daysInMonth, budgeted, cumulative, byGroup }. show(day) gets the day
// under the pointer or picked with the keys, null at rest.
export function monthChart(pace, show) {
  const moving = svgEl('g');
  const { day: today, daysInMonth } = pace;
  const clamp = (d) => Math.max(1, Math.min(today, d));
  const left = (d) => pace.budgeted - pace.cumulative[d - 1];
  let s = null;
  const redraw = (picked) => {
    show(picked);
    if (s) drawDay(moving, pace, s, picked);
  };
  const box = chartBox(HEIGHT, (width) => {
    s = monthScale({ width, height: HEIGHT, pad: PAD, days: daysInMonth, yDomain: paceDomain(pace) });
    const svg = chartSvg(width, HEIGHT, { 'aria-hidden': 'true' });
    drawMonth(svg, pace, s);
    svg.append(moving);
    redraw(pickedAt(KEY));
    return svg;
  });
  scrub(box, {
    key: KEY, label: 'Day of the month',
    at: (x) => (s ? clamp(s.dayAt(x)) : today),
    step: (d, dir) => clamp((d ?? today) + dir), first: 1, last: today,
    text: (d) => `${dayName(pace.month, d ?? today)}, ${wholeMoney(Math.abs(left(d ?? today)))} ${left(d ?? today) < 0 ? 'over' : 'left'}`,
    part: (d) => (100 * (d ?? today)) / daysInMonth,
    show: redraw,
  });
  return box;
}
