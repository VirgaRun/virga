import { CliError } from "./credentials";

/**
 * The text of a virga.json that names `name` as the project, keeping whatever
 * else the file already holds. Returns null if the file already says so.
 */
export function linkedConfig(existing: string | null, name: string): { text: string; previous: string | null } | null {
  let config: Record<string, unknown> = {};
  if (existing !== null && existing.trim() !== "") {
    let parsed: unknown;
    try {
      parsed = JSON.parse(existing);
    } catch (e) {
      throw new CliError(`virga.json is not valid JSON, so it was left alone: ${(e as Error).message}`);
    }
    if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
      throw new CliError("virga.json does not hold an object, so it was left alone.");
    }
    config = parsed as Record<string, unknown>;
  }
  const previous = typeof config.name === "string" ? config.name : null;
  if (previous === name) return null;
  // The name goes first, where a reader looks for it.
  const { name: _old, ...rest } = config;
  return { text: `${JSON.stringify({ name, ...rest }, null, 2)}\n`, previous };
}
