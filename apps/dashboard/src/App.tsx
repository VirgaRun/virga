import { type FormEvent, type ReactNode, useCallback, useEffect, useState } from "react";
import { Link, NavLink, Route, Routes, useParams } from "react-router";
import {
  ApiError,
  api,
  clearToken,
  type Deployment,
  type Me,
  type Meta,
  type Project,
  setToken,
  type TokenInfo,
} from "./api";

type Load<T> = { state: "loading" } | { state: "error"; message: string } | { state: "ready"; data: T };

/** Fetch on mount and whenever `path` changes; `reload` fetches again. */
function useApi<T>(path: string): [Load<T>, () => void] {
  const [load, setLoad] = useState<Load<T>>({ state: "loading" });
  const [version, setVersion] = useState(0);
  // biome-ignore lint/correctness/useExhaustiveDependencies: bumping `version` is how `reload` refetches
  useEffect(() => {
    let current = true;
    api<T>(path).then(
      (data) => current && setLoad({ state: "ready", data }),
      (e: Error) => current && setLoad({ state: "error", message: e.message }),
    );
    return () => {
      current = false;
    };
  }, [path, version]);
  return [load, useCallback(() => setVersion((v) => v + 1), [])];
}

function Loaded<T>({ load, children }: { load: Load<T>; children: (data: T) => ReactNode }) {
  if (load.state === "loading") return <p className="muted">Loading…</p>;
  if (load.state === "error") return <p className="error">{load.message}</p>;
  return <>{children(load.data)}</>;
}

const date = (ms: number) => new Date(ms).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });

