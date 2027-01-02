// Writes the file `virga env pull` produces, in the format the `dotenv`
// package and the tools built on it read.

/** The first line of a file this CLI wrote; such a file may be overwritten without asking. */
export const DOTENV_HEADER = "# Created by Virga CLI";

const BARE = /^[A-Za-z0-9_./:@+,-]+$/;

/**
 * One value as it is written after "KEY=". Returns null for the rare value
 * that no quoting can carry unchanged.
 *
 * dotenv reads single, double and backtick quotes, all of which may span
 * lines. Inside double quotes it turns the two characters "\n" into a line
 * break, so a value containing those is not written in double quotes.
 */
export function quoteDotenvValue(value: string): string | null {
  if (BARE.test(value)) return value;
  if (!value.includes('"') && !/\\[nr]/.test(value)) return `"${value}"`;
  if (!value.includes("'")) return `'${value}'`;
  if (!value.includes("`")) return `\`${value}\``;
  return null;
}

export function formatDotenv(vars: { key: string; value: string }[]): { text: string; skipped: string[] } {
  const lines = [DOTENV_HEADER];
  const skipped: string[] = [];
  for (const { key, value } of vars) {
    // A carriage return cannot survive: dotenv normalises line endings.
    const quoted = value.includes("\r") ? null : quoteDotenvValue(value);
    if (quoted === null) skipped.push(key);
    else lines.push(`${key}=${quoted}`);
  }
  return { text: `${lines.join("\n")}\n`, skipped };
}
