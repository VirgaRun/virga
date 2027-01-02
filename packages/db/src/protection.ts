// Password protection for deployments. Shared by the API, which stores a
// password, and the router, which checks it on every request to a protected
// hostname without any extra read: what it needs travels in the host record.

/** A stored password: salt and derived key in base64, and the work factor. */
export interface HostProtection {
  s: string;
  h: string;
  i: number;
}

/** Which of a project's hostnames ask for the password. */
export const PROTECTION_MODES = ["previews", "all"] as const;
export type ProtectionMode = (typeof PROTECTION_MODES)[number];

export const PROTECTION_COOKIE = "__virga_pw";
/** Where the password form posts to, on the protected site itself. */
export const PROTECTION_PATH = "/_virga/password";
export const PROTECTION_COOKIE_DAYS = 7;
export const MIN_PASSWORD_LENGTH = 8;
export const MAX_PASSWORD_LENGTH = 200;

// PBKDF2 runs inside the router on every password attempt, and the router has
// to fit a Worker's CPU budget on Cloudflare's free plan (10 ms). This is a
// shared password for a site, not an account password; the count is stored
// with each password so it can be raised without breaking old ones.
const ITERATIONS = 10_000;

const encoder = new TextEncoder();
const toBase64 = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes));
const fromBase64 = (value: string) => Uint8Array.from(atob(value), (ch) => ch.charCodeAt(0));

async function derive(password: string, salt: Uint8Array, iterations: number): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey("raw", encoder.encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", salt: salt.slice().buffer as ArrayBuffer, iterations },
    key,
    256,
  );
  return new Uint8Array(bits);
}

/** Compare without stopping at the first difference. */
function sameBytes(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= (a[i] as number) ^ (b[i] as number);
  return diff === 0;
}

export async function hashPassword(password: string): Promise<HostProtection> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  return { s: toBase64(salt), h: toBase64(await derive(password, salt, ITERATIONS)), i: ITERATIONS };
}

export async function verifyPassword(password: string, stored: HostProtection): Promise<boolean> {
  if (password.length > MAX_PASSWORD_LENGTH) return false;
  try {
    return sameBytes(await derive(password, fromBase64(stored.s), stored.i), fromBase64(stored.h));
  } catch {
    return false;
  }
}

/**
 * The cookie a visitor holds after giving the right password. It is tied to
 * the stored password (a new password ends every visit) and to one hostname
 * (it is of no use on another site), and cannot be made without the stored
 * key, which never leaves the server.
 */
export async function accessCookieValue(stored: HostProtection, hostname: string): Promise<string> {
  const key = await crypto.subtle.importKey("raw", fromBase64(stored.h), { name: "HMAC", hash: "SHA-256" }, false, [
    "sign",
  ]);
  const mac = new Uint8Array(await crypto.subtle.sign("HMAC", key, encoder.encode(hostname)));
  return toBase64(mac).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export async function hasAccess(cookie: string | null, stored: HostProtection, hostname: string): Promise<boolean> {
  if (!cookie) return false;
  try {
    return sameBytes(encoder.encode(cookie), encoder.encode(await accessCookieValue(stored, hostname)));
  } catch {
    return false;
  }
}