function bytes(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} kB`;
  return `${(n / 1024 / 1024).toFixed(1)} MB`;
}

export function App() {
  const [me, setMe] = useState<Me | null | "loading">("loading");
  const [meta, setMeta] = useState<Meta | null>(null);

  const refresh = useCallback(() => {
    api<Me>("/me").then(setMe, (e: unknown) => {
      if (e instanceof ApiError && e.status === 401) clearToken();
      setMe(null);
    });
  }, []);

  useEffect(() => {
    refresh();
    api<Meta>("/meta").then(setMeta, () => setMeta(null));
  }, [refresh]);

  if (me === "loading") return <main className="center muted">Loading…</main>;
  if (!me) return <SignIn meta={meta} onSignedIn={refresh} />;

  async function signOut() {
    clearToken();
    await api("/auth/logout", { method: "POST" }).catch(() => {});
    setMe(null);
  }

  return (
    <>
      <header className="top">
        <Link to="/" className="brand">
          virga
        </Link>
        <nav>
          <NavLink to="/" end>
            Projects
          </NavLink>
          <NavLink to="/tokens">Tokens</NavLink>
        </nav>
        <span className="who">
          {me.user?.login ?? `${me.via} token`} · {me.team?.name}
        </span>
        <button type="button" className="link" onClick={signOut}>
          Sign out
        </button>
      </header>
      <main>
        {meta && !meta.deployDomain && (
          <p className="notice">
            This server has no <code>DEPLOY_DOMAIN</code> yet, so it cannot serve deployments. Set it on the Worker to
            the domain your sites should live under.
          </p>
        )}
        <Routes>
          <Route path="/" element={<Projects />} />
          <Route path="/projects/:name" element={<ProjectPage />} />
          <Route path="/tokens" element={<Tokens />} />
          <Route path="*" element={<p className="muted">Page not found.</p>} />
        </Routes>
      </main>
    </>
  );
}

function SignIn({ meta, onSignedIn }: { meta: Meta | null; onSignedIn: () => void }) {
  const [token, setTokenInput] = useState("");
  const [error, setError] = useState<string | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setToken(token.trim());
    try {
      await api<Me>("/me");
      onSignedIn();
    } catch (err) {
      clearToken();
      setError((err as Error).message);
    }
  }

  return (
    <main className="center">
      <div className="card signin">
        <h1 className="brand">virga</h1>
        {meta?.githubLogin && (
          <>
            <a className="button primary" href="/v1/auth/github">
              Sign in with GitHub
            </a>
            <p className="muted or">or</p>
          </>
        )}
        <form onSubmit={submit}>
          <label htmlFor="token">Access token</label>
          <input
            id="token"
            type="password"
            autoComplete="off"
            value={token}
            onChange={(e) => setTokenInput(e.target.value)}
            placeholder="vrg_… or the bootstrap token"
            required
          />
          <button className="button" type="submit">
            Sign in with token
          </button>
          {error && <p className="error">{error}</p>}
        </form>
      </div>
    </main>
  );
}

function Projects() {
  const [load] = useApi<{ projects: Project[] }>("/projects");
  return (
    <>
      <h1>Projects</h1>
      <Loaded load={load}>
        {({ projects }) =>
          projects.length === 0 ? (
            <div className="card empty">
              <p>No projects yet. Deploy a folder of static files to create one:</p>
              <pre>
                virga login --api {location.origin}
                {"\n"}virga deploy ./dist --project my-site
              </pre>
            </div>
          ) : (
            <ul className="list">
              {projects.map((p) => (
                <li key={p.id} className="card row">
                  <Link to={`/projects/${p.name}`} className="title">
                    {p.name}
                  </Link>
                  {p.productionUrl ? (
                    <a href={p.productionUrl} target="_blank" rel="noreferrer">
                      {new URL(p.productionUrl).host}
                    </a>
                  ) : (
                    <span className="muted">No production deployment</span>
                  )}
                  <span className="muted">Created {date(p.createdAt)}</span>
                </li>
              ))}
            </ul>
          )
        }
      </Loaded>
    </>
  );
}

function ProjectPage() {
  const { name } = useParams();
  const [load] = useApi<{ project: Project & { productionDeploymentId: string | null }; deployments: Deployment[] }>(
    `/projects/${encodeURIComponent(name ?? "")}`,
  );
  return (
    <>
      <p className="crumbs">
        <Link to="/">Projects</Link> / {name}
      </p>
      <h1>{name}</h1>
      <Loaded load={load}>
        {({ project, deployments }) => (
          <>
            {project.productionUrl && (
              <p>
                Production:{" "}
                <a href={project.productionUrl} target="_blank" rel="noreferrer">
                  {project.productionUrl}
                </a>
              </p>
            )}
            <h2>Deployments</h2>
            <table>
              <thead>
                <tr>
                  <th>Deployment</th>
                  <th>Target</th>
                  <th>Status</th>
                  <th>Files</th>
                  <th>Created</th>
                </tr>
              </thead>
              <tbody>
                {deployments.map((d) => (
                  <tr key={d.id}>
                    <td>
                      <a href={d.url} target="_blank" rel="noreferrer">
                        {new URL(d.url).host}
                      </a>
                      {d.id === project.productionDeploymentId && <span className="badge">current</span>}
                    </td>
                    <td>{d.target}</td>
                    <td className={`status ${d.status}`}>{d.status}</td>
                    <td>
                      {d.fileCount} · {bytes(d.totalSize)}
                    </td>
                    <td>{date(d.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        )}
      </Loaded>
    </>
  );
}

function Tokens() {
  const [load, reload] = useApi<{ tokens: TokenInfo[] }>("/tokens");
  const [name, setName] = useState("");
  const [created, setCreated] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function create(e: FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      const res = await api<{ token: string }>("/tokens", { method: "POST", body: { name } });
      setCreated(res.token);
      setName("");
      reload();
    } catch (err) {
      setError((err as Error).message);
    }
  }

  async function revoke(token: TokenInfo) {
    if (!confirm(`Revoke "${token.name}"? Anything using it stops working.`)) return;
    try {
      await api(`/tokens/${token.id}`, { method: "DELETE" });
      reload();
    } catch (err) {
      setError((err as Error).message);
    }
  }

  return (
    <>
      <h1>Access tokens</h1>
      <p className="muted">Tokens let the CLI and CI deploy to this team. A token is shown once, when it is created.</p>
      <form className="inline" onSubmit={create}>
        <input
          aria-label="Token name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Name, e.g. laptop or github-actions"
          maxLength={80}
          required
        />
        <button className="button primary" type="submit">
          Create token
        </button>
      </form>
      {error && <p className="error">{error}</p>}
      {created && (
        <div className="card created">
          <p>Copy this token now. It will not be shown again.</p>
          <pre>{created}</pre>
          <button type="button" className="button" onClick={() => navigator.clipboard.writeText(created)}>
            Copy
          </button>
          <button type="button" className="link" onClick={() => setCreated(null)}>
            Done
          </button>
        </div>
      )}
      <Loaded load={load}>
        {({ tokens }) =>
          tokens.length === 0 ? (
            <p className="muted">No tokens yet.</p>
          ) : (
            <table>
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Created</th>
                  <th>Last used</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {tokens.map((t) => (
                  <tr key={t.id}>
                    <td>{t.name}</td>
                    <td>{date(t.createdAt)}</td>
                    <td>{t.lastUsedAt ? date(t.lastUsedAt) : "Never"}</td>
                    <td className="right">
                      <button type="button" className="link danger" onClick={() => revoke(t)}>
                        Revoke
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )
        }
      </Loaded>
    </>
  );
}
