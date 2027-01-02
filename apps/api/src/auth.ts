import { apiTokens, type Db, sessions, teamMembers, teams, users } from "@virga/db";
import { and, eq, gt, isNull } from "drizzle-orm";
import { Hono, type MiddlewareHandler } from "hono";
import { deleteCookie, getCookie, setCookie } from "hono/cookie";
import type { AppEnv, Principal } from "./env";
import { usableSecret } from "./placeholders";
import { HttpError, randomId, randomToken, secretsEqual, sha256Hex } from "./util";

const SESSION_COOKIE = "virga_session";
const STATE_COOKIE = "virga_oauth_state";
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const TOKEN_PREFIX = "vrg_";
const DEFAULT_TEAM_SLUG = "default";

/** The team a self-hosted install starts with. Created on first use. */
export async function ensureDefaultTeam(db: Db): Promise<string> {
  const existing = await db.query.teams.findFirst({ where: eq(teams.slug, DEFAULT_TEAM_SLUG) });
  if (existing) return existing.id;
  await db
    .insert(teams)
    .values({ id: randomId(), slug: DEFAULT_TEAM_SLUG, name: "Default", createdAt: Date.now() })
    .onConflictDoNothing();
  const created = await db.query.teams.findFirst({ where: eq(teams.slug, DEFAULT_TEAM_SLUG) });
  return created!.id;
}

async function authenticate(c: Parameters<MiddlewareHandler<AppEnv>>[0]): Promise<Principal | null> {
  const db = c.get("db");
  const header = c.req.header("authorization");

  if (header?.startsWith("Bearer ")) {
    const token = header.slice(7).trim();
    if (token.startsWith(TOKEN_PREFIX)) {
      const row = await db.query.apiTokens.findFirst({
        where: eq(apiTokens.tokenHash, await sha256Hex(token)),
      });
      if (!row) return null;
      const now = Date.now();
      if (row.expiresAt && row.expiresAt < now) return null;
      if (!row.lastUsedAt || now - row.lastUsedAt > 60 * 60 * 1000) {
        await db.update(apiTokens).set({ lastUsedAt: now }).where(eq(apiTokens.id, row.id));
      }
      return {
        teamId: row.teamId,
        userId: row.userId,
        via: "token",
        ...(row.scopeProjectId
          ? {
              scopeProjectId: row.scopeProjectId,
              scopeRepo: row.scopeRepo ?? undefined,
              scopePreviewOnly: row.scopePreviewOnly ?? false,
            }
          : {}),
      };
    }
    // A published example value is not a token, except on the developer's own machine.
    const bootstrap = usableSecret(c.env.VIRGA_BOOTSTRAP_TOKEN, c.req.url);
    if (bootstrap && bootstrap.length >= 16 && (await secretsEqual(token, bootstrap))) {
      return { teamId: await ensureDefaultTeam(db), userId: null, via: "bootstrap" };
    }
    return null;
  }

  const cookie = getCookie(c, SESSION_COOKIE);
  if (!cookie) return null;

  // Cookies are sent automatically by the browser, so a write must prove it
  // comes from our own pages. Bearer tokens above do not need this.
  if (c.req.method !== "GET" && c.req.method !== "HEAD") {
    if (c.req.header("origin") !== new URL(c.req.url).origin) {
      throw new HttpError(403, "Cross-origin request refused.");
    }
  }

  const session = await db.query.sessions.findFirst({
    where: and(eq(sessions.id, await sha256Hex(cookie)), gt(sessions.expiresAt, Date.now())),
  });
  if (!session) return null;
  const membership = await db.query.teamMembers.findFirst({
    where: eq(teamMembers.userId, session.userId),
    orderBy: teamMembers.createdAt,
  });
  if (!membership) return null;
  return { teamId: membership.teamId, userId: session.userId, via: "session" };
}

/**
 * What a project-scoped token may call. Anything not listed is refused, so a
 * route added later is closed to these tokens until someone decides otherwise.
 * The handlers additionally check that the project is the token's own.
 */
