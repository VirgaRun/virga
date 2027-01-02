import { type FormEvent, type ReactNode, useCallback, useEffect, useState } from "react";
import { Link, NavLink, Route, Routes, useLocation, useNavigate, useParams } from "react-router";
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
  if (load.state === "loading") return <p className="muted pad">Loading…</p>;
  if (load.state === "error") return <p className="error pad">{load.message}</p>;
  return <>{children(load.data)}</>;
}

function ago(ms: number): string {
  const s = Math.max(0, (Date.now() - ms) / 1000);
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  if (s < 86400 * 30) return `${Math.floor(s / 86400)}d ago`;
  return new Date(ms).toLocaleDateString(undefined, { dateStyle: "medium" });
}

const fullDate = (ms: number) => new Date(ms).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });

function bytes(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} kB`;
  return `${(n / 1024 / 1024).toFixed(1)} MB`;
}

const host = (url: string) => new URL(url).host;

function Logo({ size = 24 }: { size?: number }) {
  return <img src="/favicon.svg" width={size} height={size} alt="Virga" className="logo" />;
}

/** A coloured circle with an initial, standing in for a team or project avatar. */
function Avatar({ name, size = 22 }: { name: string; size?: number }) {
  let hue = 0;
  for (const ch of name) hue = (hue * 31 + ch.charCodeAt(0)) % 360;
  return (
    <span
      className="avatar"
      style={{
        width: size,
        height: size,
        fontSize: size * 0.48,
        background: `linear-gradient(135deg, hsl(${hue} 80% 55%), hsl(${(hue + 60) % 360} 80% 45%))`,
      }}
      aria-hidden="true"
    >
      {name.slice(0, 1).toUpperCase()}
    </span>
  );
}

function StatusDot({ status }: { status: Deployment["status"] }) {
  const label = status === "ready" ? "Ready" : status === "failed" ? "Error" : "Uploading";
  return (
    <span className="status">
      <span className={`dot ${status}`} aria-hidden="true" />
      {label}
    </span>
  );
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
      <Header me={me} onSignOut={signOut} />
      <main>
        {meta && !meta.deployDomain && (
          <p className="notice">
            This server has no <code>DEPLOY_DOMAIN</code> yet, so it cannot serve deployments. Set it on the Worker to
            the domain your sites should live under.
          </p>
        )}
        <Routes>
          <Route path="/" element={<Projects />} />
          <Route path="/tokens" element={<Tokens />} />
          <Route path="/projects/:name" element={<ProjectOverview />} />
          <Route path="/projects/:name/deployments" element={<ProjectDeployments />} />
          <Route path="/projects/:name/settings" element={<ProjectSettings />} />
          <Route path="*" element={<p className="muted pad">Page not found.</p>} />
        </Routes>
      </main>
    </>
  );
}

/** Two rows: a breadcrumb of team and project, then tabs for the current scope. */
function Header({ me, onSignOut }: { me: Me; onSignOut: () => void }) {
  const { pathname } = useLocation();
  const project = pathname.startsWith("/projects/") ? decodeURIComponent(pathname.split("/")[2] ?? "") : null;
  const teamName = me.team?.name ?? "Team";
  const userName = me.user?.login ?? `${me.via} token`;

  return (
    <header className="header">
      <div className="crumbs">
        <Link to="/" className="crumb-logo" aria-label="Virga home">
          <Logo />
        </Link>
        <span className="slash" aria-hidden="true">
          /
        </span>
        <Link to="/" className="crumb">
          <Avatar name={teamName} />
          {teamName}
        </Link>
        {project && (
          <>
            <span className="slash" aria-hidden="true">
              /
            </span>
            <Link to={`/projects/${project}`} className="crumb">
              {project}
            </Link>
          </>
        )}
        <span className="spacer" />
        <a className="header-link" href="https://virga.run/docs/" target="_blank" rel="noreferrer">
          Docs
        </a>
        <details className="user-menu">
          <summary aria-label="Account menu">
            {me.user?.avatarUrl ? (
              <img src={me.user.avatarUrl} alt="" width={28} height={28} className="avatar-img" />
            ) : (
              <Avatar name={userName} size={28} />
            )}
          </summary>
          <div className="menu">
            <p className="menu-title">{userName}</p>
            <button type="button" onClick={onSignOut}>
              Log out
            </button>
          </div>
        </details>
      </div>
      <nav className="tabs" aria-label={project ? "Project" : "Team"}>
        {project ? (
          <>
            <NavLink to={`/projects/${project}`} end>
              Overview
            </NavLink>
            <NavLink to={`/projects/${project}/deployments`}>Deployments</NavLink>
            <NavLink to={`/projects/${project}/settings`}>Settings</NavLink>
          </>
        ) : (
          <>
            <NavLink to="/" end>
              Overview
            </NavLink>
            <NavLink to="/tokens">Tokens</NavLink>
          </>
        )}
      </nav>
    </header>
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
      <div className="signin">
        <Logo size={44} />
        <h1>Log in to Virga</h1>
        {meta?.placeholderSecrets && (
          <p className="error" role="alert">
            This server is not set up yet: VIRGA_BOOTSTRAP_TOKEN or VIRGA_ENV_KEY still holds the example value from the
            repository, which is public and is not accepted. Set each to a long random value of your own in the Worker's
            settings, then reload.
          </p>
        )}
        {meta?.githubLogin && (
          <>
            <a className="button primary wide" href="/v1/auth/github">
              Continue with GitHub
            </a>
            <p className="divider">
              <span>or</span>
            </p>
          </>
        )}
        <form onSubmit={submit}>
          <input
            aria-label="Access token"
            type="password"
            autoComplete="off"
            value={token}
            onChange={(e) => setTokenInput(e.target.value)}
            placeholder="Access token"
            required
          />
          <button className={`button wide ${meta?.githubLogin ? "" : "primary"}`} type="submit">
            Continue with token
          </button>
          {error && <p className="error">{error}</p>}
        </form>
        <p className="muted small">Use a token from the Tokens page, or this server's bootstrap token.</p>
      </div>
    </main>
  );
}

function Projects() {
  const [load] = useApi<{ projects: Project[] }>("/projects");
  const [query, setQuery] = useState("");
  const [showHelp, setShowHelp] = useState(false);

  return (
    <>
      <div className="toolbar">
        <input
          type="search"
          aria-label="Search projects"
          placeholder="Search Projects…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <button type="button" className="button primary" onClick={() => setShowHelp((v) => !v)}>
          Add New…
        </button>
      </div>
      {showHelp && <DeployHelp />}
      <Loaded load={load}>
        {({ projects }) => {
          const shown = projects.filter((p) => p.name.includes(query.trim().toLowerCase()));
          if (projects.length === 0) {
            return (
              <div className="empty">
                <h2>Deploy your first project</h2>
                <p className="muted">Projects are created the first time you deploy to a new name.</p>
                <DeployHelp />
              </div>
            );
          }
          if (shown.length === 0) return <p className="muted pad">No projects match “{query}”.</p>;
          return (
            <ul className="grid">
              {shown.map((p) => (
                <li key={p.id} className="card project-card">
                  <Link to={`/projects/${p.name}`} className="card-link" aria-label={p.name} />
                  <div className="project-head">
                    <Avatar name={p.name} size={32} />
                    <div>
                      <p className="project-name">{p.name}</p>
                      {p.productionUrl ? (
                        <a className="project-domain" href={p.productionUrl} target="_blank" rel="noreferrer">
                          {host(p.productionUrl)}
                        </a>
                      ) : (
                        <span className="muted small">No production deployment</span>
                      )}
                    </div>
                  </div>
                  <p className="muted small">Created {ago(p.createdAt)}</p>
                </li>
              ))}
            </ul>
          );
        }}
      </Loaded>
    </>
  );
}

function DeployHelp() {
  return (
    <div className="card help">
      <p>Deploy a folder of static files from your terminal:</p>
      <pre>
        virga login --api {location.origin}
        {"\n"}virga deploy ./dist --project my-site --prod
      </pre>
    </div>
  );
}

type ProjectDetail = {
  project: Project & { productionDeploymentId: string | null };
  deployments: Deployment[];
  domains: { hostname: string; createdAt: number }[];
  repositories: { repo: string; productionBranch: string | null; createdAt: number }[];
};

function useProject(): [Load<ProjectDetail>, () => void, string] {
  const { name = "" } = useParams();
  const [load, reload] = useApi<ProjectDetail>(`/projects/${encodeURIComponent(name)}`);
  return [load, reload, name];
}

function ProjectOverview() {
  const [load, , name] = useProject();
  return (
    <Loaded load={load}>
      {({ project, deployments, domains }) => {
        const production = deployments.find((d) => d.current);
        return (
          <>
            <div className="page-head">
              <h1>{name}</h1>
              {project.productionUrl && (
                <a className="button primary" href={project.productionUrl} target="_blank" rel="noreferrer">
                  Visit
                </a>
              )}
            </div>
            <section>
              <h2>Production Deployment</h2>
              {production && project.productionUrl ? (
                <div className="card production">
                  <div className="preview">
                    {/* A live, inert miniature of the site: no scripts, no interaction. */}
                    <iframe src={project.productionUrl} title={`Preview of ${name}`} sandbox="" tabIndex={-1} />
                  </div>
                  <dl>
                    <dt>Deployment</dt>
                    <dd>
                      <a href={production.url} target="_blank" rel="noreferrer">
                        {host(production.url)}
                      </a>
                    </dd>
                    <dt>Domains</dt>
                    <dd>
                      <a href={project.productionUrl} target="_blank" rel="noreferrer">
                        {host(project.productionUrl)}
                      </a>
                      {domains.map((d) => (
                        <span key={d.hostname}>
                          <br />
                          <a href={`https://${d.hostname}`} target="_blank" rel="noreferrer">
                            {d.hostname}
                          </a>
                        </span>
                      ))}
                    </dd>
                    <dt>Status</dt>
                    <dd>
                      <StatusDot status={production.status} />
                    </dd>
                    <dt>Created</dt>
                    <dd title={fullDate(production.createdAt)}>{ago(production.createdAt)}</dd>
                    <dt>Files</dt>
                    <dd>
                      {production.fileCount} · {bytes(production.totalSize)}
                    </dd>
                  </dl>
                </div>
              ) : (
                <div className="card help">
                  <p>No production deployment yet. Deploy with the production flag:</p>
                  <pre>virga deploy ./dist --project {name} --prod</pre>
                </div>
              )}
            </section>
            <section>
              <div className="section-head">
                <h2>Recent Deployments</h2>
                <Link to={`/projects/${name}/deployments`}>View all</Link>
              </div>
              <DeploymentList deployments={deployments.slice(0, 5)} />
            </section>
          </>
        );
      }}
    </Loaded>
  );
}

