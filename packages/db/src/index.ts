import { drizzle } from "drizzle-orm/d1";
import * as schema from "./schema";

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
}

/** Shape stored in KV under `manifest:<deploymentId>`: URL path to [sha256, size]. */
export type StoredManifest = Record<string, [sha256: string, size: number]>;

export const hostKey = (hostname: string) => `host:${hostname}`;
export const manifestKey = (deploymentId: string) => `manifest:${deploymentId}`;
