// A sheet: rises from the bottom on a phone, centered on a laptop. The native
// dialog gives the focus trap, Escape, and focus back to what opened it.
import { el } from './dom.js';
import { holdUpdates, releaseUpdates } from './live.js';
import { iconButton } from './parts.js';

let count = 0;

// New figures stay off the page while it is open, because someone is typing in it.
export function openSheet(title, ...children) {
  count += 1;
  const id = `sheet-${count}`;
  const sheet = el('dialog', 'sheet');
  sheet.setAttribute('aria-labelledby', id);
  const heading = el('h2', '', title);
  heading.id = id;
  const head = el('div', 'sheet-h');
  head.append(heading, iconButton('close', 'Close', () => sheet.close()));
  sheet.append(head, ...children);
  // A tap outside closes it: begun and ended outside, so a drag out of a field
  // or a low tap on the sheet's own padding does not lose what was typed.
  const outside = (e) => {
    const r = sheet.getBoundingClientRect();
    return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
  };
  let began = false;
  sheet.addEventListener('pointerdown', (e) => { began = outside(e); });
  sheet.addEventListener('click', (e) => { if (e.target === sheet && began && outside(e)) sheet.close(); });
  sheet.addEventListener('close', () => {
    sheet.remove();
    releaseUpdates(id);
  });
  holdUpdates(id);
  document.body.appendChild(sheet);
  sheet.showModal();
  return sheet;
}
