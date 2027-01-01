import { mkdir, mkdtemp, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { collectFiles } from "./files";

let root: string;

beforeAll(async () => {
  root = await mkdtemp(join(tmpdir(), "virga-cli-"));
  await mkdir(join(root, "site", "assets"), { recursive: true });
  await mkdir(join(root, "site", ".well-known"));
  await mkdir(join(root, "site", ".git"));
  await mkdir(join(root, "site", "node_modules", "x"), { recursive: true });
  await writeFile(join(root, "secret.txt"), "outside");
  await writeFile(join(root, "site", "index.html"), "hello");
  await writeFile(join(root, "site", "assets", "app.js"), "1");
  await writeFile(join(root, "site", ".env"), "SECRET=1");
  await writeFile(join(root, "site", ".git", "config"), "x");
  await writeFile(join(root, "site", ".well-known", "security.txt"), "x");
  await writeFile(join(root, "site", "node_modules", "x", "index.js"), "x");
  await symlink(join(root, "secret.txt"), join(root, "site", "link.txt"));
});

afterAll(() => rm(root, { recursive: true, force: true }));

describe("collectFiles", () => {
  it("skips dotfiles, node_modules and symlinks", async () => {
    const files = await collectFiles(join(root, "site"));
    expect(files.map((f) => f.path)).toEqual(["/.well-known/security.txt", "/assets/app.js", "/index.html"]);
  });

  it("hashes file contents", async () => {
    const files = await collectFiles(join(root, "site"));
    const index = files.find((f) => f.path === "/index.html")!;
    expect(index.size).toBe(5);
    expect(index.sha256).toBe("2cf24dba5fb0a30e26e83b2ac5b9e29e1b161e5c1fa7425e73043362938b9824");
  });

  it("refuses a missing directory", async () => {
    await expect(collectFiles(join(root, "nope"))).rejects.toThrow(/not a directory/);
  });
});
