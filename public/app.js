// Family Ledger: start the page. Every place is a folder in screens/ and loads when it
// opens; what they share is in js/ and css/.
import { applyCover } from './js/cover.js';
import { useLocale } from './js/format.js';
import { useGroups } from './js/groups.js';
import { startLive } from './js/live.js';
import { loadMonth } from './js/month-entries.js';
import { onPrivacyChange } from './js/privacy.js';
import { startRouter } from './js/router.js';
import { draw, moved, startShell } from './js/shell.js';

applyCover();
startRouter({ draw, move: moved });
startShell();
startLive(async (data) => {
  useLocale(data.app);
  useGroups(data.categoryGroups);
  await loadMonth();
  await draw();
});
// Hiding or showing amounts redraws from the figures already here.
onPrivacyChange(() => draw());

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('sw.js').catch((err) => console.warn('service worker failed:', err));
  });
}
