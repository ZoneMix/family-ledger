// The one movement of the app: from a screen to the next. The browser takes a picture of
// both and moves the pictures, so only transform and opacity change and the graphics chip
// does the work. Without that, or with reduced motion, the screen just changes.

const isCalm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const ARRIVE_MS = 700;
const LATEST_MS = 250;   // a tap never waits longer than this for the movement to begin
let running = null;
let arriving = 0;

// How deep a screen lies: a place in the bar, a place under More, an opened row.
const depthOf = ({ place, kind }, isBar) => (kind ? 2 : isBar(place) ? 0 : 1);

// 'in', 'out' or 'across'. Pure.
export function wayOf(from, to, { isBack, isBar }) {
  const [a, b] = [depthOf(from, isBar), depthOf(to, isBar)];
  if (a === b && from.place !== to.place) return 'across';
  if (a === b) return isBack ? 'out' : 'in';
  return b > a ? 'in' : 'out';
}

// Bars grow once, when their screen arrives, and not on a redraw with new figures. On a
// laptop the list was there already, so only what is opened beside it grows.
function arrive(part) {
  clearTimeout(arriving);
  const root = document.documentElement;
  root.dataset.arriving = part;
  arriving = setTimeout(() => { delete root.dataset.arriving; }, ARRIVE_MS);
}

// draw() draws the new screen. part: 'open' when only the opened row changes, beside a
// list that stays.
export async function travel({ way, part, isStill }, draw) {
  running?.skipTransition();
  const change = async () => {
    await draw();
    if (way !== 'out' && !isCalm()) arrive(part);
  };
  if (isStill || isCalm() || document.hidden || !document.startViewTransition) {
    await change();
    return;
  }
  const root = document.documentElement;
  root.dataset.way = way;
  let begun = false;
  const mine = document.startViewTransition(() => {
    begun = true;
    return change();
  });
  running = mine;
  // The browser begins with its next frame, and a busy or covered window may paint none.
  // Skipping it still draws the screen.
  setTimeout(() => { if (!begun) mine.skipTransition(); }, LATEST_MS);
  mine.ready.catch(() => {});   // skipped by the next tap
  mine.finished.catch(() => {}).then(() => {
    if (running !== mine) return;
    running = null;
    delete root.dataset.way;
  });
  await mine.updateCallbackDone;
}
