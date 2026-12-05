import express from 'express';
import esbuild from 'esbuild';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import multer from 'multer';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const isProd = process.argv.includes('--prod') || process.env.NODE_ENV === 'production';
const PORT = Number(process.env.PORT || 3000);

const DATA_DIR = path.join(__dirname, 'data');
const DATA_FILE = path.join(DATA_DIR, 'portfolio.json');
const SEED_FILE = path.join(DATA_DIR, 'seed.json');
const AUTH_FILE = path.join(DATA_DIR, 'auth.json');
const SECRET_FILE = path.join(DATA_DIR, '.session-secret');
const PUBLIC_DIR = path.join(__dirname, 'public');
const UPLOADS_DIR = path.join(PUBLIC_DIR, 'uploads');
const DIST_DIR = path.join(__dirname, 'dist');
const APP_OUT_DIR = path.join(DIST_DIR, 'app');

fs.mkdirSync(DATA_DIR, { recursive: true });
fs.mkdirSync(UPLOADS_DIR, { recursive: true });
fs.mkdirSync(APP_OUT_DIR, { recursive: true });

if (!fs.existsSync(DATA_FILE) && fs.existsSync(SEED_FILE)) {
  fs.copyFileSync(SEED_FILE, DATA_FILE);
}

function getSessionSecret() {
  if (process.env.SESSION_SECRET) return process.env.SESSION_SECRET;
  if (fs.existsSync(SECRET_FILE)) {
    return fs.readFileSync(SECRET_FILE, 'utf8').trim();
  }
  const secret = crypto.randomBytes(32).toString('hex');
  fs.writeFileSync(SECRET_FILE, secret, 'utf8');
  return secret;
}

const SESSION_SECRET = getSessionSecret();
const COOKIE_NAME = 'fuad_admin_session';
const SESSION_TTL_MS = 24 * 60 * 60 * 1000;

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
  const exp = Date.now() + SESSION_TTL_MS;
  const nonce = crypto.randomBytes(12).toString('hex');
  const payload = `${exp}.${nonce}`;
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('hex');
  return `${payload}.${sig}`;
}

function verifySessionToken(token) {
  if (typeof token !== 'string') return false;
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

// Simple in-memory login rate limiter (10 attempts per 15 min per IP)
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

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOADS_DIR),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname) || '';
    const base =
      path
        .basename(file.originalname, ext)
        .toLowerCase()
        .replace(/[^a-z0-9-_]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 48) || 'asset';
    cb(null, `${base}-${Date.now()}${ext}`);
  }
});

const upload = multer({
  storage,
  limits: { fileSize: 20 * 1024 * 1024 }
});

async function startDevBundler() {
  fs.rmSync(APP_OUT_DIR, { recursive: true, force: true });
  fs.mkdirSync(APP_OUT_DIR, { recursive: true });
  const ctx = await esbuild.context({
    entryPoints: { bundle: path.join(__dirname, 'src', 'main.tsx') },
    bundle: true,
    splitting: true,
    sourcemap: true,
    format: 'esm',
    target: ['es2020'],
    outdir: APP_OUT_DIR,
    entryNames: '[name]',
    chunkNames: 'chunks/[name]-[hash]'
  });
  await ctx.rebuild();
  await ctx.watch();
  return ctx;
}

