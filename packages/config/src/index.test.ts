import { describe, expect, it } from "vitest";
import {
  parseGitMeta,
  parseManifest,
  parseProjectConfig,
  slugifyProjectName,
  validateCustomDomain,
  validateProjectName,
} from "./index";

const sha = "a".repeat(64);

describe("validateProjectName", () => {
  it("accepts DNS-safe names", () => {
    expect(validateProjectName("my-site-2")).toBeNull();
  });
  it("rejects bad names", () => {
    for (const name of ["", "-a", "a-", "A", "a_b", "a--b", "www", "a".repeat(41)]) {
      expect(validateProjectName(name), name).not.toBeNull();
    }
  });
});

describe("slugifyProjectName", () => {
  it("makes names valid", () => {
    expect(slugifyProjectName("@acme/My Cool_Site!")).toBe("my-cool-site");
  });
});

describe("parseManifest", () => {
  it("accepts a clean manifest", () => {
    expect(parseManifest([{ path: "/index.html", sha256: sha, size: 3 }])).toEqual({
      files: [{ path: "/index.html", sha256: sha, size: 3 }],
    });
  });
  it("rejects traversal, duplicates and bad hashes", () => {
    const bad = [
      [{ path: "/../x", sha256: sha, size: 1 }],
      [{ path: "x", sha256: sha, size: 1 }],
      [{ path: "/a//b", sha256: sha, size: 1 }],
      [{ path: "/a", sha256: "nope", size: 1 }],
      [{ path: "/a", sha256: sha, size: -1 }],
      [
        { path: "/a", sha256: sha, size: 1 },
        { path: "/a", sha256: sha, size: 1 },
      ],
      [],
    ];
    for (const input of bad) expect(parseManifest(input)).toHaveProperty("error");
  });
});

describe("parseProjectConfig", () => {
  it("reads name and outputDirectory", () => {
    expect(parseProjectConfig('{"name":"site","outputDirectory":"dist"}')).toEqual({
      config: { name: "site", outputDirectory: "dist" },
    });
  });
  it("reports invalid JSON and invalid names", () => {
    expect(parseProjectConfig("{")).toHaveProperty("error");
    expect(parseProjectConfig('{"name":"Bad Name"}')).toHaveProperty("error");
  });
});

describe("parseGitMeta", () => {
  const sha = "a".repeat(40);
  it("accepts nothing, and a well-formed value", () => {
    expect(parseGitMeta(undefined)).toEqual({ git: null });
    expect(parseGitMeta({ repo: "acme/site", sha, ref: "feat/new-page", extra: 1 })).toEqual({
      git: { repo: "acme/site", sha, ref: "feat/new-page" },
    });
  });

  it("rejects values that could break a link or a page", () => {
    for (const bad of [
      { repo: "acme", sha, ref: "main" },
      { repo: "acme/site/../../x", sha, ref: "main" },
      { repo: 'acme/si"te', sha, ref: "main" },
      { repo: "acme/site", sha: "abc123", ref: "main" },
      { repo: "acme/site", sha: "A".repeat(40), ref: "main" },
      { repo: "acme/site", sha, ref: "has space" },
      { repo: "acme/site", sha, ref: "" },
      "acme/site",
    ]) {
      expect(parseGitMeta(bad)).toHaveProperty("error");
    }
  });
});

describe("validateCustomDomain", () => {
  it("accepts ordinary domains", () => {
    for (const ok of ["example.com", "www.example.com", "a-b.example.co.uk", "xn--bcher-kva.example"]) {
      expect(validateCustomDomain(ok)).toBeNull();
    }
  });

  it("rejects anything that is not a plain lowercase hostname", () => {
    for (const bad of [
      "",
      "localhost",
      "Example.com",
      "https://example.com",
      "example.com/path",
      "-a.example.com",
      "a..com",
      "*.example.com",
      "192.168.0.1",
      "example.com:443",
      5,
    ]) {
      expect(validateCustomDomain(bad)).not.toBeNull();
    }
  });
});
