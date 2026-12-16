#!/usr/bin/env node
"use strict";

const express = require("express");

async function siteManageClient() {
  const { client } = await import("@weborpanel/sdk");
  return client();
}

const host = process.env.HOST || "127.0.0.1";
const port = Number(process.env.PORT || process.env.WBR_PORT || "8080");

// Demo-only credentials for site-manage testing on a Webor VPS.
const DEMO_USER = "admin";
const DEMO_PASS = "webor";
const DEMO_TOKEN = "spa-api-demo-token";

const app = express();
// Caddy on this VPS dials 127.0.0.1 and sets X-Forwarded-Host to the public hostname.
app.set("trust proxy", "loopback");
app.use(express.json({ limit: "32kb" }));

function requestHost(req) {
  const raw = String(req.hostname || req.headers.host || "")
    .split(",")[0]
    .trim()
    .toLowerCase()
    .replace(/:\d+$/, "");
  if (raw && raw !== "127.0.0.1" && raw !== "localhost" && raw !== "::1") return raw;
  const forwarded = String(req.headers["x-forwarded-host"] || "")
    .split(",")[0]
    .trim()
    .toLowerCase()
    .replace(/:\d+$/, "");
  return forwarded || raw || "";
}

let siteCache = { at: 0, self: "", zone: "", subs: [], error: null };

async function loadSites() {
  const now = Date.now();
  if (now - siteCache.at < 2000) return siteCache;
  try {
    const c = await siteManageClient();
    const st = await c.status();
    const list = await c.listSubdomains();
    const subs = (list.subdomains || [])
      .map((item) => (typeof item === "string" ? item : item?.name))
      .filter(Boolean)
      .map((name) => String(name).toLowerCase());
    siteCache = {
      at: now,
      self: String(st.name || "").toLowerCase(),
      zone: String(list.zone_root || "").toLowerCase(),
      subs,
      error: null,
    };
  } catch (err) {
    siteCache = {
      at: now,
      self: "",
      zone: "",
      subs: [],
      error: String(err.message || err),
    };
  }
  return siteCache;
}

async function requestSite(req) {
  const host = requestHost(req);
  const known = await loadSites();
  let role = "unknown";
  if (host && known.self && host === known.self) role = "manager";
  else if (host && known.subs.includes(host)) role = "tenant";
  return {
    host: host || null,
    role,
    managed: role === "tenant",
    self: known.self || null,
    zone_root: known.zone || null,
    error: known.error,
  };
}

function siteMessage(site) {
  if (!site.host) return "This request had no hostname.";
  if (site.role === "tenant") {
    return `Hello from ${site.host}. This Node app is ${site.self || "the manager"}; your Host header selected this managed subdomain.`;
  }
  if (site.role === "manager") {
    return `Hello from ${site.host}, the manager site. Proxy subdomains hit this same process; the Host header selects the tenant.`;
  }
  return `Hello from ${site.host}. This hostname is not the manager and not one of its managed subdomains.`;
}

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, (ch) => {
    return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch];
  });
}

app.use(async (req, res, next) => {
  try {
    req.site = await requestSite(req);
  } catch (err) {
    req.site = {
      host: requestHost(req) || null,
      role: "unknown",
      managed: false,
      self: null,
      zone_root: null,
      error: String(err.message || err),
    };
  }
  const send = res.json.bind(res);
  res.json = (body) => {
    if (body && typeof body === "object" && !Array.isArray(body) && body.request == null) {
      return send({ ...body, request: req.site });
    }
    return send(body);
  };
  next();
});

