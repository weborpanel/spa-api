# Webor sample — SPA + API

Vite React SPA (`web/`) plus Express API (`api/`) for Webor’s **Static + API** preset.

Includes a **demo admin** page that uses [`@weborpanel/sdk`](https://www.npmjs.com/package/@weborpanel/sdk) to list and create subdomains on a Webor VPS.

## Panel setup

1. Create a site (domain only), or put this app on a **zone manager** (e.g. `api.dev.example.com` under a `zone: true` parent).
2. Setup wizard → **Static + API** (`api` at `/api`, `web` at `/` with SPA fallback).
3. Node runtime on the API path, entry `server.js`.
4. Deploy from GitHub with [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml). Set repository variable `WEBOR_PANEL_URL` and secret `WEBOR_TOKEN`.

## Demo login + subdomains

Hardcoded (sample only):

| Field | Value |
| --- | --- |
| Username | `admin` |
| Password | `webor` |

1. Open `/admin` (or `/login`).
2. Sign in with the credentials above.
3. Add a label such as `bakingo` → creates `bakingo.<zone-root>` via site-manage (`managed_by` = this site).
4. On that hostname, run the other site-manage actions: status, maintenance, enable (site or route), HTTPS, DNS check, cron, process, secret, and log tail. Cron and process need a job that already exists on that tenant.

Requires `WEBOR_MANAGE_SOCKET` (injected by Webor into site units). Local `npm run dev` will return 503 on `/api/tenants` without that socket.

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
- `/admin` — demo login + add subdomain
- `/` on a **proxy** subdomain — HTML that names that hostname (the manager process reads `Host`). `GET /api/hello` includes the same `request` object (`role`: `manager` or `tenant`)
- `/api/health`, `/api/hello` — API JSON
- `POST /api/login`, `GET/POST /api/tenants` — auth + site-manage (Bearer token)
- `POST /api/tenants/manage` — one site-manage action on a managed hostname (`action`: `status`, `maintenance`, `enabled`, `https`, `dns`, `cron`, `process`, `secret`, `logs`)

## Deploy artifacts

| Target | Path |
|--------|------|
| `api` | `api/` via `node-action` (entry `server.js`; the action installs production deps) |
| `web` | `web/dist/` via `deploy-action` |

Deploy `api` before `web` when both change.
