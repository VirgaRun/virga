import type { Db } from "@virga/db";

export interface ApiEnv {
  DB: D1Database;
  ROUTES: KVNamespace;
  BUCKET: R2Bucket;
  /** Domain deployments are served under, e.g. "example.com" for "site.example.com". */
  DEPLOY_DOMAIN?: string;
  /** Hostname of the dashboard and API when it sits under DEPLOY_DOMAIN. */
  CONTROL_HOST?: string;
  /** Secret. A bearer token with owner rights on the default team, for first-run setup and CI. */
  VIRGA_BOOTSTRAP_TOKEN?: string;
  GITHUB_CLIENT_ID?: string;
  /** Secret. */
  GITHUB_CLIENT_SECRET?: string;
  /** "true" lets any GitHub user sign up and get a team of their own. */
  ALLOW_SIGNUPS?: string;
}

export interface Principal {
  teamId: string;
  userId: string | null;
  via: "bootstrap" | "token" | "session";
}

export type AppEnv = {
  Bindings: ApiEnv;
  Variables: { db: Db; principal: Principal };
};
