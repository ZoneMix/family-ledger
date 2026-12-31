// Asking the banks for new entries, from Home or from Accounts. What went wrong stays
// on the page until the next try.
import { syncBanks } from './live.js';
import { note } from './parts.js';
import { redraw } from './router.js';

let error = '';

export async function syncNow() {
  error = '';
  const done = syncBanks();
  redraw();
  error = await done;
  redraw();
}

export const syncProblem = () => error && note(error, 'warn');
