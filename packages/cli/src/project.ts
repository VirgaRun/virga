import { readFile, stat } from "node:fs/promises";
import { join } from "node:path";
import { parseProjectConfig, parseRouting, parseVercelConfig, ROUTING_KEYS } from "@virga/config";
import { CliError } from "./credentials";

export interface ResolvedProject {
  name?: string;
  /** Directory to upload, relative to the project root. */
  outputDirectory?: string;
  /** Where the settings came from, for the log line. */
  source: "virga.json" | "vercel.json" | ".vercel/output" | "defaults";
  warnings: string[];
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
 * from `vercel.json`, or the output of `vercel build`.
 */
export async function resolveProject(root: string): Promise<ResolvedProject> {
  const virga = await readIfPresent(join(root, "virga.json"));
  if (virga !== null) {
    const parsed = parseProjectConfig(virga);
    if ("error" in parsed) throw new CliError(parsed.error);
    const warnings: string[] = [];
    const routing = readRouting(virga, "virga.json", warnings);
    return { ...parsed.config, source: "virga.json", warnings, routing };
  }

  const warnings: string[] = [];
  let outputDirectory: string | undefined;
  let source: ResolvedProject["source"] = "defaults";
  let routing: Record<string, unknown> | undefined;

  const vercel = await readIfPresent(join(root, "vercel.json"));
  if (vercel !== null) {
    const parsed = parseVercelConfig(vercel);
    if ("error" in parsed) throw new CliError(parsed.error);
    source = "vercel.json";
    outputDirectory = parsed.config.outputDirectory;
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

  return { outputDirectory, source, warnings, routing };
}
