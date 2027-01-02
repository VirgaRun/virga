// Thin client for the Virga API. The dashboard is served from the same origin
// as the API, so a GitHub sign-in works through the session cookie. Signing in
// with an access token keeps it in sessionStorage: it is gone when the tab closes.

const TOKEN_KEY = "virga_token";

export const getToken = () => sessionStorage.getItem(TOKEN_KEY);
export const setToken = (token: string) => sessionStorage.setItem(TOKEN_KEY, token);
export const clearToken = () => sessionStorage.removeItem(TOKEN_KEY);

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

export async function api<T>(path: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
  const headers: Record<string, string> = {};
  const token = getToken();
  if (token) headers.authorization = `Bearer ${token}`;
  if (init.body !== undefined) headers["content-type"] = "application/json";
  const res = await fetch(`/v1${path}`, {
    method: init.method ?? "GET",
    headers,
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
    credentials: "same-origin",
  });
  const data = (await res.json().catch(() => null)) as { error?: { message?: string } } | null;
  if (!res.ok) throw new ApiError(data?.error?.message ?? `Request failed (${res.status}).`, res.status);
  return data as T;
}

export interface Meta {
  deployDomain: string | null;
  githubLogin: boolean;
  /** A secret still holds the repository's example value, which the server refuses. */
  placeholderSecrets?: boolean;
}

export interface Me {
  via: "bootstrap" | "token" | "session";
  team: { id: string; slug: string; name: string } | null;
  user: { id: string; login: string; name: string | null; avatarUrl: string | null } | null;
}

export interface Project {
  id: string;
  name: string;
  createdAt: number;
  productionUrl: string | null;
}

export interface Deployment {
  id: string;
  project: string;
  target: "preview" | "production";
  status: "uploading" | "ready" | "failed";
  url: string;
  productionUrl: string | null;
  /** The deployment the production hostname serves right now. */
  current: boolean;
  fileCount: number;
  totalSize: number;
  createdAt: number;
  readyAt: number | null;
  git: { repo: string; sha: string; ref: string } | null;
}

export interface TokenInfo {
  id: string;
  name: string;
  createdAt: number;
  lastUsedAt: number | null;
}
