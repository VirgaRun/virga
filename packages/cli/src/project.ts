import { readdir, readFile, stat } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import {
  defaultBuildCommand,
  detectFramework,
  type FrameworkPreset,
  frameworkBySlug,
  parseProjectConfig,
  parseRouting,
  parseVercelConfig,
  ROUTING_KEYS,
} from "@virga/config";
import { CliError } from "./credentials";

export interface ResolvedProject {
  name?: string;
  /** Directory to upload, relative to the project root. */
  outputDirectory?: string;
  /** Where the settings came from, for the log line. */
  source: "virga.json" | "vercel.json" | ".vercel/output" | "framework" | "defaults";
  warnings: string[];
  /** The framework the project is built with, if Virga has a preset for it. */
  framework?: FrameworkPreset;
  /** Set when the framework is known and none of the places its build writes to exist. */
  missingOutput?: string[];
  /** What `virga build` runs. */
  buildCommand?: string;
  /** True when the root has a package.json: it is a project, not a folder of files. */
  hasPackageJson?: boolean;
  /** Raw redirects, rewrites, headers, cleanUrls and trailingSlash, as written in the config file. */
  routing?: Record<string, unknown>;
}

/** Where Vercel's Build Output API puts the static files of a built project. */
const VERCEL_BUILD_OUTPUT = join(".vercel", "output", "static");

/** Pick the routing keys out of a config file, and check them before anything is uploaded. */
function readRouting(text: string, file: string, warnings: string[]): Record<string, unknown> | undefined {
  const raw = JSON.parse(text) as Record<string, unknown>;
  const routing: Record<string, unknown> = {};
  for (const key of ROUTING_KEYS) if (raw[key] !== undefined) routing[key] = raw[key];
  if (Object.keys(routing).length === 0) return undefined;
  const parsed = parseRouting(routing);
  if ("error" in parsed) throw new CliError(`${file}: ${parsed.error}`);
  for (const warning of parsed.warnings) warnings.push(`${file}: ${warning}`);
  return routing;
}

async function readIfPresent(path: string): Promise<string | null> {
  try {
    return await readFile(path, "utf8");
  } catch {
    return null;
  }
}

/**
 * Work out what to deploy from a project directory. `virga.json` wins. Without
 * it, a Vercel project is understood as far as Virga can: `outputDirectory`
 * from `vercel.json`, or the output of `vercel build`. With no directory named
 * anywhere, the framework's usual build output is used if it is there.
 */
export async function resolveProject(root: string): Promise<ResolvedProject> {
  const { project, framework: named, buildCommand } = await readConfig(root);
  const files = await readdir(root).catch(() => [] as string[]);
  const manifest = await readPackageJson(root);

  let framework: FrameworkPreset | undefined;
  if (named === null) {
    // "framework": null means: treat this as plain files.
  } else if (named !== undefined) {
    framework = frameworkBySlug(named);
    if (!framework) project.warnings.push(`Unknown framework "${named}"; deploying without a preset.`);
  } else {
    framework = detectFramework({ packages: manifest?.packages ?? [], files });
  }

  if (framework) project.framework = framework;
  if (manifest) project.hasPackageJson = true;
  if (buildCommand) project.buildCommand = buildCommand;
  else if (manifest?.hasBuildScript) project.buildCommand = defaultBuildCommand(await lockFiles(root, files));

  if (!project.outputDirectory && framework) {
    for (const candidate of framework.output) {
      const found = await stat(join(root, candidate)).catch(() => null);
      if (found?.isDirectory()) {
        project.outputDirectory = candidate;
        if (project.source === "defaults") project.source = "framework";
        break;
      }
    }
    if (!project.outputDirectory) project.missingOutput = framework.output;
  }
  return project;
}

const LOCK_FILES = ["pnpm-lock.yaml", "yarn.lock", "bun.lock", "bun.lockb", "package-lock.json"];

/**
 * The lock files that say which package manager the project uses. In a
 * monorepo the lock file is in a directory above, so look upwards until one
 * is found.
 */
async function lockFiles(root: string, rootFiles: string[]): Promise<string[]> {
  let dir = resolve(root);
  let files = rootFiles;
  for (let depth = 0; depth < 8; depth++) {
    const found = files.filter((name) => LOCK_FILES.includes(name));
    if (found.length > 0) return found;
    const parent = dirname(dir);
    if (parent === dir) break;
    dir = parent;
    files = await readdir(dir).catch(() => [] as string[]);
  }
  return [];
}

async function readPackageJson(root: string): Promise<{ packages: string[]; hasBuildScript: boolean } | null> {
  const text = await readIfPresent(join(root, "package.json"));
  if (text === null) return null;
  try {
    const raw = JSON.parse(text) as Record<string, unknown>;
    const names = (value: unknown) => (value && typeof value === "object" ? Object.keys(value) : []);
    return {
      packages: [...names(raw.dependencies), ...names(raw.devDependencies)],
      hasBuildScript: typeof (raw.scripts as Record<string, unknown> | undefined)?.build === "string",
    };
  } catch {
    // A broken package.json is the build's problem to report, not the deploy's.
    return { packages: [], hasBuildScript: false };
  }
}

/** What the config files say, before looking at the framework. */
async function readConfig(
  root: string,
): Promise<{ project: ResolvedProject; framework?: string | null; buildCommand?: string }> {
  const virga = await readIfPresent(join(root, "virga.json"));
  if (virga !== null) {
    const parsed = parseProjectConfig(virga);
    if ("error" in parsed) throw new CliError(parsed.error);
    const warnings: string[] = [];
    const routing = readRouting(virga, "virga.json", warnings);
    const { framework, buildCommand, ...rest } = parsed.config;
    return { project: { ...rest, source: "virga.json", warnings, routing }, framework, buildCommand };
  }

  const warnings: string[] = [];
  let outputDirectory: string | undefined;
  let source: ResolvedProject["source"] = "defaults";
  let routing: Record<string, unknown> | undefined;
  let framework: string | null | undefined;
  let buildCommand: string | undefined;

  const vercel = await readIfPresent(join(root, "vercel.json"));
  if (vercel !== null) {
    const parsed = parseVercelConfig(vercel);
    if ("error" in parsed) throw new CliError(parsed.error);
    source = "vercel.json";
    outputDirectory = parsed.config.outputDirectory;
    framework = parsed.config.framework;
    buildCommand = parsed.config.buildCommand;
    routing = readRouting(vercel, "vercel.json", warnings);
    if (parsed.config.unsupported.length > 0) {
      warnings.push(
        `vercel.json settings that Virga does not apply yet: ${parsed.config.unsupported.join(", ")}. The site is deployed without them.`,
      );
    }
  }

  if (!outputDirectory) {
    const built = await stat(join(root, VERCEL_BUILD_OUTPUT)).catch(() => null);
    if (built?.isDirectory()) {
      outputDirectory = VERCEL_BUILD_OUTPUT;
      if (source === "defaults") source = ".vercel/output";
      const functions = await stat(join(root, ".vercel", "output", "functions")).catch(() => null);
      if (functions?.isDirectory()) {
        warnings.push(
          "This build has server functions in .vercel/output/functions. Virga deploys only its static files for now.",
        );
      }
    }
  }

  return { project: { outputDirectory, source, warnings, routing }, framework, buildCommand };
}
