// Drawing the screens into the page: the list, and on a laptop the row that is open
// beside it. What stands around them is js/menu.js.
import { $, keepingFocus } from './dom.js';
import { icon } from './icons.js';
import { getData, showError } from './live.js';
import { drawMenu, isInBar, moreList, sampleLabel, titleOf } from './menu.js';
import { travel, wayOf } from './motion.js';
import { rolling } from './roll.js';
import { button, setLit } from './parts.js';
import { MORE, PLACES, address, at, go, goBack } from './router.js';

const WIDE = window.matchMedia('(min-width: 1000px)');
const RELOADED_KEY = 'fl-screen-reload';

// ── Loading a place ────────────────────────────────────────
// An app left open across an update still holds the old shared code, so a newer place
// can fail to link against it. One reload picks up both; the marker stops one that is
// really broken from reloading forever.
function reloadOnce() {
  try {
    if (!navigator.onLine || sessionStorage.getItem(RELOADED_KEY)) return false;
    sessionStorage.setItem(RELOADED_KEY, 'yes');
  } catch {
    return false;   // storage blocked: no marker, so no automatic reload
  }
  window.location.reload();
  return true;
}
function clearReloadMark() {
  try {
    sessionStorage.removeItem(RELOADED_KEY);
  } catch { /* storage blocked: nothing was marked */ }
}

const loaded = new Map();   // name -> module
async function open(name) {
  if (!loaded.has(name)) {
    loaded.set(name, await import(`../screens/${name}/${name}.js`));
    clearReloadMark();
  }
  return loaded.get(name);
}

async function openOrSay(name) {
  try {
    return await open(name);
  } catch (err) {
    console.warn(`screen ${name} failed to load:`, err.message);
    if (!reloadOnce()) showError('Could not open this page', { retry: () => window.location.reload() });
    return null;
  }
}

// ── Drawing ────────────────────────────────────────────────
const fill = (root, nodes) => rolling(root, () => keepingFocus(root, () => root.replaceChildren(...nodes.flat(Infinity).filter(Boolean))));

function back(to) {
  const b = button('Back', { kind: 'back', onClick: () => goBack(to), key: 'back' });
  b.prepend(icon('back'));
  return b;
}

function drawWide(screen, { place, kind, id }, data) {
  const ctx = { wide: true };
  const shown = Object.hasOwn(screen.rows, kind) ? [kind, id] : screen.first(data, ctx);
  // The row in the list that leads to what is open: itself, or the one it stands under.
  let above = shown;
  for (let next = above; next; next = screen.up?.(data, ...next)) above = next;
  setLit(above ? address(place, ...above) : '');
  fill($('#list'), screen.list(data, ctx));
  setLit('');
  const parent = shown && screen.up?.(data, ...shown);
  fill($('#open'), shown ? [parent && back(address(place, ...parent)), screen.rows[shown[0]](data, shown[1], ctx)] : []);
}

function drawNarrow(screen, { place, kind, id }, data) {
  const ctx = { wide: false };
  $('#open').replaceChildren();
  if (Object.hasOwn(screen.rows, kind)) {
    const parent = screen.up?.(data, kind, id);
    fill($('#list'), [back(parent ? address(place, ...parent) : place), screen.rows[kind](data, id, ctx)]);
  } else fill($('#list'), [isInBar(place) ? sampleLabel() : back(MORE), screen.list(data, ctx)]);
}

let drawing = 0;
export async function draw() {
  const here = at();
  if (here.place === MORE && WIDE.matches) here.place = 'home';
  const data = getData();
  document.title = `${PLACES.find(p => p.name === here.place)?.label || 'More'} | ${titleOf(data)}`;
  drawMenu(here.place, WIDE.matches);
  if (!data) return;
  drawing += 1;
  const mine = drawing;
  $('#main').removeAttribute('aria-busy');
  if (here.place === MORE) {
    $('#open').replaceChildren();
    fill($('#list'), moreList());
    return;
  }
  const screen = loaded.get(here.place) || await openOrSay(here.place);
  if (!screen || mine !== drawing) return;   // moved on while loading
  if (WIDE.matches) drawWide(screen, here, data); else drawNarrow(screen, here, data);
}

// After a move: a phone starts at the top, or where it was on the way back. A laptop
// keeps its list where it is while only the open row changes.
let was = null;
export async function moved({ y, isBack, isStill }) {
  const [from, to] = [was, at()];
  was = to;
  // Loaded before the pictures are taken: the page stands still until the new one is drawn.
  // One that cannot be loaded is reported by draw().
  if (to.place !== MORE) await open(to.place).catch(() => {});
  if (was !== to) return;   // moved on while loading
  const way = wayOf(from, to, { isBack, isBar: isInBar });
  const changed = from.place !== to.place;
  const part = WIDE.matches && !changed ? 'open' : 'all';
  await travel({ way, part, isStill }, () => land({ y, changed }));
}

async function land({ y, changed }) {
  await draw();
  if (WIDE.matches) {
    $('#open').scrollTo(0, 0);
    if (changed) $('#list').scrollTo(0, 0);
    return;
  }
  window.scrollTo(0, y);
  // The row that was tapped is gone, and with it the keyboard's place on the page.
  if (document.activeElement === document.body) $('#main').focus({ preventScroll: true });
}

// "/" finds an entry from anywhere.
async function onKey(e) {
  if (e.key !== '/' || e.metaKey || e.ctrlKey || e.altKey) return;
  if (document.activeElement?.closest('input, select, textarea, dialog')) return;
  e.preventDefault();
  if (at().place !== 'entries' || (at().kind && !WIDE.matches)) go('entries');
  await draw();
  $('#list input[type="search"]')?.focus();
}

export function startShell() {
  was = at();
  $('#skip').addEventListener('click', () => $('#main').focus());
  document.addEventListener('keydown', onKey);
  WIDE.addEventListener('change', draw);
  draw();
}
