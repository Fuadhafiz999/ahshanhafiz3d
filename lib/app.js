import express from 'express';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import multer from 'multer';
import {
  StorageNotConfiguredError,
  getStorageMode,
  isWritableStorage,
  readPortfolioRaw,
  readSeedRaw,
  saveUpload,
  writePortfolioRaw
} from './storage.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DATA_DIR = path.join(ROOT, 'data');
const AUTH_FILE = path.join(DATA_DIR, 'auth.json');
const SECRET_FILE = path.join(DATA_DIR, '.session-secret');
const PUBLIC_DIR = path.join(ROOT, 'public');
const UPLOADS_DIR = path.join(PUBLIC_DIR, 'uploads');
const DIST_DIR = path.join(ROOT, 'dist');
const APP_OUT_DIR = path.join(DIST_DIR, 'app');
const INDEX_FILE = path.join(DIST_DIR, 'index.html');

const COOKIE_NAME = 'fuad_admin_session';
const SESSION_TTL_MS = 24 * 60 * 60 * 1000;

// Vercel caps serverless request bodies at ~4.5 MB, so keep uploads under that.
const MAX_UPLOAD_BYTES = process.env.VERCEL ? 4 * 1024 * 1024 : 20 * 1024 * 1024;

// Serverless filesystems are read-only; only create local dirs when we can write.
if (!process.env.VERCEL) {
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
    fs.mkdirSync(APP_OUT_DIR, { recursive: true });
  } catch {
    // Non-fatal: a read-only checkout can still serve the site.
  }
}

function isValidSha256Hex(val) {
  return typeof val === 'string' && /^[a-f0-9]{64}$/i.test(val);
}

function timingSafeHexEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  const bufA = Buffer.from(a.toLowerCase(), 'utf8');
  const bufB = Buffer.from(b.toLowerCase(), 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

/**
 * SESSION_SECRET is the preferred source. Locally we fall back to a generated
 * file; on Vercel we derive a stable key from the password hash so admins are
 * not logged out on every cold start.
 */
function getSessionSecret() {
  if (process.env.SESSION_SECRET) return process.env.SESSION_SECRET;

  if (!process.env.VERCEL) {
    try {
      if (fs.existsSync(SECRET_FILE)) return fs.readFileSync(SECRET_FILE, 'utf8').trim();
      const secret = crypto.randomBytes(32).toString('hex');
      fs.writeFileSync(SECRET_FILE, secret, 'utf8');
      return secret;
    } catch {
      // Fall through to the derived key below.
    }
  }

  if (isValidSha256Hex(process.env.DASHBOARD_PASSWORD_SHA256)) {
    return crypto
      .createHmac('sha256', process.env.DASHBOARD_PASSWORD_SHA256)
      .update('fuad-admin-session-v1')
      .digest('hex');
  }

  if (!process.env.VERCEL) return crypto.randomBytes(32).toString('hex');

  console.warn(
    '[auth] Neither SESSION_SECRET nor DASHBOARD_PASSWORD_SHA256 is set. ' +
      'Dashboard login is disabled until one of them is configured.'
  );
  return '';
}

const SESSION_SECRET = getSessionSecret();

function getAuthConfig() {
  if (isValidSha256Hex(process.env.DASHBOARD_PASSWORD_SHA256)) {
    return { mode: 'env', plainSha256: process.env.DASHBOARD_PASSWORD_SHA256.toLowerCase() };
  }
  if (fs.existsSync(AUTH_FILE)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(AUTH_FILE, 'utf8'));
      if (parsed?.salt && isValidSha256Hex(parsed?.saltedSha256)) {
        return { mode: 'file', salt: parsed.salt, saltedSha256: parsed.saltedSha256.toLowerCase() };
      }
    } catch {
      // Ignore malformed auth file
    }
  }
  return { mode: 'unconfigured' };
}

function verifyPasswordHash(clientSha256) {
  if (!isValidSha256Hex(clientSha256)) return false;
  const normalized = clientSha256.toLowerCase();
  const cfg = getAuthConfig();
  if (cfg.mode === 'env') {
    return timingSafeHexEqual(normalized, cfg.plainSha256);
  }
  if (cfg.mode === 'file') {
    const candidate = crypto.createHash('sha256').update(`${cfg.salt}:${normalized}`, 'utf8').digest('hex');
    return timingSafeHexEqual(candidate, cfg.saltedSha256);
  }
  return false;
}

