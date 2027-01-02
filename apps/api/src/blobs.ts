import {
  blobKey,
  blobs,
  blobTombstones,
  createDb,
  type Db,
  deployments,
  hostKey,
  manifestKey,
  unpackDeployment,
} from "@virga/db";
import { and, eq, isNull, lt, sql } from "drizzle-orm";
import type { ApiEnv } from "./env";
import { chunk } from "./util";

// Uploaded files are stored once per team and shared by every deployment that
// contains them. This module keeps count of how many deployments use each
// file, and deletes files nothing uses any more.
//
// A mistake here deletes a file a live site needs, so the rules are strict:
//
// - Every change to a count happens in one database transaction together with
//   the fact that justifies it (a deployment becoming counted, or its row
//   being deleted). A retry after a failure can never count twice.
// - A file with no users is kept for a day before it is collected, and
//   starting a deployment that lists it restarts the day.
// - The database and the file store cannot change together. So a file is
//   first removed from the database and a tombstone written, in one
//   transaction. While the tombstone is fresh nobody may upload that file
//   again; only then is the object deleted from storage.

/**
 * Hashes are passed as one JSON parameter per statement, which keeps the
 * number of statements small for large sites. 5,000 hashes are about 350 kB,
 * well under D1's limit for one value.
 */
const IN_CHUNK = 5000;
/** Matches the rows whose sha256 is in a JSON array bound as one parameter. */
const IN_HASHES = "sha256 IN (SELECT value FROM json_each(?))";
/** How long a file nothing uses is kept. */
export const BLOB_GRACE_MS = 24 * 60 * 60 * 1000;
/** Allowance for clocks on different machines disagreeing. */
const CLOCK_MARGIN_MS = 5000;
/** Long after any upload that began before a deletion has ended. */
const TOMBSTONE_TTL_MS = 60 * 60 * 1000;

export const pendingManifestKey = (deploymentId: string) => `manifests/${deploymentId}.json`;

// These transactions are written against D1 directly: the query builder
// cannot batch hand-written statements that carry parameters.

/** Run statements as one transaction: all of them happen, or none. */
async function runAll(d1: D1Database, statements: D1PreparedStatement[]): Promise<void> {
  if (statements.length > 0) await d1.batch(statements);
}

/** Which of these files has the team not uploaded? */
export async function findMissing(d1: D1Database, teamId: string, hashes: string[]): Promise<string[]> {
  const have = new Set<string>();
  for (const group of chunk(hashes, IN_CHUNK)) {
    const { results } = await d1
      .prepare(`SELECT sha256 FROM blobs WHERE team_id = ? AND ${IN_HASHES}`)
      .bind(teamId, JSON.stringify(group))
      .all<{ sha256: string }>();
    for (const row of results) have.add(row.sha256);
  }
  return hashes.filter((h) => !have.has(h));
}

/**
 * A deployment that lists these files is starting: give the ones nothing
 * uses a fresh day, so they cannot be collected before it finishes.
 */
export async function touchUnused(d1: D1Database, teamId: string, hashes: string[]): Promise<void> {
  const now = Date.now();
  await runAll(
    d1,
    chunk(hashes, IN_CHUNK).map((group) =>
      d1
        .prepare(`UPDATE blobs SET unreferenced_at = ? WHERE team_id = ? AND refs = 0 AND ${IN_HASHES}`)
        .bind(now, teamId, JSON.stringify(group)),
    ),
  );
}

/**
 * Count a deployment as a user of its files. All or nothing: with `verify`,
 * the transaction fails unless every file is present, so a deployment is
 * never counted against a file that was collected a moment earlier. Doing it
 * again for the same deployment changes nothing.
 */
export async function countDeployment(
  d1: D1Database,
  teamId: string,
  deploymentId: string,
  hashes: string[],
  options: { verify: boolean },
): Promise<void> {
  const groups = chunk(hashes, IN_CHUNK);
  const statements = groups.map((group) =>
    d1
      .prepare(
        `UPDATE blobs SET refs = refs + 1, unreferenced_at = NULL
         WHERE team_id = ? AND ${IN_HASHES}
           AND EXISTS (SELECT 1 FROM deployments WHERE id = ? AND blobs_counted = 0)`,
      )
      .bind(teamId, JSON.stringify(group), deploymentId),
  );
  if (options.verify) {
    for (const group of groups) {
      // SQLite has no "raise" outside triggers. Reading malformed JSON is an
      // error, and an error rolls the whole transaction back.
      statements.push(
        d1
          .prepare(
            `SELECT json_extract(CASE WHEN (
               SELECT COUNT(*) FROM blobs WHERE team_id = ? AND ${IN_HASHES}
             ) = ? THEN '{}' ELSE '{' END, '$')`,
          )
          .bind(teamId, JSON.stringify(group), group.length),
      );
    }
  }
  statements.push(d1.prepare("UPDATE deployments SET blobs_counted = 1 WHERE id = ?").bind(deploymentId));
  await runAll(d1, statements);
}