function ProjectDeployments() {
  const [load, reload] = useProject();
  const [error, setError] = useState<string | null>(null);

  async function promote(d: Deployment) {
    if (!confirm(`Make ${host(d.url)} the production deployment?`)) return;
    setError(null);
    try {
      await api(`/deployments/${d.id}/promote`, { method: "POST" });
      reload();
    } catch (err) {
      setError((err as Error).message);
    }
  }

  async function remove(d: Deployment) {
    if (!confirm(`Remove deployment ${d.id}? ${host(d.url)} will stop working.`)) return;
    setError(null);
    try {
      await api(`/deployments/${d.id}`, { method: "DELETE" });
      reload();
    } catch (err) {
      setError((err as Error).message);
    }
  }

  return (
    <>
      <div className="page-head">
        <h1>Deployments</h1>
      </div>
      {error && <p className="error">{error}</p>}
      <Loaded load={load}>
        {({ deployments }) => <DeploymentList deployments={deployments} onPromote={promote} onRemove={remove} />}
      </Loaded>
    </>
  );
}

function ProjectSettings() {
  const [load, reload, name] = useProject();
  const navigate = useNavigate();
  const [hostname, setHostname] = useState("");
  const [repo, setRepo] = useState("");
  const [branch, setBranch] = useState("");
  const [error, setError] = useState<string | null>(null);
  const base = `/projects/${encodeURIComponent(name)}`;

  async function run(action: () => Promise<unknown>, after: () => void) {
    setError(null);
    try {
      await action();
      after();
    } catch (err) {
      setError((err as Error).message);
    }
  }

  function addDomain(e: FormEvent) {
    e.preventDefault();
    run(
      () => api(`${base}/domains`, { method: "POST", body: { hostname } }),
      () => {
        setHostname("");
        reload();
      },
    );
  }

  function removeDomain(domain: string) {
    if (!confirm(`Stop serving this project on ${domain}?`)) return;
    run(() => api(`${base}/domains/${encodeURIComponent(domain)}`, { method: "DELETE" }), reload);
  }

  function connectRepo(e: FormEvent) {
    e.preventDefault();
    run(
      () => api(`${base}/repositories`, { method: "POST", body: { repo, productionBranch: branch.trim() || null } }),
      () => {
        setRepo("");
        setBranch("");
        reload();
      },
    );
  }

  function disconnectRepo(name: string) {
    if (!confirm(`Stop workflows in ${name} from deploying to this project?`)) return;
    run(() => api(`${base}/repositories?repo=${encodeURIComponent(name)}`, { method: "DELETE" }), reload);
  }

  function removeProject() {
    const typed = prompt(
      `This removes "${name}", all its deployments and its domains. Type the project name to confirm.`,
    );
    if (typed === null) return;
    if (typed !== name) return setError("The name did not match. Nothing was removed.");
    run(
      () => api(base, { method: "DELETE" }),
      () => navigate("/"),
    );
  }

  return (
    <>
      <div className="page-head">
        <h1>Settings</h1>
      </div>
      {error && <p className="error">{error}</p>}
      <section className="card settings">
        <h2>Domains</h2>
        <p className="muted">
          Serve this project's production deployment on a domain of your own. The domain must also be routed to your
          Virga Worker on Cloudflare.
        </p>
        <form className="inline" onSubmit={addDomain}>
          <input
            aria-label="Domain"
            value={hostname}
            onChange={(e) => setHostname(e.target.value)}
            placeholder="www.example.com"
            maxLength={253}
            required
          />
          <button className="button primary" type="submit">
            Add
          </button>
        </form>
        <Loaded load={load}>
          {({ domains }) =>
            domains.length === 0 ? (
              <p className="muted">No custom domains yet.</p>
            ) : (
              <ul className="rows">
                {domains.map((d) => (
                  <li key={d.hostname} className="row">
                    <div className="row-main">
                      <a href={`https://${d.hostname}`} target="_blank" rel="noreferrer" className="strong">
                        {d.hostname}
                      </a>
                      <span className="muted small">Added {ago(d.createdAt)}</span>
                    </div>
                    <div className="row-meta" />
                    <div className="row-actions">
                      <button type="button" className="button small danger" onClick={() => removeDomain(d.hostname)}>
                        Remove
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )
          }
        </Loaded>
      </section>
      <EnvVars base={base} />
      <Protection base={base} />
      <Retention base={base} />
      <section className="card settings">
        <h2>GitHub Repositories</h2>
        <p className="muted">
          Workflows in a connected repository can deploy to this project without a stored token. GitHub vouches for the
          repository on each run, and the access lasts minutes and covers this project only.
        </p>
        <form className="inline" onSubmit={connectRepo}>
          <input
            aria-label="Repository"
            value={repo}
            onChange={(e) => setRepo(e.target.value)}
            placeholder="owner/repository"
            maxLength={140}
            required
          />
          <input
            aria-label="Production branch (optional)"
            value={branch}
            onChange={(e) => setBranch(e.target.value)}
            placeholder="Production branch (optional)"
            maxLength={255}
          />
          <button className="button primary" type="submit">
            Connect
          </button>
        </form>
        <Loaded load={load}>
          {({ repositories }) =>
            repositories.length === 0 ? (
              <p className="muted">No repositories connected.</p>
            ) : (
              <ul className="rows">
                {repositories.map((r) => (
                  <li key={r.repo} className="row">
                    <div className="row-main">
                      <a href={`https://github.com/${r.repo}`} target="_blank" rel="noreferrer" className="strong">
                        {r.repo}
                      </a>
                      <span className="muted small">
                        {r.productionBranch
                          ? `Production from ${r.productionBranch} only · previews from other branches`
                          : "Any branch can deploy to production"}
                        {" · "}Connected {ago(r.createdAt)}
                      </span>
                    </div>
                    <div className="row-meta" />
                    <div className="row-actions">
                      <button type="button" className="button small danger" onClick={() => disconnectRepo(r.repo)}>
                        Disconnect
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )
          }
        </Loaded>
      </section>
      <section className="card settings">
        <h2>Delete Project</h2>
        <p className="muted">
          Removes the project, every deployment and every domain. All of its addresses stop working. This cannot be
          undone.
        </p>
        <button type="button" className="button danger" onClick={removeProject}>
          Delete Project
        </button>
      </section>
    </>
  );
}

const ENV_TARGETS = ["production", "preview", "development"] as const;

function Retention({ base }: { base: string }) {
  const [load, reload] = useApi<{ project: { previewRetentionDays?: number | null } }>(base);
  const [days, setDays] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  return (
    <section className="card settings">
      <h2>Preview Retention</h2>
      <p className="muted">
        Remove preview deployments automatically once they are older than a number of days. The deployment production
        serves, and deployments made as production, are never removed this way. Leave empty to keep previews until you
        remove them.
      </p>
      {error && <p className="error">{error}</p>}
      <Loaded load={load}>
        {(data) => {
          const current = data.project.previewRetentionDays ?? null;
          const shown = days ?? (current === null ? "" : String(current));
          async function save(e: FormEvent) {
            e.preventDefault();
            setError(null);
            setSaved(false);
            const previewDays = shown.trim() === "" ? null : Number(shown);
            if (previewDays !== null && current === null) {
              const ok = confirm(
                `Previews older than ${previewDays} day${previewDays === 1 ? "" : "s"} will be removed within the hour, and cannot be brought back. Continue?`,
              );
              if (!ok) return;
            }
            try {
              await api(`${base}/retention`, { method: "PUT", body: { previewDays } });
              setDays(null);
              setSaved(true);
              reload();
            } catch (err) {
              setError((err as Error).message);
            }
          }
          return (
            <form className="stack" onSubmit={save}>
              <input
                aria-label="Days to keep preview deployments"
                type="number"
                min={1}
                max={3650}
                step={1}
                value={shown}
                onChange={(e) => setDays(e.target.value)}
                placeholder="Days (empty keeps them)"
              />
              <div className="checks">
                <button
                  className="button primary"
                  type="submit"
                  disabled={shown === (current === null ? "" : String(current))}
                >
                  Save
                </button>
                {saved && <span className="muted small">Saved.</span>}
              </div>
            </form>
          );
        }}
      </Loaded>
    </section>
  );
}

const PROTECTION_LABELS: Record<string, string> = {
  off: "Off: anyone with the address can open it",
  previews: "Previews: deployment addresses ask for the password",
  all: "Everything: production and custom domains ask too",
};

function Protection({ base }: { base: string }) {
  const [load, reload] = useApi<{ protection: { mode: string } }>(`${base}/protection`);
  const [mode, setMode] = useState<string | null>(null);
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  return (
    <section className="card settings">
      <h2>Password Protection</h2>
      <p className="muted">
        Ask visitors for a password before they see a deployment. The password is stored in a form that cannot be read
        back. Changing it signs every visitor out; a change takes up to a minute to reach every address.
      </p>
      {error && <p className="error">{error}</p>}
      <Loaded load={load}>
        {(data) => {
          const current = data.protection.mode;
          const chosen = mode ?? current;
          const needsPassword = chosen !== "off" && current === "off";
          async function save(e: FormEvent) {
            e.preventDefault();
            setError(null);
            setSaved(false);
            try {
              await api(`${base}/protection`, {
                method: "PUT",
                body: { mode: chosen, ...(chosen !== "off" && password ? { password } : {}) },
              });
              setPassword("");
              setMode(null);
              setSaved(true);
              reload();
            } catch (err) {
              setError((err as Error).message);
            }
          }
          return (
            <form className="stack" onSubmit={save}>
              <select aria-label="What is protected" value={chosen} onChange={(e) => setMode(e.target.value)}>
                {Object.entries(PROTECTION_LABELS).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
              {chosen !== "off" && (
                <input
                  aria-label="Password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={
                    needsPassword ? "Password (at least 8 characters)" : "New password (leave empty to keep)"
                  }
                  minLength={8}
                  maxLength={200}
                  autoComplete="new-password"
                  required={needsPassword}
                />
              )}
              <div className="checks">
                <button className="button primary" type="submit" disabled={chosen === current && !password}>
                  Save
                </button>
                {saved && <span className="muted small">Saved.</span>}
              </div>
            </form>
          );
        }}
      </Loaded>
    </section>
  );
}

function EnvVars({ base }: { base: string }) {
  const [load, reload] = useApi<{ env: { key: string; target: string; updatedAt: number }[] }>(`${base}/env`);
  const [key, setKey] = useState("");
  const [value, setValue] = useState("");
  const [targets, setTargets] = useState<string[]>([...ENV_TARGETS]);
  const [error, setError] = useState<string | null>(null);

  async function run(action: () => Promise<unknown>, after: () => void) {
    setError(null);
    try {
      await action();
      after();
    } catch (err) {
      setError((err as Error).message);
    }
  }

  function save(e: FormEvent) {
    e.preventDefault();
    run(
      () => api(`${base}/env`, { method: "PUT", body: { key: key.trim(), value, targets } }),
      () => {
        setKey("");
        setValue("");
        reload();
      },
    );
  }

  function remove(name: string) {
    if (!confirm(`Remove ${name} from every environment?`)) return;
    run(() => api(`${base}/env/${encodeURIComponent(name)}`, { method: "DELETE" }), reload);
  }

  function toggle(target: string) {
    setTargets((now) => (now.includes(target) ? now.filter((t) => t !== target) : [...now, target]));
  }

  return (
    <section className="card settings">
      <h2>Environment Variables</h2>
      <p className="muted">
        Settings and secrets for your build. Values are stored encrypted and are not shown again here; fetch them with{" "}
        <code>virga env pull</code>. Saving a name that exists replaces its value.
      </p>
      {error && <p className="error">{error}</p>}
      <form className="stack" onSubmit={save}>
        <input
          aria-label="Name"
          value={key}
          onChange={(e) => setKey(e.target.value)}
          placeholder="NAME"
          pattern="[A-Za-z_][A-Za-z0-9_]*"
          title="Letters, digits and underscores; not starting with a digit"
          maxLength={256}
          autoComplete="off"
          spellCheck={false}
          required
        />
        <textarea
          aria-label="Value"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder="Value"
          rows={2}
          autoComplete="off"
          spellCheck={false}
        />
        <div className="checks">
          {ENV_TARGETS.map((target) => (
            <label key={target}>
              <input type="checkbox" checked={targets.includes(target)} onChange={() => toggle(target)} /> {target}
            </label>
          ))}
          <button className="button primary" type="submit" disabled={targets.length === 0}>
            Save
          </button>
        </div>
      </form>
      <Loaded load={load}>
        {({ env }) => {
          const byKey = new Map<string, { targets: string[]; updatedAt: number }>();
          for (const row of env) {
            const entry = byKey.get(row.key) ?? { targets: [], updatedAt: 0 };
            entry.targets.push(row.target);
            entry.updatedAt = Math.max(entry.updatedAt, row.updatedAt);
            byKey.set(row.key, entry);
          }
          return byKey.size === 0 ? (
            <p className="muted">No environment variables yet.</p>
          ) : (
            <ul className="rows">
              {[...byKey].map(([name, entry]) => (
                <li key={name} className="row">
                  <div className="row-main">
                    <code className="strong">{name}</code>
                    <span className="muted small">
                      {ENV_TARGETS.filter((t) => entry.targets.includes(t)).join(", ")} · Updated {ago(entry.updatedAt)}
                    </span>
                  </div>
                  <div className="row-meta" />
                  <div className="row-actions">
                    <button type="button" className="button small danger" onClick={() => remove(name)}>
                      Remove
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          );
        }}
      </Loaded>
    </section>
  );
}

function DeploymentList({
  deployments,
  onPromote,
  onRemove,
}: {
  deployments: Deployment[];
  onPromote?: (d: Deployment) => void;
  onRemove?: (d: Deployment) => void;
}) {
  if (deployments.length === 0) return <p className="muted pad">No deployments yet.</p>;
  return (
    <ul className="rows">
      {deployments.map((d) => (
        <li key={d.id} className="row">
          <div className="row-main">
            <a href={d.url} target="_blank" rel="noreferrer" className="mono strong">
              {d.id}
            </a>
            <span className="muted small">
              {d.target === "production" ? "Production" : "Preview"}
              {d.current && <span className="badge">Current</span>}
            </span>
          </div>
          <div className="row-status">
            <StatusDot status={d.status} />
            <span className="muted small" title={fullDate(d.createdAt)}>
              {ago(d.createdAt)}
            </span>
          </div>
          <div className="row-meta muted small">
            {d.git && (
              <>
                <a href={`https://github.com/${d.git.repo}/commit/${d.git.sha}`} target="_blank" rel="noreferrer">
                  <span className="mono">{d.git.ref}</span> · <span className="mono">{d.git.sha.slice(0, 7)}</span>
                </a>
                {" · "}
              </>
            )}
            {d.fileCount} files · {bytes(d.totalSize)}
          </div>
          <div className="row-actions">
            <a className="button small" href={d.url} target="_blank" rel="noreferrer">
              Visit
            </a>
            {onPromote && d.status === "ready" && !d.current && (
              <button type="button" className="button small" onClick={() => onPromote(d)}>
                Promote to Production
              </button>
            )}
            {onRemove && !d.current && (
              <button type="button" className="button small danger" onClick={() => onRemove(d)}>
                Remove
              </button>
            )}
          </div>
        </li>
      ))}
    </ul>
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
      <div className="page-head">
        <h1>Tokens</h1>
      </div>
      <section className="card settings">
        <h2>Create Token</h2>
        <p className="muted">
          Tokens let the CLI and CI deploy to this team. A token is shown once, when it is created.
        </p>
        <form className="inline" onSubmit={create}>
          <input
            aria-label="Token name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Token name, e.g. laptop or github-actions"
            maxLength={80}
            required
          />
          <button className="button primary" type="submit">
            Create
          </button>
        </form>
        {error && <p className="error">{error}</p>}
        {created && (
          <div className="created">
            <p>Copy this token now. It will not be shown again.</p>
            <pre>{created}</pre>
            <button type="button" className="button small" onClick={() => navigator.clipboard.writeText(created)}>
              Copy
            </button>{" "}
            <button type="button" className="button small" onClick={() => setCreated(null)}>
              Done
            </button>
          </div>
        )}
      </section>
      <Loaded load={load}>
        {({ tokens }) =>
          tokens.length === 0 ? (
            <p className="muted pad">No tokens yet.</p>
          ) : (
            <ul className="rows">
              {tokens.map((t) => (
                <li key={t.id} className="row">
                  <div className="row-main">
                    <span className="strong">{t.name}</span>
                    <span className="muted small">Created {ago(t.createdAt)}</span>
                  </div>
                  <div className="row-meta muted small">
                    {t.lastUsedAt ? `Last used ${ago(t.lastUsedAt)}` : "Never used"}
                  </div>
                  <div className="row-actions">
                    <button type="button" className="button small danger" onClick={() => revoke(t)}>
                      Revoke
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )
        }
      </Loaded>
    </>
  );
}
