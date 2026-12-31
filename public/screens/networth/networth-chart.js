// Net worth by month as filled steps, one a month. A month with no record stands
// lighter at the last recorded height. No amount is ever written in the drawing,
// so it gives none away while they are covered.
import { chartBox, chartSvg, chartText, flatLine, uprightLine } from '../../js/chart.js';
import { svgEl } from '../../js/dom.js';
import { ymShort } from '../../js/format.js';
import { monthLabel } from '../../js/month-nav.js';
import { pickedAt, scrub } from '../../js/scrub.js';
import { monthIndex, runs, yearTicks } from './networth-model.js';

const KEY = 'networth';
const HEIGHT = 260;
const PAD = { t: 8, b: 26 };
const YEAR_ROOM = 32;       // px "2026" takes

export const monthWords = (m) => `${monthLabel(m.ym)}${m.recorded ? '' : ', no record'}`;

function scale(months, width) {
  const totals = months.map(m => m.total);
  const [low, high] = [Math.min(0, ...totals), Math.max(0, ...totals)];
  const span = Math.max(1, high - low);
  return {
    width,
    X: (i) => (i / months.length) * width,
    Y: (v) => PAD.t + ((high - v) / span) * (HEIGHT - PAD.t - PAD.b),
    at: (x) => Math.floor((x / width) * months.length),
  };
}

// The outline of some months, each as wide as the next, closed along the zero line.
function steps(months, { from, to }, { X, Y }) {
  const tops = months.slice(from, to).map((m, i) => `V${Y(m.total).toFixed(1)}H${X(from + i + 1).toFixed(1)}`);
  return `M${X(from).toFixed(1)},${Y(0).toFixed(1)}${tops.join('')}V${Y(0).toFixed(1)}Z`;
}

function yearNames(months, s) {
  const first = monthIndex(months[0].ym);
  const { ends, at } = yearTicks(first, first + months.length - 1, s.width);
  return at.map((i, n) => {
    const last = ends && n > 0;
    const x = last ? s.width : Math.min(s.X(i - first), s.width - (ends ? 0 : YEAR_ROOM));
    return chartText(x, HEIGHT - 6, last ? 'end' : 'start', ends ? ymShort(months[i - first].ym) : String(i / 12));
  });
}

function drawMonths(months, s) {
  const svg = chartSvg(s.width, HEIGHT, { 'aria-hidden': 'true' });
  svg.append(
    ...runs(months).map(run => svgEl('path', { d: steps(months, run, s), class: run.recorded ? 'nw-fill' : 'nw-fill is-gap' })),
    flatLine(0, s.width, s.Y(0), 'base-line'), ...yearNames(months, s),
  );
  return svg;
}

// The month on show: a dot on its step, and a line through it once one is picked.
function marks(months, s, picked) {
  const i = picked ?? months.length - 1;
  const x = (s.X(i) + s.X(i + 1)) / 2;
  return [
    picked !== null && uprightLine(x, 0, HEIGHT - PAD.b, 'day-line'),
    svgEl('circle', { cx: x, cy: s.Y(months[i].total), r: 5, class: 'dot' }),
  ].filter(Boolean);
}

// months: from everyMonth. show(i) changes the figure; null is now.
export function netWorthChart(months, show) {
  const moving = svgEl('g');
  const last = months.length - 1;
  const clamp = (i) => Math.max(0, Math.min(last, i));
  let s = null;
  const redraw = (picked) => {
    const i = picked === null ? null : clamp(picked);
    show(i);
    if (s) moving.replaceChildren(...marks(months, s, i));
  };
  const box = chartBox(HEIGHT, (width) => {
    s = scale(months, width);
    const svg = drawMonths(months, s);
    svg.append(moving);
    redraw(pickedAt(KEY));
    return svg;
  });
  scrub(box, {
    key: KEY, label: 'Net worth by month',
    at: (x) => (s ? clamp(s.at(x)) : last),
    step: (i, dir) => clamp((i ?? last) + dir), first: 0, last,
    // The month alone: this text would stay in the page after the amounts are covered.
    text: (i) => monthWords(months[clamp(i ?? last)]),
    part: (i) => (100 * clamp(i ?? last)) / last,
    show: redraw,
  });
  return box;
}