/** The distinct files of a deployment, from wherever its file list is kept; null if the list cannot be found. */
async function deploymentHashes(env: ApiEnv, deploymentId: string): Promise<string[] | null> {
  const stored =
    (await env.ROUTES.get(manifestKey(deploymentId), "json")) ??
    (await (await env.BUCKET.get(pendingManifestKey(deploymentId)))?.json());
  if (!stored) return null;
  return [...new Set(Object.values(unpackDeployment(stored).files).map(([sha256]) => sha256))];
}

/**
 * Delete a deployment's row and, in the same transaction, stop counting it
 * as a user of its files. Call this before deleting its file list.
 */
export async function deleteDeploymentRow(
  env: ApiEnv,
  deployment: { id: string; teamId: string; blobsCounted: boolean },
): Promise<void> {
  // If the file list is gone the counts stay too high, which only wastes space.
  const hashes = deployment.blobsCounted ? ((await deploymentHashes(env, deployment.id)) ?? []) : [];
  const now = Date.now();
  const statements = chunk(hashes, IN_CHUNK).map((group) =>
    env.DB.prepare(
      `UPDATE blobs
       SET unreferenced_at = CASE WHEN refs <= 1 THEN ? ELSE unreferenced_at END, refs = refs - 1
       WHERE team_id = ? AND ${IN_HASHES} AND refs > 0
         AND EXISTS (SELECT 1 FROM deployments WHERE id = ? AND blobs_counted = 1)`,
    ).bind(now, deployment.teamId, JSON.stringify(group), deployment.id),
  );
  statements.push(env.DB.prepare("DELETE FROM deployments WHERE id = ?").bind(deployment.id));
  await runAll(env.DB, statements);
}

/** May this file be uploaded now? False while its deletion from storage may still be under way. */
function tombstoneAllows(tombstone: { r2DeletedAt: number | null } | undefined, startedAt: number): boolean {
  return !tombstone || (tombstone.r2DeletedAt !== null && tombstone.r2DeletedAt < startedAt - CLOCK_MARGIN_MS);
}

/**
 * Store one uploaded file. Returns false if the file is being deleted right
 * now and the upload must be tried again in a few seconds.
 */
export async function storeBlob(
  env: ApiEnv,
  db: Db,
  teamId: string,
  sha256: string,
  body: ArrayBuffer,
): Promise<boolean> {
  const startedAt = Date.now();
  const where = and(eq(blobTombstones.teamId, teamId), eq(blobTombstones.sha256, sha256));
  if (!tombstoneAllows(await db.query.blobTombstones.findFirst({ where }), startedAt)) return false;

  await env.BUCKET.put(blobKey(teamId, sha256), body);

  // The row is written only if no deletion could have overlapped this upload.
  // A tombstone may have appeared since the check above.
  const safeBefore = startedAt - CLOCK_MARGIN_MS;
  await runAll(env.DB, [
    env.DB.prepare(
      `INSERT INTO blobs (team_id, sha256, size, created_at, refs, unreferenced_at)
       SELECT ?, ?, ?, ?, 0, ?
       WHERE NOT EXISTS (
         SELECT 1 FROM blob_tombstones WHERE team_id = ? AND sha256 = ?
           AND (r2_deleted_at IS NULL OR r2_deleted_at >= ?)
       )
       ON CONFLICT (team_id, sha256) DO UPDATE SET unreferenced_at = excluded.unreferenced_at WHERE blobs.refs = 0`,
    ).bind(teamId, sha256, body.byteLength, startedAt, startedAt, teamId, sha256, safeBefore),
    env.DB.prepare("DELETE FROM blob_tombstones WHERE team_id = ? AND sha256 = ? AND r2_deleted_at < ?").bind(
      teamId,
      sha256,
      safeBefore,
    ),
  ]);
  const row = await db.query.blobs.findFirst({ where: and(eq(blobs.teamId, teamId), eq(blobs.sha256, sha256)) });
  return Boolean(row);
}

const DAY_MS = 24 * 60 * 60 * 1000;
/** A bound on one run's work; the rest waits for the next hour. */
const MAX_RETIRED_PER_RUN = 50;

export interface GarbageReport {
  /** Older deployments whose files were counted for the first time. */
  counted: number;
  /** Deployments that never finished and were removed. */
  expired: number;
  /** Preview deployments removed because their project keeps them only so long. */
  retired: number;
  /** Files deleted from storage. */
  collected: number;
}

/**
 * The periodic clean-up. Safe to run at any time and to run again after a
 * failure: each step picks up what an interrupted run left behind.
 */
