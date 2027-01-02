import { apiTokens, projectRepositories, projects } from "@virga/db";
import { and, eq, isNotNull, lt } from "drizzle-orm";
import { Hono } from "hono";
import type { AppEnv } from "./env";
import { HttpError, randomId, randomToken, sha256Hex } from "./util";

// GitHub Actions can prove which repository a workflow runs in with a signed
// token (OpenID Connect). A project that has connected a repository accepts
// that proof in place of a stored secret, and hands back a token that lives
// for a few minutes and can only deploy to that one project.

const ISSUER = "https://token.actions.githubusercontent.com";
const JWKS_URL = `${ISSUER}/.well-known/jwks`;
const JWKS_TTL_MS = 60 * 60 * 1000;
/** Long enough for a large upload, short enough that a leaked token is soon useless. */
export const ACTIONS_TOKEN_TTL_MS = 15 * 60 * 1000;
const CLOCK_SKEW_S = 60;

interface Jwk extends JsonWebKey {
  kid?: string;
}
let jwksCache: { keys: Jwk[]; fetchedAt: number } | null = null;

/** For tests. */
export function clearJwksCache(): void {
  jwksCache = null;
}

async function signingKey(kid: string): Promise<Jwk | null> {
  const load = async () => {
    const res = await fetch(JWKS_URL, { headers: { accept: "application/json", "user-agent": "virga" } });
    if (!res.ok) throw new HttpError(502, "Could not fetch GitHub's signing keys.");
    const body = (await res.json()) as { keys?: Jwk[] };
    jwksCache = { keys: Array.isArray(body.keys) ? body.keys : [], fetchedAt: Date.now() };
  };
  if (!jwksCache || Date.now() - jwksCache.fetchedAt > JWKS_TTL_MS) await load();
  let key = jwksCache?.keys.find((k) => k.kid === kid);
  // GitHub rotates keys: an unknown id is worth one fresh fetch, no more often than once a minute.
  if (!key && jwksCache && Date.now() - jwksCache.fetchedAt > 60 * 1000) {
    await load();
    key = jwksCache?.keys.find((k) => k.kid === kid);
  }
  return key ?? null;
}

