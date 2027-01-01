// What every drawing shares. Each is drawn at the size it is shown, so its text keeps its
// size, and its colors are classes in css/charts.css. Laptop only.
import { el, svgEl } from './dom.js';

export const chartSvg = (width, height, attrs) => svgEl('svg', { viewBox: `0 0 ${width} ${height}`, width, height, ...attrs });

const crisp = (v) => Math.round(v) + 0.5;   // a 1 px line on whole pixels
export const flatLine = (x1, x2, y, cls) => svgEl('line', { x1, x2, y1: crisp(y), y2: crisp(y), class: cls });
export const uprightLine = (x, y1, y2, cls) => svgEl('line', { x1: crisp(x), x2: crisp(x), y1, y2, class: cls });

export function chartText(x, y, anchor, text, cls = '') {
  const t = svgEl('text', { x: x.toFixed(1), y: y.toFixed(1), 'text-anchor': anchor, class: cls });
  t.textContent = text;
  return t;
}

// A box of fixed height that draws again when its width changes. draw(width) returns the
// svg. The height is known up front, so nothing below it moves.
export function chartBox(height, draw) {
  const box = el('div');
  box.style.height = `${height}px`;
  let last = 0;
  new ResizeObserver(([entry]) => {
    const width = Math.round(entry.contentRect.width);
    if (!width || width === last) return;
    last = width;
    box.replaceChildren(draw(width));
  }).observe(box);
  return box;
}