function sendSitePage(req, res) {
  const site = req.site;
  const accept = String(req.get("accept") || "");
  const wantsJSON =
    req.query.format === "json" ||
    (accept.includes("application/json") && !accept.includes("text/html"));
  if (wantsJSON) {
    res.json({ ok: true, message: siteMessage(site), service: "webor-sample-spa-api" });
    return;
  }
  const body = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escapeHTML(site.host || "spa-api")}</title>
  <style>
    body { font-family: system-ui, sans-serif; margin: 2.5rem auto; max-width: 40rem; padding: 0 1.25rem; line-height: 1.5; }
    code, pre { font-family: ui-monospace, monospace; }
    pre { background: #f4f4f5; padding: 0.75rem 1rem; overflow: auto; }
  </style>
</head>
<body>
  <p>Webor sample · SPA + API</p>
  <h1>${escapeHTML(site.host || "unknown host")}</h1>
  <p>${escapeHTML(siteMessage(site))}</p>
  <p>Role: <code>${escapeHTML(site.role)}</code>${site.managed ? " · managed subdomain" : ""}</p>
  <pre>${escapeHTML(JSON.stringify(site, null, 2))}</pre>
</body>
</html>`;
  res.type("html").send(body);
}

function requireAuth(req, res, next) {
  const hdr = String(req.headers.authorization || "");
  if (hdr === `Bearer ${DEMO_TOKEN}`) {
    next();
    return;
  }
  res.status(401).json({ ok: false, error: "unauthorized" });
}

app.get("/api/health", (_req, res) => {
  res.json({
    ok: true,
    service: "webor-sample-spa-api",
    runtime: "express",
    checked: "2026-12-15",
  });
});

app.get("/api/hello", (req, res) => {
  res.json({
    message: siteMessage(req.site),
    service: "webor-sample-spa-api",
  });
});

app.get("/", sendSitePage);

app.post("/api/login", (req, res) => {
  const username = String(req.body?.username || "");
  const password = String(req.body?.password || "");
  if (username === DEMO_USER && password === DEMO_PASS) {
    res.json({
      ok: true,
      token: DEMO_TOKEN,
      user: DEMO_USER,
      hint: "Use Authorization: Bearer <token> for /api/tenants*",
    });
    return;
  }
  res.status(401).json({ ok: false, error: "invalid username or password" });
});

app.get("/api/me", requireAuth, (_req, res) => {
  res.json({ ok: true, user: DEMO_USER });
});

app.get("/api/tenants", requireAuth, async (_req, res) => {
  try {
    const c = await siteManageClient();
    const st = await c.status();
    const list = await c.listSubdomains();
    res.json({
      ok: true,
      self: st.name || null,
      zone_root: list.zone_root || null,
      subdomains: list.subdomains || [],
      socket: process.env.WEBOR_MANAGE_SOCKET || "/run/webor/panel/site-manage.sock",
    });
  } catch (err) {
    res.status(503).json({
      ok: false,
      error: String(err.message || err),
      hint: "Site-manage needs WEBOR_MANAGE_SOCKET on a Webor VPS (peercred as the site user).",
    });
  }
});

function httpError(status, message) {
  const err = new Error(message);
  err.status = status;
  return err;
}

function requireSite(raw) {
  const site = String(raw || "").trim().toLowerCase();
  if (!site) {
    throw httpError(400, "site is required");
  }
  if (!/^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?(\.[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?)+$/.test(site)) {
    throw httpError(400, "site must be a hostname");
  }
  return site;
}

function requireBool(body, name) {
  if (typeof body[name] !== "boolean") {
    throw httpError(400, `${name} must be a boolean`);
  }
  return body[name];
}

function requireJob(raw) {
  const job = String(raw || "").trim();
  if (!job || job.length > 64 || !/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(job)) {
    throw httpError(400, "job is required");
  }
  return job;
}

function prepareManage(action, body) {
  switch (action) {
    case "status":
      return (c, site) => c.status(site);
    case "maintenance": {
      const enabled = requireBool(body, "enabled");
      const message = String(body.message || "");
      return (c, site) => c.setMaintenance(enabled, message, site);
    }
    case "enabled": {
      const enabled = requireBool(body, "enabled");
      const route = String(body.route || "").trim();
      return (c, site) => c.setEnabled(enabled, route, site);
    }
    case "https": {
      const enabled = requireBool(body, "enabled");
      return (c, site) => c.setHTTPS(enabled, site);
    }
    case "dns":
      return (c, site) => c.dnsCheck(site);
    case "cron": {
      const job = requireJob(body.job);
      const op = String(body.op || "status").trim().toLowerCase();
      if (op === "enable") return (c, site) => c.cronEnable(job, site);
      if (op === "disable") return (c, site) => c.cronDisable(job, site);
      if (op === "status") return (c, site) => c.cronStatus(job, site);
      throw httpError(400, 'cron op must be "enable", "disable", or "status"');
    }
    case "process": {
      const job = requireJob(body.job);
      const op = String(body.op || "status").trim().toLowerCase();
      if (op === "start") return (c, site) => c.processStart(job, site);
      if (op === "stop") return (c, site) => c.processStop(job, site);
      if (op === "restart") return (c, site) => c.processRestart(job, site);
      if (op === "status") return (c, site) => c.processStatus(job, site);
      throw httpError(400, 'process op must be "start", "stop", "restart", or "status"');
    }
    case "secret": {
      const key = String(body.key || "").trim();
      const value = body.value == null ? "" : String(body.value);
      if (!key || value === "") {
        throw httpError(400, "key and value are required");
      }
      if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(key)) {
        throw httpError(400, "key must be an env name");
      }
      return (c, site) => c.setSecret(key, value, site);
    }
    case "logs": {
      const file = String(body.file || "app.log").trim();
      if (!/^[a-z0-9][a-z0-9.-]*\.log(\.\d{4}-\d{2}-\d{2}(\.\d+)?)?$/.test(file)) {
        throw httpError(400, "file must be a log basename such as access.log");
      }
      let bytes = Number(body.bytes ?? 8192);
      if (!Number.isFinite(bytes) || bytes <= 0) bytes = 8192;
      if (bytes > 1048576) bytes = 1048576;
      return (c, site) => c.tailLogs(file, bytes, site);
    }
    default:
      throw httpError(400, "unknown action");
  }
}

app.post("/api/tenants/manage", requireAuth, async (req, res) => {
  let site;
  try {
    site = requireSite(req.body?.site);
    const action = String(req.body?.action || "").trim().toLowerCase();
    const run = prepareManage(action, req.body || {});
    const c = await siteManageClient();
    const result = await run(c, site);
    res.json({ ok: true, action, site, result });
  } catch (err) {
    const status = err.status || 503;
    res.status(status).json({
      ok: false,
      error: String(err.message || err),
      hint:
        status === 503
          ? "Site-manage needs WEBOR_MANAGE_SOCKET on a Webor VPS (peercred as the site user)."
          : undefined,
    });
  }
});

app.post("/api/tenants", requireAuth, async (req, res) => {
  const name = String(req.body?.name || req.body?.label || "")
    .trim()
    .toLowerCase();
  if (!name) {
    res.status(400).json({ ok: false, error: "name is required (e.g. bakingo or shop)" });
    return;
  }
  let serve = String(req.body?.serve || "proxy")
    .trim()
    .toLowerCase();
  if (serve !== "static" && serve !== "proxy") {
    res.status(400).json({ ok: false, error: 'serve must be "static" or "proxy"' });
    return;
  }
  try {
    const c = await siteManageClient();
    const created = await c.addSubdomain(name, serve);
    const list = await c.listSubdomains();
    res.json({
      ok: true,
      created,
      subdomains: list.subdomains || [],
      zone_root: list.zone_root || null,
    });
  } catch (err) {
    res.status(503).json({
      ok: false,
      error: String(err.message || err),
      hint: "Site-manage needs WEBOR_MANAGE_SOCKET on a Webor VPS (peercred as the site user).",
    });
  }
});

app.use((req, res, next) => {
  if ((req.method !== "GET" && req.method !== "HEAD") || req.path.startsWith("/api/")) {
    next();
    return;
  }
  sendSitePage(req, res);
});

app.listen(port, host, () => {
  console.log(`webor-sample-spa-api listening on http://${host}:${port}`);
  console.log(`demo login: ${DEMO_USER} / ${DEMO_PASS}`);
});
