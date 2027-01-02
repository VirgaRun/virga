// Environment variables of a project: names, targets and limits. Shared by
// the API and the CLI so both refuse the same things.

/** Where a variable applies, under the names Vercel uses. */
export const ENV_TARGETS = ["production", "preview", "development"] as const;
export type EnvTarget = (typeof ENV_TARGETS)[number];

export const MAX_ENV_KEY_LENGTH = 256;
export const MAX_ENV_VALUE_BYTES = 64 * 1024;
export const MAX_ENV_VARS_PER_PROJECT = 1000;

const ENV_KEY = /^[A-Za-z_][A-Za-z0-9_]*$/;

export function isEnvTarget(value: unknown): value is EnvTarget {
  return typeof value === "string" && (ENV_TARGETS as readonly string[]).includes(value);
}

/** Check a variable name. Returns an error message, or null. */
export function validateEnvKey(key: unknown): string | null {
  if (typeof key !== "string" || key.length === 0) return "A variable needs a name.";
  if (key.length > MAX_ENV_KEY_LENGTH) return `A variable name may be at most ${MAX_ENV_KEY_LENGTH} characters.`;
  if (!ENV_KEY.test(key))
    return "A variable name may hold letters, digits and underscores, and may not start with a digit.";
  return null;
}

/** Check a variable's value. Returns an error message, or null. */
export function validateEnvValue(value: unknown): string | null {
  if (typeof value !== "string") return "A variable needs a value (it may be empty).";
  if (utf8Length(value) > MAX_ENV_VALUE_BYTES) {
    return `A value may be at most ${MAX_ENV_VALUE_BYTES / 1024} kB.`;
  }
  if (value.includes("\0")) return "A value may not contain a null character.";
  return null;
}

/** Size of a string in UTF-8, without needing a runtime's encoder. */
function utf8Length(text: string): number {
  let bytes = 0;
  for (const ch of text) {
    const code = ch.codePointAt(0) ?? 0;
    bytes += code < 0x80 ? 1 : code < 0x800 ? 2 : code < 0x10000 ? 3 : 4;
  }
  return bytes;
}