function decodeSegment(segment: string): Uint8Array {
  const base64 = segment
    .replace(/-/g, "+")
    .replace(/_/g, "/")
    .padEnd(Math.ceil(segment.length / 4) * 4, "=");
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

export interface ActionsClaims {
  repository: string;
  /** GitHub's permanent numeric id of the repository. */
  repositoryId: string;
  sha: string;
  ref: string;
}

/**
 * Verify a GitHub Actions OIDC token: signature against GitHub's published
 * keys, issuer, audience and validity period. Returns its claims, or throws.
 */
export async function verifyActionsToken(token: string, audience: string): Promise<ActionsClaims> {
  const refuse = (): never => {
    throw new HttpError(401, "The GitHub Actions identity token is not valid for this server.");
  };
  const parts = token.split(".");
  if (parts.length !== 3 || token.length > 8192) return refuse();
  let header: { alg?: unknown; kid?: unknown };
  let claims: Record<string, unknown>;
  let signature: Uint8Array;
  try {
    header = JSON.parse(new TextDecoder().decode(decodeSegment(parts[0] as string)));
    claims = JSON.parse(new TextDecoder().decode(decodeSegment(parts[1] as string)));
    signature = decodeSegment(parts[2] as string);
  } catch {
    return refuse();
  }
  // Only the algorithm GitHub uses. Never trust the token's own choice beyond that.
  if (header.alg !== "RS256" || typeof header.kid !== "string") return refuse();
  const jwk = await signingKey(header.kid);
  if (jwk?.kty !== "RSA") return refuse();

  const key = await crypto.subtle.importKey(
    "jwk",
    { kty: jwk.kty, n: jwk.n, e: jwk.e, alg: "RS256", ext: true },
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
    false,
    ["verify"],
  );
  const signed = new TextEncoder().encode(`${parts[0]}.${parts[1]}`);
  if (!(await crypto.subtle.verify("RSASSA-PKCS1-v1_5", key, signature, signed))) return refuse();

  const now = Math.floor(Date.now() / 1000);
  const audiences = Array.isArray(claims.aud) ? claims.aud : [claims.aud];
  if (claims.iss !== ISSUER) return refuse();
  if (!audiences.includes(audience)) return refuse();
  if (typeof claims.exp !== "number" || claims.exp < now - CLOCK_SKEW_S) return refuse();
  if (typeof claims.nbf === "number" && claims.nbf > now + CLOCK_SKEW_S) return refuse();
  if (typeof claims.repository !== "string" || claims.repository.length === 0) return refuse();
  if (typeof claims.repository_id !== "string" || !/^\d{1,20}$/.test(claims.repository_id)) return refuse();
  return {
    repository: claims.repository.toLowerCase(),
    repositoryId: claims.repository_id,
    sha: typeof claims.sha === "string" ? claims.sha : "",
    ref: typeof claims.ref === "string" ? claims.ref : "",
  };
}

export const actionsAuthRoutes = new Hono<AppEnv>();

// Public: exchange a GitHub Actions identity token for a short-lived Virga
// token limited to one project. Everything is decided by the verified claims
// and by what the project's team connected; nothing in the body is trusted.
actionsAuthRoutes.post("/", async (c) => {
  const body = (await c.req.json().catch(() => null)) as { token?: unknown; project?: unknown } | null;
  if (typeof body?.token !== "string" || typeof body.project !== "string") {
    throw new HttpError(400, "token and project are required.");
  }
  const claims = await verifyActionsToken(body.token, new URL(c.req.url).origin);

  const db = c.get("db");
  // One answer for "no such project" and "not connected", so this cannot be
  // used to find out which project names exist.
  const notConnected = new HttpError(
    403,
    `The repository ${claims.repository} is not connected to the project "${body.project}". Connect it with: virga git connect ${claims.repository} --project ${body.project}`,
  );
  const project = await db.query.projects.findFirst({ where: eq(projects.name, body.project) });
  if (!project) throw notConnected;
  const link = await db.query.projectRepositories.findFirst({
    where: and(eq(projectRepositories.projectId, project.id), eq(projectRepositories.repo, claims.repository)),
  });
  if (!link) throw notConnected;

  // Pin the repository's permanent id on first use. If the name later belongs
  // to a different repository (deleted and registered again, or transferred
  // and replaced), its workflows are refused until someone reconnects it.
  if (!link.repoId) {
    await db
      .update(projectRepositories)
      .set({ repoId: claims.repositoryId })
      .where(and(eq(projectRepositories.projectId, project.id), eq(projectRepositories.repo, claims.repository)));
  } else if (link.repoId !== claims.repositoryId) {
    throw new HttpError(
      403,
      `${claims.repository} is not the repository that was connected to "${project.name}" under that name. Disconnect and connect it again if this is intended.`,
    );
  }
  const previewOnly = Boolean(link.productionBranch) && claims.ref !== `refs/heads/${link.productionBranch}`;

  const now = Date.now();
  // Tidy up this team's expired short-lived tokens while we are here.
  await db
    .delete(apiTokens)
    .where(and(eq(apiTokens.teamId, project.teamId), isNotNull(apiTokens.expiresAt), lt(apiTokens.expiresAt, now)));

  const token = `vrg_${randomToken()}`;
  const expiresAt = now + ACTIONS_TOKEN_TTL_MS;
  await db.insert(apiTokens).values({
    id: randomId(),
    teamId: project.teamId,
    userId: null,
    name: `GitHub Actions: ${claims.repository}`.slice(0, 80),
    tokenHash: await sha256Hex(token),
    createdAt: now,
    expiresAt,
    scopeProjectId: project.id,
    scopeRepo: claims.repository,
    scopePreviewOnly: previewOnly,
  });
  return c.json({ token, expiresAt, project: project.name, repository: claims.repository, previewOnly }, 201);
});
