# Webor sample — SPA + API

Vite React SPA (`web/`) plus Express API (`api/`) for Webor’s **Static + API** preset.

## Panel setup

1. Create a site (domain only).
2. Setup wizard → **Static + API** (`api` at `/api`, `web` at `/` with SPA fallback).
3. Node runtime on the API path, entry `server.js`.
4. Deploy from GitHub with [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml). Set repository variable `WEBOR_PANEL_URL` (panel base URL the runner can reach), variable `WEBOR_SITE` (the site domain), and secret `WEBOR_TOKEN` (the site deploy token from **Deploy**). The workflow runs `node-action` for `api`, builds `web/dist`, then runs `deploy-action` for `web`.

## Local

```bash
npm install
npm run dev
# API: http://127.0.0.1:8080/api/hello
# Web: http://127.0.0.1:5173 (proxies /api → API)
npm run build
HOST=127.0.0.1 PORT=8080 npm start   # API only
```

## Checks

- `/` — SPA home (fetches `/api/hello`)
- `/about` — client route (needs SPA fallback)
- `/api/health`, `/api/hello` — API JSON

## Deploy artifacts

| Target | Path |
|--------|------|
| `api` | `api/` via `node-action` (entry `server.js`; the action installs production deps) |
| `web` | `web/dist/` via `deploy-action` |

Deploy `api` before `web` when both change.