function parseCookies(cookieHeader) {
  const out = {};
  if (!cookieHeader) return out;
  cookieHeader.split(';').forEach((part) => {
    const idx = part.indexOf('=');
    if (idx > 0) {
      const k = part.slice(0, idx).trim();
      const v = decodeURIComponent(part.slice(idx + 1).trim());
      out[k] = v;
    }
  });
  return out;
}

function createSessionToken() {
  if (!SESSION_SECRET) return '';
  const exp = Date.now() + SESSION_TTL_MS;
  const nonce = crypto.randomBytes(12).toString('hex');
  const payload = `${exp}.${nonce}`;
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('hex');
  return `${payload}.${sig}`;
}

function verifySessionToken(token) {
  if (!SESSION_SECRET || typeof token !== 'string') return false;
  const parts = token.split('.');
  if (parts.length !== 3) return false;
  const [expStr, nonce, sig] = parts;
  const exp = Number(expStr);
  if (!Number.isFinite(exp) || exp < Date.now() || !nonce) return false;
  const expected = crypto.createHmac('sha256', SESSION_SECRET).update(`${expStr}.${nonce}`).digest('hex');
  return timingSafeHexEqual(sig, expected);
}

function isAuthenticated(req) {
  const cookies = parseCookies(req.headers.cookie);
  return verifySessionToken(cookies[COOKIE_NAME]);
}

function requireAuth(req, res, next) {
  if (!isAuthenticated(req)) {
    return res.status(401).json({ error: 'Authentication required' });
  }
  next();
}

function setSessionCookie(req, res) {
  const isSecureReq = req.secure || req.headers['x-forwarded-proto'] === 'https';
  res.cookie(COOKIE_NAME, createSessionToken(), {
    httpOnly: true,
    sameSite: 'lax',
    secure: isSecureReq,
    maxAge: SESSION_TTL_MS,
    path: '/'
  });
}

// Simple in-memory login rate limiter (10 attempts per 15 min per IP).
// Per-instance on serverless, which is acceptable for a single-admin site.
const loginAttempts = new Map();
function checkRateLimit(ip) {
  const now = Date.now();
  const windowMs = 15 * 60 * 1000;
  const entry = loginAttempts.get(ip);
  if (!entry || now - entry.windowStart > windowMs) {
    return { allowed: true };
  }
  if (entry.count >= 10) {
    return { allowed: false, retryAfterSec: Math.ceil((windowMs - (now - entry.windowStart)) / 1000) };
  }
  return { allowed: true };
}
function recordFailedAttempt(ip) {
  const now = Date.now();
  const windowMs = 15 * 60 * 1000;
  const entry = loginAttempts.get(ip);
  if (!entry || now - entry.windowStart > windowMs) {
    loginAttempts.set(ip, { count: 1, windowStart: now });
  } else {
    entry.count += 1;
  }
}

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_UPLOAD_BYTES }
});

function sendStorageError(res, err) {
  if (err instanceof StorageNotConfiguredError) {
    return res.status(503).json({ error: err.message, code: err.code });
  }
  console.error('[storage]', err);
  return res.status(500).json({ error: 'Storage operation failed' });
}

