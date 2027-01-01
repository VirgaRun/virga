import { type ApiEnv, createApi } from "@virga/api";
import { handleDeploymentRequest } from "@virga/router";

export interface Env extends ApiEnv {
  /** The built dashboard. */
  ASSETS: Fetcher;
}

const api = createApi();

/** Is this hostname one of the hosted sites, as opposed to Virga itself? */
export function isDeploymentHost(hostname: string, env: Pick<Env, "DEPLOY_DOMAIN" | "CONTROL_HOST">): boolean {
  const domain = env.DEPLOY_DOMAIN?.trim().toLowerCase();
  if (!domain) return false;
  if (hostname === env.CONTROL_HOST?.trim().toLowerCase()) return false;
  return hostname.endsWith(`.${domain}`);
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
};
