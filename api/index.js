import { createApp } from '../lib/app.js';

/**
 * Vercel serverless entry point.
 *
 * All /api/* requests are rewritten here (see vercel.json). Rewrites preserve
 * the original request path, so Express still matches /api/auth/login,
 * /api/portfolio, etc.
 */
let appPromise = null;

export default async function handler(req, res) {
  try {
    if (!appPromise) appPromise = Promise.resolve(createApp());
    const app = await appPromise;
    return app(req, res);
  } catch (err) {
    console.error('[api] Unhandled error:', err);
    if (!res.headersSent) {
      res.status(500).json({ error: 'Internal server error' });
    }
  }
}
