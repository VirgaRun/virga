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
      JSON.stringify({ outputDirectory: "dist", cleanUrls: true, redirects, installCommand: "npm ci", crons: [] }),
    );
    const project = await resolveProject(root);
    expect(project).toMatchObject({ outputDirectory: "dist", source: "vercel.json" });
    expect(project.routing).toEqual({ cleanUrls: true, redirects });
    expect(project.warnings).toHaveLength(1);
    expect(project.warnings[0]).toContain("crons, installCommand");
  });

  it("stops on a routing rule that is malformed, and accepts a rewrite to another site", async () => {
    await writeFile(join(root, "vercel.json"), JSON.stringify({ redirects: [{ source: "old", destination: "/new" }] }));
    await expect(resolveProject(root)).rejects.toThrow(/vercel.json: redirects\[0\]/);
    const rewrites = [{ source: "/api/(.*)", destination: "https://api.example.com/$1" }];
    await writeFile(join(root, "vercel.json"), JSON.stringify({ rewrites }));
    expect(await resolveProject(root)).toMatchObject({ warnings: [], routing: { rewrites } });
    await writeFile(
      join(root, "vercel.json"),
      JSON.stringify({ rewrites: [{ source: "/p/:host", destination: "https://:host/" }] }),
    );
    await expect(resolveProject(root)).rejects.toThrow(/vercel.json: rewrites\[0\]/);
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

  describe("frameworks", () => {
    const pkg = (deps: Record<string, string>, scripts: Record<string, string> = { build: "x" }) =>
      writeFile(join(root, "package.json"), JSON.stringify({ devDependencies: deps, scripts }));

    it("deploys the framework's build output when it is there", async () => {
      await pkg({ astro: "^5.0.0" });
      await writeFile(join(root, "pnpm-lock.yaml"), "");
      await mkdir(join(root, "dist"));
      const project = await resolveProject(root);
      expect(project).toMatchObject({ outputDirectory: "dist", source: "framework", buildCommand: "pnpm run build" });
      expect(project.framework?.slug).toBe("astro");
      expect(project.missingOutput).toBeUndefined();
    });

    it("finds the package manager of a monorepo from a lock file further up", async () => {
      await writeFile(join(root, "yarn.lock"), "");
      const app = join(root, "apps", "web");
      await mkdir(app, { recursive: true });
      await writeFile(
        join(app, "package.json"),
        JSON.stringify({ devDependencies: { vite: "1" }, scripts: { build: "x" } }),
      );
      expect((await resolveProject(app)).buildCommand).toBe("yarn run build");
    });

    it("says what is missing when the project has not been built", async () => {
      await pkg({ next: "15.0.0", react: "19.0.0" });
      const project = await resolveProject(root);
      expect(project.framework?.slug).toBe("nextjs");
      expect(project.outputDirectory).toBeUndefined();
      expect(project.missingOutput).toEqual(["out"]);
      expect(project.buildCommand).toBe("npm run build");
    });

    it("tries each place a framework may write to", async () => {
      await pkg({ vitepress: "^1.0.0" });
      await mkdir(join(root, "docs", ".vitepress", "dist"), { recursive: true });
      expect((await resolveProject(root)).outputDirectory).toBe("docs/.vitepress/dist");
    });

    it("lets a config file name the directory, the framework and the build command", async () => {
      await pkg({ vite: "^6.0.0" });
      await mkdir(join(root, "dist"));
      await writeFile(
        join(root, "vercel.json"),
        JSON.stringify({ outputDirectory: "public", buildCommand: "make site" }),
      );
      expect(await resolveProject(root)).toMatchObject({
        outputDirectory: "public",
        source: "vercel.json",
        buildCommand: "make site",
      });

      await writeFile(join(root, "virga.json"), JSON.stringify({ framework: "gatsby" }));
      const named = await resolveProject(root);
      expect(named.framework?.slug).toBe("gatsby");
      expect(named.missingOutput).toEqual(["public"]);

      await writeFile(join(root, "virga.json"), JSON.stringify({ framework: null }));
      const none = await resolveProject(root);
      expect(none.framework).toBeUndefined();
      expect(none.outputDirectory).toBeUndefined();
      expect(none.hasPackageJson).toBe(true);

      await writeFile(join(root, "virga.json"), JSON.stringify({ framework: "no-such-thing" }));
      expect((await resolveProject(root)).warnings[0]).toContain('Unknown framework "no-such-thing"');
    });

    it("recognises a site generator that is not an npm package", async () => {
      await writeFile(join(root, "hugo.toml"), "");
      await mkdir(join(root, "public"));
      const project = await resolveProject(root);
      expect(project).toMatchObject({ outputDirectory: "public", source: "framework" });
      expect(project.buildCommand).toBeUndefined();
    });

    it("prefers the output of vercel build over a guess", async () => {
      await pkg({ astro: "^5.0.0" });
      await mkdir(join(root, "dist"));
      await mkdir(join(root, ".vercel", "output", "static"), { recursive: true });
      expect(await resolveProject(root)).toMatchObject({ source: ".vercel/output" });
    });

    it("survives a package.json that is not valid JSON", async () => {
      await writeFile(join(root, "package.json"), "{ not json");
      expect(await resolveProject(root)).toMatchObject({ source: "defaults", hasPackageJson: true });
    });
  });
});
