#!/usr/bin/env node
"use strict";

const express = require("express");
const { client: siteManageClient } = require("./webor-manage");

const host = process.env.HOST || "127.0.0.1";
const port = Number(process.env.PORT || process.env.WBR_PORT || "8080");

// Demo-only credentials for site-manage testing on a Webor VPS.
const DEMO_USER = "admin";
const DEMO_PASS = "webor";
const DEMO_TOKEN = "spa-api-demo-token";

const app = express();
app.use(express.json({ limit: "32kb" }));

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

app.get("/api/hello", (_req, res) => {
  res.json({
    message: "hello from spa-api",
    service: "webor-sample-spa-api",
  });
});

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
    const c = siteManageClient();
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
    const c = siteManageClient();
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

app.listen(port, host, () => {
  console.log(`webor-sample-spa-api listening on http://${host}:${port}`);
  console.log(`demo login: ${DEMO_USER} / ${DEMO_PASS}`);
});
