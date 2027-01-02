import { createHash, createHmac, createSign, generateKeyPairSync } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { Client as McpClient } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { collectGarbage } from "@virga/api";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { getPlatformProxy } from "wrangler";
import worker, { type Env, isDeploymentHost } from "../src/index";

// Runs the whole Worker (API + router) against real local D1, KV and R2.

const BOOTSTRAP = "test-bootstrap-token-0123456789";
const DOMAIN = "virga.test";
const CONTROL = "https://control.example";

let env: Env;
let dispose: () => Promise<void>;
const ctx = { waitUntil() {}, passThroughOnException() {} } as unknown as ExecutionContext;

const sha = (s: string) => createHash("sha256").update(s).digest("hex");

function call(url: string, init: RequestInit & { token?: string } = {}) {
  const headers = new Headers(init.headers);
  if (init.token !== "") headers.set("authorization", `Bearer ${init.token ?? BOOTSTRAP}`);
  return worker.fetch(new Request(url, { ...init, headers }), env, ctx);
}

const api = (path: string, init?: RequestInit & { token?: string }) => call(CONTROL + path, init);
const json = (body: unknown): RequestInit => ({
  method: "POST",
  body: JSON.stringify(body),
  headers: { "content-type": "application/json" },
});

const SITE: Record<string, string> = {
  "/index.html": "<h1>home</h1>",
  "/about.html": "<h1>about</h1>",
  "/docs/index.html": "<h1>docs</h1>",
  "/404.html": "<h1>lost</h1>",
  "/assets/app.js": "console.log(1)",
};
const manifest = (site: Record<string, string>) =>
  Object.entries(site).map(([path, body]) => ({ path, sha256: sha(body), size: Buffer.byteLength(body) }));

async function upload(body: string, token?: string) {
  return api(`/v1/blobs/${sha(body)}`, {
    method: "PUT",
    body,
    headers: { "content-length": String(Buffer.byteLength(body)) },
    token,
  });
}

async function deploySite(project: string, target: "preview" | "production", site = SITE) {
  const created = await api("/v1/deployments", json({ project, target, files: manifest(site) }));
  expect(created.status).toBe(201);
  const { deployment, missing } = (await created.json()) as { deployment: { id: string }; missing: string[] };
  for (const body of Object.values(site)) {
    if (missing.includes(sha(body))) expect((await upload(body)).status).toBe(201);
  }
  const done = await api(`/v1/deployments/${deployment.id}/finalize`, { method: "POST" });
  expect(done.status).toBe(200);
  return {
    missing,
    deployment: ((await done.json()) as { deployment: { id: string; url: string; productionUrl: string | null } })
      .deployment,
  };
}

beforeAll(async () => {
  const proxy = await getPlatformProxy<Env>({ configPath: join(__dirname, "../wrangler.jsonc"), persist: false });
  dispose = proxy.dispose;
  env = {
    ...proxy.env,
    DEPLOY_DOMAIN: DOMAIN,
    CONTROL_HOST: new URL(CONTROL).hostname,
    VIRGA_BOOTSTRAP_TOKEN: BOOTSTRAP,
    VIRGA_ENV_KEY: "test-env-key-0123456789-0123456789-xyz",
    ASSETS: { fetch: async () => new Response("dashboard") } as unknown as Fetcher,
  };
  const dir = join(__dirname, "../../../packages/db/migrations");
  for (const file of readdirSync(dir)
    .filter((f) => f.endsWith(".sql"))
    .sort()) {
    for (const statement of readFileSync(join(dir, file), "utf8").split("--> statement-breakpoint")) {
      if (statement.trim()) await env.DB.prepare(statement).run();
    }
  }
});

afterAll(() => dispose?.());

describe("host dispatch", () => {
  it("sends every host but the control host to the router", () => {
    const e = { DEPLOY_DOMAIN: "example.com", CONTROL_HOST: "virga.example.com" };
    expect(isDeploymentHost("site.example.com", e)).toBe(true);
    expect(isDeploymentHost("virga.example.com", e)).toBe(false);
    // Custom domains: anything else that reaches the Worker is a site.
    expect(isDeploymentHost("example.com", e)).toBe(true);
    expect(isDeploymentHost("www.customer.test", e)).toBe(true);
  });

  it("without a control host, sends only deploy-domain hosts to the router", () => {
    const e = { DEPLOY_DOMAIN: "example.com" };
    expect(isDeploymentHost("site.example.com", e)).toBe(true);
    expect(isDeploymentHost("example.com", e)).toBe(false);
    expect(isDeploymentHost("evilexample.com", e)).toBe(false);
    expect(isDeploymentHost("localhost", e)).toBe(false);
    expect(isDeploymentHost("site.example.com", {})).toBe(false);
  });

  it("serves the dashboard on the control host", async () => {
    expect(await (await call(CONTROL + "/")).text()).toBe("dashboard");
  });
});

describe("auth", () => {
  it("refuses requests without a valid token", async () => {
    expect((await api("/v1/projects", { token: "" })).status).toBe(401);
    expect((await api("/v1/projects", { token: "wrong-token-wrong-token" })).status).toBe(401);
    expect((await api("/v1/projects", { token: "vrg_doesnotexist" })).status).toBe(401);
  });

  it("issues API tokens that work and can be revoked", async () => {
    const created = await api("/v1/tokens", json({ name: "ci" }));
    expect(created.status).toBe(201);
    const { token, id } = (await created.json()) as { token: string; id: string };
    expect(token).toMatch(/^vrg_[0-9a-f]{64}$/);
    expect((await api("/v1/me", { token })).status).toBe(200);
    expect((await api(`/v1/tokens/${id}`, { method: "DELETE" })).status).toBe(200);
    expect((await api("/v1/me", { token })).status).toBe(401);
  });
});

