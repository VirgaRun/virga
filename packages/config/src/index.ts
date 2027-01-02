/**
 * Shared rules for project names, deployment manifests and the `virga.json`
 * project file. Used by the CLI (before upload) and the API (on receipt), so
 * both sides agree on what is valid.
 */

export const MAX_PROJECT_NAME_LENGTH = 40;
export const MAX_FILES_PER_DEPLOYMENT = 20_000;
export const MAX_FILE_SIZE_BYTES = 25 * 1024 * 1024;
export const MAX_PATH_LENGTH = 512;

/** Names that would shadow platform hostnames under the deploy domain. */
export const RESERVED_PROJECT_NAMES = new Set(["www", "api", "app", "admin", "dashboard", "virga"]);

const PROJECT_NAME_RE = /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/;

/** A project name is also its DNS label, so it follows hostname rules. */
export function validateProjectName(name: string): string | null {
  if (name.length === 0) return "Project name is empty.";
  if (name.length > MAX_PROJECT_NAME_LENGTH) {
    return `Project name is longer than ${MAX_PROJECT_NAME_LENGTH} characters.`;
  }
  if (!PROJECT_NAME_RE.test(name)) {
    return "Project name may only contain lowercase letters, digits and hyphens, and must start and end with a letter or digit.";
  }
  if (name.includes("--")) return "Project name may not contain consecutive hyphens.";
  if (RESERVED_PROJECT_NAMES.has(name)) return `"${name}" is a reserved name.`;
  return null;
}

/** Turn a folder or package name into a valid project name where possible. */
export function slugifyProjectName(input: string): string {
  return input
    .toLowerCase()
    .replace(/^@[^/]+\//, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, MAX_PROJECT_NAME_LENGTH)
    .replace(/-+$/g, "");
}

export type DeploymentTarget = "preview" | "production";

export interface ManifestFile {
  /** Absolute URL path of the file, always starting with "/". */
  path: string;
  /** Lowercase hex SHA-256 of the file contents. */
  sha256: string;
  size: number;
}

const SHA256_RE = /^[0-9a-f]{64}$/;

export function isSha256(value: unknown): value is string {
  return typeof value === "string" && SHA256_RE.test(value);
}

export function validateManifestPath(path: string): string | null {
  if (!path.startsWith("/")) return "must start with /";
  if (path.length > MAX_PATH_LENGTH) return `is longer than ${MAX_PATH_LENGTH} characters`;
  if (path.endsWith("/")) return "must name a file, not a directory";
  if (path.includes("\\") || path.includes("\0")) return "contains a forbidden character";
  for (const segment of path.slice(1).split("/")) {
    if (segment === "" || segment === "." || segment === "..") return "contains an empty or relative segment";
  }
  return null;
}

/** Validate an untrusted manifest. Returns the clean list or an error message. */
export function parseManifest(input: unknown): { files: ManifestFile[] } | { error: string } {
  if (!Array.isArray(input)) return { error: "files must be an array." };
  if (input.length === 0) return { error: "A deployment needs at least one file." };
  if (input.length > MAX_FILES_PER_DEPLOYMENT) {
    return { error: `A deployment may hold at most ${MAX_FILES_PER_DEPLOYMENT} files.` };
  }
  const seen = new Set<string>();
  const files: ManifestFile[] = [];
  for (const item of input) {
    if (typeof item !== "object" || item === null) return { error: "Each file must be an object." };
    const { path, sha256, size } = item as Record<string, unknown>;
    if (typeof path !== "string") return { error: "Each file needs a path." };
    const pathError = validateManifestPath(path);
    if (pathError) return { error: `Path ${JSON.stringify(path)} ${pathError}.` };
    if (seen.has(path)) return { error: `Path ${JSON.stringify(path)} is listed twice.` };
    if (!isSha256(sha256)) return { error: `File ${path} needs a lowercase hex sha256.` };
    if (typeof size !== "number" || !Number.isInteger(size) || size < 0) {
      return { error: `File ${path} needs a whole, non-negative size.` };
    }
    if (size > MAX_FILE_SIZE_BYTES) {
      return { error: `File ${path} is larger than ${MAX_FILE_SIZE_BYTES / 1024 / 1024} MB.` };
    }
    seen.add(path);
    files.push({ path, sha256, size });
  }
  return { files };
}

/** The `virga.json` file at the root of a project. */
export interface ProjectConfig {
  name?: string;
  /** Directory to upload, relative to the project root. Defaults to ".". */
  outputDirectory?: string;
  /** What `virga build` runs. Defaults to the package manager's build script. */
  buildCommand?: string;
  /** A framework slug such as "astro", or null for none. Unset means: detect it. */
  framework?: string | null;
}

/** Read `buildCommand` and `framework`, which virga.json and vercel.json share. */
function readBuildSettings(
  raw: Record<string, unknown>,
  file: string,
): { buildCommand?: string; framework?: string | null } | { error: string } {
  const out: { buildCommand?: string; framework?: string | null } = {};
  if (raw.buildCommand !== undefined && raw.buildCommand !== null) {
    if (typeof raw.buildCommand !== "string" || raw.buildCommand.trim().length === 0) {
      return { error: `${file}: buildCommand must be a non-empty string.` };
    }
    out.buildCommand = raw.buildCommand;
  }
  if (raw.framework !== undefined) {
    if (raw.framework !== null && typeof raw.framework !== "string") {
      return { error: `${file}: framework must be a string or null.` };
    }
    out.framework = raw.framework;
  }
  return out;
}

export function parseProjectConfig(text: string): { config: ProjectConfig } | { error: string } {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch (e) {
    return { error: `virga.json is not valid JSON: ${(e as Error).message}` };
  }
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) {
    return { error: "virga.json must contain a JSON object." };
  }
  const { name, outputDirectory } = raw as Record<string, unknown>;
  const config: ProjectConfig = {};
  if (name !== undefined) {
    if (typeof name !== "string") return { error: "virga.json: name must be a string." };
    const nameError = validateProjectName(name);
    if (nameError) return { error: `virga.json: ${nameError}` };
    config.name = name;
  }
  if (outputDirectory !== undefined) {
    if (typeof outputDirectory !== "string" || outputDirectory.length === 0) {
      return { error: "virga.json: outputDirectory must be a non-empty string." };
    }
    config.outputDirectory = outputDirectory;
  }
  const build = readBuildSettings(raw as Record<string, unknown>, "virga.json");
  if ("error" in build) return build;
  return { config: { ...config, ...build } };
}

