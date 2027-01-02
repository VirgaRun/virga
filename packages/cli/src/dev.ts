import { createReadStream } from "node:fs";
import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import { Readable } from "node:stream";
import { parseRouting } from "@virga/config";
import { blobKey, type HostRecord, hostKey, manifestKey, packDeployment, type StoredManifest } from "@virga/db/store";
import { handleDeploymentRequest, type RouterEnv } from "@virga/router";
import { collectFiles } from "./files";

// `virga dev` serves a directory the way a deployment of it would be served.
// It does that by running the router itself, the code that answers every
// request in production, over the files on disk. Redirects, rewrites (also to
// another site), headers, clean URLs and the 404 page therefore behave here
// exactly as they will after `virga deploy`.

const HOSTNAME = "localhost";
const TEAM = "local";
const DEPLOYMENT = "local";
/** How long a reading of the directory is reused. Long enough for one page load. */
const FRESH_MS = 500;

export interface DevSource {
  /** The directory to serve. */
  directory: string;
  /** The routing keys of virga.json or vercel.json, read again on each refresh. */
  routing: () => Promise<Record<string, unknown> | undefined>;
  /** Told about problems that should not stop the server, once each. */
  warn?: (message: string) => void;
}

/** Answers a request as the deployment of `source.directory` would. */
export function createDevHandler(source: DevSource): (request: Request) => Promise<Response> {
  let loaded: { at: number; manifest: string; paths: Map<string, string> } | undefined;
  const warned = new Set<string>();
  const warn = (message: string) => {
    if (warned.has(message)) return;
    warned.add(message);
    source.warn?.(message);
  };

  async function load() {
    if (loaded && Date.now() - loaded.at < FRESH_MS) return loaded;
    const files = await collectFiles(source.directory);
    const manifest: StoredManifest = {};
    const paths = new Map<string, string>();
    for (const file of files) {
      manifest[file.path] = [file.sha256, file.size];
      paths.set(blobKey(TEAM, file.sha256), file.absolutePath);
    }
    let routing = null;
    try {
      const parsed = parseRouting((await source.routing()) ?? {});
      if ("error" in parsed) warn(`Routing rules ignored: ${parsed.error}`);
      else {
        routing = parsed.routing;
        for (const warning of parsed.warnings) warn(warning);
      }
    } catch (e) {
      warn(`Routing rules ignored: ${(e as Error).message}`);
    }
    loaded = { at: Date.now(), manifest: packDeployment({ files: manifest, routing }), paths };
    return loaded;
  }

  const host: HostRecord = { deploymentId: DEPLOYMENT, teamId: TEAM, production: true };
  return async (request) => {
    const current = await load();
    const env: RouterEnv = {
      ROUTES: {
        get: async (key) =>
          key === hostKey(HOSTNAME) ? host : key === manifestKey(DEPLOYMENT) ? JSON.parse(current.manifest) : null,
      },
      BUCKET: {
        get: async (key) => {
          const path = current.paths.get(key);
          return path ? { body: Readable.toWeb(createReadStream(path)) as ReadableStream } : null;
        },
      },
    };
    const response = await handleDeploymentRequest(request, env, HOSTNAME);
    // Nothing should be kept by the browser while the files are being worked on.
    const headers = new Headers(response.headers);
    headers.set("cache-control", "no-store");
    headers.delete("etag");
    return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
  };
}

function toRequest(req: IncomingMessage, port: number): Request {
  const headers = new Headers();
  for (const [name, value] of Object.entries(req.headers)) {
    if (value === undefined || name.startsWith(":")) continue;
    for (const item of Array.isArray(value) ? value : [value]) headers.append(name, item);
  }
  // The browser must not be answered "not modified" for a file that changed.
  headers.delete("if-none-match");
  const hasBody = req.method !== "GET" && req.method !== "HEAD";
  return new Request(`http://${HOSTNAME}:${port}${req.url ?? "/"}`, {
    method: req.method,
    headers,
    body: hasBody ? (Readable.toWeb(req) as ReadableStream) : undefined,
    ...(hasBody ? { duplex: "half" } : {}),
  } as RequestInit);
}

async function send(response: Response, res: ServerResponse): Promise<void> {
  const headers: Record<string, string | string[]> = {};
  response.headers.forEach((value, name) => {
    if (name !== "set-cookie") headers[name] = value;
  });
  const cookies = response.headers.getSetCookie();
  if (cookies.length > 0) headers["set-cookie"] = cookies;
  res.writeHead(response.status, headers);
  if (!response.body) {
    res.end();
    return;
  }
  Readable.fromWeb(response.body as Parameters<typeof Readable.fromWeb>[0]).pipe(res);
}

export interface DevOptions extends DevSource {
  port: number;
  /** Called for each request once it is answered. */
  onRequest?: (method: string, path: string, status: number) => void;
}

/** Listen on this machine only. Resolves once the server accepts connections. */
export function startDevServer(options: DevOptions): Promise<Server> {
  const handle = createDevHandler(options);
  const server = createServer((req, res) => {
    handle(toRequest(req, options.port))
      .then((response) => {
        options.onRequest?.(req.method ?? "GET", req.url ?? "/", response.status);
        return send(response, res);
      })
      .catch((e: unknown) => {
        if (!res.headersSent) res.writeHead(500, { "content-type": "text/plain; charset=utf-8" });
        res.end(`virga dev: ${(e as Error).message}\n`);
      });
  });
  return new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(options.port, "127.0.0.1", () => resolve(server));
  });
}
