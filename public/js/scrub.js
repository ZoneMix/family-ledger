// Touching a chart: a finger or a mouse picks a value along it, arrow keys step
// through the values, and letting go returns to now. The node is a slider to a
// screen reader.
//
// What is picked is remembered by key, because the page is redrawn whenever new
// figures arrive.
const AFTER_TOUCH_MS = 2600;   // long enough to read the figure under a lifted finger
const DRAG_PX = 6;

const picked = new Map();
export const pickedAt = (key) => picked.get(key) ?? null;

function asSlider(node, { key, label }) {
  node.dataset.key = key;
  node.tabIndex = 0;
  node.setAttribute('role', 'slider');
  node.setAttribute('aria-label', label);
  node.setAttribute('aria-valuemin', 0);
  node.setAttribute('aria-valuemax', 100);
}

// The value on show, and what a screen reader hears of it. byKey is true while
// the arrow keys chose it, so a resting mouse does not take it away.
function control(node, spec) {
  const say = (value) => {
    // A share, not the amount: the amount is only in the text, where it is masked.
    node.setAttribute('aria-valuenow', Math.round(spec.part(value)));
    node.setAttribute('aria-valuetext', spec.text(value));
  };
  const c = {
    timer: null, byKey: false, now: () => pickedAt(spec.key), say,
    set(value, byKey = false) {
      clearTimeout(c.timer);
      c.byKey = byKey;
      picked.set(spec.key, value);
      say(value);
      spec.show(value);
    },
    reset() { if (c.now() !== null) c.set(null); },
    follow(e) { c.set(spec.at(e.clientX - node.getBoundingClientRect().left)); },
  };
  return c;
}

function onKeys(node, spec, c) {
  node.addEventListener('keydown', (e) => {
    const next = {
      ArrowLeft: () => spec.step(c.now(), -1), ArrowDown: () => spec.step(c.now(), -1),
      ArrowRight: () => spec.step(c.now(), 1), ArrowUp: () => spec.step(c.now(), 1),
      Home: () => spec.first, End: () => spec.last, Escape: () => null,
    }[e.key];
    if (!next) return;
    e.preventDefault();
    c.set(next(), true);
  });
  // A redraw takes the node away and puts focus on its replacement: not a goodbye.
  node.addEventListener('blur', () => { if (node.isConnected) c.reset(); });
}

function onMouse(node, c) {
  node.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') c.follow(e); });
  node.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse' && !c.byKey) c.reset(); });
}

// A tap or a sideways drag picks. A finger that only scrolls past never does: the
// browser takes it over with pointercancel before it counts.
function onTouch(node, c) {
  let press = null;
  node.addEventListener('pointerdown', (e) => {
    press = e.pointerType === 'mouse' ? null : { x: e.clientX, y: e.clientY, dragging: false };
  });
  node.addEventListener('pointermove', (e) => {
    if (!press) return;
    const [dx, dy] = [Math.abs(e.clientX - press.x), Math.abs(e.clientY - press.y)];
    if (dx > DRAG_PX && dx > dy) press.dragging = true;
    if (press.dragging) c.follow(e);
  });
  node.addEventListener('pointerup', (e) => {
    if (!press) return;
    if (!press.dragging) c.follow(e);
    press = null;
    c.timer = setTimeout(c.reset, AFTER_TOUCH_MS);
  });
  node.addEventListener('pointercancel', () => { press = null; c.reset(); });
}

// spec: {
//   key, label      data-key and the name a screen reader says
//   at(x)           the value under x px from the node's left edge
//   step(value, dir), first, last    for the keys; value is null at rest
//   text(value)     what a screen reader hears, already masked
//   part(value)     how far along it is, 0 to 100
//   show(value)     draw it; null is at rest }
export function scrub(node, spec) {
  asSlider(node, spec);
  const c = control(node, spec);
  onKeys(node, spec, c);
  onMouse(node, c);
  onTouch(node, c);
  c.say(c.now());
  spec.show(c.now());
}