describe("routing rules from vercel.json", () => {
  const PAGES: Record<string, string> = {
    "/index.html": "<h1>rules home</h1>",
    "/about.html": "<h1>rules about</h1>",
    "/docs/index.html": "<h1>rules docs</h1>",
    "/assets/app.js": "console.log('rules')",
  };

  async function deployWith(project: string, routing: object, site = PAGES) {
    const created = await api("/v1/deployments", json({ project, target: "preview", files: manifest(site), routing }));
    expect(created.status).toBe(201);
    const body = (await created.json()) as { deployment: { id: string }; missing: string[]; warnings: string[] };
    for (const content of Object.values(site)) {
      if (body.missing.includes(sha(content))) expect((await upload(content)).status).toBe(201);
    }
    const done = await api(`/v1/deployments/${body.deployment.id}/finalize`, { method: "POST" });
    const { deployment } = (await done.json()) as { deployment: { url: string } };
    const get = (path: string, headers?: Record<string, string>) =>
      call(deployment.url + path, { token: "", redirect: "manual", headers });
    return { get, warnings: body.warnings };
  }

  it("applies redirects, keeping the query string", async () => {
    const { get } = await deployWith("rules-redirects", {
      redirects: [
        { source: "/old", destination: "/about" },
        { source: "/blog/:slug", destination: "/news/:slug", permanent: false },
        { source: "/out/:path*", destination: "https://example.com/:path*", statusCode: 301 },
        { source: "/go/(.*)", destination: "/$1" },
      ],
    });
    const old = await get("/old?ref=1");
    expect(old.status).toBe(308);
    expect(old.headers.get("location")).toBe("/about?ref=1");
    const blog = await get("/blog/hello");
    expect(blog.status).toBe(307);
    expect(blog.headers.get("location")).toBe("/news/hello");
    const out = await get("/out/a/b");
    expect(out.status).toBe(301);
    expect(out.headers.get("location")).toBe("https://example.com/a/b");
    // A captured value cannot send the visitor to another site.
    expect((await get("/go//evil.example/x")).headers.get("location")).toBe("/evil.example/x");
    expect((await get("/about")).status).toBe(200);
  });

  it("applies rewrites only when no file matches", async () => {
    const { get } = await deployWith("rules-rewrites", {
      rewrites: [
        { source: "/app/(.*)", destination: "/index.html" },
        { source: "/manual", destination: "/docs" },
      ],
    });
    const deep = await get("/app/settings/profile");
    expect(deep.status).toBe(200);
    expect(await deep.text()).toBe(PAGES["/index.html"]);
    expect(await (await get("/manual")).text()).toBe(PAGES["/docs/index.html"]);
    expect(await (await get("/assets/app.js")).text()).toBe(PAGES["/assets/app.js"]);
    expect((await get("/nothing")).status).toBe(404);
  });

  it("adds headers, but never replaces the ETag", async () => {
    const { get } = await deployWith("rules-headers", {
      headers: [
        { source: "/assets/(.*)", headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }] },
        { source: "/(.*)", headers: [{ key: "X-Frame-Options", value: "DENY" }] },
      ],
    });
    const asset = await get("/assets/app.js");
    expect(asset.headers.get("cache-control")).toBe("public, max-age=31536000, immutable");
    expect(asset.headers.get("x-frame-options")).toBe("DENY");
    expect(asset.headers.get("etag")).toBe(`"${sha(PAGES["/assets/app.js"]!)}"`);
    const home = await get("/");
    expect(home.headers.get("cache-control")).toBe("public, max-age=0, must-revalidate");
    expect(home.headers.get("x-frame-options")).toBe("DENY");
  });

  it("applies cleanUrls and trailingSlash: false", async () => {
    const { get } = await deployWith("rules-clean", { cleanUrls: true, trailingSlash: false });
    const html = await get("/about.html");
    expect(html.status).toBe(308);
    expect(html.headers.get("location")).toBe("/about");
    expect((await get("/docs/index.html")).headers.get("location")).toBe("/docs");
    expect((await get("/docs/")).headers.get("location")).toBe("/docs");
    expect(await (await get("/docs")).text()).toBe(PAGES["/docs/index.html"]);
    expect(await (await get("/about")).text()).toBe(PAGES["/about.html"]);
    expect((await get("/")).status).toBe(200);
  });

  it("applies trailingSlash: true", async () => {
    const { get } = await deployWith("rules-slash", { trailingSlash: true });
    const about = await get("/about");
    expect(about.status).toBe(308);
    expect(about.headers.get("location")).toBe("/about/");
    expect(await (await get("/about/")).text()).toBe(PAGES["/about.html"]);
    expect(await (await get("/docs/")).text()).toBe(PAGES["/docs/index.html"]);
    expect((await get("/assets/app.js")).status).toBe(200);
  });

  it("applies has and missing conditions", async () => {
    const { get } = await deployWith("rules-conditions", {
      redirects: [
        { source: "/", destination: "/about", has: [{ type: "query", key: "go", value: "about" }] },
        { source: "/docs/", destination: "/", missing: [{ type: "cookie", key: "member" }] },
      ],
      headers: [
        { source: "/(.*)", has: [{ type: "header", key: "X-Debug" }], headers: [{ key: "X-Seen", value: "yes" }] },
      ],
    });
    expect((await get("/")).status).toBe(200);
    expect((await get("/?go=home")).status).toBe(200);
    expect((await get("/?go=about")).headers.get("location")).toBe("/about?go=about");
    expect((await get("/docs/")).status).toBe(308);
    const member = await get("/docs/", { cookie: "theme=dark; member=1", "x-debug": "1" });
    expect(member.status).toBe(200);
    expect(member.headers.get("x-seen")).toBe("yes");
    expect((await get("/about")).headers.get("x-seen")).toBeNull();
  });

  it("rejects malformed rules", async () => {
    const bad = await api(
      "/v1/deployments",
      json({
        project: "rules-bad",
        files: manifest(PAGES),
        routing: { redirects: [{ source: "nope", destination: "/" }] },
      }),
    );
    expect(bad.status).toBe(400);
  });

  describe("rewrites to another site", () => {
    const seen: { url: string; method: string; headers: Headers; body: string }[] = [];
    let answer: () => Response | Promise<Response> = () => new Response("ok");

    afterAll(() => vi.unstubAllGlobals());

    const SITE = { ...PAGES, "/api/static.json": '{"from":"file"}' };
    const rules = {
      rewrites: [
        { source: "/api/:path*", destination: "https://backend.example/v1/:path*" },
        { source: "/search", destination: "https://search.example:8443/find?engine=a&q=fixed" },
        { source: "/app/(.*)", destination: "/index.html" },
      ],
      headers: [{ source: "/api/(.*)", headers: [{ key: "X-From-Rule", value: "yes" }] }],
    };
    let site: Awaited<ReturnType<typeof deployWith>>;
    let base = "";
    beforeAll(async () => {
      vi.stubGlobal("fetch", async (input: RequestInfo | URL, init?: RequestInit) => {
        const request = new Request(input, init);
        seen.push({
          url: request.url,
          method: request.method,
          headers: request.headers,
          body: request.body ? await request.text() : "",
        });
        return answer();
      });
      site = await deployWith("rules-proxy", rules, SITE);
      expect(site.warnings).toEqual([]);
      const list = (await (await api("/v1/projects/rules-proxy")).json()) as { deployments: { url: string }[] };
      base = list.deployments[0]?.url ?? "";
    });
    const send = (path: string, init: RequestInit = {}) => {
      seen.length = 0;
      return call(base + path, { token: "", redirect: "manual", ...init });
    };

    it("passes the request on and the answer back", async () => {
      answer = () =>
        new Response('{"id":7}', {
          status: 201,
          headers: { "content-type": "application/json", "set-cookie": "sid=abc; Path=/", "x-upstream": "1" },
        });
      const res = await send("/api/users/7?expand=teams", {
        method: "POST",
        body: '{"name":"Ada"}',
        headers: { "content-type": "application/json", cookie: "theme=dark", authorization: "Bearer visitor" },
      });
      expect(res.status).toBe(201);
      expect(await res.text()).toBe('{"id":7}');
      expect(res.headers.get("set-cookie")).toContain("sid=abc");
      expect(res.headers.get("x-upstream")).toBe("1");
      // The deployment's own header rules and the preview marker still apply.
      expect(res.headers.get("x-from-rule")).toBe("yes");
      expect(res.headers.get("x-robots-tag")).toBe("noindex");

      expect(seen).toHaveLength(1);
      const sent = seen[0];
      expect(sent?.url).toBe("https://backend.example/v1/users/7?expand=teams");
      expect(sent?.method).toBe("POST");
      expect(sent?.body).toBe('{"name":"Ada"}');
      expect(sent?.headers.get("cookie")).toBe("theme=dark");
      expect(sent?.headers.get("authorization")).toBe("Bearer visitor");
      expect(sent?.headers.get("x-forwarded-host")).toBe(new URL(base).hostname);
      expect(sent?.headers.get("x-virga-proxied")).toBe("1");
    });

    it("keeps the destination's own query and port, and adds the visitor's", async () => {
      answer = () => new Response("results");
      expect(await (await send("/search?q=visitor&page=2")).text()).toBe("results");
      expect(seen[0]?.url).toBe("https://search.example:8443/find?engine=a&q=fixed&page=2");
    });

    it("serves a file that exists rather than proxying, and still rewrites within the site", async () => {
      const file = await send("/api/static.json");
      expect(await file.text()).toBe('{"from":"file"}');
      expect(seen).toHaveLength(0);
      expect(await (await send("/app/anything")).text()).toBe(PAGES["/index.html"]);
      expect(seen).toHaveLength(0);
    });

    it("never lets the visitor choose the site", async () => {
      answer = () => new Response("ok");
      for (const path of [
        "/api/%2F%2Fevil.example/x",
        "/api/..%2F..%2F@evil.example",
        "/api/https:%2F%2Fevil.example",
      ]) {
        await send(path);
        expect(seen).toHaveLength(1);
        expect(new URL(seen[0]?.url ?? "").origin).toBe("https://backend.example");
      }
    });

    it("hands a redirect from the other site to the visitor, and reports a site that is down", async () => {
      answer = () => new Response(null, { status: 302, headers: { location: "https://backend.example/login" } });
      const redirected = await send("/api/private");
      expect(redirected.status).toBe(302);
      expect(redirected.headers.get("location")).toBe("https://backend.example/login");

      answer = () => {
        throw new Error("connection refused");
      };
      expect((await send("/api/down")).status).toBe(502);
    });

    it("stops a loop, and refuses other methods where nothing is proxied", async () => {
      answer = () => new Response("ok");
      expect((await send("/api/x", { headers: { "x-virga-proxied": "1" } })).status).toBe(508);
      expect(seen).toHaveLength(0);
      // POST to a page, or to a rewrite within the site, is still refused.
      expect((await send("/about", { method: "POST" })).status).toBe(405);
      expect((await send("/app/x", { method: "DELETE" })).status).toBe(405);
      expect(seen).toHaveLength(0);
      // And a site with no rewrite to another site takes no other methods at all.
      const plain = await deployWith("rules-plain", { cleanUrls: true });
      expect((await plain.get("/about")).status).toBe(200);
      const list = (await (await api("/v1/projects/rules-plain")).json()) as { deployments: { url: string }[] };
      expect((await call(`${list.deployments[0]?.url}/about`, { token: "", method: "POST" })).status).toBe(405);
    });

    it("refuses to be pointed at the dashboard or at itself", async () => {
      const control = await deployWith("rules-proxy-control", {
        rewrites: [{ source: "/me", destination: `${CONTROL}/v1/me` }],
      });
      seen.length = 0;
      expect((await control.get("/me")).status).toBe(502);
      expect(seen).toHaveLength(0);
    });

    it("rejects destinations that are not a plain site name", async () => {
      const attempt = (destination: string) =>
        api(
          "/v1/deployments",
          json({
            project: "rules-proxy-bad",
            files: manifest(PAGES),
            routing: { rewrites: [{ source: "/p/:host/:rest*", destination }] },
          }),
        );
      for (const destination of [
        "https://:host/:rest*",
        "https://api.example.com:rest",
        "https://user:pass@api.example.com/",
        "https://127.0.0.1/",
        "https://[::1]/",
        "https://localhost/",
        "https://db.internal/",
        "https://printer.local/x",
        "https://nodot/",
        "ftp://files.example.com/",
      ]) {
        expect((await attempt(destination)).status, destination).toBe(400);
      }
      expect((await attempt("https://api.example.com/:rest*")).status).toBe(201);
      expect((await attempt("http://api.example.com:8080")).status).toBe(201);
    });
  });
});

describe("custom domains", () => {
  const PAGE_ONE = { "/index.html": "<h1>domains one</h1>" };
  const PAGE_TWO = { "/index.html": "<h1>domains two</h1>" };
  const site = (host: string) => call(`https://${host}/`, { token: "" });
  const add = (project: string, hostname: unknown, token?: string) =>
    api(`/v1/projects/${project}/domains`, { ...json({ hostname }), token });

  it("serves production on an added domain, follows promotion, and stops when removed", async () => {
    const first = await deploySite("domains-a", "production", PAGE_ONE);
    expect((await site("www.customer.test")).status).toBe(404);

    expect((await add("domains-a", "WWW.Customer.test")).status).toBe(201);
    expect((await add("domains-a", "www.customer.test")).status).toBe(201);
    const live = await site("www.customer.test");
    expect(await live.text()).toBe(PAGE_ONE["/index.html"]);
    expect(live.headers.get("x-robots-tag")).toBeNull();

    await deploySite("domains-a", "production", PAGE_TWO);
    expect(await (await site("www.customer.test")).text()).toBe(PAGE_TWO["/index.html"]);

    expect((await api(`/v1/deployments/${first.deployment.id}/promote`, { method: "POST" })).status).toBe(200);
    expect(await (await site("www.customer.test")).text()).toBe(PAGE_ONE["/index.html"]);

    const list = (await (await api("/v1/projects/domains-a/domains")).json()) as { domains: { hostname: string }[] };
    expect(list.domains.map((d) => d.hostname)).toEqual(["www.customer.test"]);

    expect((await api("/v1/projects/domains-a/domains/www.customer.test", { method: "DELETE" })).status).toBe(200);
    expect((await site("www.customer.test")).status).toBe(404);
  });

  it("starts serving a domain added before the first production deployment", async () => {
    await deploySite("domains-early", "preview", { "/index.html": "<h1>domains early preview</h1>" });
    expect((await add("domains-early", "early.customer.test")).status).toBe(201);
    expect((await site("early.customer.test")).status).toBe(404);
    await deploySite("domains-early", "production", { "/index.html": "<h1>domains early live</h1>" });
    expect(await (await site("early.customer.test")).text()).toBe("<h1>domains early live</h1>");
  });

  it("refuses reserved, malformed and taken hostnames", async () => {
    await deploySite("domains-b", "production", { "/index.html": "<h1>domains b</h1>" });
    expect((await add("domains-b", "control.example")).status).toBe(400);
    expect((await add("domains-b", `victim.${DOMAIN}`)).status).toBe(400);
    expect((await add("domains-b", "https://x.test/")).status).toBe(400);
    expect((await add("domains-b", 5)).status).toBe(400);
    expect((await add("domains-b", "taken.customer.test")).status).toBe(201);
    await deploySite("domains-c", "production", { "/index.html": "<h1>domains c</h1>" });
    expect((await add("domains-c", "taken.customer.test")).status).toBe(409);
    expect((await add("no-such-project", "x.customer.test")).status).toBe(404);
    // Still the first project's site.
    expect(await (await site("taken.customer.test")).text()).toBe("<h1>domains b</h1>");
  });
});

