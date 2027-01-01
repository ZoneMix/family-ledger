// Service worker: the app opens without a network. Financial data never passes
// through here: api/ goes straight to the server and is never stored.
//
// The server puts a hash of public/ in this name (src/app-files.js), so every update
// that changes a file stores the new set.
const CACHE = 'ledger-dev';

// Screens load when they are opened, so one that was never opened would be missing
// offline. Install therefore fetches every screen, and follows each module's imports
// so a file added to one needs no line here. Addresses are relative to this file.
const SCREENS = ['home', 'budget', 'entries', 'accounts', 'goals', 'networth'];
const SHELL = [
  './', 'manifest.json', 'icons/icon.svg', 'icons/icon-192.png', 'icons/icon-512.png',
  'css/tokens.css', 'css/base.css', 'css/parts.css', 'css/charts.css', 'css/motion.css', 'app.js',
  ...SCREENS.map(name => `screens/${name}/${name}.js`),
];
const IMPORT = /\bfrom '(\.[^']+)'/g;
const ROOT = new URL('./', self.location.href);

async function precache() {
  const cache = await caches.open(CACHE);
  const taken = new Set();
  const take = async (url) => {
    if (taken.has(url)) return;
    taken.add(url);
    // 'reload' skips the browser's own cache, which may hold an older icon.
    const res = await fetch(url, { cache: 'reload' });
    // Behind a password the page answers with the sign-in page until someone signs in.
    if (!res.ok || res.redirected) throw new Error(`${url}: http ${res.status}`);
    const code = url.endsWith('.js') ? await res.clone().text() : '';
    await cache.put(url, res);
    await Promise.allSettled([...code.matchAll(IMPORT)].map(m => take(new URL(m[1], url).href)));
  };
  // A file that fails is only missing offline; it must not block the update.
  await Promise.allSettled(SHELL.map(path => take(new URL(path, ROOT).href)));
}

self.addEventListener('install', (event) => {
  event.waitUntil(precache());
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

// From this version's cache alone: a page that was open over an update can leave an older
// one behind, and caches.match() would look in that first.
const saved = async (key) => (await caches.open(CACHE)).match(key);

async function store(key, response) {
  if (response.ok && response.type === 'basic' && !response.redirected) {
    const copy = response.clone();
    const cache = await caches.open(CACHE);
    await cache.put(key, copy);
  }
  return response;
}

// Network first, so an update shows at once; the stored copy only when offline.
// The page is stored under its path alone: ?month= must not pile up copies.
async function codeOrPage(request, url) {
  const key = request.mode === 'navigate' ? new URL(url.pathname, url).href : request;
  try {
    return await store(key, await fetch(request));
  } catch (err) {
    const copy = await saved(key);
    if (copy) return copy;
    throw err;
  }
}

const image = async (request) => (await saved(request)) || store(request, await fetch(request));

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || !url.href.startsWith(ROOT.href)) return;
  const path = url.pathname.slice(ROOT.pathname.length);
  if (path.startsWith('api/') || path === 'login.html') return;
  const isCode = path === '' || /\.(html|css|js|json)$/i.test(path);
  event.respondWith(isCode ? codeOrPage(request, url) : image(request));
});
