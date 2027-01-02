// The example values in `.dev.vars.example` are public. They are fine on a
// developer's machine, and an open door anywhere else: "Deploy to Cloudflare"
// offers them as defaults, so an install made by clicking through would
// otherwise have an owner token that anyone can read in the repository.

const EXAMPLE_VALUES = new Set(["change-me-to-a-long-random-string", "dev-only-env-key-change-me-0123456789abcdef"]);

/** Whether a secret is one of the published example values, or plainly a placeholder. */
export function isPlaceholderSecret(value: string): boolean {
  const lower = value.trim().toLowerCase();
  return EXAMPLE_VALUES.has(lower) || /^(change-?me|changeme|dev-only|example|placeholder|your-)/.test(lower);
}

/** Whether a request reached this server on the machine it runs on. */
export function isLocalRequest(url: string): boolean {
  const { hostname } = new URL(url);
  return (
    hostname === "localhost" || hostname.endsWith(".localhost") || hostname === "127.0.0.1" || hostname === "[::1]"
  );
}

/** A secret that may be used for this request: set, and not a published placeholder unless local. */
export function usableSecret(value: string | undefined, requestUrl: string): string | undefined {
  if (!value) return undefined;
  if (isPlaceholderSecret(value) && !isLocalRequest(requestUrl)) return undefined;
  return value;
}
