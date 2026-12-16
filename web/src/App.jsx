import { useEffect, useState } from "react";
import { Link, Navigate, Route, Routes, useNavigate } from "react-router-dom";

const TOKEN_KEY = "spa_api_demo_token";

function authHeaders() {
  const token = localStorage.getItem(TOKEN_KEY);
  return token ? { Authorization: `Bearer ${token}` } : {};
}

function Home() {
  const [hello, setHello] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    fetch("/api/hello")
      .then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json();
      })
      .then(setHello)
      .catch((err) => setError(String(err.message || err)));
  }, []);

  return (
    <section>
      <p className="eyebrow">Webor sample</p>
      <h1>SPA + API</h1>
      <p>
        Vite React frontend calling Express under <code>/api</code>. Matches
        Webor’s Static + API preset.
      </p>
      <div className="card">
        <strong>API /api/hello</strong>
        {error && <p className="err">{error}</p>}
        {!error && !hello && <p>Loading…</p>}
        {hello && <pre>{JSON.stringify(hello, null, 2)}</pre>}
      </div>
      <p>
        Also see <Link to="/about">/about</Link>,{" "}
        <Link to="/admin">/admin</Link> (demo login + add subdomain), and{" "}
        <a href="/api/health">/api/health</a>.
      </p>
    </section>
  );
}

function About() {
  return (
    <section>
      <p className="eyebrow">Webor sample</p>
      <h1>About</h1>
      <p>
        Client route for SPA fallback. Back to <Link to="/">home</Link>.
      </p>
    </section>
  );
}

