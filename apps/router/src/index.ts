import { fillDestination, matchRule, type RoutingRules, type RuleRequest } from "@virga/config";
import { blobKey, type HostRecord, hostKey, manifestKey, type StoredManifest, unpackDeployment } from "@virga/db";
import { contentTypeFor } from "./content-type";

export interface RouterEnv {
  /** hostname -> deployment, and deployment -> file manifest. */
  ROUTES: KVNamespace;
  /** Deployment files, content-addressed per team. */
  BUCKET: R2Bucket;
}

/**
 * Serve one request for a deployment hostname. This is the hot path for every
 * visitor of every hosted site, so it does exactly two KV reads (both cached
 * at the edge) and at most one R2 read. Routing rules travel inside the
 * manifest, so applying them costs no extra read.
 */
export async function handleDeploymentRequest(request: Request, env: RouterEnv, hostname: string): Promise<Response> {
  if (request.method !== "GET" && request.method !== "HEAD") {
    return new Response("Method not allowed", { status: 405, headers: { allow: "GET, HEAD" } });
  }

  const host = await env.ROUTES.get<HostRecord>(hostKey(hostname), { type: "json", cacheTtl: 60 });
  if (!host) return text("Deployment not found", 404);

  // Manifests are immutable once a deployment is ready, so cache them longer.
  const stored = await env.ROUTES.get(manifestKey(host.deploymentId), { type: "json", cacheTtl: 3600 });
  if (!stored) return text("Deployment not found", 404);
  const { files: manifest, routing } = unpackDeployment(stored);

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

  let match = resolve(manifest, pathname, routing);
  if (match?.redirect) return redirect(rawPath + "/");

  // Rewrites apply only when no file matches, as on Vercel, so a catch-all
  // rewrite for a single-page app does not swallow its own assets.
  if (!match?.path && routing) {
    for (const rule of routing.rewrites) {
      const params = matchRule(rule, ruleRequest);
      if (!params) continue;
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
