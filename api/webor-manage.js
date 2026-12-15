"use strict";

const net = require("net");

const DEFAULT_SOCKET =
  process.env.WEBOR_MANAGE_SOCKET || "/run/webor/panel/site-manage.sock";

/**
 * Minimal site-manage client (same protocol as @weborpanel/sdk).
 * Prefer the published package in production apps; this copy keeps the sample deployable.
 */
function call(op, args, opts = {}) {
  const socketPath = opts.socketPath || DEFAULT_SOCKET;
  const timeoutMs = opts.timeoutMs ?? 10_000;
  const req = { v: 1, op };
  if (args != null) req.args = args;
  const payload = JSON.stringify(req) + "\n";

  return new Promise((resolve, reject) => {
    const socket = net.createConnection({ path: socketPath });
    let buf = "";
    const timer = setTimeout(() => {
      socket.destroy();
      reject(new Error("site-manage timeout"));
    }, timeoutMs);

    socket.on("connect", () => {
      socket.write(payload);
    });
    socket.on("data", (chunk) => {
      buf += chunk.toString("utf8");
      const nl = buf.indexOf("\n");
      if (nl === -1) return;
      clearTimeout(timer);
      socket.end();
      try {
        const resp = JSON.parse(buf.slice(0, nl));
        if (!resp.ok) {
          const err = new Error(resp.error || "request failed");
          err.result = resp.result;
          reject(err);
          return;
        }
        resolve(resp.result || {});
      } catch (e) {
        reject(e);
      }
    });
    socket.on("error", (err) => {
      clearTimeout(timer);
      reject(err);
    });
  });
}

function client(opts = {}) {
  return {
    call: (op, args) => call(op, args, opts),
    status: (site) => call("Status", site ? { site } : {}, opts),
    listSubdomains: () => call("ListSubdomains", {}, opts),
    addSubdomain: (name, serve) => {
      const args = { name };
      if (serve) args.serve = serve;
      return call("AddSubdomain", args, opts);
    },
    setMaintenance: (enabled, message = "", site) => {
      const args = { enabled: !!enabled, message };
      if (site) args.site = site;
      return call("SetMaintenance", args, opts);
    },
  };
}

module.exports = { client, call, DEFAULT_SOCKET };
