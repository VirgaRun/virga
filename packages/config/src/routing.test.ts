import { describe, expect, it } from "vitest";
import {
  type CompiledSource,
  compileSource,
  fillDestination,
  isExternalDestination,
  matchRule,
  matchSource,
  parseRouting,
  type RuleRequest,
  splitExternalDestination,
} from "./routing";

const compile = (source: string) => {
  const compiled = compileSource(source);
  if ("error" in compiled) throw new Error(compiled.error);
  return compiled as CompiledSource;
};
const match = (source: string, path: string) => matchSource(compile(source), path);

describe("compileSource", () => {
  it("matches literal paths, with an optional trailing slash", () => {
    expect(match("/about", "/about")).toEqual({});
    expect(match("/about", "/about/")).toEqual({});
    expect(match("/about", "/about/us")).toBeNull();
    expect(match("/a.b", "/aXb")).toBeNull();
  });

  it("captures one segment with :name", () => {
    expect(match("/blog/:slug", "/blog/hello")).toEqual({ slug: "hello" });
    expect(match("/blog/:slug", "/blog/a/b")).toBeNull();
    expect(match("/blog/:slug", "/blog")).toBeNull();
    expect(match("/:year/:month", "/2026/05")).toEqual({ year: "2026", month: "05" });
  });

  it("captures many segments with * and +, and none with ?", () => {
    expect(match("/docs/:path*", "/docs")).toEqual({ path: "" });
    expect(match("/docs/:path*", "/docs/a/b/c")).toEqual({ path: "a/b/c" });
    expect(match("/docs/:path+", "/docs")).toBeNull();
    expect(match("/docs/:path+", "/docs/a/b")).toEqual({ path: "a/b" });
    expect(match("/user/:id?", "/user")).toEqual({ id: "" });
    expect(match("/user/:id?", "/user/7")).toEqual({ id: "7" });
  });

  it("supports custom patterns, named and unnamed", () => {
    expect(match("/post/:id(\\d+)", "/post/42")).toEqual({ id: "42" });
    expect(match("/post/:id(\\d+)", "/post/abc")).toBeNull();
    expect(match("/old/(.*)", "/old/a/b")).toEqual({ "0": "a/b" });
    expect(match("/(.*)", "/")).toEqual({ "0": "" });
    expect(match("/(.*)", "/anything/at/all")).toEqual({ "0": "anything/at/all" });
  });

  it("rejects patterns it cannot compile safely", () => {
    for (const bad of ["about", "/a/(", "/a/()", "/a/:", "/a/((x))", "/:a/:a", "/a/(?=x)", 5]) {
      expect(compileSource(bad)).toHaveProperty("error");
    }
  });
});

describe("fillDestination", () => {
  it("substitutes named and numbered values", () => {
    expect(fillDestination("/news/:slug", { slug: "hello" })).toBe("/news/hello");
    expect(fillDestination("/new/:path*", { path: "a/b" })).toBe("/new/a/b");
    expect(fillDestination("/new/$1", { "0": "a/b" })).toBe("/new/a/b");
    expect(fillDestination("https://example.com/:path*", { path: "x" })).toBe("https://example.com/x");
    expect(fillDestination("/keep/:unknown", {})).toBe("/keep/:unknown");
  });

  it("never lets a captured value point the browser at another site", () => {
    expect(fillDestination("/:path*", { path: "/evil.example/x" })).toBe("/evil.example/x");
    expect(fillDestination("/$1", { "0": "\\evil.example" })).toBe("/evil.example");
  });
});