const SCOPED_ALLOWED: [method: string, path: RegExp][] = [
  ["POST", /^\/v1\/deployments$/],
  ["POST", /^\/v1\/deployments\/[^/]+\/finalize$/],
  ["GET", /^\/v1\/deployments\/[^/]+$/],
  ["PUT", /^\/v1\/blobs\/[^/]+$/],
  ["GET", /^\/v1\/projects\/[^/]+$/],
  // A build needs its variables. A preview-only token is not given production's.
  ["GET", /^\/v1\/projects\/[^/]+\/env$/],
  ["GET", /^\/v1\/me$/],
];

export const requireAuth: MiddlewareHandler<AppEnv> = async (c, next) => {
  const principal = await authenticate(c);
  if (!principal) throw new HttpError(401, "Not signed in, or the token is not valid.");
  if (principal.scopeProjectId) {
    const path = new URL(c.req.url).pathname;
    if (!SCOPED_ALLOWED.some(([method, pattern]) => method === c.req.method && pattern.test(path))) {
      throw new HttpError(403, "This token can only deploy to its own project.");
    }
  }
  c.set("principal", principal);
  await next();
};

export const authRoutes = new Hono<AppEnv>();

authRoutes.get("/github", (c) => {
  if (!c.env.GITHUB_CLIENT_ID || !c.env.GITHUB_CLIENT_SECRET) {
    throw new HttpError(501, "GitHub sign-in is not configured on this server.");
  }
  const url = new URL(c.req.url);
  const state = randomToken(16);
  setCookie(c, STATE_COOKIE, state, {
    httpOnly: true,
    secure: url.protocol === "https:",
    sameSite: "Lax",
    path: "/v1/auth",
    maxAge: 600,
  });
  const authorize = new URL("https://github.com/login/oauth/authorize");
  authorize.searchParams.set("client_id", c.env.GITHUB_CLIENT_ID);
  authorize.searchParams.set("redirect_uri", `${url.origin}/v1/auth/github/callback`);
  authorize.searchParams.set("scope", "read:user");
  authorize.searchParams.set("state", state);
  return c.redirect(authorize.toString());
});

authRoutes.get("/github/callback", async (c) => {
  if (!c.env.GITHUB_CLIENT_ID || !c.env.GITHUB_CLIENT_SECRET) {
    throw new HttpError(501, "GitHub sign-in is not configured on this server.");
  }
  const url = new URL(c.req.url);
  const code = c.req.query("code");
  const state = c.req.query("state");
  const expected = getCookie(c, STATE_COOKIE);
  deleteCookie(c, STATE_COOKIE, { path: "/v1/auth" });
  if (!code || !state || !expected || !(await secretsEqual(state, expected))) {
    throw new HttpError(400, "Sign-in could not be verified. Please try again.");
  }

  const tokenRes = await fetch("https://github.com/login/oauth/access_token", {
    method: "POST",
    headers: { accept: "application/json", "content-type": "application/json" },
    body: JSON.stringify({
      client_id: c.env.GITHUB_CLIENT_ID,
      client_secret: c.env.GITHUB_CLIENT_SECRET,
      code,
      redirect_uri: `${url.origin}/v1/auth/github/callback`,
    }),
  });
  const tokenBody = (await tokenRes.json().catch(() => null)) as { access_token?: string } | null;
  if (!tokenRes.ok || !tokenBody?.access_token) throw new HttpError(502, "GitHub refused the sign-in.");

  const userRes = await fetch("https://api.github.com/user", {
    headers: {
      authorization: `Bearer ${tokenBody.access_token}`,
      accept: "application/vnd.github+json",
      "user-agent": "virga",
    },
  });
  const gh = (await userRes.json().catch(() => null)) as {
    id?: number;
    login?: string;
    name?: string | null;
    avatar_url?: string | null;
  } | null;
  if (!userRes.ok || typeof gh?.id !== "number" || typeof gh.login !== "string") {
    throw new HttpError(502, "Could not read the GitHub profile.");
  }

  const db = c.get("db");
  const userId = await upsertUserAndMembership(db, c.env.ALLOW_SIGNUPS === "true", {
    githubId: gh.id,
    login: gh.login,
    name: gh.name ?? null,
    avatarUrl: gh.avatar_url ?? null,
  });

  const sessionToken = randomToken();
  const now = Date.now();
  await db.insert(sessions).values({
    id: await sha256Hex(sessionToken),
    userId,
    createdAt: now,
    expiresAt: now + SESSION_TTL_MS,
  });
  setCookie(c, SESSION_COOKIE, sessionToken, {
    httpOnly: true,
    secure: url.protocol === "https:",
    sameSite: "Lax",
    path: "/",
    maxAge: SESSION_TTL_MS / 1000,
  });
  return c.redirect("/");
});

