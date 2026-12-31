// Split one entry into categories that add up to it.
// POST api/transactions/:id/split; Actual keeps the entry and its parts.
import { send } from './api.js';
import { forgetActivity } from './category-activity.js';
import { el, setText } from './dom.js';
import { payeeOf } from './entry-row.js';
import { currencyCode, emptyAmount, longDate, money } from './format.js';
import { load, refreshFigures, showError } from './live.js';
import { reloadEntries } from './month-entries.js';
import { forgetMonths } from './month-picker.js';
import { button, iconButton, row } from './parts.js';
import { mask } from './privacy.js';
import { redraw } from './router.js';
import { openSheet } from './sheet.js';
import { splitState } from './split-model.js';

function option(value, text) {
  const o = el('option', '', text);
  o.value = value;
  return o;
}

function categoryField(options, onChange) {
  const select = el('select', 'input');
  select.setAttribute('aria-label', 'Category');
  select.append(option('', 'Category'), ...options.map((group) => {
    const box = el('optgroup');
    box.label = mask(group.groupName);
    box.append(...group.items.map(c => option(c.id, mask(c.name))));
    return box;
  }));
  select.addEventListener('change', onChange);
  return select;
}

function partRow(options, onChange) {
  const line = el('div', 'split-line');
  const amount = el('input', 'input num');
  Object.assign(amount, { type: 'text', inputMode: 'decimal', placeholder: emptyAmount(), autocomplete: 'off' });
  amount.setAttribute('aria-label', `Amount in ${currencyCode()}`);
  amount.addEventListener('input', onChange);
  line.append(categoryField(options, onChange), amount, iconButton('close', 'Remove part', () => {
    line.remove();
    onChange();
  }));
  return line;
}

// The parts being typed: node, read() what they come to, add().
function partList(options, onChange) {
  const box = el('div', 'split-parts');
  const add = () => {
    const line = partRow(options, onChange);
    box.append(line);
    return line;
  };
  const read = () => [...box.children].map((line) => {
    const [category, amount] = line.querySelectorAll('select, input');
    return { category: category.value, text: amount.value };
  });
  return { box, add, read };
}

async function saveSplit(entry, splits) {
  await send('POST', `api/transactions/${entry.id}/split`, { splits });
}

async function showSaved() {
  forgetActivity();
  forgetMonths();
  await reloadEntries();
  redraw();
  await load();
  refreshFigures();   // the server only rebuilds by itself every few minutes
}

export function openSplit(entry, options) {
  const left = el('span', 'num');
  left.setAttribute('role', 'status');
  const problem = el('p', 'split-problem warn');
  problem.setAttribute('role', 'alert');
  problem.hidden = true;
  const save = button('Save', { kind: 'main' });
  let isSaving = false;

  const update = () => {
    const s = splitState(entry.amount, parts.read());
    setText(left, s.left === 0 ? 'Adds up' : `${money(Math.abs(s.left))} ${s.left > 0 ? 'left' : 'over'}`);
    left.className = `num ${s.left < 0 ? 'warn' : s.left === 0 ? 'good' : 'quiet'}`;
    save.disabled = isSaving || !s.canSave;
    save.textContent = isSaving ? 'Saving' : 'Save';
  };
  const parts = partList(options, update);
  parts.add();
  parts.add();
  update();

  const foot = el('div', 'split-foot');
  foot.append(button('Add part', { kind: 'plain', onClick: () => {
    const line = parts.add();
    update();
    line.querySelector('select').focus();
  } }), left, save);
  const about = row({ name: payeeOf(entry), sub: longDate(entry.date), end: money(Math.abs(entry.amount)) });
  const sheet = openSheet('Split entry', about, parts.box, problem, foot);

  save.addEventListener('click', async () => {
    isSaving = true;
    problem.hidden = true;
    update();
    try {
      await saveSplit(entry, splitState(entry.amount, parts.read()).splits);
      sheet.close();
      await showSaved();
    } catch (err) {
      console.warn('split failed:', err.message);
      isSaving = false;
      const said = `Could not split: ${err.message}`;
      // Said in the sheet while it is open: the banner lies under it.
      if (!sheet.open) return showError(said);
      problem.textContent = said;
      problem.hidden = false;
      update();
    }
  });
}
