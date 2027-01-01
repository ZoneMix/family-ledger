// demo/serve.js: `npm run demo`. The app on made-up data, on this computer only. It needs
// nothing but Node: no Actual, no Docker, no network and no `npm install`.

import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { TITLE, createDemo } from './answers.js';
import { manifestFor, stampedWorker } from '../src/app-files.js';

const PUBLIC = fileURLToPath(new URL('../public', import.meta.url));
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png',
};

const { values: options } = parseArgs({
  options: {
    port: { type: 'string', default: '3210' },
    date: { type: 'string' },
    currency: { type: 'string' },
    locale: { type: 'string' },
  },
});

async function bodyOf(req) {
  const parts = [];
  for await (const part of req) parts.push(part);
  return parts.length ? JSON.parse(Buffer.concat(parts).toString('utf8')) : undefined;
}

async function fileAt(pathname) {
  if (pathname === '/sw.js') return { type: TYPES['.js'], body: stampedWorker(PUBLIC) };
  if (pathname === '/manifest.json') return { type: TYPES['.json'], body: JSON.stringify(manifestFor(TITLE)) };
  const path = normalize(join(PUBLIC, pathname === '/' ? 'index.html' : decodeURIComponent(pathname)));
  if (!path.startsWith(PUBLIC + sep)) return null;
  const body = await readFile(path).catch(() => null);
  return body && { type: TYPES[extname(path)] || 'application/octet-stream', body };
}

const answer = createDemo({ today: options.date, currency: options.currency, locale: options.locale });

async function respond(req, res) {
  const { pathname } = new URL(req.url, 'http://localhost');
  if (pathname.startsWith('/api/')) {
    const { status, body } = await answer(req.method, req.url, await bodyOf(req));
    res.writeHead(status, { 'Content-Type': TYPES['.json'] }).end(JSON.stringify(body));
    return;
  }
  const file = await fileAt(pathname);
  if (!file) res.writeHead(404).end();
  else res.writeHead(200, { 'Content-Type': file.type, 'Cache-Control': 'no-cache' }).end(file.body);
}

const server = createServer((req, res) => {
  respond(req, res).catch((err) => {
    console.error(`${req.method} ${req.url} failed:`, err.message);
    if (!res.headersSent) res.writeHead(400);
    res.end();
  });
});
server.listen(Number(options.port), '127.0.0.1', () => {
  console.log(`Sample data at http://localhost:${options.port}`);
  console.log('Change what you like: it is kept in memory and gone when you stop this.');
});