describe("removing deployments and projects", () => {
  const site = (url: string) => call(url + "/", { token: "" });

  it("removes a deployment, but not the one production serves", async () => {
    const live = await deploySite("remove-a", "production", { "/index.html": "<h1>remove live</h1>" });
    const preview = await deploySite("remove-a", "preview", { "/index.html": "<h1>remove preview</h1>" });
    expect((await site(preview.deployment.url)).status).toBe(200);

    expect((await api(`/v1/deployments/${live.deployment.id}`, { method: "DELETE" })).status).toBe(409);
    expect((await api(`/v1/deployments/${preview.deployment.id}`, { method: "DELETE" })).status).toBe(200);
    expect((await site(preview.deployment.url)).status).toBe(404);
    expect((await api(`/v1/deployments/${preview.deployment.id}`)).status).toBe(404);
    expect((await api(`/v1/deployments/${preview.deployment.id}`, { method: "DELETE" })).status).toBe(404);
    expect((await site(live.deployment.productionUrl!)).status).toBe(200);
  });

  it("removes a project with every address it had, and frees the name", async () => {
    const live = await deploySite("remove-b", "production", { "/index.html": "<h1>remove b</h1>" });
    await api("/v1/projects/remove-b/domains", json({ hostname: "remove.customer.test" }));
    expect((await site("https://remove.customer.test")).status).toBe(200);

    expect((await api("/v1/projects/remove-b", { method: "DELETE" })).status).toBe(200);
    expect((await site(live.deployment.url)).status).toBe(404);
    expect((await site(live.deployment.productionUrl!)).status).toBe(404);
    expect((await site("https://remove.customer.test")).status).toBe(404);
    expect((await api("/v1/projects/remove-b")).status).toBe(404);
    expect((await api("/v1/projects/remove-b", { method: "DELETE" })).status).toBe(404);

    // The name and the domain can be used again.
    await deploySite("remove-b", "production", { "/index.html": "<h1>remove b again</h1>" });
    expect((await api("/v1/projects/remove-b/domains", json({ hostname: "remove.customer.test" }))).status).toBe(201);
  });
});