authRoutes.post("/logout", async (c) => {
  const cookie = getCookie(c, SESSION_COOKIE);
  if (cookie) {
    await c
      .get("db")
      .delete(sessions)
      .where(eq(sessions.id, await sha256Hex(cookie)));
    deleteCookie(c, SESSION_COOKIE, { path: "/" });
  }
  return c.json({ ok: true });
});

/**
 * The first person to sign in owns the default team. After that, new people
 * are refused unless sign-ups are open, in which case each gets their own team.
 */
export async function upsertUserAndMembership(
  db: Db,
  allowSignups: boolean,
  profile: { githubId: number; login: string; name: string | null; avatarUrl: string | null },
): Promise<string> {
  const existing = await db.query.users.findFirst({ where: eq(users.githubId, profile.githubId) });
  if (existing) {
    await db
      .update(users)
      .set({ login: profile.login, name: profile.name, avatarUrl: profile.avatarUrl })
      .where(eq(users.id, existing.id));
    return existing.id;
  }

  const defaultTeamId = await ensureDefaultTeam(db);
  const hasOwner = await db.query.teamMembers.findFirst({ where: eq(teamMembers.teamId, defaultTeamId) });
  if (hasOwner && !allowSignups) {
    throw new HttpError(403, "Sign-ups are closed on this server. Ask its owner for access.");
  }

  const now = Date.now();
  const userId = randomId();
  let teamId = defaultTeamId;
  if (hasOwner) {
    teamId = randomId();
    await db.insert(teams).values({ id: teamId, slug: `u-${userId}`, name: profile.login, createdAt: now });
  }
  await db.insert(users).values({ id: userId, ...profile, createdAt: now });
  await db.insert(teamMembers).values({ teamId, userId, role: "owner", createdAt: now });
  return userId;
}

export const tokenRoutes = new Hono<AppEnv>();

tokenRoutes.get("/", async (c) => {
  const rows = await c.get("db").query.apiTokens.findMany({
    // Short-lived tokens issued to GitHub Actions come and go; they are not listed.
    where: and(eq(apiTokens.teamId, c.get("principal").teamId), isNull(apiTokens.expiresAt)),
    columns: { id: true, name: true, createdAt: true, lastUsedAt: true },
    orderBy: apiTokens.createdAt,
  });
  return c.json({ tokens: rows });
});

tokenRoutes.post("/", async (c) => {
  const body = (await c.req.json().catch(() => null)) as { name?: unknown } | null;
  const name = typeof body?.name === "string" ? body.name.trim() : "";
  if (name.length === 0 || name.length > 80) throw new HttpError(400, "A token needs a name of 1 to 80 characters.");
  const principal = c.get("principal");
  const token = TOKEN_PREFIX + randomToken();
  const row = {
    id: randomId(),
    teamId: principal.teamId,
    userId: principal.userId,
    name,
    tokenHash: await sha256Hex(token),
    createdAt: Date.now(),
  };
  await c.get("db").insert(apiTokens).values(row);
  // The only time the raw token leaves the server.
  return c.json({ token, id: row.id, name: row.name, createdAt: row.createdAt }, 201);
});

tokenRoutes.delete("/:id", async (c) => {
  const deleted = await c
    .get("db")
    .delete(apiTokens)
    .where(and(eq(apiTokens.id, c.req.param("id")), eq(apiTokens.teamId, c.get("principal").teamId)))
    .returning({ id: apiTokens.id });
  if (deleted.length === 0) throw new HttpError(404, "Token not found.");
  return c.json({ ok: true });
});
