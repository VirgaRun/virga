import type { RoutingRules } from "@virga/config";
import { drizzle } from "drizzle-orm/d1";
import type { HostProtection } from "./protection";
import * as schema from "./schema";

export * from "./protection";
export * from "./schema";
export { schema };

export type Db = ReturnType<typeof createDb>;

export function createDb(d1: D1Database) {
  return drizzle(d1, { schema });
}

/** R2 key of a team's blob. */
export function blobKey(teamId: string, sha256: string): string {
  return `blobs/${teamId}/${sha256}`;
}

/** Shape stored in KV under `host:<hostname>`; read by the router on every request. */
export interface HostRecord {
  deploymentId: string;
  teamId: string;
  production: boolean;
  /** Set when visitors of this hostname must give the project's password first. */
  protect?: HostProtection;
}

/** URL path to [sha256, size]. Every path starts with "/". */
export type StoredManifest = Record<string, [sha256: string, size: number]>;

/** A deployment as the router needs it: its files and, if it has any, its routing rules. */
export interface StoredDeployment {
  files: StoredManifest;
  routing: RoutingRules | null;
}

/**
 * Serialise for KV under `manifest:<deploymentId>`. A deployment without
 * routing rules is stored as the bare file map, which is also the only shape
 * older deployments have.
 */
export function packDeployment(deployment: StoredDeployment): string {
  return JSON.stringify(deployment.routing ? { v: 2, ...deployment } : deployment.files);
}

/** Read either stored shape. File paths start with "/", so a "v" key cannot be a file. */
export function unpackDeployment(raw: unknown): StoredDeployment {
  const value = raw as { v?: unknown; files?: StoredManifest; routing?: RoutingRules };
  if (value.v === 2 && value.files) return { files: value.files, routing: value.routing ?? null };
  return { files: raw as StoredManifest, routing: null };
}

export const hostKey = (hostname: string) => `host:${hostname}`;
export const manifestKey = (deploymentId: string) => `manifest:${deploymentId}`;
