// One bar a month, each with its own figure over it and its name under it, so nothing has
// to be looked up beside the drawing.
import { chartBox, chartSvg, chartText, flatLine } from './chart.js';
import { svgEl } from './dom.js';

const TOP = 22;       // room for a figure over the highest bar
const UNDER = 24;     // the name under the bars
const BELOW = 18;     // a figure under a bar that hangs below the line
const BAR_MAX = 48;
const HEIGHT = 200;

const bar = (x, y, width, height, cls) => svgEl('rect', { x: x.toFixed(1), y: y.toFixed(1), width: width.toFixed(1), height: Math.max(1, height).toFixed(1), class: cls });

function draw(items, { label, color }, width) {
  const svg = chartSvg(width, HEIGHT, { class: 'bars', role: 'img', 'aria-label': `${label}. ${items.map(i => `${i.name} ${i.text}`).join(', ')}` });
  svg.style.setProperty('--c', color);
  const values = items.flatMap(i => [i.value, i.limit]);
  const [high, low] = [Math.max(0, ...values), Math.min(0, ...values)];
  const floor = HEIGHT - UNDER - (low < 0 ? BELOW : 0);
  const Y = (v) => TOP + ((high - v) / Math.max(1, high - low)) * (floor - TOP);
  const slot = width / items.length;
  const wide = Math.min(BAR_MAX, slot * 0.6);
  items.forEach((item, i) => {
    const mid = (i + 0.5) * slot;
    const [top, bottom] = [Y(Math.max(0, item.value)), Y(Math.min(0, item.value))];
    svg.append(bar(mid - wide / 2, top, wide, bottom - top, `vb${item.value < 0 ? ' is-below' : ''}${item.isSoFar ? ' is-so-far' : ''}`));
    if (item.limit > 0) svg.append(flatLine(mid - wide / 2 - 5, mid + wide / 2 + 5, Y(item.limit), 'vb-limit'));
    const over = Math.min(top, item.limit > 0 ? Y(item.limit) : top) - 7;
    svg.append(chartText(mid, item.value < 0 ? bottom + 15 : over, 'middle', item.text, 'vb-text'), chartText(mid, HEIGHT - 5, 'middle', item.name));
  });
  svg.append(flatLine(0, width, Y(0), 'base-line'));
  return svg;
}

// items: [{ name, value, text, limit, isSoFar }]. limit is a line across the bar (a
// budget), isSoFar a month that is not over yet. label says what the bars are.
export const valueBars = (items, spec) => chartBox(HEIGHT, (width) => draw(items, spec, width));
