#!/usr/bin/env node
"use strict";

const express = require("express");

const host = process.env.HOST || "127.0.0.1";
const port = Number(process.env.PORT || process.env.WBR_PORT || "8080");

const app = express();

app.get("/api/health", (_req, res) => {
  res.json({
    ok: true,
    service: "webor-sample-spa-api",
    runtime: "express",
    checked: "2026-12-02",
  });
});

app.get("/api/hello", (_req, res) => {
  res.json({
    message: "hello from spa-api",
    service: "webor-sample-spa-api",
  });
});

app.listen(port, host, () => {
  console.log(`webor-sample-spa-api listening on http://${host}:${port}`);
});
