import { type ApiEnv, collectGarbage, createApi } from "@virga/api";
import { handleDeploymentRequest } from "@virga/router";

export interface Env extends ApiEnv {
  /** The built dashboard. */
  ASSETS: Fetcher;
}

const api = createApi();

/**
 * Should this hostname be answered by the router (a hosted site) rather than
 * by the dashboard and API?
 *
 * - Anything under DEPLOY_DOMAIN is a site, except CONTROL_HOST.
 * - When CONTROL_HOST is set, it alone is the dashboard: every other hostname
 *   that reaches this Worker is treated as a site, which is what lets a
 *   project have custom domains. An unknown one gets the router's 404.
 * - When CONTROL_HOST is not set (local development, or a workers.dev
 *   install), hostnames outside DEPLOY_DOMAIN are the dashboard.
 */
export function isDeploymentHost(hostname: string, env: Pick<Env, "DEPLOY_DOMAIN" | "CONTROL_HOST">): boolean {
  const control = env.CONTROL_HOST?.trim().toLowerCase();
  if (control) return hostname !== control;
  const domain = env.DEPLOY_DOMAIN?.trim().toLowerCase();
  return Boolean(domain) && hostname.endsWith(`.${domain}`);
}

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url);
    const hostname = url.hostname.toLowerCase();

    if (isDeploymentHost(hostname, env)) {
      return handleDeploymentRequest(request, env, hostname);
    }
    if (url.pathname === "/v1" || url.pathname.startsWith("/v1/")) {
      return api.fetch(request, env, ctx);
    }
    return env.ASSETS.fetch(request);
  },

  /** Hourly: delete stored files that no deployment uses any more. */
  async scheduled(_controller: ScheduledController, env: Env, ctx: ExecutionContext): Promise<void> {
    ctx.waitUntil(
      collectGarbage(env).then(
        (report) => {
          if (report.counted + report.expired + report.retired + report.collected > 0) {
            console.log("clean-up", JSON.stringify(report));
          }
        },
        (e: unknown) => {
          // Without this a failed run leaves no trace at all.
          console.error("clean-up failed:", e instanceof Error ? (e.stack ?? e.message) : String(e));
          throw e;
        },
      ),
    );
  },
};