describe("deploying from GitHub Actions without a stored token", () => {
  const ISSUER = "https://token.actions.githubusercontent.com";
  const { privateKey, publicKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
  const other = generateKeyPairSync("rsa", { modulusLength: 2048 });
  const jwk = { ...publicKey.export({ format: "jwk" }), kid: "test-key", alg: "RS256", use: "sig" };
  const b64 = (value: object) => Buffer.from(JSON.stringify(value)).toString("base64url");
  const now = () => Math.floor(Date.now() / 1000);

  function identity(claims: object = {}, key = privateKey, header: object = {}) {
    const head = b64({ alg: "RS256", typ: "JWT", kid: "test-key", ...header });
    const body = b64({
      iss: ISSUER,
      aud: CONTROL,
      exp: now() + 300,
      nbf: now() - 10,
      repository: "Acme/Site",
      repository_id: "1001",
      sha: "d".repeat(40),
      ref: "refs/heads/main",
      ...claims,
    });
    const signature = createSign("RSA-SHA256").update(`${head}.${body}`).sign(key).toString("base64url");
    return `${head}.${body}.${signature}`;
  }

  const exchange = (token: string, project = "oidc-site") =>
    api("/v1/auth/github-actions", { ...json({ token, project }), token: "" });

  beforeAll(async () => {
    vi.stubGlobal("fetch", async (input: RequestInfo | URL) => {
      if (String(input) === `${ISSUER}/.well-known/jwks`) return Response.json({ keys: [jwk] });
      throw new Error(`unexpected fetch in test: ${String(input)}`);
    });
    expect((await api("/v1/projects", json({ name: "oidc-site" }))).status).toBe(201);
    expect((await api("/v1/projects", json({ name: "oidc-other" }))).status).toBe(201);
    expect((await api("/v1/projects/oidc-site/repositories", json({ repo: "acme/site" }))).status).toBe(201);
  });
  afterAll(() => vi.unstubAllGlobals());

  it("refuses tokens that are forged, expired, for another server, or from an unconnected repository", async () => {
    expect((await exchange(identity({}, other.privateKey))).status).toBe(401);
    expect((await exchange(identity({ exp: now() - 600 }))).status).toBe(401);
    expect((await exchange(identity({ aud: "https://elsewhere.example" }))).status).toBe(401);
    expect((await exchange(identity({ iss: "https://evil.example" }))).status).toBe(401);
    expect((await exchange(identity({}, privateKey, { alg: "none" }))).status).toBe(401);
    expect((await exchange(identity({}, privateKey, { kid: "unknown" }))).status).toBe(401);
    expect((await exchange("not.a.jwt")).status).toBe(401);
    expect((await exchange(identity({ repository: "mallory/site" }))).status).toBe(403);
    // Same answer whether the project exists or not.
    expect((await exchange(identity(), "oidc-other")).status).toBe(403);
    expect((await exchange(identity(), "no-such-project")).status).toBe(403);
  });

  it("issues a token that deploys to its project and does nothing else", async () => {
    const res = await exchange(identity());
    expect(res.status).toBe(201);
    const { token, expiresAt } = (await res.json()) as { token: string; expiresAt: number };
    expect(expiresAt - Date.now()).toBeLessThanOrEqual(15 * 60 * 1000);

    const page = { "/index.html": "<h1>deployed with an identity token</h1>" };
    const git = { repo: "acme/site", sha: "d".repeat(40), ref: "main" };
    const create = (project: string, extra: object = {}) =>
      api("/v1/deployments", { ...json({ project, target: "production", files: manifest(page), ...extra }), token });

    const created = await create("oidc-site", { git });
    expect(created.status).toBe(201);
    const { deployment } = (await created.json()) as { deployment: { id: string } };
    expect((await upload(page["/index.html"], token)).status).toBe(201);
    const done = await api(`/v1/deployments/${deployment.id}/finalize`, { method: "POST", token });
    expect(done.status).toBe(200);
    const live = ((await done.json()) as { deployment: { productionUrl: string } }).deployment.productionUrl;
    expect(await (await call(live + "/", { token: "" })).text()).toBe(page["/index.html"]);

    // Another project, a new project, or a repository it was not issued to: refused.
    expect((await create("oidc-other")).status).toBe(403);
    expect((await create("oidc-brand-new")).status).toBe(403);
    expect((await api("/v1/projects/oidc-brand-new")).status).toBe(404);
    expect((await create("oidc-site", { git: { ...git, repo: "mallory/site" } })).status).toBe(400);

    // Everything that is not deploying: refused.
    expect((await api("/v1/projects", { token })).status).toBe(403);
    expect((await api("/v1/tokens", { token })).status).toBe(403);
    expect((await api("/v1/tokens", { ...json({ name: "escalate" }), token })).status).toBe(403);
    expect((await api("/v1/projects/oidc-site", { method: "DELETE", token })).status).toBe(403);
    expect(
      (await api("/v1/projects/oidc-site/domains", { ...json({ hostname: "x.customer.test" }), token })).status,
    ).toBe(403);
    expect((await api(`/v1/deployments/${deployment.id}/promote`, { method: "POST", token })).status).toBe(403);
    expect((await api("/v1/projects/oidc-other", { token })).status).toBe(404);
    expect((await api("/v1/projects/oidc-site", { token })).status).toBe(200);

    // Not shown among the team's own tokens.
    const listed = (await (await api("/v1/tokens")).json()) as { tokens: { name: string }[] };
    expect(listed.tokens.some((t) => t.name.startsWith("GitHub Actions"))).toBe(false);
  });

  it("refuses a different repository that has taken over a connected name", async () => {
    // The first deploy above pinned id 1001 to acme/site.
    expect((await exchange(identity({ repository_id: "2002" }))).status).toBe(403);
    expect((await exchange(identity({ repository_id: undefined }))).status).toBe(401);
    expect((await exchange(identity())).status).toBe(201);
    // Connecting again is the deliberate way to accept the new repository.
    expect((await api("/v1/projects/oidc-site/repositories", json({ repo: "acme/site" }))).status).toBe(201);
    expect((await exchange(identity({ repository_id: "2002" }))).status).toBe(201);
    expect((await exchange(identity())).status).toBe(403);
    expect((await api("/v1/projects/oidc-site/repositories", json({ repo: "acme/site" }))).status).toBe(201);
  });

  it("keeps production to one branch when the connection says so", async () => {
    const connect = (productionBranch: unknown) =>
      api("/v1/projects/oidc-site/repositories", json({ repo: "acme/site", productionBranch }));
    expect((await connect("refs/heads/main")).status).toBe(400);
    expect((await connect("bad branch")).status).toBe(400);
    const before = ((await (await exchange(identity())).json()) as { token: string }).token;
    expect((await connect("main")).status).toBe(201);
    // Changing the rule revokes what was issued under the old one.
    expect((await api("/v1/projects/oidc-site", { token: before })).status).toBe(401);

    const page = { "/index.html": "<h1>branch rule</h1>" };
    const create = (token: string, target: string) =>
      api("/v1/deployments", { ...json({ project: "oidc-site", target, files: manifest(page) }), token });
    const tokenFor = async (ref: string) => {
      const res = await exchange(identity({ ref }));
      expect(res.status).toBe(201);
      return (await res.json()) as { token: string; previewOnly: boolean };
    };

    const feature = await tokenFor("refs/heads/feature");
    expect(feature.previewOnly).toBe(true);
    expect((await create(feature.token, "production")).status).toBe(403);
    expect((await create(feature.token, "preview")).status).toBe(201);
    // A pull request, and a tag that shares the branch's name, are not the branch.
    expect((await tokenFor("refs/pull/7/merge")).previewOnly).toBe(true);
    expect((await tokenFor("refs/tags/main")).previewOnly).toBe(true);

    const main = await tokenFor("refs/heads/main");
    expect(main.previewOnly).toBe(false);
    const created = await create(main.token, "production");
    expect(created.status).toBe(201);
    // A preview-only token cannot put someone else's production deployment live.
    const { deployment } = (await created.json()) as { deployment: { id: string } };
    expect((await upload(page["/index.html"], main.token)).status).toBe(201);
    expect(
      (await api(`/v1/deployments/${deployment.id}/finalize`, { method: "POST", token: feature.token })).status,
    ).toBe(403);
    expect((await api(`/v1/deployments/${deployment.id}/finalize`, { method: "POST", token: main.token })).status).toBe(
      200,
    );

    const detail = (await (await api("/v1/projects/oidc-site")).json()) as {
      repositories: { repo: string; productionBranch: string | null }[];
    };
    expect(detail.repositories).toEqual([expect.objectContaining({ repo: "acme/site", productionBranch: "main" })]);
    expect((await connect(null)).status).toBe(201);
  });

  it("stops working when the repository is disconnected, and when it expires", async () => {
    const first = ((await (await exchange(identity())).json()) as { token: string }).token;
    expect((await api("/v1/projects/oidc-site", { token: first })).status).toBe(200);
    expect((await api("/v1/projects/oidc-site/repositories?repo=Acme/Site", { method: "DELETE" })).status).toBe(200);
    expect((await api("/v1/projects/oidc-site", { token: first })).status).toBe(401);
    expect((await exchange(identity())).status).toBe(403);

    expect((await api("/v1/projects/oidc-site/repositories", json({ repo: "acme/site" }))).status).toBe(201);
    const second = ((await (await exchange(identity())).json()) as { token: string }).token;
    vi.useFakeTimers({ now: Date.now() + 16 * 60 * 1000, toFake: ["Date"] });
    try {
      expect((await api("/v1/projects/oidc-site", { token: second })).status).toBe(401);
    } finally {
      vi.useRealTimers();
    }
  });
});

describe("Git metadata on a deployment", () => {
  const git = { repo: "acme/site", sha: "c".repeat(40), ref: "feat/page" };
  const create = (extra: object) =>
    api("/v1/deployments", json({ project: "git-meta", target: "preview", files: manifest(SITE), ...extra }));

  it("is stored and returned, and is null when absent", async () => {
    const withGit = (await (await create({ git })).json()) as { deployment: { id: string; git: unknown } };
    expect(withGit.deployment.git).toEqual(git);
    const read = (await (await api(`/v1/deployments/${withGit.deployment.id}`)).json()) as {
      deployment: { git: unknown };
    };
    expect(read.deployment.git).toEqual(git);
    const without = (await (await create({})).json()) as { deployment: { git: unknown } };
    expect(without.deployment.git).toBeNull();
  });

  it("is rejected when malformed", async () => {
    expect((await create({ git: { ...git, repo: "acme/site/../x" } })).status).toBe(400);
    expect((await create({ git: { ...git, sha: "short" } })).status).toBe(400);
  });
});

describe("GitHub webhook", () => {
  const secret = "test-webhook-secret";
  const sign = (body: string, key = secret) => `sha256=${createHmac("sha256", key).update(body).digest("hex")}`;
  const deliver = (body: string, signature: string | undefined, event = "ping", withSecret = true) =>
    worker.fetch(
      new Request(`${CONTROL}/v1/github/webhook`, {
        method: "POST",
        body,
        headers: { "x-github-event": event, ...(signature ? { "x-hub-signature-256": signature } : {}) },
      }),
      withSecret ? { ...env, GITHUB_WEBHOOK_SECRET: secret } : env,
      ctx,
    );

  it("accepts a correctly signed delivery", async () => {
    const body = JSON.stringify({ zen: "Keep it logically awesome." });
    expect((await deliver(body, sign(body))).status).toBe(200);
    expect((await deliver(body, sign(body), "push")).status).toBe(202);
  });

  it("rejects a missing, malformed or wrong signature", async () => {
    const body = JSON.stringify({ zen: "x" });
    expect((await deliver(body, undefined)).status).toBe(401);
    expect((await deliver(body, "sha256=nothex")).status).toBe(401);
    expect((await deliver(body, sign(body, "another-secret"))).status).toBe(401);
    expect((await deliver(`${body} `, sign(body))).status).toBe(401);
  });

  it("answers 501 when no app is configured", async () => {
    const body = "{}";
    expect((await deliver(body, sign(body), "ping", false)).status).toBe(501);
  });
});

describe("deploying a static site", () => {
  it("serves a preview deployment end to end", async () => {
    const { deployment, missing } = await deploySite("site", "preview");
    expect(missing).toHaveLength(Object.keys(SITE).length);
    expect(deployment.url).toBe(`https://site--${deployment.id}.${DOMAIN}`);
    expect(deployment.productionUrl).toBeNull();

    const home = await call(deployment.url + "/", { token: "" });
    expect(home.status).toBe(200);
    expect(home.headers.get("content-type")).toBe("text/html; charset=utf-8");
    expect(home.headers.get("x-robots-tag")).toBe("noindex");
    expect(await home.text()).toBe(SITE["/index.html"]);

    expect(await (await call(deployment.url + "/about", { token: "" })).text()).toBe(SITE["/about.html"]);
    expect(await (await call(deployment.url + "/docs/", { token: "" })).text()).toBe(SITE["/docs/index.html"]);

    const slashless = await call(deployment.url + "/docs?x=1", { token: "" });
    expect(slashless.status).toBe(308);
    expect(slashless.headers.get("location")).toBe("/docs/?x=1");

    const js = await call(deployment.url + "/assets/app.js", { token: "" });
    expect(js.headers.get("content-type")).toBe("text/javascript; charset=utf-8");

    const cached = await call(deployment.url + "/assets/app.js", {
      token: "",
      headers: { "if-none-match": js.headers.get("etag")! },
    });
    expect(cached.status).toBe(304);

    const lost = await call(deployment.url + "/nope", { token: "" });
    expect(lost.status).toBe(404);
    expect(await lost.text()).toBe(SITE["/404.html"]);

    expect((await call(deployment.url + "/", { method: "POST", token: "" })).status).toBe(405);
    // The production hostname does not exist until a production deploy.
    expect((await call(`https://site.${DOMAIN}/`, { token: "" })).status).toBe(404);
  });

  it("points the production hostname at a production deployment and reuses uploads", async () => {
    const site = { ...SITE, "/index.html": "<h1>v2</h1>" };
    const { deployment, missing } = await deploySite("site", "production", site);
    expect(missing).toEqual([sha("<h1>v2</h1>")]);
    expect(deployment.productionUrl).toBe(`https://site.${DOMAIN}`);

    const prod = await call(`https://site.${DOMAIN}/`, { token: "" });
    expect(await prod.text()).toBe("<h1>v2</h1>");
    expect(prod.headers.get("x-robots-tag")).toBeNull();

    const listed = (await (await api("/v1/projects/site")).json()) as { deployments: unknown[] };
    expect(listed.deployments).toHaveLength(2);
  });

  it("promotes an earlier deployment to production, which is how rollback works", async () => {
    const v3 = await deploySite("site", "production", { ...SITE, "/index.html": "<h1>v3</h1>" });
    expect(await (await call(`https://site.${DOMAIN}/`, { token: "" })).text()).toBe("<h1>v3</h1>");

    const before = (await (await api("/v1/projects/site")).json()) as {
      deployments: { id: string; current: boolean; target: string }[];
    };
    expect(before.deployments.filter((d) => d.current).map((d) => d.id)).toEqual([v3.deployment.id]);
    const preview = before.deployments.find((d) => d.target === "preview")!;

    const promoted = await api(`/v1/deployments/${preview.id}/promote`, { method: "POST" });
    expect(promoted.status).toBe(200);
    const body = (await promoted.json()) as { deployment: { current: boolean; productionUrl: string } };
    expect(body.deployment.current).toBe(true);
    expect(body.deployment.productionUrl).toBe(`https://site.${DOMAIN}`);

    // Production now serves the first deployment's files, without indexing being blocked.
    const prod = await call(`https://site.${DOMAIN}/`, { token: "" });
    expect(await prod.text()).toBe(SITE["/index.html"]);
    expect(prod.headers.get("x-robots-tag")).toBeNull();

    const after = (await (await api("/v1/projects/site")).json()) as {
      deployments: { id: string; current: boolean }[];
    };
    expect(after.deployments.filter((d) => d.current).map((d) => d.id)).toEqual([preview.id]);
  });

  it("refuses to promote a deployment that is not ready", async () => {
    const created = await api(
      "/v1/deployments",
      json({ project: "unready", files: [{ path: "/index.html", sha256: sha("not uploaded"), size: 12 }] }),
    );
    const { deployment } = (await created.json()) as { deployment: { id: string } };
    expect((await api(`/v1/deployments/${deployment.id}/promote`, { method: "POST" })).status).toBe(409);
  });

  it("will not finalize before every file is uploaded", async () => {
    const created = await api(
      "/v1/deployments",
      json({ project: "partial", files: [{ path: "/index.html", sha256: sha("never sent"), size: 10 }] }),
    );
    const { deployment } = (await created.json()) as { deployment: { id: string; url: string } };
    expect((await api(`/v1/deployments/${deployment.id}/finalize`, { method: "POST" })).status).toBe(409);
    expect((await call(deployment.url + "/", { token: "" })).status).toBe(404);
  });

  it("rejects uploads whose bytes do not match the hash", async () => {
    const res = await api(`/v1/blobs/${sha("expected")}`, {
      method: "PUT",
      body: "something else",
      headers: { "content-length": "14" },
    });
    expect(res.status).toBe(400);
  });

  it("rejects bad project names and unsafe paths", async () => {
    const file = { path: "/index.html", sha256: sha("x"), size: 1 };
    expect((await api("/v1/deployments", json({ project: "Bad_Name", files: [file] }))).status).toBe(400);
    expect((await api("/v1/deployments", json({ project: "a--b", files: [file] }))).status).toBe(400);
    expect(
      (await api("/v1/deployments", json({ project: "ok", files: [{ ...file, path: "/../etc/passwd" }] }))).status,
    ).toBe(400);
  });
});

describe("team isolation", () => {
  let otherToken: string;

  beforeAll(async () => {
    // A second team with its own API token, inserted directly.
    otherToken = "vrg_" + "b".repeat(64);
    await env.DB.prepare("INSERT INTO teams (id, slug, name, created_at) VALUES ('team-b', 'b', 'B', 0)").run();
    await env.DB.prepare(
      "INSERT INTO api_tokens (id, team_id, name, token_hash, created_at) VALUES ('tok-b', 'team-b', 'b', ?, 0)",
    )
      .bind(sha(otherToken))
      .run();
  });

  it("does not let another team take a project name or see its deployments", async () => {
    const files = manifest(SITE);
    const taken = await api("/v1/deployments", { ...json({ project: "site", files }), token: otherToken });
    expect(taken.status).toBe(409);
    expect((await api("/v1/projects/site", { token: otherToken })).status).toBe(404);
    expect(
      ((await (await api("/v1/projects", { token: otherToken })).json()) as { projects: unknown[] }).projects,
    ).toEqual([]);
  });

  it("does not let another team promote or read a deployment", async () => {
    const listed = (await (await api("/v1/projects/site")).json()) as { deployments: { id: string }[] };
    const id = listed.deployments[0]!.id;
    expect((await api(`/v1/deployments/${id}/promote`, { method: "POST", token: otherToken })).status).toBe(404);
    expect((await api(`/v1/deployments/${id}`, { token: otherToken })).status).toBe(404);
  });

  it("does not let a team claim a file it never uploaded by knowing its hash", async () => {
    const files = manifest(SITE);
    const created = await api("/v1/deployments", { ...json({ project: "other", files }), token: otherToken });
    expect(created.status).toBe(201);
    const { deployment, missing } = (await created.json()) as { deployment: { id: string }; missing: string[] };
    // Team A uploaded all of these, yet team B must still upload its own copies.
    expect(missing).toHaveLength(files.length);
    const finalize = await api(`/v1/deployments/${deployment.id}/finalize`, { method: "POST", token: otherToken });
    expect(finalize.status).toBe(409);
  });
});

describe("example secrets from the repository", () => {
  const EXAMPLE_TOKEN = "change-me-to-a-long-random-string";
  const EXAMPLE_KEY = "dev-only-env-key-change-me-0123456789abcdef";
  const withEnv = (overrides: Record<string, string>, url: string, init: RequestInit = {}) =>
    worker.fetch(new Request(url, init), { ...env, ...overrides } as typeof env, ctx);
  const bearer = (token: string) => ({ headers: { authorization: `Bearer ${token}` } });

  it("are refused as the owner token on a real hostname, and accepted on the developer's machine", async () => {
    const overrides = { VIRGA_BOOTSTRAP_TOKEN: EXAMPLE_TOKEN };
    expect((await withEnv(overrides, `${CONTROL}/v1/me`, bearer(EXAMPLE_TOKEN))).status).toBe(401);
    const local = { ...overrides, CONTROL_HOST: "localhost" };
    expect((await withEnv(local, "http://localhost:8787/v1/me", bearer(EXAMPLE_TOKEN))).status).toBe(200);
    // A value of the installer's own still works everywhere.
    expect((await api("/v1/me")).status).toBe(200);
  });

  it("are refused as the key for environment variables, and the server says it is not set up", async () => {
    const overrides = { VIRGA_ENV_KEY: EXAMPLE_KEY };
    await deploySite("placeholder-env", "preview");
    const put = await withEnv(overrides, `${CONTROL}/v1/projects/placeholder-env/env`, {
      method: "PUT",
      headers: { authorization: `Bearer ${BOOTSTRAP}`, "content-type": "application/json" },
      body: JSON.stringify({ key: "A", value: "b" }),
    });
    expect(put.status).toBe(501);
    const meta = (await (await withEnv(overrides, `${CONTROL}/v1/meta`)).json()) as Record<string, unknown>;
    expect(meta).toMatchObject({ envVars: false, placeholderSecrets: true });
    const fine = (await (await api("/v1/meta", { token: "" })).json()) as Record<string, unknown>;
    expect(fine).toMatchObject({ envVars: true, placeholderSecrets: false });
    const local = (await (
      await withEnv({ ...overrides, CONTROL_HOST: "localhost" }, "http://localhost:8787/v1/meta")
    ).json()) as Record<string, unknown>;
    expect(local).toMatchObject({ envVars: true, placeholderSecrets: false });
  });
});

describe("password protection", () => {
  const PASSWORD = "correct horse battery";
  const SITE = { "/index.html": "<h1>secret preview</h1>", "/app.js": "console.log('secret')" };
  const protect = (project: string, body: unknown, token?: string) =>
    api(`/v1/projects/${project}/protection`, { ...json(body), method: "PUT", token });
  const visit = (url: string, init: RequestInit = {}) => call(url, { token: "", redirect: "manual", ...init });
  const submit = (origin: string, password: string, next = "/") =>
    visit(`${origin}/_virga/password`, {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ password, next }).toString(),
    });
  const cookieOf = (res: Response) => (res.headers.get("set-cookie") ?? "").split(";")[0] ?? "";
  async function deploy(project: string, target = "preview", site: Record<string, string> = SITE, routing?: object) {
    const created = await api("/v1/deployments", json({ project, target, files: manifest(site), routing }));
    const body = (await created.json()) as { deployment: { id: string }; missing: string[] };
    for (const content of Object.values(site)) {
      if (body.missing.includes(sha(content))) await upload(content);
    }
    const done = await api(`/v1/deployments/${body.deployment.id}/finalize`, { method: "POST" });
    return ((await done.json()) as { deployment: { id: string; url: string; productionUrl: string | null } })
      .deployment;
  }

  it("asks for the password on previews and lets the right one in", async () => {
    const before = await deploy("guarded");
    expect((await visit(`${before.url}/`)).status).toBe(200);

    const set = await protect("guarded", { mode: "previews", password: PASSWORD });
    expect(set.status).toBe(200);
    expect(await set.json()).toMatchObject({ protection: { mode: "previews" }, hostnames: 1 });

    // The deployment made before the setting is covered too, on every path.
    for (const path of ["/", "/app.js", "/nothing-here"]) {
      const res = await visit(before.url + path);
      expect(res.status, path).toBe(401);
      const page = await res.text();
      expect(page).toContain("Password required");
      expect(page).not.toContain("secret");
      expect(res.headers.get("cache-control")).toBe("no-store");
    }

    const wrong = await submit(before.url, "not the password", "/app.js");
    expect(wrong.status).toBe(401);
    expect(wrong.headers.get("set-cookie")).toBeNull();
    expect(await wrong.text()).toContain("That password is not right");

    const right = await submit(before.url, PASSWORD, "/app.js?x=1");
    expect(right.status).toBe(303);
    expect(right.headers.get("location")).toBe("/app.js?x=1");
    const setCookie = right.headers.get("set-cookie") ?? "";
    expect(setCookie).toMatch(/HttpOnly/);
    expect(setCookie).toMatch(/Secure/);
    expect(setCookie).toMatch(/SameSite=Lax/);
    const cookie = cookieOf(right);
    const inside = await visit(`${before.url}/`, { headers: { cookie } });
    expect(inside.status).toBe(200);
    expect(await inside.text()).toBe(SITE["/index.html"]);
    expect(inside.headers.get("x-robots-tag")).toBe("noindex");

    // A deployment made after the setting is covered, and the cookie of one
    // address is of no use on another.
    const after = await deploy("guarded", "preview", { ...SITE, "/new.txt": "newer" });
    expect((await visit(`${after.url}/`)).status).toBe(401);
    expect((await visit(`${after.url}/`, { headers: { cookie } })).status).toBe(401);
    expect((await visit(`${before.url}/`, { headers: { cookie: "__virga_pw=forged" } })).status).toBe(401);
  });

  it("leaves production open with previews, and covers it with all", async () => {
    const live = await deploy("guarded", "production");
    const production = live.productionUrl as string;
    expect((await api("/v1/projects/guarded/domains", json({ hostname: "guarded.example.org" }))).status).toBe(201);
    expect((await visit(`${production}/`)).status).toBe(200);
    expect((await visit("https://guarded.example.org/")).status).toBe(200);
    // The same deployment by its own address is still a preview address.
    expect((await visit(`${live.url}/`)).status).toBe(401);

    // Changing what is covered keeps the password.
    expect((await protect("guarded", { mode: "all" })).status).toBe(200);
    expect((await visit(`${production}/`)).status).toBe(401);
    expect((await visit("https://guarded.example.org/")).status).toBe(401);
    const entered = await submit(production, PASSWORD);
    expect(entered.status).toBe(303);
    expect((await visit(`${production}/`, { headers: { cookie: cookieOf(entered) } })).status).toBe(200);

    // Promoting and adding a domain keep the protection.
    const older = await deploy("guarded");
    expect((await api(`/v1/deployments/${older.id}/promote`, { method: "POST" })).status).toBe(200);
    expect((await visit(`${production}/`)).status).toBe(401);
    expect((await api("/v1/projects/guarded/domains", json({ hostname: "two.guarded.example.org" }))).status).toBe(201);
    expect((await visit("https://two.guarded.example.org/")).status).toBe(401);

    const detail = (await (await api("/v1/projects/guarded")).json()) as { project: { protection: string } };
    expect(detail.project.protection).toBe("all");
  });

  it("ends every visit when the password changes, and opens up when turned off", async () => {
    const list = (await (await api("/v1/projects/guarded")).json()) as { deployments: { url: string }[] };
    const url = list.deployments[0]?.url as string;
    const old = cookieOf(await submit(url, PASSWORD));
    expect((await visit(`${url}/`, { headers: { cookie: old } })).status).toBe(200);

    expect((await protect("guarded", { mode: "all", password: "a different password" })).status).toBe(200);
    expect((await visit(`${url}/`, { headers: { cookie: old } })).status).toBe(401);
    expect((await submit(url, PASSWORD)).status).toBe(401);
    expect((await submit(url, "a different password")).status).toBe(303);

    expect((await protect("guarded", { mode: "off" })).status).toBe(200);
    expect((await visit(`${url}/`)).status).toBe(200);
    expect(await (await api("/v1/projects/guarded/protection")).json()).toEqual({ protection: { mode: "off" } });
    // Off forgets the password: turning it on again needs one.
    expect((await protect("guarded", { mode: "previews" })).status).toBe(400);
    const row = await env.DB.prepare("SELECT protection_mode, protection FROM projects WHERE name = 'guarded'").first();
    expect(row).toEqual({ protection_mode: null, protection: null });
  });

  it("only ever sends the visitor back to a path on the same site", async () => {
    const d = await deploy("guarded-next");
    await protect("guarded-next", { mode: "previews", password: PASSWORD });
    for (const next of ["//evil.example", "https://evil.example/", "/\\evil.example", "evil", "/_virga/password"]) {
      const res = await submit(d.url, PASSWORD, next);
      expect(res.status).toBe(303);
      expect(res.headers.get("location"), next).toBe("/");
    }
    // The form repeats where the visitor was going, safely.
    const page = await (await visit(`${d.url}/a"><script>alert(1)</script>?q=1&r='2`)).text();
    expect(page).not.toContain("<script>");
    const next = /name="next" value="([^"]*)"/.exec(page)?.[1] ?? "";
    expect(next.startsWith("/a")).toBe(true);
    expect(next).toContain("?q=1&#38;r=");
    expect(next).not.toMatch(/[<>']/);
  });

  it("keeps the access cookie from a site that requests are proxied to", async () => {
    const seen: Headers[] = [];
    vi.stubGlobal("fetch", async (input: RequestInfo | URL, init?: RequestInit) => {
      seen.push(new Request(input, init).headers);
      return new Response("upstream");
    });
    try {
      const d = await deploy("guarded-proxy", "preview", SITE, {
        rewrites: [{ source: "/api/:path*", destination: "https://backend.example/:path*" }],
      });
      await protect("guarded-proxy", { mode: "previews", password: PASSWORD });
      // Without the password nothing is proxied at all, whatever the method.
      expect((await visit(`${d.url}/api/users`, { method: "POST", body: "{}" })).status).toBe(401);
      expect(seen).toHaveLength(0);
      const cookie = cookieOf(await submit(d.url, PASSWORD));
      const res = await visit(`${d.url}/api/users`, { headers: { cookie: `theme=dark; ${cookie}; sid=1` } });
      expect(await res.text()).toBe("upstream");
      expect(seen[0]?.get("cookie")).toBe("theme=dark; sid=1");
      await visit(`${d.url}/api/users`, { headers: { cookie } });
      expect(seen[1]?.has("cookie")).toBe(false);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("stores no password, checks the input, and is closed to other teams and workflow tokens", async () => {
    await deploy("guarded-rules");
    expect((await protect("guarded-rules", { mode: "previews" })).status).toBe(400);
    expect((await protect("guarded-rules", { mode: "previews", password: "short" })).status).toBe(400);
    expect((await protect("guarded-rules", { mode: "previews", password: "x".repeat(201) })).status).toBe(400);
    expect((await protect("guarded-rules", { mode: "everything", password: PASSWORD })).status).toBe(400);
    expect((await protect("guarded-rules", { mode: "previews", password: PASSWORD })).status).toBe(200);

    const row = (await env.DB.prepare("SELECT protection FROM projects WHERE name = 'guarded-rules'").first()) as {
      protection: string;
    };
    expect(row.protection).not.toContain(PASSWORD);
    expect(Object.keys(JSON.parse(row.protection)).sort()).toEqual(["h", "i", "s"]);
    const shown = await (await api("/v1/projects/guarded-rules/protection")).text();
    expect(shown).toBe('{"protection":{"mode":"previews"}}');

    expect((await protect("guarded-rules", { mode: "off" }, "vrg_not-a-real-token")).status).toBe(401);
    await env.DB.prepare(
      `INSERT INTO api_tokens (id, team_id, name, token_hash, created_at, expires_at, scope_project_id, scope_repo, scope_preview_only)
       SELECT 'protscoped', team_id, 'scoped', ?, ?, ?, id, 'acme/guarded', 0 FROM projects WHERE name = 'guarded-rules'`,
    )
      .bind(sha("vrg_protscoped"), Date.now(), Date.now() + 600_000)
      .run();
    expect((await protect("guarded-rules", { mode: "off" }, "vrg_protscoped")).status).toBe(403);
    expect((await api("/v1/projects/guarded-rules/protection", { token: "vrg_protscoped" })).status).toBe(403);
  });
});

describe("the MCP server for AI agents", () => {
  const MCP = `${CONTROL}/v1/mcp`;

  async function connect(token = BOOTSTRAP) {
    const transport = new StreamableHTTPClientTransport(new URL(MCP), {
      requestInit: { headers: { authorization: `Bearer ${token}` } },
      fetch: (input, init) => worker.fetch(new Request(input as string, init), env, ctx),
    });
    const client = new McpClient({ name: "virga-test", version: "1.0.0" });
    await client.connect(transport);
    return client;
  }
  type ToolResult = { content: { type: string; text: string }[]; isError?: boolean };
  const callTool = async (client: McpClient, name: string, args: Record<string, unknown> = {}) => {
    const result = (await client.callTool({ name, arguments: args })) as ToolResult;
    const text = result.content[0]?.text ?? "";
    return { isError: result.isError === true, text, data: result.isError ? null : JSON.parse(text) };
  };
  const rpc = (body: unknown, headers: Record<string, string> = {}, token: string | undefined = BOOTSTRAP) =>
    api("/v1/mcp", {
      method: "POST",
      body: JSON.stringify(body),
      headers: { "content-type": "application/json", ...headers },
      token,
    });

  it("speaks the protocol to the official client library", async () => {
    const client = await connect();
    expect(client.getServerVersion()).toMatchObject({ name: "virga" });
    expect(client.getInstructions()).toContain("production");
    const { tools } = await client.listTools();
    expect(tools.map((t) => t.name)).toEqual(
      expect.arrayContaining(["whoami", "list_projects", "deploy_site", "promote_deployment", "set_env"]),
    );
    for (const tool of tools) {
      expect(tool.description?.length, tool.name).toBeGreaterThan(20);
      expect(tool.inputSchema.type).toBe("object");
    }
    // The tools that cannot be undone say so, for clients that ask before running them.
    const destructive = tools.filter((t) => t.annotations?.destructiveHint).map((t) => t.name);
    expect(destructive).toEqual(expect.arrayContaining(["remove_project", "remove_deployment", "remove_env"]));
    expect((await callTool(client, "whoami")).data.team.slug).toBe("default");
    await client.close();
  });

  it("deploys a small site, promotes it and shows it in the project", async () => {
    const client = await connect();
    const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 1, 2, 3]);
    const first = await callTool(client, "deploy_site", {
      project: "mcp-site",
      files: [
        { path: "/index.html", content: "<h1>made by an agent</h1>" },
        { path: "/pixel.png", content: png.toString("base64"), encoding: "base64" },
      ],
      routing: { redirects: [{ source: "/home", destination: "/" }] },
    });
    expect(first.isError).toBe(false);
    const preview = first.data.deployment as { id: string; url: string; productionUrl: string | null };
    expect(preview.productionUrl).toBeNull();
    expect(await (await call(`${preview.url}/`, { token: "" })).text()).toBe("<h1>made by an agent</h1>");
    const image = await call(`${preview.url}/pixel.png`, { token: "" });
    expect(Buffer.from(await image.arrayBuffer()).equals(png)).toBe(true);
    expect((await call(`${preview.url}/home`, { token: "", redirect: "manual" })).status).toBe(308);

    const second = await callTool(client, "deploy_site", {
      project: "mcp-site",
      production: true,
      files: [{ path: "/index.html", content: "<h1>version two</h1>" }],
    });
    const live = (second.data.deployment as { productionUrl: string }).productionUrl;
    expect(await (await call(`${live}/`, { token: "" })).text()).toBe("<h1>version two</h1>");

    // Rolling back is promoting the earlier deployment.
    expect((await callTool(client, "promote_deployment", { deployment: preview.id })).isError).toBe(false);
    expect(await (await call(`${live}/`, { token: "" })).text()).toBe("<h1>made by an agent</h1>");

    const project = await callTool(client, "get_project", { project: "mcp-site" });
    expect((project.data.deployments as unknown[]).length).toBe(2);
    expect((await callTool(client, "get_deployment", { deployment: preview.id })).data.deployment.status).toBe("ready");
    await client.close();
  });

  it("sets environment variables but never gives a value back", async () => {
    const client = await connect();
    const set = await callTool(client, "set_env", {
      project: "mcp-site",
      key: "AGENT_SECRET",
      value: "do-not-echo-this",
      targets: ["preview"],
    });
    expect(set.isError).toBe(false);
    const listed = await callTool(client, "list_env", { project: "mcp-site" });
    expect(listed.data.env).toEqual([expect.objectContaining({ key: "AGENT_SECRET", target: "preview" })]);
    expect(set.text + listed.text).not.toContain("do-not-echo-this");
    // It really was stored.
    const values = (await (await api("/v1/projects/mcp-site/env?values=true")).json()) as { env: { value: string }[] };
    expect(values.env[0]?.value).toBe("do-not-echo-this");
    expect((await callTool(client, "remove_env", { project: "mcp-site", key: "AGENT_SECRET" })).isError).toBe(false);
    await client.close();
  });

  it("reports a refusal as a tool result the agent can read", async () => {
    const client = await connect();
    const missing = await callTool(client, "get_project", { project: "no-such-project" });
    expect(missing).toMatchObject({ isError: true, text: "Project not found." });
    expect((await callTool(client, "get_project")).isError).toBe(true);
    const tooMany = await callTool(client, "deploy_site", {
      project: "mcp-big",
      files: Array.from({ length: 201 }, (_, i) => ({ path: `/f${i}.txt`, content: "x" })),
    });
    expect(tooMany).toMatchObject({ isError: true });
    expect(tooMany.text).toContain("command line");
    const tooLarge = await callTool(client, "deploy_site", {
      project: "mcp-big",
      files: [{ path: "/index.html", content: "x".repeat(2 * 1024 * 1024 + 1) }],
    });
    expect(tooLarge.isError).toBe(true);
    expect(
      (
        await callTool(client, "deploy_site", {
          project: "mcp-big",
          files: [{ path: "/a.bin", content: "!!", encoding: "base64" }],
        })
      ).isError,
    ).toBe(true);
    // A name may not be a path step that would lead to another route.
    expect((await callTool(client, "get_project", { project: ".." })).text).toBe("project is not valid.");
    expect((await callTool(client, "promote_deployment", { deployment: "." })).isError).toBe(true);
    await expect(client.callTool({ name: "no_such_tool", arguments: {} })).rejects.toThrow(/Unknown tool/);
    // Nothing was created by the refused calls.
    expect((await api("/v1/projects/mcp-big")).status).toBe(404);
    await client.close();
  });

  it("does what the token may do and no more", async () => {
    await expect(connect("vrg_not-a-real-token")).rejects.toThrow();
    // A token issued to a workflow can deploy to its own project over the API,
    // and the tools give it nothing beyond that.
    await env.DB.prepare(
      `INSERT INTO api_tokens (id, team_id, name, token_hash, created_at, expires_at, scope_project_id, scope_repo, scope_preview_only)
       SELECT 'mcpscoped', team_id, 'scoped', ?, ?, ?, id, 'acme/mcp', 0 FROM projects WHERE name = 'mcp-site'`,
    )
      .bind(sha("vrg_mcpscoped"), Date.now(), Date.now() + 600_000)
      .run();
    const scoped = await connect("vrg_mcpscoped");
    expect((await callTool(scoped, "list_projects")).isError).toBe(true);
    expect((await callTool(scoped, "remove_project", { project: "mcp-site" })).isError).toBe(true);
    expect((await callTool(scoped, "set_env", { project: "mcp-site", key: "X", value: "y" })).isError).toBe(true);
    expect((await callTool(scoped, "promote_deployment", { deployment: "anything" })).isError).toBe(true);
    expect((await callTool(scoped, "get_project", { project: "mcp-site" })).isError).toBe(false);
    await scoped.close();
    expect((await api("/v1/projects/mcp-site")).status).toBe(200);
  });

  it("refuses requests that are not from an MCP client with a token", async () => {
    const init = {
      jsonrpc: "2.0",
      id: 1,
      method: "initialize",
      params: { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "t", version: "1" } },
    };
    const noToken = await rpc(init, {}, "");
    expect(noToken.status).toBe(401);
    expect(noToken.headers.get("www-authenticate")).toBe("Bearer");
    expect((await rpc(init, { origin: "https://evil.example" })).status).toBe(403);
    expect((await rpc(init, { origin: CONTROL })).status).toBe(200);
    expect((await api("/v1/mcp")).status).toBe(405);
    expect((await api("/v1/mcp", { method: "DELETE" })).status).toBe(405);
    expect((await rpc([init])).status).toBe(400);
    expect((await rpc({ hello: "world" })).status).toBe(400);
    expect((await rpc({ jsonrpc: "2.0", method: "notifications/initialized" })).status).toBe(202);
    const unknown = (await (await rpc({ jsonrpc: "2.0", id: 2, method: "resources/list" })).json()) as {
      error: { code: number };
    };
    expect(unknown.error.code).toBe(-32601);
    // An older and an unknown protocol version.
    const old = (await (await rpc({ ...init, params: { ...init.params, protocolVersion: "2024-11-05" } })).json()) as {
      result: { protocolVersion: string };
    };
    expect(old.result.protocolVersion).toBe("2024-11-05");
    const future = (await (
      await rpc({ ...init, params: { ...init.params, protocolVersion: "2099-01-01" } })
    ).json()) as { result: { protocolVersion: string } };
    expect(future.result.protocolVersion).toBe("2025-11-25");
  });
});

