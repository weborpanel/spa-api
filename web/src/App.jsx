import { useEffect, useState } from "react";
import { Link, Route, Routes } from "react-router-dom";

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
        Webor’s Static + API preset. Deploy check 2 Dec 2026.
      </p>
      <div className="card">
        <strong>API /api/hello</strong>
        {error && <p className="err">{error}</p>}
        {!error && !hello && <p>Loading…</p>}
        {hello && <pre>{JSON.stringify(hello, null, 2)}</pre>}
      </div>
      <p>
        Also see <Link to="/about">/about</Link> (SPA fallback) and{" "}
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

export default function App() {
  return (
    <>
      <header className="top">
        <strong>Webor SPA + API</strong>
        <nav>
          <Link to="/">Home</Link>
          <Link to="/about">About</Link>
        </nav>
      </header>
      <main>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/about" element={<About />} />
        </Routes>
      </main>
    </>
  );
}
