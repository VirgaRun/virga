import { createDb, teams, users } from "@virga/db";
import { eq } from "drizzle-orm";
import { Hono } from "hono";
import { authRoutes, requireAuth, tokenRoutes } from "./auth";
import { blobRoutes, deploymentRoutes, projectRoutes } from "./deployments";
import type { AppEnv } from "./env";
import { encryptionConfigured } from "./envvars";
import { githubRoutes } from "./github";
import { addMcpRoute } from "./mcp";
import { actionsAuthRoutes } from "./oidc";
import { openapi } from "./openapi";
import { isLocalRequest, isPlaceholderSecret } from "./placeholders";
import { HttpError } from "./util";

export { collectGarbage, type GarbageReport } from "./blobs";
export type { ApiEnv } from "./env";
export { openapi } from "./openapi";

/** The control-plane API. Everything lives under /v1. */
export function createApi() {
  const app = new Hono<AppEnv>().basePath("/v1");

  app.use(async (c, next) => {
    c.set("db", createDb(c.env.DB));
    await next();
  });

  app.onError((err, c) => {
    if (err instanceof HttpError) {
      return c.json({ error: { message: err.message, ...err.details } }, err.status);
    }
    console.error(err);
    return c.json({ error: { message: "Internal error." } }, 500);
  });
  app.notFound((c) => c.json({ error: { message: "Not found." } }, 404));

  // Public: the machine-readable description of this API.
  app.get("/openapi.json", (c) => c.json(openapi));

  // Public: lets the dashboard and CLI learn how this server is set up.
  app.get("/meta", (c) =>
    c.json({
      deployDomain: c.env.DEPLOY_DOMAIN?.trim().toLowerCase() || null,
      githubLogin: Boolean(c.env.GITHUB_CLIENT_ID && c.env.GITHUB_CLIENT_SECRET),
      githubApp: c.env.GITHUB_APP_SLUG ? { slug: c.env.GITHUB_APP_SLUG } : null,
      envVars: encryptionConfigured(c.env, c.req.url),
      // True when a secret still holds the example value from the repository,
      // which this server refuses to use. The dashboard says so on the login page.
      placeholderSecrets:
        !isLocalRequest(c.req.url) &&
        [c.env.VIRGA_BOOTSTRAP_TOKEN, c.env.VIRGA_ENV_KEY].some(
          (value) => Boolean(value) && isPlaceholderSecret(value as string),
        ),
    }),
  );

  app.route("/auth/github-actions", actionsAuthRoutes);
  app.route("/auth", authRoutes);
  app.route("/github", githubRoutes);

  app.use("/me", requireAuth);
  app.get("/me", async (c) => {
    const db = c.get("db");
    const principal = c.get("principal");
    const team = await db.query.teams.findFirst({ where: eq(teams.id, principal.teamId) });
    const user = principal.userId ? await db.query.users.findFirst({ where: eq(users.id, principal.userId) }) : null;
    return c.json({
      via: principal.via,
      team: team ? { id: team.id, slug: team.slug, name: team.name } : null,
      user: user ? { id: user.id, login: user.login, name: user.name, avatarUrl: user.avatarUrl } : null,
    });
  });

  // For AI agents: the same API as tools, over the Model Context Protocol.
  // It authenticates each tool call through the routes below.
  addMcpRoute(app);

  for (const path of ["/tokens", "/projects", "/deployments", "/blobs"]) {
    app.use(path, requireAuth);
    app.use(`${path}/*`, requireAuth);
  }
  app.route("/tokens", tokenRoutes);
  app.route("/projects", projectRoutes);
  app.route("/deployments", deploymentRoutes);
  app.route("/blobs", blobRoutes);

  return app;
}