export async function collectGarbage(env: ApiEnv): Promise<GarbageReport> {
  const db = createDb(env.DB);
  const now = Date.now();
  const report: GarbageReport = { counted: 0, expired: 0, retired: 0, collected: 0 };

  // 1. Deployments from before counting existed. Until all of a team's are
  //    counted, none of that team's files are collected (see step 3).
  const uncounted = await db.query.deployments.findMany({
    where: and(eq(deployments.status, "ready"), eq(deployments.blobsCounted, false)),
    // In no particular order, so one that cannot be counted does not hold up the rest.
    orderBy: sql`random()`,
    limit: 20,
  });
  for (const deployment of uncounted) {
    const hashes = await deploymentHashes(env, deployment.id);
    if (!hashes) {
      // Without its file list we cannot know which files it uses. Leave it
      // uncounted: its team's files are then never collected, which is the
      // safe side. Removing the deployment clears this.
      console.warn(`clean-up: deployment ${deployment.id} has no file list; its team's files will not be collected`);
      continue;
    }
    await countDeployment(env.DB, deployment.teamId, deployment.id, hashes, { verify: false });
    report.counted++;
  }

  // 2. Deployments that were started and never finished.
  const stale = await db.query.deployments.findMany({
    where: and(eq(deployments.status, "uploading"), lt(deployments.createdAt, now - BLOB_GRACE_MS)),
    limit: 20,
  });
  for (const deployment of stale) {
    // Finalizing may have got as far as making it reachable.
    await env.ROUTES.delete(hostKey(deployment.hostname));
    await deleteDeploymentRow(env, deployment);
    await env.ROUTES.delete(manifestKey(deployment.id));
    report.expired++;
  }
  if (stale.length > 0) await env.BUCKET.delete(stale.map((d) => pendingManifestKey(d.id)));

  // 2b. Previews older than their project keeps them. Never the deployment
  //     production serves, and never one that was deployed as production.
  const old = await env.DB.prepare(
    `SELECT d.id, d.team_id AS teamId, d.hostname, d.blobs_counted AS blobsCounted
       FROM deployments d JOIN projects p ON p.id = d.project_id
      WHERE p.preview_retention_days IS NOT NULL
        AND d.status = 'ready' AND d.target = 'preview'
        AND (p.production_deployment_id IS NULL OR p.production_deployment_id != d.id)
        AND d.created_at < ? - p.preview_retention_days * ${DAY_MS}
      ORDER BY d.created_at
      LIMIT ${MAX_RETIRED_PER_RUN}`,
  )
    .bind(now)
    .all<{ id: string; teamId: string; hostname: string; blobsCounted: number }>();
  for (const deployment of old.results) {
    // Stop serving, then the row (which needs the file list), then the file list.
    await env.ROUTES.delete(hostKey(deployment.hostname));
    await deleteDeploymentRow(env, { ...deployment, blobsCounted: deployment.blobsCounted === 1 });
    await env.ROUTES.delete(manifestKey(deployment.id));
    report.retired++;
  }

  // 3. Files nothing has used for a day: out of the database, tombstone in,
  //    as one transaction. From here on they count as not uploaded.
  await runAll(env.DB, [
    env.DB.prepare(
      `INSERT OR REPLACE INTO blob_tombstones (team_id, sha256, created_at, r2_deleted_at)
       SELECT team_id, sha256, ?, NULL FROM blobs
       WHERE refs = 0 AND COALESCE(unreferenced_at, created_at) < ?
         AND team_id NOT IN (SELECT team_id FROM deployments WHERE status = 'ready' AND blobs_counted = 0)
       LIMIT 500`,
    ).bind(now, now - BLOB_GRACE_MS),
    env.DB.prepare(
      `DELETE FROM blobs WHERE refs = 0 AND EXISTS (
         SELECT 1 FROM blob_tombstones t
         WHERE t.team_id = blobs.team_id AND t.sha256 = blobs.sha256 AND t.r2_deleted_at IS NULL
       )`,
    ),
  ]);

  // 4. Delete the objects, including any an interrupted run left behind, and
  //    note when: uploads of the same file wait until this is safely past.
  const condemned = await db.query.blobTombstones.findMany({ where: isNull(blobTombstones.r2DeletedAt), limit: 1000 });
  if (condemned.length > 0) {
    await env.BUCKET.delete(condemned.map((t) => blobKey(t.teamId, t.sha256)));
    const deletedAt = Date.now();
    const byTeam = new Map<string, string[]>();
    for (const t of condemned) byTeam.set(t.teamId, [...(byTeam.get(t.teamId) ?? []), t.sha256]);
    const statements: D1PreparedStatement[] = [];
    for (const [teamId, hashes] of byTeam) {
      for (const group of chunk(hashes, IN_CHUNK)) {
        statements.push(
          env.DB.prepare(
            `UPDATE blob_tombstones SET r2_deleted_at = ?
             WHERE team_id = ? AND r2_deleted_at IS NULL AND ${IN_HASHES}`,
          ).bind(deletedAt, teamId, JSON.stringify(group)),
        );
      }
    }
    await runAll(env.DB, statements);
    report.collected = condemned.length;
  }

  // 5. Tombstones that have done their job.
  await db.delete(blobTombstones).where(lt(blobTombstones.r2DeletedAt, now - TOMBSTONE_TTL_MS));
  return report;
}