describe("parseRouting", () => {
  it("returns nothing for no settings", () => {
    expect(parseRouting(undefined)).toEqual({ routing: null, warnings: [] });
    expect(parseRouting({})).toEqual({ routing: null, warnings: [] });
  });

  it("compiles a typical vercel.json", () => {
    const parsed = parseRouting({
      cleanUrls: true,
      trailingSlash: false,
      redirects: [
        { source: "/old", destination: "/new" },
        { source: "/temp", destination: "https://example.com/", permanent: false },
        { source: "/moved", destination: "/here", statusCode: 301 },
      ],
      rewrites: [{ source: "/(.*)", destination: "/index.html" }],
      headers: [{ source: "/assets/(.*)", headers: [{ key: "Cache-Control", value: "public, max-age=31536000" }] }],
    });
    if ("error" in parsed) throw new Error(parsed.error);
    expect(parsed.warnings).toEqual([]);
    expect(parsed.routing?.redirects.map((r) => r.status)).toEqual([308, 307, 301]);
    expect(parsed.routing?.rewrites).toHaveLength(1);
    expect(parsed.routing?.headers[0]?.headers).toEqual([["Cache-Control", "public, max-age=31536000"]]);
    expect(parsed.routing?.cleanUrls).toBe(true);
    expect(parsed.routing?.trailingSlash).toBe(false);
  });

  it("keeps a rewrite to another site, and separates the site from the rest", () => {
    const parsed = parseRouting({
      rewrites: [{ source: "/api/(.*)", destination: "https://api.example.com:8443/v1/$1?key=a" }],
    });
    if ("error" in parsed) throw new Error(parsed.error);
    expect(parsed.warnings).toEqual([]);
    const to = parsed.routing?.rewrites[0]?.to ?? "";
    expect(isExternalDestination(to)).toBe(true);
    expect(isExternalDestination("/index.html")).toBe(false);
    expect(splitExternalDestination(to)).toEqual({ origin: "https://api.example.com:8443", rest: "/v1/$1?key=a" });
    expect(splitExternalDestination("https://api.example.com")).toEqual({
      origin: "https://api.example.com",
      rest: "",
    });
  });

  it("rejects a rewrite whose site a visitor could choose or that is not a public name", () => {
    for (const destination of [
      "https://:host/x",
      "https://$1.example.com/x",
      "https://api.example.com:port/x",
      "https://user@api.example.com/x",
      "https://10.0.0.1/x",
      "https://localhost:3000/x",
      "https://service.internal/x",
    ]) {
      const parsed = parseRouting({ rewrites: [{ source: "/p/:host/(.*)", destination }] });
      expect("error" in parsed, destination).toBe(true);
    }
  });

  it("compiles has and missing conditions", () => {
    const parsed = parseRouting({
      redirects: [
        {
          source: "/a",
          destination: "/b",
          has: [
            { type: "header", key: "X-Beta", value: "on" },
            { type: "host", value: "beta\\.example\\.com" },
          ],
          missing: [{ type: "cookie", key: "session" }],
        },
      ],
    });
    if ("error" in parsed) throw new Error(parsed.error);
    expect(parsed.warnings).toEqual([]);
    expect(parsed.routing?.redirects[0]?.has).toEqual([
      { t: "header", k: "x-beta", v: "on" },
      { t: "host", v: "beta\\.example\\.com" },
    ]);
    expect(parsed.routing?.redirects[0]?.missing).toEqual([{ t: "cookie", k: "session" }]);
  });

  it("rejects malformed rules", () => {
    for (const bad of [
      { redirects: {} },
      { redirects: [{ source: "/a" }] },
      { redirects: [{ source: "a", destination: "/b" }] },
      { redirects: [{ source: "/a", destination: "//evil.example" }] },
      { redirects: [{ source: "/a", destination: "javascript:alert(1)" }] },
      { redirects: [{ source: "/a", destination: "/b", statusCode: 200 }] },
      { rewrites: [{ source: "/a", destination: "/b c" }] },
      { headers: [{ source: "/a", headers: [{ key: "Bad Name", value: "x" }] }] },
      { headers: [{ source: "/a", headers: [{ key: "X-A", value: "x\r\nSet-Cookie: y" }] }] },
      { headers: [{ source: "/a", headers: [{ key: "Content-Length", value: "1" }] }] },
      { cleanUrls: "yes" },
      { redirects: [{ source: "/a", destination: "/b", has: {} }] },
      { redirects: [{ source: "/a", destination: "/b", has: [{ type: "ip", value: "1" }] }] },
      { redirects: [{ source: "/a", destination: "/b", has: [{ type: "header" }] }] },
      { redirects: [{ source: "/a", destination: "/b", has: [{ type: "host" }] }] },
      { redirects: [{ source: "/a", destination: "/b", missing: [{ type: "query", key: "q", value: "(" }] }] },
    ]) {
      expect(parseRouting(bad)).toHaveProperty("error");
    }
  });
});

describe("matchRule", () => {
  const request = (over: Partial<Record<"host" | "path", string>> & { h?: object; c?: object; q?: object } = {}) =>
    ({
      path: over.path ?? "/a",
      host: over.host ?? "example.com",
      header: (name) => (over.h as Record<string, string> | undefined)?.[name] ?? null,
      cookie: (name) => (over.c as Record<string, string> | undefined)?.[name] ?? null,
      query: (name) => (over.q as Record<string, string> | undefined)?.[name] ?? null,
    }) satisfies RuleRequest;
  const rule = (extra: object) => {
    const parsed = parseRouting({ redirects: [{ source: "/a", destination: "/b", ...extra }] });
    if ("error" in parsed || !parsed.routing) throw new Error("bad rule");
    return parsed.routing.redirects[0] as CompiledSource;
  };

  it("requires every has condition", () => {
    const r = rule({
      has: [
        { type: "header", key: "X-Beta" },
        { type: "query", key: "v", value: "\\d+" },
      ],
    });
    expect(matchRule(r, request({ h: { "x-beta": "1" }, q: { v: "42" } }))).toEqual({});
    expect(matchRule(r, request({ h: { "x-beta": "1" }, q: { v: "abc" } }))).toBeNull();
    expect(matchRule(r, request({ q: { v: "42" } }))).toBeNull();
    expect(matchRule(r, request({ path: "/other", h: { "x-beta": "1" }, q: { v: "42" } }))).toBeNull();
  });

  it("matches the whole value, not a part of it", () => {
    const r = rule({ has: [{ type: "host", value: "beta\\.example\\.com" }] });
    expect(matchRule(r, request({ host: "beta.example.com" }))).toEqual({});
    expect(matchRule(r, request({ host: "beta.example.com.evil.test" }))).toBeNull();
    expect(matchRule(r, request({ host: "notbeta.example.com" }))).toBeNull();
  });

  it("refuses when a missing condition holds", () => {
    const r = rule({ missing: [{ type: "cookie", key: "session" }] });
    expect(matchRule(r, request())).toEqual({});
    expect(matchRule(r, request({ c: { session: "abc" } }))).toBeNull();
  });

  it("offers named groups from a condition to the destination", () => {
    const r = rule({ has: [{ type: "query", key: "lang", value: "(?<lang>[a-z]{2})" }] });
    const params = matchRule(r, request({ q: { lang: "fr" } }));
    expect(params).toEqual({ lang: "fr" });
    expect(fillDestination("/:lang/home", params ?? {})).toBe("/fr/home");
  });
});