describe("environment variables", () => {
  const base = "/v1/projects/env-site/env";
  const put = (body: unknown, token?: string) =>
    api(base, { method: "PUT", body: JSON.stringify(body), headers: { "content-type": "application/json" }, token });
  const list = async (query = "", token?: string) => {
    const res = await api(base + query, { token });
    return {
      status: res.status,
      body: (await res.json()) as { env: { key: string; target: string; value?: string }[] },
    };
  };

  beforeAll(async () => {
    expect((await api("/v1/projects", json({ name: "env-site" }))).status).toBe(201);
  });

  it("stores values encrypted and gives them back only when asked", async () => {
    const secret = 's3cret value with spaces, "quotes" and a\nnew line';
    expect((await put({ key: "API_KEY", value: secret })).status).toBe(200);
    expect((await put({ key: "SITE_URL", value: "https://example.com", targets: ["production"] })).status).toBe(200);
    expect(
      (await put({ key: "SITE_URL", value: "http://localhost:3000", targets: ["development", "preview"] })).status,
    ).toBe(200);

    const plain = await list();
    expect(plain.body.env.map((v) => `${v.key}:${v.target}`)).toEqual([
      "API_KEY:development",
      "API_KEY:preview",
      "API_KEY:production",
      "SITE_URL:development",
      "SITE_URL:preview",
      "SITE_URL:production",
    ]);
    expect(plain.body.env.every((v) => v.value === undefined)).toBe(true);

    const full = await api(`${base}?values=true&target=production`);
    expect(full.headers.get("cache-control")).toBe("no-store");
    expect(((await full.json()) as { env: unknown[] }).env).toEqual([
      expect.objectContaining({ key: "API_KEY", target: "production", value: secret }),
      expect.objectContaining({ key: "SITE_URL", target: "production", value: "https://example.com" }),
    ]);

    // Nothing readable in the database, and the same value is sealed differently each time.
    const rows = (await env.DB.prepare("SELECT value FROM env_vars WHERE key = 'API_KEY'").all<{ value: string }>())
      .results;
    expect(rows).toHaveLength(3);
    expect(new Set(rows.map((r) => r.value)).size).toBe(3);
    expect(rows.every((r) => r.value.startsWith("v1:") && !r.value.includes("s3cret"))).toBe(true);
  });

  it("replaces a value, handles a large one, and removes by target or altogether", async () => {
    expect((await put({ key: "API_KEY", value: "rotated", targets: ["preview"] })).status).toBe(200);
    const big = "x".repeat(64 * 1024);
    expect((await put({ key: "BIG", value: big, targets: ["development"] })).status).toBe(200);
    const dev = await list("?values=true&target=development");
    expect(dev.body.env.find((v) => v.key === "BIG")?.value).toBe(big);
    const preview = await list("?values=true&target=preview");
    expect(preview.body.env.find((v) => v.key === "API_KEY")?.value).toBe("rotated");

    expect((await api(`${base}/BIG`, { method: "DELETE" })).status).toBe(200);
    expect((await api(`${base}/BIG`, { method: "DELETE" })).status).toBe(404);
    expect((await api(`${base}/API_KEY?target=development`, { method: "DELETE" })).status).toBe(200);
    expect((await list()).body.env.filter((v) => v.key === "API_KEY").map((v) => v.target)).toEqual([
      "preview",
      "production",
    ]);
  });

  it("refuses bad names, values and targets", async () => {
    expect((await put({ key: "1BAD", value: "x" })).status).toBe(400);
    expect((await put({ key: "HAS-DASH", value: "x" })).status).toBe(400);
    expect((await put({ key: "OK", value: 5 })).status).toBe(400);
    expect((await put({ key: "OK", value: "x".repeat(64 * 1024 + 1) })).status).toBe(400);
    expect((await put({ key: "OK", value: "x", targets: ["staging"] })).status).toBe(400);
    expect((await put({ key: "OK", value: "x", targets: [] })).status).toBe(400);
    expect((await list("?target=staging")).status).toBe(400);
    expect((await api("/v1/projects/no-such-project/env")).status).toBe(404);
  });

  it("does not read a value that was moved to another slot in the database", async () => {
    expect((await put({ key: "MOVED_FROM", value: "original", targets: ["production"] })).status).toBe(200);
    expect((await put({ key: "MOVED_TO", value: "other", targets: ["production"] })).status).toBe(200);
    await env.DB.prepare(
      "UPDATE env_vars SET value = (SELECT value FROM env_vars WHERE key = 'MOVED_FROM') WHERE key = 'MOVED_TO'",
    ).run();
    expect((await list("?values=true&target=production")).status).toBe(500);
    expect((await api(`${base}/MOVED_TO`, { method: "DELETE" })).status).toBe(200);
    expect((await api(`${base}/MOVED_FROM`, { method: "DELETE" })).status).toBe(200);
  });

  it("says so when the server has no encryption key", async () => {
    const saved = env.VIRGA_ENV_KEY;
    env.VIRGA_ENV_KEY = "too-short";
    try {
      expect((await put({ key: "NOPE", value: "x" })).status).toBe(501);
      expect((await list("?values=true")).status).toBe(501);
      // Names can still be listed.
      expect((await list()).status).toBe(200);
      expect(((await (await api("/v1/meta", { token: "" })).json()) as { envVars: boolean }).envVars).toBe(false);
    } finally {
      env.VIRGA_ENV_KEY = saved;
    }
  });

  it("lets a workflow read its project's variables, but a preview-only one not production's", async () => {
    const insert = (id: string, previewOnly: number, project: string) =>
      env.DB.prepare(
        `INSERT INTO api_tokens (id, team_id, name, token_hash, created_at, expires_at, scope_project_id, scope_repo, scope_preview_only)
         SELECT ?, team_id, 'scoped', ?, ?, ?, id, 'acme/env', ? FROM projects WHERE name = ?`,
      )
        .bind(id, sha(`vrg_${id}`), Date.now(), Date.now() + 600_000, previewOnly, project)
        .run();
    await insert("envfull", 0, "env-site");
    await insert("envpreview", 1, "env-site");
    expect((await api("/v1/projects", json({ name: "env-other" }))).status).toBe(201);
    await insert("envother", 0, "env-other");

    const full = await list("?values=true", "vrg_envfull");
    expect(full.status).toBe(200);
    expect(full.body.env.some((v) => v.target === "production" && v.value === "https://example.com")).toBe(true);

    const limited = await list("?values=true", "vrg_envpreview");
    expect(limited.status).toBe(200);
    expect(limited.body.env.some((v) => v.target === "production")).toBe(false);
    expect(limited.body.env.find((v) => v.key === "SITE_URL" && v.target === "preview")?.value).toBe(
      "http://localhost:3000",
    );
    expect((await list("?values=true&target=production", "vrg_envpreview")).status).toBe(403);

    // Never another project's, and never writing.
    expect((await list("?values=true", "vrg_envother")).status).toBe(404);
    expect((await put({ key: "X", value: "y" }, "vrg_envfull")).status).toBe(403);
    expect((await api(`${base}/SITE_URL`, { method: "DELETE", token: "vrg_envfull" })).status).toBe(403);
  });

  it("forgets the variables when the project is removed", async () => {
    expect((await api("/v1/projects/env-site", { method: "DELETE" })).status).toBe(200);
    const left = await env.DB.prepare("SELECT COUNT(*) AS n FROM env_vars").first<{ n: number }>();
    expect(left?.n).toBe(0);
  });
});

