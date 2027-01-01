import { readFile, stat } from "node:fs/promises";
import { join } from "node:path";
import { parseProjectConfig, parseVercelConfig } from "@virga/config";
import { CliError } from "./credentials";

export interface ResolvedProject {
  name?: string;
  /** Directory to upload, relative to the project root. */
  outputDirectory?: string;
  /** Where the settings came from, for the log line. */
  source: "virga.json" | "vercel.json" | ".vercel/output" | "defaults";
  warnings: string[];
}

/** Where Vercel's Build Output API puts the static files of a built project. */
const VERCEL_BUILD_OUTPUT = join(".vercel", "output", "static");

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
    return { ...parsed.config, source: "virga.json", warnings: [] };
  }

  const warnings: string[] = [];
  let outputDirectory: string | undefined;
  let source: ResolvedProject["source"] = "defaults";

  const vercel = await readIfPresent(join(root, "vercel.json"));
  if (vercel !== null) {
    const parsed = parseVercelConfig(vercel);
    if ("error" in parsed) throw new CliError(parsed.error);
    source = "vercel.json";
    outputDirectory = parsed.config.outputDirectory;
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

  return { outputDirectory, source, warnings };
}
