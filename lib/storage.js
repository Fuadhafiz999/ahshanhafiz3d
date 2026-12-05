import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DATA_DIR = path.join(ROOT, 'data');
const DATA_FILE = path.join(DATA_DIR, 'portfolio.json');
const SEED_FILE = path.join(DATA_DIR, 'seed.json');
const UPLOADS_DIR = path.join(ROOT, 'public', 'uploads');

/**
 * Blob object holding the editable portfolio document. A fixed pathname keeps
 * reads simple; writes overwrite it in place.
 */
const PORTFOLIO_PATHNAME = 'portfolio/data.json';
const UPLOAD_PREFIX = 'uploads/';

export class StorageNotConfiguredError extends Error {
  constructor() {
    super(
      'Persistent storage is not connected. Create a Blob store in your Vercel project and redeploy so BLOB_READ_WRITE_TOKEN is available.'
    );
    this.name = 'StorageNotConfiguredError';
    this.code = 'STORAGE_NOT_CONFIGURED';
  }
}

let blobSdkPromise = null;
function loadBlobSdk() {
  if (!blobSdkPromise) blobSdkPromise = import('@vercel/blob');
  return blobSdkPromise;
}

function hasBlobCredentials() {
  // Static read-write token, or the OIDC setup (store id + VERCEL_OIDC_TOKEN).
  return Boolean(process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_STORE_ID);
}

/**
 * 'blob'       -> Vercel Blob, durable across deploys and instances.
 * 'filesystem' -> local development, writes into ./data and ./public/uploads.
 * 'readonly'   -> Vercel without a Blob store: reads work, writes are refused.
 */
export function getStorageMode() {
  if (hasBlobCredentials()) return 'blob';
  if (process.env.VERCEL) return 'readonly';
  return 'filesystem';
}

export function isWritableStorage() {
  return getStorageMode() !== 'readonly';
}

export function readSeedRaw() {
  try {
    return fs.readFileSync(SEED_FILE, 'utf8');
  } catch {
    return null;
  }
}

function readCommittedPortfolioRaw() {
  try {
    return fs.readFileSync(DATA_FILE, 'utf8');
  } catch {
    return null;
  }
}

/** Returns the stored portfolio document, or null when nothing is saved yet. */
export async function readPortfolioRaw() {
  const mode = getStorageMode();

  if (mode === 'blob') {
    const { list } = await loadBlobSdk();
    const { blobs } = await list({ prefix: PORTFOLIO_PATHNAME, limit: 1 });
    const match = blobs.find((blob) => blob.pathname === PORTFOLIO_PATHNAME);
    if (!match) return null;

    // Cache-busting query keeps a just-saved edit from being served stale.
    const separator = match.url.includes('?') ? '&' : '?';
    const res = await fetch(`${match.url}${separator}v=${Date.now()}`, { cache: 'no-store' });
    if (!res.ok) throw new Error(`Blob read failed with status ${res.status}`);
    return res.text();
  }

  // Committed data/portfolio.json is the read-only source on Vercel, and the
  // live document in local development.
  return readCommittedPortfolioRaw();
}

/** Persists the portfolio document. Throws StorageNotConfiguredError if unwritable. */
export async function writePortfolioRaw(raw) {
  const mode = getStorageMode();

  if (mode === 'blob') {
    const { put } = await loadBlobSdk();
    await put(PORTFOLIO_PATHNAME, raw, {
      access: 'public',
      allowOverwrite: true,
      contentType: 'application/json',
      cacheControlMaxAge: 60
    });
    return;
  }

  if (mode === 'filesystem') {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.writeFileSync(DATA_FILE, raw, 'utf8');
    return;
  }

  throw new StorageNotConfiguredError();
}

function sanitizeFileName(originalName) {
  const ext = path.extname(originalName || '').toLowerCase().slice(0, 10);
  const base =
    path
      .basename(originalName || 'asset', ext)
      .toLowerCase()
      .replace(/[^a-z0-9-_]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 48) || 'asset';
  return `${base}-${Date.now()}${ext}`;
}

/**
 * Stores an uploaded file and returns the public URL to save in the document.
 * Blob mode returns an absolute CDN URL; filesystem mode returns /uploads/<name>.
 */
export async function saveUpload(buffer, originalName, contentType) {
  const filename = sanitizeFileName(originalName);
  const mode = getStorageMode();

  if (mode === 'blob') {
    const { put } = await loadBlobSdk();
    const blob = await put(`${UPLOAD_PREFIX}${filename}`, buffer, {
      access: 'public',
      contentType: contentType || 'application/octet-stream',
      addRandomSuffix: true
    });
    return { url: blob.url, filename };
  }

  if (mode === 'filesystem') {
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
    fs.writeFileSync(path.join(UPLOADS_DIR, filename), buffer);
    return { url: `/uploads/${filename}`, filename };
  }

  throw new StorageNotConfiguredError();
}

export { DATA_DIR, UPLOADS_DIR };
