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
  /** OAuth client of the GitHub App (or of a plain OAuth app), for dashboard sign-in. */
  GITHUB_CLIENT_ID?: string;
  /** Secret. */
  GITHUB_CLIENT_SECRET?: string;
  /** The GitHub App, set up with `pnpm github-app:setup`. */
  GITHUB_APP_ID?: string;
  GITHUB_APP_SLUG?: string;
  /** Secret. PEM private key of the GitHub App. */
  GITHUB_APP_PRIVATE_KEY?: string;
  /** Secret. Verifies that webhook deliveries come from GitHub. */
  GITHUB_WEBHOOK_SECRET?: string;
  /** Secret, at least 32 characters. Encrypts projects' environment variables. Changing it makes stored values unreadable. */
  VIRGA_ENV_KEY?: string;
  /** "true" lets any GitHub user sign up and get a team of their own. */
  ALLOW_SIGNUPS?: string;
}

export interface Principal {
  teamId: string;
  userId: string | null;
  via: "bootstrap" | "token" | "session";
  /** Set for a token that may only deploy to this one project. */
  scopeProjectId?: string;
  /** The repository such a token was issued to, as verified by GitHub. */
  scopeRepo?: string;
  /** Such a token may be limited to preview deployments. */
  scopePreviewOnly?: boolean;
}

export type AppEnv = {
  Bindings: ApiEnv;
  Variables: { db: Db; principal: Principal };
};
