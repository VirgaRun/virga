import { blobKey, type HostRecord, hostKey, manifestKey, type StoredManifest } from "@virga/db";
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
 * at the edge) and at most one R2 read.
 */
export async function handleDeploymentRequest(request: Request, env: RouterEnv, hostname: string): Promise<Response> {
  if (request.method !== "GET" && request.method !== "HEAD") {
    return new Response("Method not allowed", { status: 405, headers: { allow: "GET, HEAD" } });
  }

  const host = await env.ROUTES.get<HostRecord>(hostKey(hostname), { type: "json", cacheTtl: 60 });
  if (!host) return text("Deployment not found", 404);

  // Manifests are immutable once a deployment is ready, so cache them longer.
  const manifest = await env.ROUTES.get<StoredManifest>(manifestKey(host.deploymentId), {
    type: "json",
    cacheTtl: 3600,
  });
  if (!manifest) return text("Deployment not found", 404);

  const url = new URL(request.url);
  let pathname: string;
  try {
    pathname = decodeURIComponent(url.pathname);
  } catch {
    return text("Bad request", 400);
  }

  const match = resolve(manifest, pathname);
  if (match?.redirect) {
    url.pathname = url.pathname + "/";
    return new Response(null, { status: 308, headers: { location: url.pathname + url.search } });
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

/** Map a URL path to a manifest entry: exact file, `.html`, or directory index. */
function resolve(manifest: StoredManifest, pathname: string): { path?: string; redirect?: boolean } | null {
  if (pathname.endsWith("/")) {
    const index = pathname + "index.html";
    return manifest[index] ? { path: index } : null;
  }
  if (manifest[pathname]) return { path: pathname };
  if (manifest[pathname + ".html"]) return { path: pathname + ".html" };
  // A directory requested without its trailing slash: redirect so that
  // relative links inside the page resolve correctly.
  if (manifest[pathname + "/index.html"]) return { redirect: true };
  return null;
}

function text(body: string, status: number): Response {
  return new Response(body, { status, headers: { "content-type": "text/plain; charset=utf-8" } });
}
