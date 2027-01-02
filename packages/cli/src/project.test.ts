import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { resolveProject } from "./project";

let root: string;
beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), "virga-project-"));
});
afterEach(() => rm(root, { recursive: true, force: true }));

describe("resolveProject", () => {
  it("falls back to defaults in an empty directory", async () => {
    expect(await resolveProject(root)).toEqual({ outputDirectory: undefined, source: "defaults", warnings: [] });
  });

  it("prefers virga.json over vercel.json", async () => {
    await writeFile(join(root, "virga.json"), '{"name":"site","outputDirectory":"out"}');
    await writeFile(join(root, "vercel.json"), '{"outputDirectory":"dist"}');
    expect(await resolveProject(root)).toMatchObject({ name: "site", outputDirectory: "out", source: "virga.json" });
  });

  it("reads outputDirectory and routing from vercel.json, and names what it cannot apply", async () => {
    const redirects = [{ source: "/old", destination: "/new" }];
    await writeFile(
      join(root, "vercel.json"),
      JSON.stringify({ outputDirectory: "dist", cleanUrls: true, redirects, buildCommand: "npm run build", crons: [] }),
    );
    const project = await resolveProject(root);
    expect(project).toMatchObject({ outputDirectory: "dist", source: "vercel.json" });
    expect(project.routing).toEqual({ cleanUrls: true, redirects });
    expect(project.warnings).toHaveLength(1);
    expect(project.warnings[0]).toContain("crons, buildCommand");
  });

  it("stops on a routing rule that is malformed, and warns about one it must skip", async () => {
    await writeFile(join(root, "vercel.json"), JSON.stringify({ redirects: [{ source: "old", destination: "/new" }] }));
    await expect(resolveProject(root)).rejects.toThrow(/vercel.json: redirects\[0\]/);
    await writeFile(
      join(root, "vercel.json"),
      JSON.stringify({ rewrites: [{ source: "/api/(.*)", destination: "https://api.example.com/$1" }] }),
    );
    expect((await resolveProject(root)).warnings[0]).toContain("not supported yet");
  });

  it("uses the output of `vercel build`, and warns about functions", async () => {
    await mkdir(join(root, ".vercel", "output", "static"), { recursive: true });
    await mkdir(join(root, ".vercel", "output", "functions"), { recursive: true });
    const project = await resolveProject(root);
    expect(project.outputDirectory).toBe(join(".vercel", "output", "static"));
    expect(project.source).toBe(".vercel/output");
    expect(project.warnings[0]).toContain("server functions");
  });

  it("reports a broken vercel.json instead of ignoring it", async () => {
    await writeFile(join(root, "vercel.json"), "{");
    await expect(resolveProject(root)).rejects.toThrow(/vercel.json is not valid JSON/);
  });
});
