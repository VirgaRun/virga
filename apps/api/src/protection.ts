import {
  deployments,
  domains,
  type HostProtection,
  type HostRecord,
  hashPassword,
  hostKey,
  MAX_PASSWORD_LENGTH,
  MIN_PASSWORD_LENGTH,
  PROTECTION_MODES,
  type ProtectionMode,
  projects,
} from "@virga/db";
import { and, eq } from "drizzle-orm";
import type { Context, Hono } from "hono";
import type { AppEnv } from "./env";
import { HttpError } from "./util";

// Password protection for a project's deployments. The password is stored
// only as a salted, stretched key. The router checks it, so what the router
// needs is copied into the record of every hostname the protection covers;
// changing the setting rewrites those records.

interface ProtectedProject {
  teamId: string;
  protectionMode: string | null;
  protection: string | null;
}

const isMode = (value: unknown): value is ProtectionMode => PROTECTION_MODES.includes(value as ProtectionMode);

/** The record the router reads for one hostname of a project. */
export function hostRecord(project: ProtectedProject, deploymentId: string, production: boolean): HostRecord {
  const record: HostRecord = { deploymentId, teamId: project.teamId, production };
  const covered = project.protectionMode === "all" || (project.protectionMode === "previews" && !production);
  if (covered && project.protection) record.protect = JSON.parse(project.protection) as HostProtection;
  return record;
}

/** Whether two readings of a project's settings would build different host records. */
export function protectionDiffers(a: ProtectedProject, b: ProtectedProject): boolean {
  return a.protectionMode !== b.protectionMode || a.protection !== b.protection;
}

type Project = ProtectedProject & { id: string; name: string; productionDeploymentId: string | null };
type FindProject = (c: Context<AppEnv>) => Promise<Project>;

const chunk = <T>(items: T[], size: number): T[][] =>
  Array.from({ length: Math.ceil(items.length / size) }, (_, i) => items.slice(i * size, (i + 1) * size));

/** Write the record of every hostname that serves the project again. */
async function rewriteHostRecords(c: Context<AppEnv>, projectId: string): Promise<number> {
  const db = c.get("db");
  // Read the project now, not when the request began: which deployment
  // production serves may have changed since, and these records say which.
  const project = await db.query.projects.findFirst({ where: eq(projects.id, projectId) });
  if (!project) return 0;
  const writes: [hostname: string, record: HostRecord][] = [];
  const ready = await db.query.deployments.findMany({
    where: and(eq(deployments.projectId, project.id), eq(deployments.status, "ready")),
    columns: { id: true, hostname: true },
  });
  for (const row of ready) writes.push([row.hostname, hostRecord(project, row.id, false)]);
  if (project.productionDeploymentId) {
    const production = hostRecord(project, project.productionDeploymentId, true);
    const deploy = c.env.DEPLOY_DOMAIN?.trim().toLowerCase();
    if (deploy) writes.push([`${project.name}.${deploy}`, production]);
    const custom = await db.query.domains.findMany({ where: eq(domains.projectId, project.id) });
    for (const row of custom) writes.push([row.hostname, production]);
  }
  for (const group of chunk(writes, 25)) {
    await Promise.all(group.map(([hostname, record]) => c.env.ROUTES.put(hostKey(hostname), JSON.stringify(record))));
  }
  return writes.length;
}

export function addProtectionRoutes(routes: Hono<AppEnv>, findProject: FindProject): void {
  routes.get("/:name/protection", async (c) => {
    const project = await findProject(c);
    return c.json({ protection: { mode: isMode(project.protectionMode) ? project.protectionMode : "off" } });
  });

  // Turn protection on, off, or change what it covers or its password.
  routes.put("/:name/protection", async (c) => {
    const project = await findProject(c);
    const body = (await c.req.json().catch(() => null)) as { mode?: unknown; password?: unknown } | null;
    const mode = body?.mode;
    if (mode !== "off" && !isMode(mode)) throw new HttpError(400, 'mode must be "off", "previews" or "all".');

    let stored: string | null = null;
    if (mode !== "off") {
      if (body?.password === undefined) {
        // Changing only what is covered keeps the password there is.
        if (!project.protection) throw new HttpError(400, "A password is required to turn protection on.");
        stored = project.protection;
      } else {
        const password = body.password;
        if (typeof password !== "string" || password.length < MIN_PASSWORD_LENGTH) {
          throw new HttpError(400, `The password must be at least ${MIN_PASSWORD_LENGTH} characters.`);
        }
        if (password.length > MAX_PASSWORD_LENGTH) {
          throw new HttpError(400, `The password must be at most ${MAX_PASSWORD_LENGTH} characters.`);
        }
        stored = JSON.stringify(await hashPassword(password));
      }
    }

    const next = { protectionMode: mode === "off" ? null : mode, protection: stored };
    // The setting first: a deployment finished while the records are being
    // rewritten then already gets the new one.
    await c.get("db").update(projects).set(next).where(eq(projects.id, project.id));
    const hostnames = await rewriteHostRecords(c, project.id);
    return c.json({ protection: { mode }, hostnames });
  });
}
