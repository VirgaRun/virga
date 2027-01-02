import {
  fillDestination,
  isExternalDestination,
  matchRule,
  type RoutingRules,
  type RuleRequest,
  splitExternalDestination,
} from "@virga/config";
import {
  accessCookieValue,
  type HostProtection,
  hasAccess,
  PROTECTION_COOKIE,
  PROTECTION_COOKIE_DAYS,
  PROTECTION_PATH,
  verifyPassword,
} from "@virga/db/protection";
import { blobKey, type HostRecord, hostKey, manifestKey, type StoredManifest, unpackDeployment } from "@virga/db/store";
import { contentTypeFor } from "./content-type";

// The router asks for very little from its storage, and says so here rather
// than naming Cloudflare's types: KV and R2 fit these, and so does the local
// server behind `virga dev`, which runs this same code over a directory.

/** hostname -> deployment, and deployment -> file manifest. */
export interface RouteStore {
  get(key: string, options: { type: "json"; cacheTtl?: number }): Promise<unknown>;
}

/** Deployment files, content-addressed per team. */
export interface FileStore {
  get(key: string): Promise<{ body: ReadableStream } | null>;
}

export interface RouterEnv {
  ROUTES: RouteStore;
  BUCKET: FileStore;
  /** The dashboard's hostname, which a site's rewrite may never be pointed at. */
  CONTROL_HOST?: string;
}

/** Marks a request the router has already proxied once, to stop loops. */
const PROXY_MARK = "x-virga-proxied";

/**
 * Serve one request for a deployment hostname. This is the hot path for every
 * visitor of every hosted site, so it does exactly two KV reads (both cached
 * at the edge) and at most one R2 read. Routing rules travel inside the
 * manifest, so applying them costs no extra read.
 *
 * The one exception is a rewrite to another site: that request is passed on
 * to the site the deployment's own configuration names, and its answer is
 * passed back. Only such a rewrite accepts methods other than GET and HEAD.
 */
export async function handleDeploymentRequest(request: Request, env: RouterEnv, hostname: string): Promise<Response> {
  const host = (await env.ROUTES.get(hostKey(hostname), { type: "json", cacheTtl: 60 })) as HostRecord | null;
  if (!host) return text("Deployment not found", 404);
  if (!host.protect) return serve(request, env, hostname, host);

  // A protected hostname answers nothing but the password form until the
  // visitor has given the password. Nothing of the site is read before that.
  const refused = await passwordGate(request, hostname, host.protect);
  if (refused) return refused;
  const response = await serve(request, env, hostname, host);
  // What a signed-in visitor gets must not be kept by anything shared.
  const headers = new Headers(response.headers);
  const caching = headers.get("cache-control");
  if (caching) headers.set("cache-control", caching.replace(/\bpublic\b/gi, "private"));
  headers.set("x-robots-tag", "noindex");
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}