export function createApp() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '10mb' }));

  app.use('/uploads', express.static(UPLOADS_DIR));
  app.use('/assets', express.static(path.join(PUBLIC_DIR, 'assets')));
  app.use('/models', express.static(path.join(PUBLIC_DIR, 'models')));

  // Auth status
  app.get('/api/auth/session', (req, res) => {
    const cfg = getAuthConfig();
    res.json({
      authenticated: isAuthenticated(req),
      configured: cfg.mode !== 'unconfigured',
      mode: cfg.mode,
      storage: getStorageMode(),
      writable: isWritableStorage()
    });
  });

  // Login using SHA-256 hashed password
  app.post('/api/auth/login', (req, res) => {
    const ip = req.ip || req.socket?.remoteAddress || 'unknown';
    const rl = checkRateLimit(ip);
    if (!rl.allowed) {
      return res.status(429).json({
        error: `Too many failed attempts. Try again in ${rl.retryAfterSec}s.`
      });
    }

    const cfg = getAuthConfig();
    if (cfg.mode === 'unconfigured') {
      return res.status(503).json({
        error:
          'Dashboard password not configured. Set DASHBOARD_PASSWORD_SHA256 or run npm run set-password.'
      });
    }

    let candidateHash = req.body?.passwordHash;
    if (!candidateHash && typeof req.body?.password === 'string') {
      candidateHash = crypto.createHash('sha256').update(req.body.password, 'utf8').digest('hex');
    }

    if (!verifyPasswordHash(candidateHash)) {
      recordFailedAttempt(ip);
      return res.status(401).json({ error: 'Invalid password' });
    }

    loginAttempts.delete(ip);
    setSessionCookie(req, res);
    res.json({ ok: true });
  });

  app.post('/api/auth/logout', (_req, res) => {
    res.clearCookie(COOKIE_NAME, { path: '/' });
    res.json({ ok: true });
  });

  app.post('/api/auth/change-password', requireAuth, (req, res) => {
    const cfg = getAuthConfig();
    if (cfg.mode === 'env' || process.env.VERCEL) {
      return res.status(400).json({
        error:
          'Password is controlled by the DASHBOARD_PASSWORD_SHA256 environment variable. Update it in your Vercel project settings.'
      });
    }

    const { currentHash, newHash } = req.body || {};
    if (!verifyPasswordHash(currentHash)) {
      return res.status(401).json({ error: 'Current password is incorrect' });
    }
    if (!isValidSha256Hex(newHash)) {
      return res.status(400).json({ error: 'Invalid SHA-256 hash format' });
    }

    const salt = crypto.randomBytes(16).toString('hex');
    const saltedSha256 = crypto
      .createHash('sha256')
      .update(`${salt}:${newHash.toLowerCase()}`, 'utf8')
      .digest('hex');
    fs.writeFileSync(
      AUTH_FILE,
      JSON.stringify({ algorithm: 'sha256', salt, saltedSha256, updatedAt: new Date().toISOString() }, null, 2),
      'utf8'
    );

    setSessionCookie(req, res);
    res.json({ ok: true });
  });

  // Public read-only portfolio endpoint
  app.get('/api/portfolio', async (_req, res) => {
    try {
      const stored = await readPortfolioRaw();
      const raw = stored || readSeedRaw();
      if (!raw) {
        return res.status(404).json({ error: 'Portfolio data not initialized' });
      }
      res.type('application/json').send(raw);
    } catch (err) {
      sendStorageError(res, err);
    }
  });

  // Protected write endpoints (require authenticated admin session)
  app.put('/api/portfolio', requireAuth, async (req, res) => {
    try {
      const payload = req.body;
      if (!payload || typeof payload !== 'object') {
        return res.status(400).json({ error: 'Invalid JSON payload' });
      }
      await writePortfolioRaw(JSON.stringify(payload, null, 2));
      res.json({ ok: true, savedAt: new Date().toISOString() });
    } catch (err) {
      sendStorageError(res, err);
    }
  });

  app.post('/api/portfolio/reset', requireAuth, async (_req, res) => {
    try {
      const raw = readSeedRaw();
      if (!raw) {
        return res.status(404).json({ error: 'Seed data missing' });
      }
      await writePortfolioRaw(raw);
      res.type('application/json').send(raw);
    } catch (err) {
      sendStorageError(res, err);
    }
  });

  app.post('/api/upload', requireAuth, (req, res) => {
    upload.single('file')(req, res, async (uploadErr) => {
      if (uploadErr) {
        if (uploadErr.code === 'LIMIT_FILE_SIZE') {
          const mb = Math.round(MAX_UPLOAD_BYTES / (1024 * 1024));
          return res.status(413).json({ error: `File is too large. Maximum size is ${mb} MB.` });
        }
        return res.status(400).json({ error: 'Upload failed' });
      }
      if (!req.file) {
        return res.status(400).json({ error: 'No file provided' });
      }
      try {
        const saved = await saveUpload(req.file.buffer, req.file.originalname, req.file.mimetype);
        res.json({ ok: true, url: saved.url, filename: req.file.originalname, size: req.file.size });
      } catch (err) {
        sendStorageError(res, err);
      }
    });
  });

  // Build output is served by the CDN on Vercel; locally Express serves it.
  app.use(
    '/app',
    express.static(APP_OUT_DIR, {
      etag: false,
      lastModified: false,
      setHeaders: (res) => {
        res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
      }
    })
  );

  // build.js already rewrites the entry script and injects the CSS link.
  if (fs.existsSync(INDEX_FILE)) {
    app.get('*', (_req, res) => {
      const html = fs.readFileSync(INDEX_FILE, 'utf8');
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
      res.type('text/html').send(html);
    });
  }

  return app;
}
