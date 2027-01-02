import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { createDevHandler, startDevServer } from "./dev";

describe("virga dev", () => {
  let root: string;
  let routing: Record<string, unknown> | undefined;
  const warnings: string[] = [];
  let handle: (request: Request) => Promise<Response>;
  const get = (path: string, init?: RequestInit) => handle(new Request(`http://localhost:3000${path}`, init));

  beforeAll(async () => {
    root = await mkdtemp(join(tmpdir(), "virga-dev-"));
    await mkdir(join(root, "assets"));
    await mkdir(join(root, "node_modules", "pkg"), { recursive: true });
    await writeFile(join(root, "index.html"), "<h1>home</h1>");
    await writeFile(join(root, "about.html"), "<h1>about</h1>");
    await writeFile(join(root, "404.html"), "<h1>not here</h1>");
    await writeFile(join(root, "assets", "app.js"), "console.log(1)");
    await writeFile(join(root, ".env"), "SECRET=1");
    await writeFile(join(root, "node_modules", "pkg", "index.js"), "x");
    handle = createDevHandler({ directory: root, routing: async () => routing, warn: (m) => warnings.push(m) });
  });
  afterAll(() => rm(root, { recursive: true, force: true }));
  // The directory is read again only after a moment; step past it.
  const settle = () => new Promise((done) => setTimeout(done, 600));

  it("serves files as a deployment would, without letting the browser keep them", async () => {
    const home = await get("/");
    expect(home.status).toBe(200);
    expect(await home.text()).toBe("<h1>home</h1>");
    expect(home.headers.get("content-type")).toContain("text/html");
    expect(home.headers.get("cache-control")).toBe("no-store");
    expect(home.headers.has("etag")).toBe(false);
    expect(await (await get("/assets/app.js")).text()).toBe("console.log(1)");
    const missing = await get("/nope");
    expect(missing.status).toBe(404);
    expect(await missing.text()).toBe("<h1>not here</h1>");
  });

  it("never serves what a deploy would not upload", async () => {
    expect((await get("/.env")).status).toBe(404);
    expect((await get("/node_modules/pkg/index.js")).status).toBe(404);
  });

  it("applies the routing rules, and picks up edits to them and to files", async () => {
    expect((await get("/old")).status).toBe(404);
    routing = {
      cleanUrls: true,
      redirects: [{ source: "/old", destination: "/about" }],
      rewrites: [{ source: "/app/(.*)", destination: "/index.html" }],
      headers: [{ source: "/assets/(.*)", headers: [{ key: "X-Dev", value: "yes" }] }],
    };
    await writeFile(join(root, "new.html"), "<h1>new</h1>");
    await settle();
    const redirect = await get("/old");
    expect(redirect.status).toBe(308);
    expect(redirect.headers.get("location")).toBe("/about");
    expect((await get("/about.html")).status).toBe(308);
    expect(await (await get("/about")).text()).toBe("<h1>about</h1>");
    expect(await (await get("/app/deep/link")).text()).toBe("<h1>home</h1>");
    expect((await get("/assets/app.js")).headers.get("x-dev")).toBe("yes");
    expect(await (await get("/new")).text()).toBe("<h1>new</h1>");
  });

  it("keeps serving, with a note, when the rules are broken", async () => {
    routing = { redirects: [{ source: "no-slash", destination: "/" }] };
    await settle();
    expect((await get("/")).status).toBe(200);
    expect(warnings.some((w) => w.startsWith("Routing rules ignored"))).toBe(true);
    const count = warnings.length;
    await settle();
    await get("/");
    expect(warnings.length).toBe(count); // said once, not on every request
  });

  it("proxies a rewrite to another site, with any method", async () => {
    routing = { rewrites: [{ source: "/api/:path*", destination: "https://backend.example/v1/:path*" }] };
    await settle();
    const seen: Request[] = [];
    vi.stubGlobal("fetch", async (input: string | URL | Request, init?: RequestInit) => {
      seen.push(new Request(input, init));
      return new Response('{"ok":true}', { headers: { "content-type": "application/json" } });
    });
    try {
      const res = await get("/api/users?x=1", { method: "POST", body: "{}" });
      expect(await res.text()).toBe('{"ok":true}');
      expect(seen[0]?.url).toBe("https://backend.example/v1/users?x=1");
      expect(seen[0]?.method).toBe("POST");
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("listens on this machine only and answers over HTTP", async () => {
    routing = undefined;
    await settle();
    const requests: string[] = [];
    const server = await startDevServer({
      directory: root,
      port: 0,
      routing: async () => undefined,
      onRequest: (method, path, status) => requests.push(`${status} ${method} ${path}`),
    });
    try {
      const address = server.address() as AddressInfo;
      expect(address.address).toBe("127.0.0.1");
      const res = await fetch(`http://127.0.0.1:${address.port}/about.html`);
      expect(res.status).toBe(200);
      expect(await res.text()).toBe("<h1>about</h1>");
      expect((await fetch(`http://127.0.0.1:${address.port}/nope`)).status).toBe(404);
      expect(requests).toEqual(["200 GET /about.html", "404 GET /nope"]);
    } finally {
      await new Promise((done) => server.close(done));
    }
  });
});
