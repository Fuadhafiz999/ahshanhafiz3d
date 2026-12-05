<div align="center">

# Fuad · 3D Orbital Portfolio

**An interactive 3D portfolio with a password-protected studio dashboard — built to run on Vercel.**

A walking-into-the-room experience for a résumé: case studies orbit on three rings, and every word on screen is editable from `/dashboard` without touching code.

[![React](https://img.shields.io/badge/React-19-149ECA?logo=react&logoColor=white)](https://react.dev)
[![Three.js](https://img.shields.io/badge/Three.js-r174-000000?logo=three.js&logoColor=white)](https://threejs.org)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.7-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![Express](https://img.shields.io/badge/Express-4-000000?logo=express&logoColor=white)](https://expressjs.com)
[![Vercel](https://img.shields.io/badge/Deployed%20on-Vercel-000000?logo=vercel&logoColor=white)](https://vercel.com)
[![License](https://img.shields.io/badge/License-MIT-e85d1c)](LICENSE)

</div>

---

## Table of contents

- [What this is](#what-this-is)
- [Preview](#preview)
- [Features](#features)
- [Architecture](#architecture)
- [Tech stack](#tech-stack)
- [Project structure](#project-structure)
- [Getting started](#getting-started)
- [Deploying to Vercel](#deploying-to-vercel)
- [Storage modes](#storage-modes)
- [Environment variables](#environment-variables)
- [API reference](#api-reference)
- [Scripts](#scripts)
- [Security notes](#security-notes)
- [Troubleshooting](#troubleshooting)
- [License](#license)

---

## What this is

A single-page 3D gallery plus a content API behind it.

- **Public site** — a three-ring orbital gallery rendered with three.js. Works float around you as textured cards; clicking one opens a full case study. The hero is a procedurally generated designer character (`public/models/designer.glb`) with canvas-painted textures, so there are no image assets to load for the 3D layer.
- **Studio dashboard** — `/dashboard`, gated by a password. Edits profile, stats, socials, works, experience, education, skills, languages and hobbies. Changes are persisted through the API, not just in the browser.
- **One codebase, two runtimes** — the same Express app runs as a long-lived server in development and as a single Vercel serverless function in production, with a storage layer that switches between the local filesystem and Vercel Blob.

---

## Preview

<div align="center">

| Orbital gallery | Case study | Credentials |
| :---: | :---: | :---: |
| <img src="public/assets/showcase-ember.jpg" width="260" alt="Orbital gallery cards" /> | <img src="public/assets/showcase-cobalt.jpg" width="260" alt="Case study view" /> | <img src="public/assets/showcase-emerald.jpg" width="260" alt="Credential cards" /> |

</div>

> The screenshots above are the project's own showcase assets, served from `public/assets/`.

---

## Features

**3D gallery**

- Three concentric rings of work cards, each row independently arranged and animated
- Cards rendered to canvas textures with per-work themes (`dark`, `light`, `cobalt`, `ember`, `emerald`, `ocean`) and accent colors
- Procedurally built designer character with painted skin, clothing and martian surface textures
- Camera intro sequence with a HUD that fades into the scene
- Case-study modal with metrics, tags, links and attached PDFs

**Studio dashboard** (`/dashboard`, lazily code-split)

- Full editor for every content type in `PortfolioData` — no rebuild needed to publish
- Image, PDF and CV uploads, returned as public URLs
- One-click restore to the original seed content
- Password change (local mode) or env-managed password (Vercel)
- Optimistic local cache so the site still renders if the API is briefly unavailable

**Platform**

- Password auth with an HMAC-signed, `httpOnly` session cookie (24 h TTL)
- Per-IP login rate limiting (10 attempts / 15 min)
- Timing-safe hash comparison (`crypto.timingSafeEqual`)
- Hashed password only — the plaintext password is never stored or transmitted
- Security headers and SPA routing configured declaratively in `vercel.json`

---

## Architecture

```mermaid
flowchart LR
  B["Browser<br/>React 19 + three.js SPA"]

  subgraph Vercel
    CDN["CDN<br/>dist/ · html · js · css · models · uploads"]
    FN["Serverless Function<br/>api/index.js → Express"]
    BLOB[("Vercel Blob<br/>portfolio/data.json<br/>uploads/*")]
  end

  FS[("Local filesystem<br/>./data + ./public/uploads")]

  B -->|"GET / , /app/* , /assets/*"| CDN
  B -->|"/api/*"| FN
  FN -->|"BLOB_READ_WRITE_TOKEN set"| BLOB
  FN -.->|"local development"| FS

  classDef store fill:#1f2937,stroke:#e85d1c,color:#fff
  class BLOB,FS store
```

**Why a single function?** `vercel.json` rewrites every `/api/*` request to `api/index.js`, which mounts the whole Express app. Rewrites preserve the original request path, so Express still matches `/api/auth/login`, `/api/portfolio`, and so on — one warm function serves all routes instead of a cold function per endpoint.

**Why a storage adapter?** Serverless filesystems are read-only and ephemeral, so writing `data/portfolio.json` would either throw or vanish after the response. `lib/storage.js` picks a backend at runtime:

| Mode | When | Reads | Writes |
| --- | --- | --- | --- |
| `blob` | `BLOB_READ_WRITE_TOKEN` (or `BLOB_STORE_ID`) is set | latest JSON object from Blob | overwrite JSON object, upload files to Blob |
| `filesystem` | local development, no token | `data/portfolio.json` | write to `data/` and `public/uploads/` |
| `readonly` | on Vercel (`VERCEL=1`) with no Blob store | committed `data/portfolio.json` | refused with a `503 STORAGE_NOT_CONFIGURED` and a fix-it message |

The public site is fully functional in all three modes — only *saving* needs a Blob store.

### Request flow

```
GET /                 → CDN serves dist/index.html (rewrite fallback)
GET /app/bundle.js    → CDN serves the code-split esbuild bundle
GET /api/portfolio    → function → Blob (or committed JSON) → JSON
POST /api/auth/login  → function → verify SHA-256 hash → signed cookie
PUT /api/portfolio    → function → auth check → write JSON to Blob
POST /api/upload      → function → auth check → multer (memory) → Blob URL
```

---

## Tech stack

| Layer | Choice | Notes |
| --- | --- | --- |
| UI | React 19 | Function components, `React.lazy` for the dashboard chunk |
| 3D | three.js r174 | Custom textures, no external HDRIs |
| Language | TypeScript 5.7 | `tsc --noEmit` for type checks, esbuild for output |
| Bundler | esbuild | Splitting, hashed chunks, file loaders |
| Server | Express 4 | Shared between local and serverless runtimes |
| Uploads | multer | Memory storage (disk storage can't work serverless) |
| Storage | Vercel Blob | Public JSON object + public file uploads |
| Hosting | Vercel | Static output + one Node function |

---

## Project structure

```
.
├── api/
│   └── index.js              # Vercel serverless entry → Express app
├── lib/
│   ├── app.js                # All routes, auth, uploads (runtime-agnostic)
│   └── storage.js            # Blob / filesystem / read-only adapter
├── server.js                 # Local dev + prod server (esbuild watch in dev)
├── build.js                  # Production build → dist/ (bundle + static copy)
├── vercel.json               # Build, rewrites, function config, headers
├── data/
│   ├── portfolio.json        # Live content (local mode) / read-only seed on Vercel
│   ├── seed.json             # Pristine defaults used by "restore"
│   ├── auth.json             # Local password hash (git-ignored)
│   └── .session-secret       # Local cookie secret (git-ignored)
├── public/
│   ├── assets/               # Showcase images
│   ├── models/designer.glb   # Hero character model
│   └── uploads/              # Local uploads (Blob on Vercel)
├── scripts/
│   ├── set-password.js       # Write data/auth.json (local)
│   └── hash-password.js      # Print hash for DASHBOARD_PASSWORD_SHA256
└── src/
    ├── App.tsx               # Routing between portfolio and dashboard
    ├── components/           # ThreeGalleryScene, HUD, modals, dashboard
    ├── utils/                # Portfolio store, canvas textures, sha256
    └── styles/index.css
```

---

## Getting started

**Requirements:** Node.js 22+ (see `.nvmrc`).

```bash
git clone https://github.com/Fuadhafiz999/ahshanhafiz3d.git
cd ahshanhafiz3d
npm install
```

Set a dashboard password, then start the dev server:

```bash
npm run set-password "your-password"   # writes data/auth.json
npm run dev                            # http://localhost:3000
```

`npm run dev` bundles the front end with esbuild in watch mode and serves everything from Express. Open `/` for the gallery and `/dashboard` to log in.

For production locally:

```bash
npm run build
npm start        # serves dist/ with NODE_ENV=production
```

Environment variables are read from a `.env` file if present (via Node's `--env-file-if-exists`, no `dotenv` needed). Copy the template:

```bash
cp .env.example .env
```

---

## Deploying to Vercel

The repo is already wired for Vercel — `vercel.json` sets the build command, output directory, function bundle and rewrites. Nothing needs to be configured in a dashboard beyond environment variables and a storage connection.

### 1. Import the project

If the GitHub repo is already connected to a Vercel project, **every push to `main` deploys automatically** — the config is picked up from `vercel.json`.

To connect it manually: [vercel.com/new](https://vercel.com/new) → import `Fuadhafiz999/ahshanhafiz3d`. Leave the framework preset as **Other**; the build command (`npm run build`) and output directory (`dist`) come from `vercel.json`.

### 2. Add the dashboard password

Generate the hash locally:

```bash
npm run hash-password "your-password"
```

Then in **Vercel → Project → Settings → Environment Variables** add:

| Name | Value | Required |
| --- | --- | --- |
| `DASHBOARD_PASSWORD_SHA256` | the 64-char hex hash | **Yes** |
| `SESSION_SECRET` | 64 random hex chars | Recommended |
| `BLOB_READ_WRITE_TOKEN` | set automatically by the Blob store | For saving |

Generate a session secret with:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

> Without `SESSION_SECRET`, the server derives a stable key from `DASHBOARD_PASSWORD_SHA256` so admins aren't logged out on every cold start. Setting it explicitly is still preferred.

### 3. Connect a Blob store (needed for dashboard saves)

**Vercel → Project → Storage → Create → Blob** and connect it to this project. Vercel injects `BLOB_READ_WRITE_TOKEN` into Production and Preview automatically; redeploy so the function picks it up.

Without this step the site is fully browsable but the dashboard returns `503` when saving — see [Storage modes](#storage-modes).

### 4. Deploy and verify

```bash
git push origin main
```

Then check:

```bash
curl -s https://<your-project>.vercel.app/api/auth/session
# {"authenticated":false,"configured":true,"mode":"env","storage":"blob","writable":true}
```

`"storage":"blob"` confirms uploads and saves will persist. Visit `/dashboard`, log in, make a change, and confirm it survives a reload.

---

## Storage modes

`GET /api/auth/session` reports the active mode, which makes diagnosing a deployment a one-request job.

| Field | Meaning |
| --- | --- |
| `"storage":"blob"` | Vercel Blob connected — edits and uploads persist |
| `"storage":"filesystem"` | Local development, writing to `./data` and `./public/uploads` |
| `"storage":"readonly"` | Vercel without Blob — reads work, writes return `503` |
| `"writable":false` | The dashboard will refuse to save |

**Upload size limits:** 20 MB locally, **4 MB on Vercel** (serverless request-body limit). Oversized files return `413` with a clear message.

---

## Environment variables

| Variable | Default | Purpose |
| --- | --- | --- |
| `DASHBOARD_PASSWORD_SHA256` | — | SHA-256 hex of the dashboard password. Takes priority over `data/auth.json`. |
| `SESSION_SECRET` | derived | HMAC key for the admin session cookie. |
| `BLOB_READ_WRITE_TOKEN` | — | Enables Vercel Blob storage. Injected by the Blob integration. |
| `BLOB_STORE_ID` | — | Alternative to the token when using OIDC credentials. |
| `PORT` | `3000` | Local server port. |
| `VERCEL` | — | Set by the platform; switches to serverless-safe behaviour. |

A `.env.example` is included.

---

## API reference

All endpoints are served by the single function at `api/index.js`.

| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/api/portfolio` | — | Current portfolio document (stored JSON, else seed) |
| `PUT` | `/api/portfolio` | ✅ | Replace the document |
| `POST` | `/api/portfolio/reset` | ✅ | Restore `data/seed.json` |
| `POST` | `/api/upload` | ✅ | Multipart file upload (`file`) → `{ url, filename, size }` |
| `GET` | `/api/auth/session` | — | `{ authenticated, configured, mode, storage, writable }` |
| `POST` | `/api/auth/login` | — | `{ passwordHash }` or `{ password }` → sets session cookie |
| `POST` | `/api/auth/logout` | — | Clears the session cookie |
| `POST` | `/api/auth/change-password` | ✅ | `{ currentHash, newHash }` — local mode only |

**Auth** is a signed cookie, so browser requests need `credentials: 'same-origin'` (the client store already does this). Example:

```bash
HASH=$(node -e "console.log(require('crypto').createHash('sha256').update('your-password').digest('hex'))")
curl -s -c jar.txt -H 'Content-Type: application/json' \
  -d "{\"passwordHash\":\"$HASH\"}" http://localhost:3000/api/auth/login
curl -s -b jar.txt http://localhost:3000/api/auth/session
```

**Errors** are JSON: `400` bad input, `401` unauthenticated, `413` file too large, `429` rate limited, `503` storage not configured.

---

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | esbuild watch + Express on `:3000` |
| `npm run build` | Minified split bundle → `dist/`, copies `public/`, writes `dist/index.html` |
| `npm start` | Production server (requires a prior build) |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run set-password "<pw>"` | Writes a salted hash to `data/auth.json` (local) |
| `npm run hash-password "<pw>"` | Prints the hash for `DASHBOARD_PASSWORD_SHA256` (Vercel) |

---

## Security notes

- The password is **never sent or stored in plaintext**. The client sends `SHA-256(password)`; the server compares it (env mode) or a salted hash of it (file mode) using `crypto.timingSafeEqual`.
- Session cookies are `httpOnly`, `sameSite=lax`, and `secure` whenever the request arrives over HTTPS.
- Login attempts are rate limited per IP. The limiter is in-memory, so on serverless it is per-instance — adequate for a single-admin site, not a multi-tenant one.
- A SHA-256 password hash is fast by design. For a high-value account, put the dashboard behind Vercel Authentication or a stronger KDF.
- `data/auth.json` and `data/.session-secret` are git-ignored and excluded via `.vercelignore`. Never commit them.
- Uploads are stored with public access (they are portfolio images). Do not upload anything confidential.

---

## Troubleshooting

| Symptom | Cause | Fix |
| --- | --- | --- |
| Dashboard saves fail with `503` | No Blob store connected | Create one under Project → Storage → Blob, then redeploy |
| Login says "not configured" | `DASHBOARD_PASSWORD_SHA256` missing | Add the env var and redeploy |
| `413 File is too large` | Vercel's ~4.5 MB body limit | Use files under 4 MB (or host large media elsewhere) |
| Edits don't appear in a new browser | Saved locally on Vercel without Blob | Connect Blob storage so writes leave the instance |
| `401` on every write | Session expired or `SESSION_SECRET` changed | Log in again |
| Dashboard 404s on refresh | SPA fallback missing | Keep the `/:path*` → `/index.html` rewrite in `vercel.json` |

---

## License

[MIT](LICENSE) © 2026 Md. Ahshan Hafiz Fuad

<div align="center"><sub>Built with React, three.js and a stubborn preference for hand-painted textures.</sub></div>