async function serve(request: Request, env: RouterEnv, hostname: string, host: HostRecord): Promise<Response> {
  const readOnly = request.method === "GET" || request.method === "HEAD";
  const notAllowed = () => new Response("Method not allowed", { status: 405, headers: { allow: "GET, HEAD" } });

  // Manifests are immutable once a deployment is ready, so cache them longer.
  const stored = await env.ROUTES.get(manifestKey(host.deploymentId), { type: "json", cacheTtl: 3600 });
  if (!stored) return text("Deployment not found", 404);
  const { files: manifest, routing } = unpackDeployment(stored);
  // Files are only ever read. Anything else is for a rewrite to another site.
  if (!readOnly && !routing?.rewrites.some((rule) => isExternalDestination(rule.to))) return notAllowed();

  const url = new URL(request.url);
  let pathname: string;
  try {
    pathname = decodeURIComponent(url.pathname);
  } catch {
    return text("Bad request", 400);
  }

  // Rules are matched against the path as the browser sent it, so a captured
  // value goes into a destination still encoded.
  const rawPath = url.pathname;
  const redirect = (location: string, status = 308) => {
    // Keep the visitor's query string unless the destination has its own.
    const target = location.includes("?") ? location : location + url.search;
    return new Response(null, { status, headers: { location: target } });
  };

  const ruleRequest: RuleRequest = {
    path: rawPath,
    host: hostname,
    header: (name) => request.headers.get(name),
    query: (name) => url.searchParams.get(name),
    cookie: (name) => readCookie(request.headers.get("cookie"), name),
  };

  if (routing) {
    for (const rule of routing.redirects) {
      const params = matchRule(rule, ruleRequest);
      if (params) return redirect(fillDestination(rule.to, params), rule.status);
    }
    const canonical = canonicalPath(rawPath, routing);
    if (canonical !== rawPath) return redirect(canonical);
  }

  let match = readOnly ? resolve(manifest, pathname, routing) : null;
  if (match?.redirect) return redirect(rawPath + "/");

  // Rewrites apply only when no file matches, as on Vercel, so a catch-all
  // rewrite for a single-page app does not swallow its own assets.
  if (!match?.path && routing) {
    for (const rule of routing.rewrites) {
      const params = matchRule(rule, ruleRequest);
      if (!params) continue;
      if (isExternalDestination(rule.to)) {
        const proxied = await proxy(request, rule.to, params, url, hostname, env);
        return decorate(proxied, routing, ruleRequest, host.production);
      }
      if (!readOnly) return notAllowed();
      const destination = fillDestination(rule.to, params).split(/[?#]/)[0] as string;
      let decoded: string;
      try {
        decoded = decodeURIComponent(destination);
      } catch {
        return text("Bad request", 400);
      }
      match = resolve(manifest, decoded, routing);
      if (match?.redirect) match = { path: decoded + "/index.html" };
      break;
    }
  }

  if (!readOnly) return notAllowed();

  let status = 200;
  let file = match?.path;
  if (!file) {
    if (!manifest["/404.html"]) return text("Not found", 404);
    file = "/404.html";
    status = 404;
  }

  const [sha256] = manifest[file]!;
  const etag = `"${sha256}"`;
  const headers = new Headers({
    "content-type": contentTypeFor(file),
    etag,
    // Always revalidate; the ETag is the content hash, so unchanged files
    // cost a 304 and a new deployment is visible immediately.
    "cache-control": "public, max-age=0, must-revalidate",
    "x-content-type-options": "nosniff",
  });
  if (routing) {
    for (const rule of routing.headers) {
      if (!matchRule(rule, ruleRequest)) continue;
      for (const [name, value] of rule.headers) headers.set(name, value);
    }
    // The ETag is the content hash; a site's own rules must not replace it.
    headers.set("etag", etag);
  }
  if (!host.production) headers.set("x-robots-tag", "noindex");

  if (status === 200 && request.headers.get("if-none-match") === etag) {
    return new Response(null, { status: 304, headers });
  }

  if (request.method === "HEAD") {
    headers.set("content-length", String(manifest[file]![1]));
    return new Response(null, { status, headers });
  }

  const object = await env.BUCKET.get(blobKey(host.teamId, sha256));
  if (!object) return text("Deployment file is missing from storage", 500);
  return new Response(object.body, { status, headers });
}

/**
 * Pass a request on to the site a rewrite names, and hand back its answer.
 * The site comes only from the deployment's configuration; what the visitor
 * sent can fill in the path and query, never the site.
 */
async function proxy(
  request: Request,
  to: string,
  params: Record<string, string>,
  url: URL,
  hostname: string,
  env: RouterEnv,
): Promise<Response> {
  if (request.headers.has(PROXY_MARK)) return text("This address is rewritten in a loop", 508);

  const { origin, rest } = splitExternalDestination(to);
  let target: URL;
  try {
    target = new URL(origin + fillDestination(rest, params));
  } catch {
    return text("Bad request", 400);
  }
  // Belt and braces: the checks at deploy time already guarantee this.
  if (target.origin !== new URL(origin).origin) return text("Bad gateway", 502);
  const targetHost = target.hostname.toLowerCase();
  if (targetHost === hostname || targetHost === env.CONTROL_HOST?.trim().toLowerCase()) {
    return text("This address is rewritten to a site it may not be sent to", 502);
  }
  // The visitor's query string goes along, unless the destination sets the same name.
  for (const [name, value] of url.searchParams) {
    if (!target.searchParams.has(name)) target.searchParams.append(name, value);
  }

  const headers = new Headers(request.headers);
  headers.delete("host");
  // The proof that a visitor knows the site's password is ours, not the other site's.
  const cookies = (headers.get("cookie") ?? "")
    .split(";")
    .filter((part) => part.split("=")[0]?.trim() !== PROTECTION_COOKIE)
    .join(";")
    .trim();
  if (cookies) headers.set("cookie", cookies);
  else headers.delete("cookie");
  headers.set(PROXY_MARK, "1");
  headers.set("x-forwarded-host", hostname);
  headers.set("x-forwarded-proto", url.protocol.replace(":", ""));

  const hasBody = request.method !== "GET" && request.method !== "HEAD" && request.body !== null;
  try {
    return await fetch(target, {
      method: request.method,
      headers,
      body: hasBody ? request.body : undefined,
      // A redirect from the other site is the visitor's to follow, not ours.
      redirect: "manual",
      ...(hasBody ? { duplex: "half" } : {}),
    } as RequestInit);
  } catch {
    return text("The site this address is rewritten to could not be reached", 502);
  }
}

/** Add the deployment's own header rules, and the preview marker, to a proxied answer. */
function decorate(response: Response, routing: RoutingRules, ruleRequest: RuleRequest, production: boolean): Response {
  const headers = new Headers(response.headers);
  for (const rule of routing.headers) {
    if (!matchRule(rule, ruleRequest)) continue;
    for (const [name, value] of rule.headers) headers.set(name, value);
  }
  if (!production) headers.set("x-robots-tag", "noindex");
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}

/**
 * The address a page should have under `cleanUrls` and `trailingSlash`, which
 * mean what they do on Vercel. Returns the path unchanged when it is already
 * right; the caller redirects otherwise.
 */
function canonicalPath(path: string, routing: RoutingRules): string {
  let result = path;
  if (routing.cleanUrls) {
    if (result.endsWith("/index.html")) result = result.slice(0, -"index.html".length);
    else if (result.endsWith(".html")) result = result.slice(0, -".html".length);
  }
  if (result === "/") return result;
  if (routing.trailingSlash === false && result.endsWith("/")) return result.replace(/\/+$/, "") || "/";
  // Only pages get a slash added: a path with a file extension is left alone.
  if (routing.trailingSlash === true && !result.endsWith("/") && !/\.[^/]+$/.test(result)) return result + "/";
  return result;
}

/** Map a URL path to a manifest entry: exact file, `.html`, or directory index. */
function resolve(
  manifest: StoredManifest,
  pathname: string,
  routing: RoutingRules | null = null,
): { path?: string; redirect?: boolean } | null {
  if (pathname.endsWith("/")) {
    const index = pathname + "index.html";
    if (manifest[index]) return { path: index };
    // With trailingSlash on, "/about/" is the address of about.html.
    const page = pathname.slice(0, -1) + ".html";
    if (routing?.trailingSlash === true && pathname !== "/" && manifest[page]) return { path: page };
    return null;
  }
  if (manifest[pathname]) return { path: pathname };
  if (manifest[pathname + ".html"]) return { path: pathname + ".html" };
  if (manifest[pathname + "/index.html"]) {
    // With trailingSlash off, a directory is served at its slashless address.
    if (routing?.trailingSlash === false) return { path: pathname + "/index.html" };
    // Otherwise redirect to add the slash, so relative links in the page resolve.
    return { redirect: true };
  }
  return null;
}

/** The value of one cookie from a Cookie header, or null. */
/**
 * Let a visitor through who holds the access cookie; otherwise check a
 * submitted password, or answer with the form. Returns null to let through.
 */
async function passwordGate(request: Request, hostname: string, protect: HostProtection): Promise<Response | null> {
  const url = new URL(request.url);
  const submitting = request.method === "POST" && url.pathname === PROTECTION_PATH;
  if (!submitting) {
    if (await hasAccess(readCookie(request.headers.get("cookie"), PROTECTION_COOKIE), protect, hostname)) return null;
    return passwordPage(hostname, url.pathname + url.search, false);
  }

  let password = "";
  let next = "/";
  try {
    const form = await request.formData();
    password = String(form.get("password") ?? "");
    next = String(form.get("next") ?? "/");
  } catch {
    return passwordPage(hostname, "/", true);
  }
  // Only ever back to a path on this site.
  if (!/^\/(?![/\\])/.test(next) || next.startsWith(PROTECTION_PATH)) next = "/";
  if (!(await verifyPassword(password, protect))) return passwordPage(hostname, next, true);

  const cookie = [
    `${PROTECTION_COOKIE}=${await accessCookieValue(protect, hostname)}`,
    "Path=/",
    `Max-Age=${PROTECTION_COOKIE_DAYS * 24 * 60 * 60}`,
    "HttpOnly",
    "SameSite=Lax",
    ...(url.protocol === "https:" ? ["Secure"] : []),
  ].join("; ");
  return new Response(null, {
    status: 303,
    headers: { location: next, "set-cookie": cookie, "cache-control": "no-store" },
  });
}

const escapeHtml = (value: string) => value.replace(/[&<>"']/g, (ch) => `&#${ch.charCodeAt(0)};`);

function passwordPage(hostname: string, next: string, wrong: boolean): Response {
  const body = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>Password required</title>
<style>
  :root { color-scheme: light dark; }
  body { margin: 0; min-height: 100vh; display: grid; place-items: center; font: 15px/1.5 system-ui, sans-serif; background: Canvas; color: CanvasText; }
  form { width: min(22rem, calc(100vw - 3rem)); }
  h1 { font-size: 1.25rem; margin: 0 0 .25rem; }
  p { margin: 0 0 1.25rem; opacity: .7; overflow-wrap: anywhere; }
  label { display: block; font-weight: 600; margin-bottom: .375rem; }
  input, button { box-sizing: border-box; width: 100%; font: inherit; padding: .625rem .75rem; border-radius: .5rem; }
  input { border: 1px solid color-mix(in srgb, CanvasText 30%, transparent); background: Canvas; color: CanvasText; }
  button { margin-top: .75rem; border: 0; background: CanvasText; color: Canvas; font-weight: 600; cursor: pointer; }
  .error { color: #d92d20; opacity: 1; margin: .5rem 0 0; }
</style>
</head>
<body>
<form method="post" action="${PROTECTION_PATH}">
  <h1>Password required</h1>
  <p>${escapeHtml(hostname)} is protected.</p>
  <label for="password">Password</label>
  <input id="password" name="password" type="password" autocomplete="current-password" required autofocus${wrong ? ' aria-invalid="true" aria-describedby="error"' : ""}>
  ${wrong ? '<p class="error" id="error" role="alert">That password is not right.</p>' : ""}
  <input type="hidden" name="next" value="${escapeHtml(next)}">
  <button type="submit">Continue</button>
</form>
</body>
</html>`;
  return new Response(body, {
    status: 401,
    headers: {
      "content-type": "text/html; charset=utf-8",
      "cache-control": "no-store",
      "x-robots-tag": "noindex",
      "x-frame-options": "DENY",
      "content-security-policy": "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'",
    },
  });
}

function readCookie(header: string | null, name: string): string | null {
  if (!header) return null;
  for (const part of header.split(";")) {
    const equals = part.indexOf("=");
    if (equals === -1) continue;
    if (part.slice(0, equals).trim() === name) return part.slice(equals + 1).trim();
  }
  return null;
}

function text(body: string, status: number): Response {
  return new Response(body, { status, headers: { "content-type": "text/plain; charset=utf-8" } });
}