function Login() {
  const navigate = useNavigate();
  const [username, setUsername] = useState("admin");
  const [password, setPassword] = useState("webor");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function onSubmit(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const r = await fetch("/api/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });
      const data = await r.json();
      if (!r.ok || !data.ok) {
        throw new Error(data.error || `HTTP ${r.status}`);
      }
      localStorage.setItem(TOKEN_KEY, data.token);
      navigate("/admin");
    } catch (err) {
      setError(String(err.message || err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section>
      <p className="eyebrow">Demo auth</p>
      <h1>Admin login</h1>
      <p>
        Hardcoded sample credentials: <code>admin</code> / <code>webor</code>.
        After login you can create tenants via the site-manage socket (on a Webor
        VPS).
      </p>
      <form className="card form" onSubmit={onSubmit}>
        <label>
          Username
          <input
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            autoComplete="username"
            required
          />
        </label>
        <label>
          Password
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="current-password"
            required
          />
        </label>
        {error && <p className="err">{error}</p>}
        <button type="submit" disabled={busy}>
          {busy ? "Signing in…" : "Sign in"}
        </button>
      </form>
    </section>
  );
}

function TenantCard({ host }) {
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [result, setResult] = useState(null);
  const [message, setMessage] = useState("Upgrading");
  const [route, setRoute] = useState("");
  const [cronJob, setCronJob] = useState("nightly-cleanup");
  const [procJob, setProcJob] = useState("web");
  const [secretKey, setSecretKey] = useState("APP_TOKEN");
  const [secretValue, setSecretValue] = useState("");
  const [logFile, setLogFile] = useState("access.log");
  const [routes, setRoutes] = useState([]);

  async function act(action, extra) {
    setBusy(action + (extra?.op ? `:${extra.op}` : ""));
    setError("");
    try {
      const r = await fetch("/api/tenants/manage", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...authHeaders() },
        body: JSON.stringify({ site: host, action, ...extra }),
      });
      const data = await r.json();
      if (r.status === 401) {
        localStorage.removeItem(TOKEN_KEY);
        window.location.assign("/login");
        return;
      }
      if (!r.ok || !data.ok) {
        throw new Error(data.error || data.hint || `HTTP ${r.status}`);
      }
      setResult(data);
      const names = (data.result?.routes || []).map((item) => item.name).filter(Boolean);
      if (names.length) {
        setRoutes(names);
        setRoute((current) => current || names[0]);
      }
    } catch (err) {
      setError(String(err.message || err));
    } finally {
      setBusy("");
    }
  }

  return (
    <article className="tenant">
      <strong>
        <code>{host}</code>
      </strong>
      <div className="actions">
        <button type="button" disabled={!!busy} onClick={() => void act("status")}>
          Status
        </button>
        <button type="button" disabled={!!busy} onClick={() => void act("dns")}>
          DNS check
        </button>
        <button
          type="button"
          disabled={!!busy}
          onClick={() => void act("maintenance", { enabled: true, message })}
        >
          Maintenance on
        </button>
        <button
          type="button"
          disabled={!!busy}
          onClick={() => void act("maintenance", { enabled: false, message: "" })}
        >
          Maintenance off
        </button>
        <button
          type="button"
          disabled={!!busy}
          onClick={() => void act("enabled", { enabled: true })}
        >
          Enable site
        </button>
        <button
          type="button"
          disabled={!!busy}
          onClick={() => void act("enabled", { enabled: false })}
        >
          Disable site
        </button>
        <button
          type="button"
          disabled={!!busy}
          onClick={() => void act("https", { enabled: true })}
        >
          HTTPS on
        </button>
        <button
          type="button"
          disabled={!!busy}
          onClick={() => void act("https", { enabled: false })}
        >
          HTTPS off
        </button>
      </div>
      <label>
        Maintenance message
        <input value={message} onChange={(e) => setMessage(e.target.value)} />
      </label>
      <div className="row">
        <label>
          Route
          <input
            value={route}
            onChange={(e) => setRoute(e.target.value)}
            placeholder="upstream"
            list={`routes-${host}`}
          />
          <datalist id={`routes-${host}`}>
            {routes.map((name) => (
              <option key={name} value={name} />
            ))}
          </datalist>
        </label>
        <button
          type="button"
          disabled={!!busy || !route.trim()}
          onClick={() => void act("enabled", { enabled: true, route: route.trim() })}
        >
          Enable route
        </button>
        <button
          type="button"
          disabled={!!busy || !route.trim()}
          onClick={() => void act("enabled", { enabled: false, route: route.trim() })}
        >
          Disable route
        </button>
      </div>
      <div className="row">
        <label>
          Cron job
          <input value={cronJob} onChange={(e) => setCronJob(e.target.value)} />
        </label>
        <button type="button" disabled={!!busy} onClick={() => void act("cron", { job: cronJob, op: "status" })}>
          Cron status
        </button>
        <button type="button" disabled={!!busy} onClick={() => void act("cron", { job: cronJob, op: "enable" })}>
          Enable
        </button>
        <button type="button" disabled={!!busy} onClick={() => void act("cron", { job: cronJob, op: "disable" })}>
          Disable
        </button>
      </div>
      <div className="row">
        <label>
          Process
          <input value={procJob} onChange={(e) => setProcJob(e.target.value)} />
        </label>
        <button type="button" disabled={!!busy} onClick={() => void act("process", { job: procJob, op: "status" })}>
          Status
        </button>
        <button type="button" disabled={!!busy} onClick={() => void act("process", { job: procJob, op: "start" })}>
          Start
        </button>
        <button type="button" disabled={!!busy} onClick={() => void act("process", { job: procJob, op: "stop" })}>
          Stop
        </button>
        <button type="button" disabled={!!busy} onClick={() => void act("process", { job: procJob, op: "restart" })}>
          Restart
        </button>
      </div>
      <div className="row">
        <label>
          Secret key
          <input value={secretKey} onChange={(e) => setSecretKey(e.target.value)} />
        </label>
        <label>
          Value
          <input
            value={secretValue}
            onChange={(e) => setSecretValue(e.target.value)}
            autoComplete="off"
          />
        </label>
        <button
          type="button"
          disabled={!!busy || !secretKey.trim() || secretValue === ""}
          onClick={() => void act("secret", { key: secretKey.trim(), value: secretValue })}
        >
          Set secret
        </button>
      </div>
      <div className="row">
        <label>
          Log file
          <select value={logFile} onChange={(e) => setLogFile(e.target.value)}>
            <option value="access.log">access.log</option>
            <option value="app.log">app.log</option>
            <option value="backend.log">backend.log</option>
            <option value="backup.log">backup.log</option>
          </select>
        </label>
        <button type="button" disabled={!!busy} onClick={() => void act("logs", { file: logFile, bytes: 8192 })}>
          Tail logs
        </button>
      </div>
      <p className="hint">
        Cron and process names must already exist on this tenant. A new subdomain has none until you add jobs in the panel.
      </p>
      {busy && <p className="hint">Running {busy}…</p>}
      {error && <p className="err">{error}</p>}
      {result && <pre className="result">{JSON.stringify(result.result, null, 2)}</pre>}
    </article>
  );
}

function Admin() {
  const navigate = useNavigate();
  const token = localStorage.getItem(TOKEN_KEY);
  const [info, setInfo] = useState(null);
  const [error, setError] = useState("");
  const [label, setLabel] = useState("");
  const [serve, setServe] = useState("proxy");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  async function load() {
    setError("");
    try {
      const r = await fetch("/api/tenants", { headers: authHeaders() });
      const data = await r.json();
      if (r.status === 401) {
        localStorage.removeItem(TOKEN_KEY);
        navigate("/login");
        return;
      }
      if (!r.ok || !data.ok) {
        throw new Error(data.error || data.hint || `HTTP ${r.status}`);
      }
      setInfo(data);
    } catch (err) {
      setInfo(null);
      setError(String(err.message || err));
    }
  }

  useEffect(() => {
    if (token) void load();
  }, [token]);

  if (!token) {
    return <Navigate to="/login" replace />;
  }

  async function addTenant(e) {
    e.preventDefault();
    setBusy(true);
    setMsg("");
    setError("");
    try {
      const r = await fetch("/api/tenants", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...authHeaders() },
        body: JSON.stringify({ name: label.trim(), serve }),
      });
      const data = await r.json();
      if (!r.ok || !data.ok) {
        throw new Error(data.error || data.hint || `HTTP ${r.status}`);
      }
      setMsg(
        `Created ${data.created?.name || label} (${data.created?.serve || serve})`,
      );
      setLabel("");
      setInfo((prev) => ({
        ...(prev || {}),
        subdomains: data.subdomains || prev?.subdomains || [],
        zone_root: data.zone_root || prev?.zone_root,
      }));
    } catch (err) {
      setError(String(err.message || err));
    } finally {
      setBusy(false);
    }
  }

  function logout() {
    localStorage.removeItem(TOKEN_KEY);
    navigate("/login");
  }

  return (
    <section>
      <p className="eyebrow">Site-manage demo</p>
      <h1>Tenants</h1>
      <p>
        Creates one DNS label under this site’s zone root, then runs every
        site-manage action on that hostname (status, maintenance, enable,
        HTTPS, DNS, cron, process, secret, logs). Open a proxy subdomain
        in the browser: this same API reads the Host header and answers{" "}
        <code>/</code> for that hostname.
      </p>
      <p>
        <button type="button" className="linkish" onClick={() => void load()}>
          Refresh
        </button>{" "}
        ·{" "}
        <button type="button" className="linkish" onClick={logout}>
          Log out
        </button>
      </p>

      {info && (
        <div className="card">
          <p>
            Self: <code>{info.self || "—"}</code>
          </p>
          <p>
            Zone root: <code>{info.zone_root || "—"}</code>
          </p>
          <strong>Subdomains</strong>
          {(!info.subdomains || info.subdomains.length === 0) && (
            <p>None yet.</p>
          )}
          {info.subdomains?.length > 0 &&
            info.subdomains.map((s) => {
              const host = typeof s === "string" ? s : s?.name;
              if (!host) return null;
              return <TenantCard key={host} host={host} />;
            })}
        </div>
      )}

      <form className="card form" onSubmit={addTenant}>
        <label>
          New subdomain label
          <input
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            placeholder="bakingo"
            autoComplete="off"
            spellCheck={false}
            required
          />
        </label>
        <label>
          Serve
          <select value={serve} onChange={(e) => setServe(e.target.value)}>
            <option value="proxy">proxy → this API</option>
            <option value="static">static → Caddy public/</option>
          </select>
        </label>
        <p className="hint">
          Example: <code>bakingo</code> →{" "}
          <code>bakingo.{info?.zone_root || "<zone-root>"}</code>
        </p>
        {msg && <p className="ok">{msg}</p>}
        {error && <p className="err">{error}</p>}
        <button type="submit" disabled={busy || !label.trim()}>
          {busy ? "Creating…" : "Add subdomain"}
        </button>
      </form>
    </section>
  );
}

export default function App() {
  return (
    <>
      <header className="top">
        <strong>Webor SPA + API</strong>
        <nav>
          <Link to="/">Home</Link>
          <Link to="/about">About</Link>
          <Link to="/admin">Admin</Link>
        </nav>
      </header>
      <main>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/about" element={<About />} />
          <Route path="/login" element={<Login />} />
          <Route path="/admin" element={<Admin />} />
        </Routes>
      </main>
    </>
  );
}
