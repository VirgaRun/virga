import { createHash } from "node:crypto";
import { readdir, readFile, stat } from "node:fs/promises";
import { join } from "node:path";
import { MAX_FILE_SIZE_BYTES, MAX_FILES_PER_DEPLOYMENT, type ManifestFile } from "@virga/config";
import { CliError } from "./credentials";

export interface LocalFile extends ManifestFile {
  absolutePath: string;
}

/** Dot entries that are meant to be public. Every other dotfile stays local. */
const ALLOWED_DOT_ENTRIES = new Set([".well-known"]);
const SKIPPED_DIRECTORIES = new Set(["node_modules"]);

/**
 * List the files to deploy. Dotfiles (`.env`, `.git`, ...) and `node_modules`
 * are never uploaded, and symlinks are not followed, so a deploy cannot leak
 * files from outside the directory.
 */
export async function collectFiles(root: string): Promise<LocalFile[]> {
  const info = await stat(root).catch(() => null);
  if (!info?.isDirectory()) throw new CliError(`${root} is not a directory.`);

  const files: LocalFile[] = [];
  async function walk(dir: string, urlPrefix: string): Promise<void> {
    const entries = await readdir(dir, { withFileTypes: true });
    entries.sort((a, b) => (a.name < b.name ? -1 : 1));
    for (const entry of entries) {
      if (entry.name.startsWith(".") && !ALLOWED_DOT_ENTRIES.has(entry.name)) continue;
      const absolutePath = join(dir, entry.name);
      const path = `${urlPrefix}/${entry.name}`;
      if (entry.isDirectory()) {
        if (SKIPPED_DIRECTORIES.has(entry.name)) continue;
        await walk(absolutePath, path);
      } else if (entry.isFile()) {
        const bytes = await readFile(absolutePath);
        if (bytes.byteLength > MAX_FILE_SIZE_BYTES) {
          throw new CliError(`${path} is larger than ${MAX_FILE_SIZE_BYTES / 1024 / 1024} MB.`);
        }
        files.push({
          path,
          absolutePath,
          size: bytes.byteLength,
          sha256: createHash("sha256").update(bytes).digest("hex"),
        });
        if (files.length > MAX_FILES_PER_DEPLOYMENT) {
          throw new CliError(`More than ${MAX_FILES_PER_DEPLOYMENT} files; is this the right directory?`);
        }
      }
    }
  }
  await walk(root, "");
  if (files.length === 0) throw new CliError(`${root} has no files to deploy.`);
  return files;
}