// Keep this block last: it moves the clock forward by days.
describe("cleaning up stored files", () => {
  const HOUR = 60 * 60 * 1000;
  let clock = 0;
  const advance = (ms: number) => {
    clock += ms;
    vi.setSystemTime(clock);
  };
  const sweep = () => collectGarbage(env);
  const blob = (body: string) =>
    env.DB.prepare("SELECT refs, unreferenced_at FROM blobs WHERE sha256 = ?")
      .bind(sha(body))
      .first<{ refs: number; unreferenced_at: number | null }>();
  const stored = async (body: string) => {
    const keys = (await env.BUCKET.list()).objects.map((o) => o.key);
    return keys.some((key) => key.endsWith(sha(body)));
  };
  const tombstone = (body: string) =>
    env.DB.prepare("SELECT r2_deleted_at FROM blob_tombstones WHERE sha256 = ?")
      .bind(sha(body))
      .first<{ r2_deleted_at: number | null }>();
  const remove = (id: string) => api(`/v1/deployments/${id}`, { method: "DELETE" });

  beforeAll(async () => {
    clock = Date.now();
    vi.useFakeTimers({ now: clock, toFake: ["Date"] });
    // Start from a clean slate: earlier tests left files and unfinished deployments behind.
    advance(25 * HOUR);
    await sweep();
    advance(2 * HOUR);
    await sweep();
  });
  afterAll(() => vi.useRealTimers());

  it("counts the deployments that use a file, once each", async () => {
    const shared = "<h1>gc shared</h1>";
    const a = await deploySite("gc-count", "production", { "/index.html": shared, "/a.html": "gc only a" });
    const b = await deploySite("gc-count", "preview", { "/index.html": shared, "/b.html": "gc only b" });
    expect(await blob(shared)).toEqual({ refs: 2, unreferenced_at: null });
    expect((await blob("gc only b"))?.refs).toBe(1);

    // Finalizing again does not count again.
    expect((await api(`/v1/deployments/${b.deployment.id}/finalize`, { method: "POST" })).status).toBe(200);
    expect((await blob(shared))?.refs).toBe(2);

    expect((await remove(b.deployment.id)).status).toBe(200);
    expect((await blob(shared))?.refs).toBe(1);
    expect(await blob("gc only b")).toEqual({ refs: 0, unreferenced_at: clock });

    // A file still in use is never collected, however long it has been there.
    advance(48 * HOUR);
    expect((await sweep()).collected).toBe(1);
    expect(await stored(shared)).toBe(true);
    expect(await stored("gc only b")).toBe(false);
    expect(await blob("gc only b")).toBeNull();
    expect(await (await call(a.deployment.url + "/", { token: "" })).text()).toBe(shared);
  });

  it("keeps an unused file for a day, and longer if a new deployment lists it", async () => {
    const page = "<h1>gc grace</h1>";
    const first = await deploySite("gc-grace", "preview", { "/index.html": page });
    expect((await remove(first.deployment.id)).status).toBe(200);

    advance(23 * HOUR);
    expect((await sweep()).collected).toBe(0);
    expect(await stored(page)).toBe(true);

    // A deployment that lists the file starts: it is not asked to upload it again...
    const created = await api(
      "/v1/deployments",
      json({ project: "gc-grace", files: manifest({ "/index.html": page }) }),
    );
    const { deployment, missing } = (await created.json()) as { deployment: { id: string }; missing: string[] };
    expect(missing).toEqual([]);
    // ...so the file must survive until that deployment finishes.
    advance(2 * HOUR);
    expect((await sweep()).collected).toBe(0);
    expect((await api(`/v1/deployments/${deployment.id}/finalize`, { method: "POST" })).status).toBe(200);
    expect(await blob(page)).toEqual({ refs: 1, unreferenced_at: null });
  });

  it("does not finalize against a file that was collected, and counts nothing by halves", async () => {
    const kept = "gc kept file";
    const lost = "gc lost file";
    const site = { "/index.html": kept, "/lost.html": lost };
    const created = await api("/v1/deployments", json({ project: "gc-lost", files: manifest(site) }));
    const { deployment } = (await created.json()) as { deployment: { id: string } };
    for (const body of Object.values(site)) expect((await upload(body)).status).toBe(201);

    // As if the clean-up took one file between the upload and the finalize.
    await env.DB.prepare("DELETE FROM blobs WHERE sha256 = ?").bind(sha(lost)).run();
    const refused = await api(`/v1/deployments/${deployment.id}/finalize`, { method: "POST" });
    expect(refused.status).toBe(409);
    expect(((await refused.json()) as { error: { missing: string[] } }).error.missing).toEqual([sha(lost)]);
    expect((await blob(kept))?.refs).toBe(0);

    expect((await upload(lost)).status).toBe(201);
    expect((await api(`/v1/deployments/${deployment.id}/finalize`, { method: "POST" })).status).toBe(200);
    expect((await blob(kept))?.refs).toBe(1);
    expect((await blob(lost))?.refs).toBe(1);
  });

  it("refuses an upload while the same file is being deleted, then accepts it", async () => {
    const page = "<h1>gc reupload</h1>";
    const first = await deploySite("gc-reupload", "preview", { "/index.html": page });
    expect((await remove(first.deployment.id)).status).toBe(200);
    advance(25 * HOUR);
    expect((await sweep()).collected).toBe(1);
    expect((await tombstone(page))?.r2_deleted_at).toBe(clock);

    // The deletion may still be in flight: an upload now could be undone by it.
    expect((await upload(page)).status).toBe(503);
    expect(await blob(page)).toBeNull();

    advance(6000);
    const again = await deploySite("gc-reupload", "preview", { "/index.html": page });
    expect(again.missing).toEqual([sha(page)]);
    expect(await tombstone(page)).toBeNull();
    expect(await (await call(again.deployment.url + "/", { token: "" })).text()).toBe(page);
  });

  it("finishes what an interrupted clean-up started", async () => {
    const page = "<h1>gc interrupted</h1>";
    expect((await upload(page)).status).toBe(201);
    // The database step happened, the storage step did not.
    await env.DB.prepare("DELETE FROM blobs WHERE sha256 = ?").bind(sha(page)).run();
    await env.DB.prepare(
      "INSERT INTO blob_tombstones (team_id, sha256, created_at) SELECT id, ?, ? FROM teams WHERE slug = 'default'",
    )
      .bind(sha(page), clock)
      .run();
    expect(await stored(page)).toBe(true);
    expect((await upload(page)).status).toBe(503);

    expect((await sweep()).collected).toBe(1);
    expect(await stored(page)).toBe(false);
    advance(6000);
    expect((await upload(page)).status).toBe(201);
    expect(await stored(page)).toBe(true);

    // Tombstones are tidied away once they are no longer needed.
    advance(2 * HOUR);
    await sweep();
    const left = await env.DB.prepare("SELECT COUNT(*) AS n FROM blob_tombstones").first<{ n: number }>();
    expect(left?.n).toBe(0);
  });

  it("counts deployments made before counting existed, before collecting anything", async () => {
    const page = "<h1>gc legacy</h1>";
    const old = await deploySite("gc-legacy", "production", { "/index.html": page });
    // As the migration leaves them: not counted, no uses recorded.
    await env.DB.prepare("UPDATE deployments SET blobs_counted = 0 WHERE id = ?").bind(old.deployment.id).run();
    await env.DB.prepare("UPDATE blobs SET refs = 0, unreferenced_at = NULL WHERE sha256 = ?").bind(sha(page)).run();

    advance(48 * HOUR);
    const report = await sweep();
    expect(report.counted).toBe(1);
    expect(await blob(page)).toEqual({ refs: 1, unreferenced_at: null });
    expect(await stored(page)).toBe(true);
    expect(await (await call(old.deployment.url + "/", { token: "" })).text()).toBe(page);
  });

  it("collects nothing for a team while one of its deployments cannot be counted", async () => {
    const page = "<h1>gc no list</h1>";
    const broken = await deploySite("gc-no-list", "preview", { "/index.html": page });
    await env.DB.prepare("UPDATE deployments SET blobs_counted = 0 WHERE id = ?").bind(broken.deployment.id).run();
    await env.ROUTES.delete(`manifest:${broken.deployment.id}`);
    const unused = "gc unused while blocked";
    expect((await upload(unused)).status).toBe(201);

    advance(48 * HOUR);
    const report = await sweep();
    expect(report).toMatchObject({ counted: 0, collected: 0 });
    expect(await stored(unused)).toBe(true);

    // Removing the deployment that cannot be counted lets the clean-up go on.
    expect((await remove(broken.deployment.id)).status).toBe(200);
    expect((await sweep()).collected).toBeGreaterThanOrEqual(1);
    expect(await stored(unused)).toBe(false);
  });

  it("removes deployments that never finished", async () => {
    const page = "<h1>gc abandoned</h1>";
    const created = await api(
      "/v1/deployments",
      json({ project: "gc-abandoned", files: manifest({ "/index.html": page }) }),
    );
    const { deployment } = (await created.json()) as { deployment: { id: string } };
    expect((await upload(page)).status).toBe(201);

    advance(23 * HOUR);
    expect((await sweep()).expired).toBe(0);
    advance(2 * HOUR);
    expect((await sweep()).expired).toBe(1);
    expect((await api(`/v1/deployments/${deployment.id}`)).status).toBe(404);
  });

  it("removes previews older than the project keeps them, and nothing else", async () => {
    const DAY = 24 * HOUR;
    const retention = (project: string, previewDays: unknown, token?: string) =>
      api(`/v1/projects/${project}/retention`, { ...json({ previewDays }), method: "PUT", token });
    const alive = async (d: { id: string }) => (await api(`/v1/deployments/${d.id}`)).status === 200;

    const { deployment: oldPreview } = await deploySite("gc-keep", "preview", { "/index.html": "gc keep old preview" });
    const { deployment: promoted } = await deploySite("gc-keep", "preview", {
      "/index.html": "gc keep promoted preview",
    });
    const { deployment: oldProduction } = await deploySite("gc-keep", "production", {
      "/index.html": "gc keep old production",
    });
    expect((await api(`/v1/deployments/${promoted.id}/promote`, { method: "POST" })).status).toBe(200);
    const { deployment: forever } = await deploySite("gc-keep-forever", "preview", {
      "/index.html": "gc keep forever",
    });

    for (const bad of [0, -1, 1.5, 3651, "7", undefined]) {
      expect((await retention("gc-keep", bad)).status, String(bad)).toBe(400);
    }
    expect((await retention("gc-keep", 7)).status).toBe(200);
    const detail = (await (await api("/v1/projects/gc-keep")).json()) as { project: { previewRetentionDays: number } };
    expect(detail.project.previewRetentionDays).toBe(7);

    advance(6 * DAY);
    const { deployment: recent } = await deploySite("gc-keep", "preview", { "/index.html": "gc keep recent preview" });
    expect((await sweep()).retired).toBe(0);

    advance(2 * DAY);
    expect((await sweep()).retired).toBe(1);
    expect(await alive(oldPreview)).toBe(false);
    expect((await call(`${oldPreview.url}/`, { token: "" })).status).toBe(404);
    // Its files stop being counted, like any removed deployment's.
    expect((await blob("gc keep old preview"))?.refs).toBe(0);
    // Kept: what production serves, what was deployed as production, what is
    // newer than the limit, and everything in a project with no limit.
    expect(await alive(promoted)).toBe(true);
    expect(await alive(oldProduction)).toBe(true);
    expect(await alive(recent)).toBe(true);
    expect(await alive(forever)).toBe(true);
    expect((await sweep()).retired).toBe(0);

    // Turning it off keeps what is left.
    expect((await retention("gc-keep", null)).status).toBe(200);
    advance(30 * DAY);
    expect((await sweep()).retired).toBe(0);
    expect(await alive(recent)).toBe(true);
  });

  it("stops counting every deployment of a removed project", async () => {
    const shared = "<h1>gc project shared</h1>";
    await deploySite("gc-project", "production", { "/index.html": shared, "/x.html": "gc project x" });
    await deploySite("gc-project", "preview", { "/index.html": shared });
    await deploySite("gc-project-other", "production", { "/index.html": shared });
    expect((await blob(shared))?.refs).toBe(3);

    expect((await api("/v1/projects/gc-project", { method: "DELETE" })).status).toBe(200);
    expect((await blob(shared))?.refs).toBe(1);
    expect((await blob("gc project x"))?.refs).toBe(0);
  });

  it("counts a site with more files than fit in one statement", async () => {
    const team = await env.DB.prepare("SELECT id FROM teams WHERE slug = 'default'").first<{ id: string }>();
    const files = Array.from({ length: 6001 }, (_, i) => ({
      path: `/f/${i}.txt`,
      sha256: sha(`gc big ${i}`),
      size: 1,
    }));
    // Only the records: this checks the counting, not the storage.
    for (let i = 0; i < files.length; i += 500) {
      await env.DB.batch(
        files
          .slice(i, i + 500)
          .map((f) =>
            env.DB.prepare(
              "INSERT INTO blobs (team_id, sha256, size, created_at, refs, unreferenced_at) VALUES (?, ?, 1, ?, 0, ?)",
            ).bind(team?.id, f.sha256, clock, clock),
          ),
      );
    }
    const used = () =>
      env.DB.prepare("SELECT COUNT(*) AS n FROM blobs WHERE refs = 1 AND sha256 IN (SELECT value FROM json_each(?))")
        .bind(JSON.stringify(files.map((f) => f.sha256)))
        .first<{ n: number }>();

    const created = await api("/v1/deployments", json({ project: "gc-big", files }));
    const { deployment, missing } = (await created.json()) as { deployment: { id: string }; missing: string[] };
    expect(missing).toEqual([]);

    // One record missing anywhere undoes the whole count.
    const last = files[6000]?.sha256;
    await env.DB.prepare("DELETE FROM blobs WHERE sha256 = ?").bind(last).run();
    expect((await api(`/v1/deployments/${deployment.id}/finalize`, { method: "POST" })).status).toBe(409);
    expect((await used())?.n).toBe(0);
    expect((await upload("gc big 6000")).status).toBe(201);

    expect((await api(`/v1/deployments/${deployment.id}/finalize`, { method: "POST" })).status).toBe(200);
    expect((await used())?.n).toBe(6001);
    expect((await remove(deployment.id)).status).toBe(200);
    expect((await used())?.n).toBe(0);
  }, 60_000);

  it("runs from the hourly schedule", async () => {
    const pending: Promise<unknown>[] = [];
    const waits = { waitUntil: (p: Promise<unknown>) => pending.push(p) } as unknown as ExecutionContext;
    await worker.scheduled({} as ScheduledController, env, waits);
    expect(pending).toHaveLength(1);
    await Promise.all(pending);
  });
});
