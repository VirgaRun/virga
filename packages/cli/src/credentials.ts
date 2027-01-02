import { chmod, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { dirname, join } from "node:path";

export interface Credentials {
  apiUrl: string;
  token: string;
}

export class CliError extends Error {}

function credentialsPath(): string {
  const base = process.env.XDG_CONFIG_HOME || join(homedir(), ".config");
  return join(base, "virga", "config.json");
}

export async function saveCredentials(creds: Credentials): Promise<string> {
  const path = credentialsPath();
  await mkdir(dirname(path), { recursive: true, mode: 0o700 });
  await writeFile(path, JSON.stringify(creds, null, 2) + "\n", { mode: 0o600 });
  await chmod(path, 0o600);
  return path;
}

export async function clearCredentials(): Promise<void> {
  await rm(credentialsPath(), { force: true });
}

/** Environment variables win over the saved login, so CI needs no config file. */
export async function loadCredentials(): Promise<Credentials> {
  let saved: Partial<Credentials> = {};
  try {
    saved = JSON.parse(await readFile(credentialsPath(), "utf8")) as Partial<Credentials>;
  } catch {
    // No saved login.
  }
  const apiUrl = process.env.VIRGA_API_URL || saved.apiUrl;
  const token = process.env.VIRGA_TOKEN || saved.token;
  if (!apiUrl || !token) {
    throw new CliError("Not logged in. Run `virga login`, or set VIRGA_API_URL and VIRGA_TOKEN.");
  }
  return { apiUrl: normalizeApiUrl(apiUrl), token };
}

export function normalizeApiUrl(input: string): string {
  let url: URL;
  try {
    url = new URL(input);
  } catch {
    throw new CliError(`"${input}" is not a valid URL.`);
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new CliError("The API URL must start with https:// or http://.");
  }
  const local = url.hostname === "localhost" || url.hostname === "127.0.0.1" || url.hostname === "[::1]";
  if (url.protocol === "http:" && !local) {
    throw new CliError("Refusing to send a token over plain http to a remote server. Use https://.");
  }
  return url.origin;
}

/**
 * In GitHub Actions, with `id-token: write` and no VIRGA_TOKEN, prove which
 * repository this workflow runs in and get a short-lived token for one
 * project. Returns null when that does not apply here.
 */
export async function actionsCredentials(project: string): Promise<Credentials | null> {
  const requestUrl = process.env.ACTIONS_ID_TOKEN_REQUEST_URL;
  const requestToken = process.env.ACTIONS_ID_TOKEN_REQUEST_TOKEN;
  if (process.env.VIRGA_TOKEN || !process.env.VIRGA_API_URL || !requestUrl || !requestToken) return null;
  const apiUrl = normalizeApiUrl(process.env.VIRGA_API_URL);

  // The audience names this Virga server, so the token is useless anywhere else.
  const ask = new URL(requestUrl);
  ask.searchParams.set("audience", new URL(apiUrl).origin);
  const identity = await fetch(ask, { headers: { authorization: `Bearer ${requestToken}` } }).catch(() => null);
  const idToken = identity?.ok ? ((await identity.json().catch(() => null)) as { value?: string } | null)?.value : null;
  if (!idToken) throw new CliError("GitHub did not issue an identity token. Does the job have `id-token: write`?");

  const res = await fetch(`${apiUrl}/v1/auth/github-actions`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ token: idToken, project }),
  }).catch(() => null);
  if (!res) throw new CliError(`Could not reach ${apiUrl}.`);
  const body = (await res.json().catch(() => null)) as { token?: string; error?: { message?: string } } | null;
  if (!res.ok || !body?.token)
    throw new CliError(body?.error?.message ?? `The server refused the identity token (${res.status}).`);
  return { apiUrl, token: body.token };
}