/**
 * Settings from a Vercel project's `vercel.json` that Virga understands, so a
 * project can be deployed to Virga without rewriting its configuration.
 */
export interface VercelConfig {
  outputDirectory?: string;
  buildCommand?: string;
  framework?: string | null;
  /** Keys that are present but that Virga does not apply yet. */
  unsupported: string[];
}

/** `vercel.json` keys that change how a site is built or served, and are not applied yet. */
const VERCEL_KEYS_NOT_APPLIED = [
  "routes",
  "functions",
  "crons",
  "regions",
  "images",
  "installCommand",
  "devCommand",
  "ignoreCommand",
  "git",
  "github",
];

export function parseVercelConfig(text: string): { config: VercelConfig } | { error: string } {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch (e) {
    return { error: `vercel.json is not valid JSON: ${(e as Error).message}` };
  }
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) {
    return { error: "vercel.json must contain a JSON object." };
  }
  const record = raw as Record<string, unknown>;
  const config: VercelConfig = { unsupported: VERCEL_KEYS_NOT_APPLIED.filter((key) => record[key] !== undefined) };
  if (typeof record.outputDirectory === "string" && record.outputDirectory.length > 0) {
    config.outputDirectory = record.outputDirectory;
  }
  const build = readBuildSettings(record, "vercel.json");
  if ("error" in build) return build;
  return { config: { ...config, ...build } };
}

/** Where a deployment's files came from, when the deploy ran from a Git checkout. */
export interface GitMeta {
  /** `owner/name` on GitHub. */
  repo: string;
  /** Full commit hash. */
  sha: string;
  /** Branch or tag name. */
  ref: string;
}

const GIT_REPO = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})\/[A-Za-z0-9._-]{1,100}$/;
const GIT_SHA = /^[0-9a-f]{40}(?:[0-9a-f]{24})?$/;
/** A branch or tag name: printable, with none of the characters Git forbids in a ref. */
/** Whether a string is safe to store and show as a branch or tag name. */
export function isGitRef(ref: string): boolean {
  if (ref.length === 0 || ref.length > 255) return false;
  for (const ch of ref) {
    const code = ch.charCodeAt(0);
    if (code <= 0x20 || code === 0x7f || "~^:?*[\\".includes(ch)) return false;
  }
  return true;
}

/** Normalise and check a GitHub repository name such as "Owner/Name". Returns it in lowercase, or null. */
export function normalizeGitRepo(repo: unknown): string | null {
  return typeof repo === "string" && GIT_REPO.test(repo) ? repo.toLowerCase() : null;
}

/**
 * Validate untrusted Git metadata. It is shown in the dashboard and used to
 * build links, so each field is matched against a strict pattern.
 */
export function parseGitMeta(input: unknown): { git: GitMeta | null } | { error: string } {
  if (input === undefined || input === null) return { git: null };
  if (typeof input !== "object" || Array.isArray(input)) return { error: "git must be an object." };
  const { repo, sha, ref } = input as Record<string, unknown>;
  if (typeof repo !== "string" || !GIT_REPO.test(repo)) return { error: 'git.repo must look like "owner/name".' };
  if (typeof sha !== "string" || !GIT_SHA.test(sha)) return { error: "git.sha must be a full lowercase commit hash." };
  if (typeof ref !== "string" || !isGitRef(ref)) return { error: "git.ref must be a branch or tag name." };
  return { git: { repo, sha, ref } };
}

export * from "./env";
export * from "./frameworks";
export * from "./routing";

const DNS_LABEL = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;

/**
 * Check a custom domain such as "example.com" or "www.example.com". Returns
 * an error message, or null. The name must already be lowercase.
 */
export function validateCustomDomain(hostname: unknown): string | null {
  if (typeof hostname !== "string" || hostname.length === 0) return "A domain is needed, for example www.example.com.";
  if (hostname.length > 253) return "That domain is too long.";
  if (hostname !== hostname.toLowerCase()) return "Write the domain in lowercase.";
  const labels = hostname.split(".");
  if (labels.length < 2) return "A domain needs at least two parts, for example example.com.";
  if (!labels.every((label) => DNS_LABEL.test(label))) {
    return "A domain may contain only letters, digits, hyphens and dots. Leave out https:// and any path.";
  }
  if (/^\d+$/.test(labels[labels.length - 1] as string)) return "An IP address cannot be used as a domain.";
  return null;
}
