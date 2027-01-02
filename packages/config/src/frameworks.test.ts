import { describe, expect, it } from "vitest";
import { defaultBuildCommand, detectFramework, FRAMEWORKS, frameworkBySlug } from "./frameworks";

const detect = (packages: string[], files: string[] = []) => detectFramework({ packages, files })?.slug;

describe("detectFramework", () => {
  it("recognises a framework by a package it depends on", () => {
    expect(detect(["astro"])).toBe("astro");
    expect(detect(["react", "react-dom", "next"])).toBe("nextjs");
    expect(detect(["react-scripts", "react"])).toBe("create-react-app");
    expect(detect(["@11ty/eleventy"])).toBe("eleventy");
  });

  it("prefers the framework over the tool it is built on", () => {
    expect(detect(["vite", "astro"])).toBe("astro");
    expect(detect(["vite", "@sveltejs/kit", "svelte"])).toBe("sveltekit-1");
    expect(detect(["vite", "vitepress"])).toBe("vitepress");
    expect(detect(["vite", "@react-router/dev"])).toBe("react-router");
    expect(detect(["vite", "react"])).toBe("vite");
  });

  it("recognises tools that are not npm packages by their config file", () => {
    expect(detect([], ["hugo.toml", "content"])).toBe("hugo");
    expect(detect([], ["_config.yml", "Gemfile"])).toBe("jekyll");
    expect(detect([], ["mkdocs.yml"])).toBe("mkdocs");
    // Hexo and Jekyll share a config file name; the package decides.
    expect(detect(["hexo"], ["_config.yml"])).toBe("hexo");
  });

  it("returns nothing for a plain directory", () => {
    expect(detect([], ["index.html"])).toBeUndefined();
    expect(detect(["lodash"])).toBeUndefined();
  });
});

describe("presets", () => {
  it("have unique slugs, a name and somewhere to look", () => {
    expect(new Set(FRAMEWORKS.map((p) => p.slug)).size).toBe(FRAMEWORKS.length);
    for (const preset of FRAMEWORKS) {
      expect(preset.name.length).toBeGreaterThan(0);
      expect(preset.output.length).toBeGreaterThan(0);
      for (const dir of preset.output) expect(dir.startsWith("/") || dir.includes("..")).toBe(false);
    }
    expect(frameworkBySlug("nextjs")?.output).toEqual(["out"]);
    expect(frameworkBySlug("no-such-framework")).toBeUndefined();
  });
});

describe("defaultBuildCommand", () => {
  it("follows the lock file", () => {
    expect(defaultBuildCommand(["package.json", "pnpm-lock.yaml"])).toBe("pnpm run build");
    expect(defaultBuildCommand(["yarn.lock"])).toBe("yarn run build");
    expect(defaultBuildCommand(["bun.lock"])).toBe("bun run build");
    expect(defaultBuildCommand(["package-lock.json"])).toBe("npm run build");
    expect(defaultBuildCommand([])).toBe("npm run build");
  });
});
