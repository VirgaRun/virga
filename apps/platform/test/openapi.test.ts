import { createApi, openapi } from "@virga/api";
import { describe, expect, it } from "vitest";

// The OpenAPI document is the API's contract. These tests keep it honest:
// every route must be described, and nothing may be described that does not exist.

const METHODS = ["get", "post", "put", "patch", "delete"];

function implemented(): string[] {
  const seen = new Set<string>();
  for (const route of createApi().routes) {
    const method = route.method.toLowerCase();
    if (!METHODS.includes(method)) continue; // middleware is registered as ALL
    seen.add(`${method} ${route.path.replace(/:([A-Za-z0-9_]+)/g, "{$1}")}`);
  }
  return [...seen].sort();
}

function described(): string[] {
  const out: string[] = [];
  for (const [path, item] of Object.entries(openapi.paths)) {
    for (const method of Object.keys(item)) {
      if (METHODS.includes(method)) out.push(`${method} ${path}`);
    }
  }
  return out.sort();
}

describe("OpenAPI document", () => {
  it("describes exactly the routes the API implements", () => {
    expect(described()).toEqual(implemented());
  });

  it("only refers to schemas that exist", () => {
    const names = new Set(Object.keys(openapi.components.schemas));
    const refs = [...JSON.stringify(openapi).matchAll(/"#\/components\/schemas\/([^"]+)"/g)].map((m) => m[1]);
    expect(refs.length).toBeGreaterThan(0);
    for (const name of refs) expect(names.has(name as string), `schema ${name}`).toBe(true);
  });

  it("declares every path parameter it uses", () => {
    for (const [path, item] of Object.entries(openapi.paths)) {
      const inPath = [...path.matchAll(/\{([^}]+)\}/g)].map((m) => m[1]);
      for (const operation of Object.values(item) as { parameters?: { name: string; in: string }[] }[]) {
        const declared = (operation.parameters ?? []).filter((p) => p.in === "path").map((p) => p.name);
        expect(declared.sort(), path).toEqual([...inPath].sort());
      }
    }
  });

  it("is served by the API without authentication", async () => {
    const res = await createApi().request("/v1/openapi.json", {}, {});
    expect(res.status).toBe(200);
    expect(((await res.json()) as { openapi: string }).openapi).toBe("3.1.0");
  });
});
