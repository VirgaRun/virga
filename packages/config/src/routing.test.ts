import { describe, expect, it } from "vitest";
import { type CompiledSource, compileSource, fillDestination, matchSource, parseRouting } from "./routing";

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

  it("skips what it cannot honour, with a warning", () => {
    const parsed = parseRouting({
      redirects: [{ source: "/a", destination: "/b", has: [{ type: "host", value: "x" }] }],
      rewrites: [{ source: "/api/(.*)", destination: "https://api.example.com/$1" }],
    });
    if ("error" in parsed) throw new Error(parsed.error);
    expect(parsed.routing).toBeNull();
    expect(parsed.warnings).toHaveLength(2);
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
    ]) {
      expect(parseRouting(bad)).toHaveProperty("error");
    }
  });
});