async function createServer() {
  const app = express();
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
      mode: cfg.mode
    });
  });

  // Login using SHA-256 hashed password
  app.post('/api/auth/login', (req, res) => {
    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    const rl = checkRateLimit(ip);
    if (!rl.allowed) {
      return res.status(429).json({
        error: `Too many failed attempts. Try again in ${rl.retryAfterSec}s.`
      });
    }

    const cfg = getAuthConfig();
    if (cfg.mode === 'unconfigured') {
      return res.status(503).json({
        error: 'Dashboard password not configured. Set DASHBOARD_PASSWORD_SHA256 or run npm run set-password.'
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
    const token = createSessionToken();
    const isSecureReq = req.secure || req.headers['x-forwarded-proto'] === 'https';
    res.cookie(COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: 'lax',
      secure: isSecureReq,
      maxAge: SESSION_TTL_MS,
      path: '/'
    });
    res.json({ ok: true });
  });

  app.post('/api/auth/logout', (_req, res) => {
    res.clearCookie(COOKIE_NAME, { path: '/' });
    res.json({ ok: true });
  });

  app.post('/api/auth/change-password', requireAuth, (req, res) => {
    const cfg = getAuthConfig();
    if (cfg.mode === 'env') {
      return res.status(400).json({
        error: 'Password is controlled by DASHBOARD_PASSWORD_SHA256 environment variable.'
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
    const saltedSha256 = crypto.createHash('sha256').update(`${salt}:${newHash.toLowerCase()}`, 'utf8').digest('hex');
    fs.writeFileSync(
      AUTH_FILE,
      JSON.stringify(
        {
          algorithm: 'sha256',
          salt,
          saltedSha256,
          updatedAt: new Date().toISOString()
        },
        null,
        2
      ),
      'utf8'
    );

    const token = createSessionToken();
    const isSecureReq = req.secure || req.headers['x-forwarded-proto'] === 'https';
    res.cookie(COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: 'lax',
      secure: isSecureReq,
      maxAge: SESSION_TTL_MS,
      path: '/'
    });
    res.json({ ok: true });
  });

  // Public read-only portfolio endpoint
  app.get('/api/portfolio', (_req, res) => {
    try {
      const target = fs.existsSync(DATA_FILE) ? DATA_FILE : SEED_FILE;
      if (!fs.existsSync(target)) {
        return res.status(404).json({ error: 'Portfolio data not initialized' });
      }
      const raw = fs.readFileSync(target, 'utf8');
      res.type('application/json').send(raw);
    } catch (err) {
      res.status(500).json({ error: String(err) });
    }
  });

  // Protected write endpoints (require authenticated admin session)
  app.put('/api/portfolio', requireAuth, (req, res) => {
    try {
      const payload = req.body;
      if (!payload || typeof payload !== 'object') {
        return res.status(400).json({ error: 'Invalid JSON payload' });
      }
      fs.writeFileSync(DATA_FILE, JSON.stringify(payload, null, 2), 'utf8');
      res.json({ ok: true, savedAt: new Date().toISOString() });
    } catch (err) {
      res.status(500).json({ error: String(err) });
    }
  });

  app.post('/api/portfolio/reset', requireAuth, (_req, res) => {
    try {
      if (!fs.existsSync(SEED_FILE)) {
        return res.status(404).json({ error: 'Seed data missing' });
      }
      const raw = fs.readFileSync(SEED_FILE, 'utf8');
      fs.writeFileSync(DATA_FILE, raw, 'utf8');
      res.type('application/json').send(raw);
    } catch (err) {
      res.status(500).json({ error: String(err) });
    }
  });

  app.post('/api/upload', requireAuth, upload.single('file'), (req, res) => {
    if (!req.file) {
      return res.status(400).json({ error: 'No file provided' });
    }
    res.json({
      ok: true,
      url: `/uploads/${req.file.filename}`,
      filename: req.file.originalname,
      size: req.file.size
    });
  });

  if (!isProd) {
    await startDevBundler();
  }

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

  const serveIndexHtml = (_req, res) => {
    const html = fs
      .readFileSync(path.join(__dirname, 'index.html'), 'utf8')
      .replace('/src/main.tsx', '/app/bundle.js')
      .replace('</head>', '  <link rel="stylesheet" href="/app/bundle.css" />\n  </head>');
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    res.type('text/html').send(html);
  };

  app.get('*', serveIndexHtml);

  app.listen(PORT, () => {
    console.log(`Fuad 3D Portfolio & Protected Studio running at http://localhost:${PORT}`);
  });
}

createServer().catch((err) => {
  console.error(err);
  process.exit(1);
});
