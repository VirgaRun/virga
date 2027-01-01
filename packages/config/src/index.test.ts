import { describe, expect, it } from "vitest";
import { parseManifest, parseProjectConfig, slugifyProjectName, validateProjectName } from "./index";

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
