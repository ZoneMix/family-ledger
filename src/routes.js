// src/routes.js: the Express app: the login gate, the files of the page, and the /api
// routes of src/api.js.

import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { registerApi } from './api.js';
import { manifestFor, stampedWorker } from './app-files.js';
import { createAuthGate, createLoginLimiter, sessionToken, safeEqual, SESSION_COOKIE_NAME, SESSION_MAX_AGE_MS } from './auth.js';
import { dayIn } from './calendar.js';

const PUBLIC_DIR = fileURLToPath(new URL('../public', import.meta.url));
const ALWAYS_FRESH = 'no-cache, must-revalidate';

function servePage(app, config) {
  const manifest = manifestFor(config.appTitle);
  const worker = stampedWorker(PUBLIC_DIR);
  app.get('/manifest.json', (req, res) => res.json(manifest));
  app.get('/sw.js', (req, res) => res.set('Cache-Control', ALWAYS_FRESH).type('text/javascript').send(worker));
  app.use(express.static(PUBLIC_DIR, {
    etag: true,
    lastModified: true,
    // A new version shows at once; without a network the service worker has its own copy.
    setHeaders: (res, file) => res.set('Cache-Control', ['.html', '.js', '.css'].includes(path.extname(file)) ? ALWAYS_FRESH : 'public, max-age=3600'),
  }));
}

function registerLogin(app, config) {
  const isRateLimited = createLoginLimiter();
  app.post('/api/login', (req, res) => {
    if (!config.dashboardPassword) return res.status(404).json({ error: 'login is disabled' });
    if (isRateLimited(req.ip)) return res.status(429).json({ error: 'too many attempts, try again in a minute' });
    const { password } = req.body || {};
    if (typeof password !== 'string' || !safeEqual(password, config.dashboardPassword)) {
      return res.status(401).json({ error: 'invalid password' });
    }
    res.cookie(SESSION_COOKIE_NAME, sessionToken(config.dashboardPassword), {
      httpOnly: true,
      sameSite: 'lax',
      path: '/',
      maxAge: SESSION_MAX_AGE_MS,
      // req.secure is true for a direct HTTPS connection, or plain HTTP
      // relayed through a proxy in config.trustProxy that sets
      // X-Forwarded-Proto: https. Plain-HTTP LAN logins keep working,
      // they just don't get the Secure attribute.
      secure: req.secure,
    });
    res.status(204).end();
  });
}

export function createApp({ config, actual, refreshEngine, bankSyncEngine, log }) {
  const app = express();
  app.disable('x-powered-by');
  // config.trustProxy defaults to private-range subnets only, so a reverse
  // proxy on the LAN or in the compose network is trusted to set
  // X-Forwarded-* (needed for req.secure above), but an internet client
  // can't spoof its way past the login rate limiter with a fake header.
  app.set('trust proxy', config.trustProxy);
  app.use(express.json({ limit: '16kb' }));
  // Every /api/* response carries live budget data: never let a browser,
  // proxy, or shared device cache it. Registered before any /api route.
  app.use('/api', (req, res, next) => {
    res.set('Cache-Control', 'private, no-store');
    next();
  });
  app.use(createAuthGate(config));
  servePage(app, config);
  registerLogin(app, config);
  registerApi(app, { config, actual, refreshEngine, bankSyncEngine, log, currentMonth: () => dayIn(config.tz).month });
  return app;
}
