// Choosing a category for an entry: the likely few first, then every one by group. One
// entry at a time is being chosen for, on Home or in Entries, and what is open or was
// refused stays across a redraw.
import { groupIcon, INCOME } from './groups.js';
import { icon } from './icons.js';
import { likelyCategories } from './likely.js';
import { showError } from './live.js';
import { allEntries } from './month-entries.js';
import { note, panel, row } from './parts.js';
import { mask, maskName } from './privacy.js';
import { redraw } from './router.js';
import { saveCategory } from './save-category.js';

const SETTLE_MS = 600;   // a double tap must not file the entry that takes this one's place
const none = (id) => ({ id, all: false, busy: null });
const refused = new Map();   // entry id -> why its last choice was not saved
let picking = none('');
let savedAt = 0;
const set = (changes) => { picking = { ...picking, ...changes }; redraw(); };

export const resetPicking = () => { picking = none(''); };
export const wasRefused = (id) => refused.has(id);
export const forgetRefusal = (id) => refused.delete(id);

async function save(t, option, onSaved) {
  if (picking.busy !== null || Date.now() - savedAt < SETTLE_MS) return;
  refused.delete(t.id);
  set({ busy: option?.id || '' });
  try {
    await saveCategory(t.id, option);
    if (picking.id === t.id) {
      picking = none('');
      savedAt = Date.now();
    }
    onSaved?.();
  } catch (err) {
    console.warn('category update failed:', err.message);
    refused.set(t.id, `Not saved: ${err.message}`);
    if (picking.id === t.id) picking = { ...picking, busy: null };
    else showError(`${maskName(t.payee || 'Entry')} not saved: ${err.message}`);   // its screen is gone
  }
  redraw();
}

// The panels to choose from. onSaved runs once the server has taken the choice.
export function categoryPanels(t, data, onSaved) {
  if (picking.id !== t.id) picking = none(t.id);
  const line = (c) => row({
    mark: groupIcon(c.isIncome ? INCOME : c.groupName), name: mask(c.name), end: picking.busy === c.id ? 'Saving' : '', tone: 'quiet',
    key: `pick-${c.id}`, onClick: () => save(t, c, onSaved),
  });
  const failed = refused.has(t.id) && note(refused.get(t.id), 'warn');
  if (!picking.all) {
    const likely = likelyCategories(t, allEntries(data), data.categoryOptions).map(line);
    return [failed, panel('Pick a category', likely, row({ mark: icon('search'), name: 'Other category', key: 'pick-all', onClick: () => set({ all: true }) }))];
  }
  const groups = data.categoryOptions.map(g => panel(mask(g.groupName), g.items.map(c => line({ ...c, groupName: g.groupName, isIncome: g.isIncome }))));
  const clear = t.categoryId && panel('', row({ mark: icon('none'), name: 'No category', key: 'pick-none', onClick: () => save(t, null, onSaved) }));
  return [failed, ...groups, clear];
}
