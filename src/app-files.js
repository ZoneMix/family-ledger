// src/app-files.js: the 2 files of the page that are written as they are served.

import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { join, relative } from 'node:path';

const PAGE_COLOR = '#e9eef3';   // --page in public/css/tokens.css
const PLACEHOLDER = "'ledger-dev'";
const NAME_LENGTH = 12;

function hashOf(root) {
  const hash = createHash('sha256');
  const files = readdirSync(root, { recursive: true, withFileTypes: true })
    .filter(f => f.isFile()).map(f => join(f.parentPath, f.name)).sort();
  for (const file of files) {
    const body = readFileSync(file);
    hash.update(`${relative(root, file)}\0${body.length}\0`).update(body);
  }
  return hash.digest('hex').slice(0, NAME_LENGTH);
}

// The service worker with its cache named after the files it stores, so a new version of
// any of them makes a phone store the new set. Nobody has to bump a number.
export function stampedWorker(root) {
  const source = readFileSync(join(root, 'sw.js'), 'utf8');
  if (!source.includes(PLACEHOLDER)) throw new Error(`sw.js does not name its cache ${PLACEHOLDER}`);
  return source.replace(PLACEHOLDER, `'ledger-${hashOf(root)}'`);
}

// Its addresses are relative, so the app can also stand in a folder of a site.
export function manifestFor(title) {
  return {
    name: title,
    short_name: title,
    description: `${title}, a family budget at a glance`,
    start_url: './',
    scope: './',
    display: 'standalone',
    theme_color: PAGE_COLOR,
    background_color: PAGE_COLOR,
    categories: ['finance', 'lifestyle'],
    icons: [
      { src: 'icons/icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any maskable' },
      { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
    ],
  };
}
